"use client";

import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, CircleCheck, CircleX, CloudUpload, Film, LoaderCircle } from "lucide-react";
import { Select } from "@/components/ui";
import { addDaysToDate, berlinDateInfo, berlinToUtcIso } from "@/lib/berlin-time";
import { clientColor, clientColorMap, type ClientColor } from "@/lib/client-colors";
import { isVideoFile, STAGE_TEXT, uploadVideo, type UploadStage } from "@/lib/upload-video";
import { movePost } from "@/app/(app)/content/actions";
import { PostDrawer } from "./post-drawer";
import { STATUS_META, type PlannerClient, type PlannerPost, type PlannerSlot } from "./types";

const HOURS = Array.from({ length: 18 }, (_, i) => i + 6); // 06:00 - 23:00
const DAY_NAMES = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
const POST_MIME = "application/x-weiss-post";

type Upload = { id: string; name: string; clientName: string; stage: UploadStage | "done" | "error"; progress?: number; message?: string };

function fmtDay(date: string) {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit" });
}
function weekLabel(start: string) {
  const end = addDaysToDate(start, 6);
  const f = (d: string, o: Intl.DateTimeFormatOptions) => new Date(`${d}T12:00:00Z`).toLocaleDateString("de-DE", o);
  return `${f(start, { day: "numeric", month: "short" })} – ${f(end, { day: "numeric", month: "short", year: "numeric" })}`;
}

export function Planner({
  orgId, weekStart, today, nowIso, posts, backlog, clients, slots, clientFilter,
}: {
  orgId: string;
  weekStart: string;
  today: string;
  nowIso: string;
  posts: PlannerPost[];
  backlog: PlannerPost[];
  clients: PlannerClient[];
  slots: PlannerSlot[];
  clientFilter: string;
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [selected, setSelected] = useState<string | null>(null);
  const [uploadClient, setUploadClient] = useState(clientFilter || clients[0]?.id || "");
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [over, setOver] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState("");

  const all = [...posts, ...backlog];
  const [view, moveOptimistic] = useOptimistic(all, (state, m: { id: string; at: string | null }) =>
    state.map((p) => (p.id === m.id ? { ...p, scheduledAt: m.at } : p)),
  );
  const weekEnd = addDaysToDate(weekStart, 7);
  const days = Array.from({ length: 7 }, (_, i) => addDaysToDate(weekStart, i));
  const clientName = new Map(clients.map((c) => [c.id, c.name]));
  const colors = clientColorMap(clients);
  const colorOf = (id: string) => colors.get(id) ?? clientColor(id);

  const inWeek = view.filter((p) => {
    if (!p.scheduledAt) return false;
    const d = berlinDateInfo(new Date(p.scheduledAt)).date;
    return d >= weekStart && d < weekEnd;
  });
  const unscheduled = view.filter((p) => !p.scheduledAt);
  const byCell = new Map<string, PlannerPost[]>();
  for (const p of inWeek) {
    const info = berlinDateInfo(new Date(p.scheduledAt!));
    const hour = Math.min(23, Math.max(6, Number(info.time.slice(0, 2))));
    const key = `${info.date}|${hour}`;
    byCell.set(key, [...(byCell.get(key) ?? []), p].sort((a, b) => a.scheduledAt!.localeCompare(b.scheduledAt!)));
  }
  const visibleSlots = slots.filter((s) => !clientFilter || s.clientId === clientFilter);
  const selectedPost = view.find((p) => p.id === selected) ?? null;

  function href(week: string, kunde = clientFilter) {
    const q = new URLSearchParams({ woche: week });
    if (kunde) q.set("kunde", kunde);
    return `/content?${q}`;
  }

  function move(id: string, at: string | null) {
    startTransition(async () => {
      moveOptimistic({ id, at });
      const res = await movePost(id, at);
      setError(res.error ?? null);
    });
  }

  function cellTime(date: string, hour: number, clientId: string) {
    // Snap to a posting slot of this client in that hour, otherwise full hour.
    const weekday = ((new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7) + 1; // ISO, 1 = Monday
    const slot = slots.find((s) => s.clientId === clientId && s.weekday === weekday && Number(s.time.slice(0, 2)) === hour);
    return berlinToUtcIso(date, slot ? slot.time.slice(0, 5) : `${String(hour).padStart(2, "0")}:00`);
  }

  async function startUploads(files: File[], at: (clientId: string) => string | null) {
    const clientId = uploadClient;
    if (!clientId) return setError("Bitte zuerst links einen Kunden für den Upload wählen.");
    const list = files.filter(isVideoFile);
    if (list.length === 0) return;
    const fresh = list.map((f) => ({ id: crypto.randomUUID(), name: f.name, clientName: clientName.get(clientId) ?? "", stage: "frames" as const }));
    setUploads((u) => [...fresh, ...u]);
    for (const [i, file] of list.entries()) {
      const uid = fresh[i].id;
      const patch = (p: Partial<Upload>) => setUploads((all) => all.map((x) => (x.id === uid ? { ...x, ...p } : x)));
      try {
        await uploadVideo(file, { orgId, clientId, note: note.trim() || null, scheduledAt: at(clientId), onStage: (stage, progress) => patch({ stage, progress }) });
        patch({ stage: "done" });
      } catch (e) {
        patch({ stage: "error", message: e instanceof Error ? e.message : String(e) });
      }
    }
    router.refresh();
  }

  function onDrop(e: React.DragEvent, date: string | null, hour: number | null) {
    e.preventDefault();
    setOver(null);
    const postId = e.dataTransfer.getData(POST_MIME);
    if (postId) {
      const post = view.find((p) => p.id === postId);
      if (!post) return;
      move(postId, date && hour !== null ? cellTime(date, hour, post.clientId) : null);
      return;
    }
    if (e.dataTransfer.files.length) {
      void startUploads([...e.dataTransfer.files], (clientId) => (date && hour !== null ? cellTime(date, hour, clientId) : null));
    }
  }

  const dropProps = (key: string, date: string | null, hour: number | null) => ({
    onDragOver: (e: React.DragEvent) => { e.preventDefault(); if (over !== key) setOver(key); },
    onDragLeave: () => setOver((o) => (o === key ? null : o)),
    onDrop: (e: React.DragEvent) => onDrop(e, date, hour),
  });

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center rounded-xl border border-zinc-200 bg-white shadow-xs">
          <Link href={href(addDaysToDate(weekStart, -7))} className="rounded-l-xl p-2.5 text-zinc-600 hover:bg-zinc-50" aria-label="Vorige Woche"><ChevronLeft size={16} /></Link>
          <Link href={href("")} className="border-x border-zinc-200 px-3 py-2 text-sm font-medium hover:bg-zinc-50">Heute</Link>
          <Link href={href(addDaysToDate(weekStart, 7))} className="rounded-r-xl p-2.5 text-zinc-600 hover:bg-zinc-50" aria-label="Nächste Woche"><ChevronRight size={16} /></Link>
        </div>
        <p className="px-1 text-base font-semibold">{weekLabel(weekStart)}</p>
        <div className="ml-auto flex items-center gap-2">
          <Select
            value={clientFilter}
            onChange={(e) => { const v = e.target.value; if (v) setUploadClient(v); router.push(href(weekStart, v)); }}
            className="w-52"
            aria-label="Kunde filtern"
          >
            <option value="">Alle Kunden</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </div>
      </div>
      {error && <p className="rounded-xl bg-pink-50 px-3 py-2 text-sm text-pink-700">{error}</p>}

      <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
        {/* Sidebar */}
        <aside className="space-y-4">
          <section className="rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-xs">
            <h3 className="mb-3 text-sm font-semibold">Videos hochladen</h3>
            <Select value={uploadClient} onChange={(e) => setUploadClient(e.target.value)} aria-label="Kunde für Upload">
              {clients.length === 0 && <option value="">Erst einen Kunden anlegen</option>}
              {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Worum geht's? (optional, für die KI)" className="mt-2 w-full rounded-xl border border-zinc-200 px-3 py-2 text-sm outline-none focus:border-brand-400 focus:ring-4 focus:ring-brand-100" />
            <label
              {...dropProps("upload", null, null)}
              onDrop={(e) => { e.preventDefault(); setOver(null); if (e.dataTransfer.files.length) void startUploads([...e.dataTransfer.files], () => null); }}
              className={`mt-2 flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border-2 border-dashed px-3 py-5 text-center text-xs transition ${over === "upload" ? "border-brand-400 bg-brand-50" : "border-zinc-200 hover:border-brand-300 hover:bg-brand-50/40"}`}
            >
              <CloudUpload size={18} className="text-brand-600" />
              <span className="font-medium text-zinc-700">Ablegen = nächster freier Slot</span>
              <span className="text-zinc-500">oder direkt in ein Kalenderfeld ziehen</span>
              <input type="file" accept="video/*" multiple className="hidden" onChange={(e) => { if (e.target.files) void startUploads([...e.target.files], () => null); e.target.value = ""; }} />
            </label>
            {uploads.length > 0 && (
              <ul className="mt-3 space-y-1.5 text-xs">
                {uploads.slice(0, 6).map((u) => (
                  <li key={u.id} className="flex items-start gap-2">
                    {u.stage === "done" ? <CircleCheck size={14} className="mt-0.5 shrink-0 text-lime-600" /> : u.stage === "error" ? <CircleX size={14} className="mt-0.5 shrink-0 text-pop-pink" /> : <LoaderCircle size={14} className="mt-0.5 shrink-0 animate-spin text-brand-500" />}
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{u.name}</span>
                      <span className={u.stage === "error" ? "text-pop-pink" : "text-zinc-500"}>
                        {u.stage === "done" ? `Eingeplant · ${u.clientName}` : u.stage === "error" ? u.message : `${STAGE_TEXT[u.stage]}${u.stage === "compress" ? ` ${Math.round((u.progress ?? 0) * 100)} %` : ""}`}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section {...dropProps("backlog", null, null)} className={`rounded-2xl border bg-white p-4 shadow-xs transition ${over === "backlog" ? "border-brand-300 ring-4 ring-brand-100" : "border-zinc-200/80"}`}>
            <h3 className="mb-1 text-sm font-semibold">Ungeplant <span className="font-normal text-zinc-400">{unscheduled.length}</span></h3>
            <p className="mb-3 text-xs text-zinc-500">In den Kalender ziehen zum Planen. Hierher ziehen entfernt den Termin.</p>
            <div className="space-y-2">
              {unscheduled.map((p) => <PostCard key={p.id} post={p} color={colorOf(p.clientId)} nowIso={nowIso} onOpen={() => setSelected(p.id)} />)}
              {unscheduled.length === 0 && <p className="rounded-xl bg-zinc-50 px-3 py-4 text-center text-xs text-zinc-400">Alles eingeplant</p>}
            </div>
          </section>
        </aside>

        {/* Week grid */}
        <section className="overflow-x-auto rounded-2xl border border-zinc-200/80 bg-white shadow-xs">
          <div className="grid min-w-[980px] grid-cols-[56px_repeat(7,minmax(0,1fr))]">
            <div className="sticky top-0 z-10 border-b border-zinc-100 bg-white" />
            {days.map((d, i) => (
              <div key={d} className={`sticky top-0 z-10 border-b border-l border-zinc-100 bg-white px-2 py-2.5 text-center ${d === today ? "text-brand-700" : ""}`}>
                <p className="text-xs font-medium text-zinc-500">{DAY_NAMES[i]}</p>
                <p className={`mx-auto mt-0.5 w-fit rounded-full px-2 text-sm font-semibold ${d === today ? "bg-brand-600 text-white" : ""}`}>{fmtDay(d)}</p>
              </div>
            ))}
            {HOURS.map((h) => (
              <div key={h} className="contents">
                <div className="border-b border-zinc-100 pr-2 pt-1.5 text-right text-[11px] tabular-nums text-zinc-400">{String(h).padStart(2, "0")}:00</div>
                {days.map((d, i) => {
                  const key = `${d}|${h}`;
                  const cellPosts = byCell.get(key) ?? [];
                  const freeSlots = visibleSlots.filter(
                    (s) => s.weekday === i + 1 && Number(s.time.slice(0, 2)) === h &&
                      !cellPosts.some((p) => p.clientId === s.clientId),
                  );
                  const past = berlinToUtcIso(d, `${String(h).padStart(2, "0")}:59`) < nowIso;
                  return (
                    <div
                      key={key}
                      {...dropProps(key, d, h)}
                      className={`min-h-[64px] space-y-1 border-b border-l border-zinc-100 p-1 transition ${over === key ? "bg-brand-50 ring-2 ring-inset ring-brand-300" : past ? "bg-zinc-50/70" : ""}`}
                    >
                      {cellPosts.map((p) => <PostCard key={p.id} post={p} color={colorOf(p.clientId)} nowIso={nowIso} compact onOpen={() => setSelected(p.id)} />)}
                      {freeSlots.map((s) => {
                        const c = colorOf(s.clientId);
                        return (
                          <div key={`${s.clientId}-${s.time}`} className={`rounded-lg border border-dashed px-1.5 py-1 text-[10px] leading-tight ${c.text} border-current/30 opacity-70`}>
                            {s.time.slice(0, 5)} frei · {clientName.get(s.clientId)}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </section>
      </div>

      {selectedPost && <PostDrawer post={selectedPost} color={colorOf(selectedPost.clientId)} onClose={() => setSelected(null)} />}
    </div>
  );
}

function PostCard({ post, color: c, nowIso, compact = false, onOpen }: { post: PlannerPost; color: ClientColor; nowIso: string; compact?: boolean; onOpen: () => void }) {
  const meta = STATUS_META[post.status] ?? STATUS_META.idea;
  const due = post.status === "scheduled" && post.scheduledAt !== null && post.scheduledAt <= nowIso;
  const time = post.scheduledAt ? berlinDateInfo(new Date(post.scheduledAt)).time : null;
  return (
    <button
      type="button"
      draggable={post.status !== "published"}
      onDragStart={(e) => { e.dataTransfer.setData(POST_MIME, post.id); e.dataTransfer.effectAllowed = "move"; }}
      onClick={onOpen}
      className={`group flex w-full items-stretch gap-2 overflow-hidden rounded-lg border bg-white text-left shadow-[0_1px_2px_rgba(24,24,27,0.06)] transition hover:-translate-y-px hover:shadow-md ${due ? "border-orange-300 ring-2 ring-orange-200" : "border-zinc-200/80"} ${post.status === "published" ? "opacity-60" : "cursor-grab active:cursor-grabbing"}`}
    >
      <span className={`w-1 shrink-0 ${c.bar}`} />
      {post.thumbUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={post.thumbUrl} alt="" className={`${compact ? "h-11 w-[26px]" : "h-14 w-8"} my-1 shrink-0 rounded object-cover`} />
      ) : (
        <span className={`${compact ? "h-11 w-[26px]" : "h-14 w-8"} my-1 flex shrink-0 items-center justify-center rounded bg-zinc-100 text-zinc-400`}><Film size={12} /></span>
      )}
      <span className="min-w-0 flex-1 py-1 pr-1.5">
        <span className="flex items-center gap-1 text-[11px] font-semibold text-zinc-900">
          <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${meta.dot}`} />
          {time ?? meta.label}
          {due && <span className="ml-auto rounded bg-orange-100 px-1 text-[9px] font-bold uppercase text-orange-700">posten</span>}
        </span>
        <span className={`block truncate text-[10px] font-medium ${c.text}`}>{post.clientName}</span>
        <span className="block truncate text-[10px] text-zinc-500">{post.title || post.fileName || "Post"}</span>
      </span>
    </button>
  );
}
