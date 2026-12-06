"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  ArrowLeft, Check, CloudOff, Keyboard, LoaderCircle, Pause, Play, Redo2, Scissors, SkipBack, Trash2, Type, Undo2, Upload, ZoomIn, ZoomOut,
} from "lucide-react";
import { Button, cx } from "@/components/ui";
import {
  clipAt, clipDuration, FORMAT_SIZE, formatTime, layoutClips, newClip, newText, removeClip, splitAt, totalDuration,
  trimClip, updateClip, updateText, VIDEO_FORMATS, type Clip, type TextOverlay, type Timeline, type VideoFormat,
} from "@/lib/video/timeline";
import { saveEdit } from "@/app/(app)/video/actions";
import { ExportDialog } from "./export-dialog";
import { ClipInspector, TextInspector } from "./inspector";
import { Library } from "./library";
import { Player } from "./player";
import { TimelineView } from "./timeline-view";
import { useHistory } from "./use-history";
import type { Selection, StudioAsset, StudioEdit } from "./types";

type SaveState = "saved" | "saving" | "dirty" | "error";
const uid = () => crypto.randomUUID().slice(0, 12);

function probeDuration(url: string) {
  return new Promise<number | null>((resolve) => {
    const v = document.createElement("video");
    v.preload = "metadata";
    v.onloadedmetadata = () => resolve(Number.isFinite(v.duration) ? v.duration : null);
    v.onerror = () => resolve(null);
    v.src = url;
  });
}

export function Editor({ orgId, edit, assets: initialAssets, brandColors }: { orgId: string; edit: StudioEdit; assets: StudioAsset[]; brandColors: string[] }) {
  const history = useHistory<Timeline>(edit.timeline);
  const { value: timeline, apply, begin, live, end, undo, redo } = history;
  const [title, setTitle] = useState(edit.title);
  const [format, setFormat] = useState<VideoFormat>(edit.format);
  const [assets, setAssets] = useState(initialAssets);
  const [durations, setDurations] = useState(() => new Map<string, number>());
  const [selection, setSelection] = useState<Selection>(null);
  const [pps, setPps] = useState(() => Math.min(80, Math.max(12, 900 / Math.max(10, totalDuration(edit.timeline)))));
  const [save, setSave] = useState<SaveState>("saved");
  const [exporting, setExporting] = useState(false);
  const [exported, setExported] = useState(Boolean(edit.exportedAt));
  const [showKeys, setShowKeys] = useState(false);

  const [player] = useState(() => (typeof window === "undefined" ? null : new Player()));
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const assetMap = useMemo(() => new Map(assets.map((a) => [a.id, a])), [assets]);
  const total = totalDuration(timeline);
  const size = FORMAT_SIZE[format];

  // --- player wiring ---
  useEffect(() => {
    if (!player) return;
    player.start((id, d) => setDurations((m) => (m.get(id) === d ? m : new Map(m).set(id, d))));
    return () => player.destroy();
  }, [player]);
  useEffect(() => player?.attach(canvasRef.current, hostRef.current), [player, format]);
  useEffect(() => player?.update(timeline, assets), [player, timeline, assets]);

  // --- autosave ---
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setSave("dirty");
    const t = setTimeout(async () => {
      setSave("saving");
      const res = await saveEdit(edit.id, { title, format, timeline });
      setSave(res.error ? "error" : "saved");
    }, 800);
    return () => clearTimeout(t);
  }, [edit.id, title, format, timeline]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (save !== "saved") e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [save]);

  // --- edit operations ---
  const now = useCallback(() => player?.time ?? 0, [player]);

  const addAsset = useCallback(async (a: StudioAsset) => {
    const d = durations.get(a.id) ?? a.duration ?? (await probeDuration(a.url));
    if (!d || d < 0.2) {
      alert("Die Länge dieses Videos konnte nicht gelesen werden.");
      return;
    }
    const clip = newClip(uid(), a.id, d);
    apply((tl) => {
      const sel = selection?.type === "clip" ? tl.clips.findIndex((c) => c.id === selection.id) : -1;
      const at = sel >= 0 ? sel + 1 : tl.clips.length;
      return { ...tl, clips: [...tl.clips.slice(0, at), clip, ...tl.clips.slice(at)] };
    });
    setSelection({ type: "clip", id: clip.id });
  }, [apply, durations, selection]);

  const split = useCallback(() => {
    const res = splitAt(timeline, now(), uid());
    if (res.clipId) {
      apply(res.timeline);
      setSelection({ type: "clip", id: res.clipId });
    }
  }, [apply, timeline, now]);

  const removeSelected = useCallback(() => {
    if (!selection) return;
    if (selection.type === "clip") apply((tl) => removeClip(tl, selection.id));
    else apply((tl) => ({ ...tl, texts: tl.texts.filter((x) => x.id !== selection.id) }));
    setSelection(null);
  }, [apply, selection]);

  const addText = useCallback(() => {
    const t = newText(uid(), now(), Math.max(total, 3));
    apply((tl) => ({ ...tl, texts: [...tl.texts, t] }));
    setSelection({ type: "text", id: t.id });
  }, [apply, total, now]);

  const duplicate = useCallback(() => {
    if (!selection) return;
    const id = uid();
    if (selection.type === "clip") {
      apply((tl) => {
        const i = tl.clips.findIndex((c) => c.id === selection.id);
        if (i < 0) return tl;
        return { ...tl, clips: [...tl.clips.slice(0, i + 1), { ...tl.clips[i], id }, ...tl.clips.slice(i + 1)] };
      });
      setSelection({ type: "clip", id });
    } else {
      apply((tl) => {
        const t = tl.texts.find((x) => x.id === selection.id);
        if (!t) return tl;
        const len = t.end - t.start;
        return { ...tl, texts: [...tl.texts, { ...t, id, start: t.end, end: t.end + len }] };
      });
      setSelection({ type: "text", id });
    }
  }, [apply, selection]);

  // --- keyboard ---
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest("input, textarea, select, [contenteditable=true]") || exporting) return;
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === "z") { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
      if (mod && e.key.toLowerCase() === "y") { e.preventDefault(); redo(); return; }
      if (mod && e.key.toLowerCase() === "d") { e.preventDefault(); duplicate(); return; }
      if (mod) return;
      switch (e.key) {
        case " ": e.preventDefault(); player?.toggle(); break;
        case "s": case "S": case "b": case "B": e.preventDefault(); split(); break;
        case "t": case "T": e.preventDefault(); addText(); break;
        case "Backspace": case "Delete": e.preventDefault(); removeSelected(); break;
        case "Escape": setSelection(null); break;
        case "Home": player?.seek(0); break;
        case "End": player?.seek(total); break;
        case "ArrowLeft": e.preventDefault(); player?.seek(now() - (e.shiftKey ? 1 : 1 / 30)); break;
        case "ArrowRight": e.preventDefault(); player?.seek(now() + (e.shiftKey ? 1 : 1 / 30)); break;
        case "?": setShowKeys((v) => !v); break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [player, split, addText, removeSelected, duplicate, undo, redo, total, exporting, now]);

  // --- drag on the preview pans the crop of the visible clip ---
  function panPreview(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!player || e.button !== 0) return;
    const at = clipAt(layoutClips(timeline.clips), player.time);
    if (!at) return;
    const clip = at.clip;
    setSelection({ type: "clip", id: clip.id });
    const rect = e.currentTarget.getBoundingClientRect();
    const x0 = e.clientX, y0 = e.clientY;
    const base = history.ref.current;
    begin();
    const move = (ev: PointerEvent) => {
      const fx = Math.min(1, Math.max(0, clip.focusX - ((ev.clientX - x0) / rect.width) * 1.5));
      const fy = Math.min(1, Math.max(0, clip.focusY - ((ev.clientY - y0) / rect.height) * 1.5));
      live(updateClip(base, clip.id, { focusX: fx, focusY: fy }));
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      end();
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  const selClip = selection?.type === "clip" ? timeline.clips.find((c) => c.id === selection.id) : undefined;
  const selText = selection?.type === "text" ? timeline.texts.find((t) => t.id === selection.id) : undefined;
  const usedIds = useMemo(() => new Set(timeline.clips.map((c) => c.assetId)), [timeline.clips]);
  const missing = timeline.clips.some((c) => !assetMap.has(c.assetId));

  const patchClip = (id: string, p: Partial<Clip>, mode: "live" | "apply") => {
    const tl = history.ref.current;
    const c = tl.clips.find((x) => x.id === id);
    if (!c) return;
    let patch = p;
    if (p.in !== undefined || p.out !== undefined) {
      const src = durations.get(c.assetId) ?? assetMap.get(c.assetId)?.duration ?? null;
      patch = { ...p, ...(p.in !== undefined ? trimClip(c, "in", p.in, src) : trimClip(c, "out", p.out!, src)) };
    }
    if (mode === "live") live(updateClip(tl, id, patch));
    else apply(updateClip(tl, id, patch));
  };
  const patchText = (id: string, p: Partial<TextOverlay>, mode: "live" | "apply") => {
    const next = updateText(history.ref.current, id, p);
    if (mode === "live") live(next);
    else apply(next);
  };

  // preview box: fits 60vh in height and the column in width
  const previewW = `min(100%, calc(min(62vh, 640px) * ${size.width / size.height}))`;

  return (
    <div className="-mt-2 space-y-4">
      {/* header */}
      <div className="flex flex-wrap items-center gap-3">
        <Link href="/video" className="rounded-xl p-2 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900" aria-label="Zurück zur Übersicht"><ArrowLeft size={18} /></Link>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-brand-600">{edit.clientName}</p>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={200}
            aria-label="Titel"
            className="w-full max-w-md truncate rounded-lg bg-transparent px-1 -ml-1 text-xl font-semibold tracking-tight text-ink-950 outline-none hover:bg-zinc-100 focus:bg-white focus:ring-2 focus:ring-brand-200"
          />
        </div>
        <SaveIndicator state={save} />
        <div className="inline-flex gap-0.5 rounded-xl bg-zinc-100/80 p-1" role="radiogroup" aria-label="Format">
          {VIDEO_FORMATS.map((f) => (
            <button
              key={f} type="button" role="radio" aria-checked={format === f} title={FORMAT_SIZE[f].label}
              onClick={() => setFormat(f)}
              className={cx("rounded-lg px-2.5 py-1 text-xs font-medium tabular-nums transition", format === f ? "bg-white text-brand-700 shadow-xs" : "text-zinc-500 hover:text-zinc-900")}
            >
              {f}
            </button>
          ))}
        </div>
        <Button onClick={() => { player?.pause(); setExporting(true); }} disabled={timeline.clips.length === 0 || missing}>
          <Upload size={16} /> Exportieren
        </Button>
      </div>
      {exported && (
        <p className="rounded-xl bg-lime-50 px-3 py-2 text-xs text-lime-800 ring-1 ring-lime-100">
          Dieser Schnitt wurde schon exportiert. Änderungen landen erst nach einem neuen Export im Planer.
        </p>
      )}
      {missing && (
        <p className="rounded-xl bg-pink-50 px-3 py-2 text-xs text-pink-800 ring-1 ring-pink-100">
          Mindestens ein Clip verweist auf ein gelöschtes Video („Video fehlt“). Entferne diese Clips, um exportieren zu können.
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-[220px_minmax(0,1fr)_260px]">
        {/* library */}
        <aside className="order-2 rounded-2xl border border-zinc-200/80 bg-white p-3 lg:order-1">
          <Library
            orgId={orgId}
            clientId={edit.clientId}
            assets={assets}
            usedIds={usedIds}
            durations={durations}
            onAdd={addAsset}
            onUploaded={(a) => { setAssets((all) => [a, ...all]); addAsset(a); }}
            onRemoved={(id) => setAssets((all) => all.filter((a) => a.id !== id))}
          />
        </aside>

        {/* preview */}
        <section className="order-1 flex flex-col items-center gap-3 lg:order-2">
          <div className="relative overflow-hidden rounded-2xl bg-black shadow-lg ring-1 ring-black/10" style={{ width: previewW, aspectRatio: `${size.width} / ${size.height}` }}>
            <div ref={hostRef} className="absolute inset-0" aria-hidden />
            <canvas
              ref={canvasRef}
              width={size.width / 2}
              height={size.height / 2}
              onPointerDown={panPreview}
              onDoubleClick={() => player?.toggle()}
              className="relative h-full w-full cursor-grab active:cursor-grabbing"
            />
            {timeline.clips.length === 0 && (
              <p className="pointer-events-none absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-zinc-400">
                Lade Rohmaterial hoch oder klick ein Video in der Mediathek an.
              </p>
            )}
          </div>
          <Transport player={player} total={total} />
        </section>

        {/* inspector */}
        <aside className="order-3 rounded-2xl border border-zinc-200/80 bg-white p-4">
          {selClip ? (
            <ClipInspector
              clip={selClip}
              asset={assetMap.get(selClip.assetId)}
              sourceDuration={durations.get(selClip.assetId) ?? assetMap.get(selClip.assetId)?.duration ?? null}
              begin={begin}
              end={end}
              onLive={(p) => patchClip(selClip.id, p, "live")}
              onApply={(p) => patchClip(selClip.id, p, "apply")}
              onSplit={split}
              onDuplicate={duplicate}
              onDelete={removeSelected}
            />
          ) : selText ? (
            <TextInspector
              text={selText}
              brandColors={brandColors}
              begin={begin}
              end={end}
              onLive={(p) => patchText(selText.id, p, "live")}
              onApply={(p) => patchText(selText.id, p, "apply")}
              onDuplicate={duplicate}
              onDelete={removeSelected}
            />
          ) : (
            <Overview timeline={timeline} format={format} />
          )}
        </aside>
      </div>

      {/* toolbar + timeline */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Tool onClick={split} disabled={timeline.clips.length === 0} title="Am Abspielkopf teilen (S)"><Scissors size={15} /> Teilen</Tool>
          <Tool onClick={addText} title="Text hinzufügen (T)"><Type size={15} /> Text</Tool>
          <Tool onClick={removeSelected} disabled={!selection} title="Auswahl entfernen (Entf)"><Trash2 size={15} /> Entfernen</Tool>
          <span className="mx-1 h-5 w-px bg-zinc-200" />
          <Tool onClick={undo} disabled={!history.canUndo} title="Rückgängig (⌘Z)"><Undo2 size={15} /></Tool>
          <Tool onClick={redo} disabled={!history.canRedo} title="Wiederholen (⇧⌘Z)"><Redo2 size={15} /></Tool>
          <div className="ml-auto flex items-center gap-1.5">
            <Tool onClick={() => setShowKeys((v) => !v)} title="Tastenkürzel (?)"><Keyboard size={15} /></Tool>
            <Tool onClick={() => setPps((v) => Math.max(4, v / 1.4))} title="Herauszoomen"><ZoomOut size={15} /></Tool>
            <input type="range" min={4} max={240} value={pps} onChange={(e) => setPps(Number(e.target.value))} className="w-24 accent-brand-600" aria-label="Zoom" />
            <Tool onClick={() => setPps((v) => Math.min(240, v * 1.4))} title="Hineinzoomen"><ZoomIn size={15} /></Tool>
          </div>
        </div>
        {showKeys && <Shortcuts />}
        <TimelineView
          timeline={timeline}
          timelineRef={history.ref}
          player={player}
          pps={pps}
          selection={selection}
          assets={assetMap}
          durations={durations}
          onSelect={setSelection}
          apply={apply}
          begin={begin}
          live={live}
          end={end}
        />
      </div>

      {exporting && (
        <ExportDialog
          orgId={orgId}
          edit={{ id: edit.id, clientId: edit.clientId, title, format, timeline }}
          assets={assetMap}
          onClose={() => setExporting(false)}
          onExported={() => setExported(true)}
        />
      )}
    </div>
  );
}

function Transport({ player, total }: { player: Player | null; total: number }) {
  const subscribe = player?.subscribe ?? noopSubscribe;
  const time = useSyncExternalStore(subscribe, () => player?.time ?? 0, () => 0);
  const playing = useSyncExternalStore(subscribe, () => player?.playing ?? false, () => false);
  return (
    <div className="flex items-center gap-2">
      <button type="button" onClick={() => player?.seek(0)} className="rounded-xl p-2 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900" aria-label="Zum Anfang"><SkipBack size={16} /></button>
      <button
        type="button" onClick={() => player?.toggle()} disabled={total <= 0}
        className="flex h-11 w-11 items-center justify-center rounded-full bg-ink-900 text-white shadow-sm transition hover:bg-ink-800 active:scale-95 disabled:opacity-40"
        aria-label={playing ? "Pause" : "Abspielen"}
      >
        {playing ? <Pause size={18} /> : <Play size={18} className="ml-0.5" />}
      </button>
      <span className="min-w-[110px] text-sm tabular-nums text-zinc-600">{formatTime(time)} / {formatTime(total)}</span>
    </div>
  );
}
const noopSubscribe = () => () => {};

function Overview({ timeline, format }: { timeline: Timeline; format: VideoFormat }) {
  const total = totalDuration(timeline);
  return (
    <div className="space-y-4 text-sm">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">Projekt</p>
        <p className="font-medium text-zinc-900">{format} · {FORMAT_SIZE[format].label}</p>
      </div>
      <dl className="grid grid-cols-2 gap-2 text-xs">
        <Fact label="Länge" value={formatTime(total)} />
        <Fact label="Clips" value={String(timeline.clips.length)} />
        <Fact label="Texte" value={String(timeline.texts.length)} />
        <Fact label="Ø Clip" value={timeline.clips.length ? `${(total / timeline.clips.length).toFixed(1)} s` : "–"} />
      </dl>
      <div className="space-y-1.5 rounded-xl bg-zinc-50 p-3 text-xs leading-relaxed text-zinc-600">
        <p className="font-medium text-zinc-800">So geht&apos;s</p>
        <p>1. Video links anklicken → landet in der Timeline.</p>
        <p>2. Abspielkopf setzen, <Kbd>S</Kbd> teilt. Ränder ziehen kürzt.</p>
        <p>3. Clips ziehen zum Umsortieren, <Kbd>Entf</Kbd> löscht.</p>
        <p>4. <Kbd>T</Kbd> fügt einen Text ein.</p>
        <p>5. Exportieren → wird gerendert und eingeplant.</p>
      </div>
      {timeline.clips.length > 0 && (
        <ul className="space-y-1 text-xs text-zinc-500">
          {layoutClips(timeline.clips).map(({ clip, start }, i) => (
            <li key={clip.id} className="flex justify-between tabular-nums"><span>Clip {i + 1}</span><span>{formatTime(start)} · {formatTime(clipDuration(clip))}</span></li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-zinc-50 px-3 py-2">
      <dt className="text-zinc-500">{label}</dt>
      <dd className="font-semibold tabular-nums text-zinc-900">{value}</dd>
    </div>
  );
}

function Tool({ onClick, disabled, title, children }: { onClick: () => void; disabled?: boolean; title: string; children: React.ReactNode }) {
  return (
    <button
      type="button" onClick={onClick} disabled={disabled} title={title} aria-label={title}
      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 shadow-xs transition hover:border-brand-300 hover:bg-brand-50/40 disabled:opacity-40"
    >
      {children}
    </button>
  );
}

function SaveIndicator({ state }: { state: SaveState }) {
  if (state === "error") return <span className="inline-flex items-center gap-1 text-xs text-pop-pink"><CloudOff size={14} /> Nicht gespeichert</span>;
  if (state === "saved") return <span className="inline-flex items-center gap-1 text-xs text-zinc-400"><Check size={14} /> Gespeichert</span>;
  return <span className="inline-flex items-center gap-1 text-xs text-zinc-400"><LoaderCircle size={14} className="animate-spin" /> Speichert …</span>;
}

function Kbd({ children }: { children: React.ReactNode }) {
  return <kbd className="rounded border border-zinc-200 bg-white px-1 font-mono text-[10px] text-zinc-700">{children}</kbd>;
}

function Shortcuts() {
  const rows: [string, string][] = [
    ["Leertaste", "Abspielen / Pause"], ["S", "Am Abspielkopf teilen"], ["T", "Text hinzufügen"], ["Entf", "Auswahl entfernen"],
    ["← / →", "1 Bild zurück / vor"], ["⇧ + ← / →", "1 Sekunde"], ["⌘Z / ⇧⌘Z", "Rückgängig / Wiederholen"], ["⌘D", "Duplizieren"], ["Esc", "Auswahl aufheben"],
  ];
  return (
    <div className="grid gap-x-6 gap-y-1 rounded-2xl border border-zinc-200/80 bg-white p-3 text-xs sm:grid-cols-3">
      {rows.map(([k, v]) => <p key={k} className="flex justify-between gap-3"><Kbd>{k}</Kbd><span className="text-zinc-600">{v}</span></p>)}
    </div>
  );
}
