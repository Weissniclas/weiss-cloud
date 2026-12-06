import Link from "next/link";
import { Clapperboard, Copy, Film, Plus, Scissors, Trash2 } from "lucide-react";
import { Badge, Card, Empty, Field, Input, PageHeader, Select } from "@/components/ui";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { ConfirmSubmit } from "@/components/ui/confirm-submit";
import { requireSession } from "@/lib/session";
import { FORMAT_SIZE, formatTime, sanitizeTimeline, totalDuration, VIDEO_FORMATS } from "@/lib/video/timeline";
import { createEdit, deleteEdit, duplicateEdit } from "./actions";

export const metadata = { title: "Video-Studio" };

const dateFmt = new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export default async function VideoPage({ searchParams }: PageProps<"/video">) {
  const s = await requireSession();
  const sp = await searchParams;
  const clientFilter = typeof sp.kunde === "string" ? sp.kunde : "";

  let editsQ = s.supabase.from("video_edits").select("id, client_id, title, format, timeline, exported_at, post_id, updated_at").eq("org_id", s.orgId).order("updated_at", { ascending: false }).limit(200);
  if (clientFilter) editsQ = editsQ.eq("client_id", clientFilter);
  const [{ data: clients }, { data: edits }] = await Promise.all([
    s.supabase.from("clients").select("id, name").eq("org_id", s.orgId).neq("status", "churned").order("name"),
    editsQ,
  ]);
  const nameOf = new Map((clients ?? []).map((c) => [c.id, c.name]));

  return (
    <div>
      <PageHeader
        eyebrow="Video-Studio"
        title="Videos schneiden"
        description="Rohmaterial hochladen, schneiden, Texte drauf, im passenden Format exportieren und direkt einplanen."
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-4">
          {clients && clients.length > 1 && (
            <div className="flex flex-wrap gap-1.5">
              <FilterChip href="/video" active={!clientFilter}>Alle Kunden</FilterChip>
              {clients.map((c) => (
                <FilterChip key={c.id} href={`/video?kunde=${c.id}`} active={clientFilter === c.id}>{c.name}</FilterChip>
              ))}
            </div>
          )}

          {!edits?.length ? (
            <Empty icon={Clapperboard}>
              Noch keine Schnitte{clientFilter ? " für diesen Kunden" : ""}. Leg rechts deinen ersten an.
            </Empty>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2">
              {edits.map((e) => {
                const tl = sanitizeTimeline(e.timeline);
                const dur = totalDuration(tl);
                return (
                  <li key={e.id} className="group relative flex flex-col rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(24,24,27,0.04)] transition hover:border-brand-300">
                    <Link href={`/video/${e.id}`} className="absolute inset-0 rounded-2xl" aria-label={`${e.title} öffnen`} />
                    <div className="flex items-start gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-pink-50 text-pink-600 ring-1 ring-pink-100">
                        <Scissors size={18} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-zinc-900">{e.title}</p>
                        <p className="truncate text-xs text-zinc-500">{nameOf.get(e.client_id) ?? "Kunde"}</p>
                      </div>
                      {e.exported_at ? <Badge tone="green">Exportiert</Badge> : <Badge>Entwurf</Badge>}
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500">
                      <span className="rounded-md bg-zinc-100 px-1.5 py-0.5 font-medium text-zinc-700">{e.format}</span>
                      <span className="inline-flex items-center gap-1"><Film size={12} /> {tl.clips.length} {tl.clips.length === 1 ? "Clip" : "Clips"}</span>
                      <span className="tabular-nums">{formatTime(dur, false)} Min.</span>
                      <span>· {dateFmt.format(new Date(e.updated_at))}</span>
                    </div>
                    <div className="relative z-10 mt-3 flex gap-1 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                      <form action={duplicateEdit}>
                        <input type="hidden" name="id" value={e.id} />
                        <button className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-zinc-600 hover:bg-zinc-100"><Copy size={12} /> Duplizieren</button>
                      </form>
                      <form action={deleteEdit}>
                        <input type="hidden" name="id" value={e.id} />
                        <ConfirmSubmit message={`„${e.title}“ wirklich löschen? Das Rohmaterial bleibt erhalten.`} variant="ghost">
                          <span className="inline-flex items-center gap-1 text-xs text-red-600"><Trash2 size={12} /> Löschen</span>
                        </ConfirmSubmit>
                      </form>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <Card title="Neuer Schnitt" icon={Plus} accent="pink" className="h-fit">
          {!clients?.length ? (
            <p className="text-sm text-zinc-500">Leg zuerst einen <Link href="/kunden/neu" className="text-brand-700 underline">Kunden</Link> an.</p>
          ) : (
            <ActionForm action={createEdit} className="space-y-3">
              <Field label="Kunde">
                <Select name="client_id" defaultValue={clientFilter || clients[0].id} required>
                  {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
              </Field>
              <Field label="Titel">
                <Input name="title" placeholder="z. B. Reel Neueröffnung" maxLength={200} />
              </Field>
              <Field label="Format">
                <Select name="format" defaultValue="9:16">
                  {VIDEO_FORMATS.map((f) => <option key={f} value={f}>{f} · {FORMAT_SIZE[f].label}</option>)}
                </Select>
              </Field>
              <SubmitButton className="w-full"><Scissors size={16} /> Schnitt anlegen</SubmitButton>
            </ActionForm>
          )}
        </Card>
      </div>
    </div>
  );
}

function FilterChip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className={`rounded-full px-3 py-1 text-xs font-medium transition ${active ? "bg-ink-900 text-white" : "bg-white text-zinc-600 ring-1 ring-zinc-200 hover:ring-brand-300"}`}
    >
      {children}
    </Link>
  );
}
