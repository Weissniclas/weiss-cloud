"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CalendarCheck, CircleCheck, CircleX, Download, LoaderCircle, Send, X } from "lucide-react";
import { Button, Textarea } from "@/components/ui";
import { createClient } from "@/lib/supabase/client";
import { uploadVideo, STAGE_TEXT, type UploadStage } from "@/lib/upload-video";
import { renderTimeline, type RenderStage } from "@/lib/video/render";
import { FORMAT_SIZE, formatTime, totalDuration } from "@/lib/video/timeline";
import { markExported } from "@/app/(app)/video/actions";
import type { StudioAsset, StudioEdit } from "./types";

type State =
  | { step: "idle" }
  | { step: "render"; stage: RenderStage; progress: number }
  | { step: "upload"; stage: UploadStage; progress?: number }
  | { step: "done"; file: File; url: string; planned: { at: string | null; message?: string } | null }
  | { step: "error"; message: string };

const RENDER_TEXT: Record<RenderStage, string> = {
  load: "Videos werden geladen …",
  audio: "Ton wird gemischt …",
  video: "Video wird gerendert …",
  finish: "Datei wird fertiggestellt …",
};

const when = (iso: string) =>
  new Date(iso).toLocaleString("de-DE", { timeZone: "Europe/Berlin", weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export function ExportDialog({
  orgId, edit, assets, onClose, onExported,
}: {
  orgId: string;
  edit: Pick<StudioEdit, "id" | "clientId" | "title" | "format" | "timeline">;
  assets: Map<string, StudioAsset>;
  onClose: () => void;
  onExported: () => void;
}) {
  const [state, setState] = useState<State>({ step: "idle" });
  const [note, setNote] = useState("");
  const abort = useRef<AbortController | null>(null);
  const cache = useRef(new Map<string, Blob>());
  const busy = state.step === "render" || state.step === "upload";
  const total = totalDuration(edit.timeline);
  const size = FORMAT_SIZE[edit.format];
  const doneUrl = state.step === "done" ? state.url : null;

  useEffect(() => () => { if (doneUrl) URL.revokeObjectURL(doneUrl); }, [doneUrl]);

  async function loadSource(assetId: string) {
    const hit = cache.current.get(assetId);
    if (hit) return hit;
    const a = assets.get(assetId);
    if (!a) throw new Error("Ein Video der Timeline wurde gelöscht. Bitte den Clip entfernen.");
    const { data, error } = await createClient().storage.from("media").download(a.storagePath);
    if (error || !data) throw new Error(`„${a.name}“ konnte nicht geladen werden: ${error?.message ?? "unbekannter Fehler"}`);
    cache.current.set(assetId, data);
    return data;
  }

  async function run(plan: boolean) {
    abort.current = new AbortController();
    try {
      setState({ step: "render", stage: "load", progress: 0 });
      const file = await renderTimeline({
        timeline: edit.timeline, format: edit.format, fileName: edit.title, loadSource, signal: abort.current.signal,
        onProgress: (stage, progress) => setState({ step: "render", stage, progress }),
      });
      let planned: { at: string | null; message?: string } | null = null;
      if (plan) {
        setState({ step: "upload", stage: "frames" });
        const res = await uploadVideo(file, {
          orgId, clientId: edit.clientId, note: note.trim() || edit.title,
          onStage: (stage, progress) => setState({ step: "upload", stage, progress }),
        });
        await markExported(edit.id, res.postId ?? null);
        planned = { at: res.scheduledAt ?? null, message: res.message };
        onExported();
      }
      setState({ step: "done", file, url: URL.createObjectURL(file), planned });
    } catch (e) {
      setState({ step: "error", message: e instanceof Error ? e.message : String(e) });
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/40 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Video exportieren">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-zinc-950">Exportieren</h2>
            <p className="text-sm text-zinc-500">{edit.format} · {size.width}×{size.height} · {formatTime(total)} Min.</p>
          </div>
          {!busy && <button type="button" onClick={onClose} className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700" aria-label="Schließen"><X size={18} /></button>}
        </div>

        {state.step === "idle" && (
          <div className="space-y-4">
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="Optional: Worum geht's im Video? (hilft der KI bei der Caption)" />
            <div className="grid gap-2">
              <Button onClick={() => run(true)}><Send size={16} /> Rendern & im Planer einplanen</Button>
              <Button variant="secondary" onClick={() => run(false)}><Download size={16} /> Nur rendern & herunterladen</Button>
            </div>
            <p className="text-xs text-zinc-500">Gerendert wird hier im Browser. Lass den Tab offen, bis es fertig ist. Bei kurzen Reels dauert das meist unter einer Minute.</p>
          </div>
        )}

        {state.step === "render" && (
          <Progress text={RENDER_TEXT[state.stage]} value={state.stage === "video" ? state.progress : null}>
            <Button variant="ghost" onClick={() => abort.current?.abort()}>Abbrechen</Button>
          </Progress>
        )}

        {state.step === "upload" && (
          <Progress
            text={state.stage === "ai" ? "KI schreibt die Caption und sucht den nächsten Slot …" : STAGE_TEXT[state.stage]}
            value={state.stage === "compress" ? state.progress ?? 0 : null}
          />
        )}

        {state.step === "done" && (
          <div className="space-y-4">
            <p className="flex items-start gap-2 text-sm text-zinc-800">
              <CircleCheck size={18} className="mt-0.5 shrink-0 text-lime-600" />
              <span>
                {state.planned
                  ? <>Fertig und eingeplant: <strong>{state.planned.at ? when(state.planned.at) : "ohne Termin (keine freien Posting-Slots)"}</strong>{state.planned.message ? ` · ${state.planned.message}` : ""}</>
                  : <>Fertig gerendert ({(state.file.size / 1024 / 1024).toFixed(1)} MB).</>}
              </span>
            </p>
            <video src={state.url} controls playsInline className="max-h-72 w-full rounded-xl bg-black" />
            <div className="grid gap-2 sm:grid-cols-2">
              <a href={state.url} download={state.file.name} className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-sm font-medium text-ink-800 shadow-xs hover:border-brand-300"><Download size={16} /> Herunterladen</a>
              {state.planned
                ? <Link href="/content" className="inline-flex items-center justify-center gap-2 rounded-xl bg-ink-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-ink-800"><CalendarCheck size={16} /> Zum Planer</Link>
                : <Button onClick={onClose}>Schließen</Button>}
            </div>
          </div>
        )}

        {state.step === "error" && (
          <div className="space-y-4">
            <p className="flex items-start gap-2 text-sm text-pop-pink"><CircleX size={18} className="mt-0.5 shrink-0" /> {state.message}</p>
            <div className="flex gap-2">
              <Button onClick={() => setState({ step: "idle" })}>Nochmal versuchen</Button>
              <Button variant="ghost" onClick={onClose}>Schließen</Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function Progress({ text, value, children }: { text: string; value: number | null; children?: React.ReactNode }) {
  return (
    <div className="space-y-3">
      <p className="flex items-center gap-2 text-sm text-zinc-700"><LoaderCircle size={16} className="animate-spin text-brand-500" /> {text}</p>
      <div className="h-2 overflow-hidden rounded-full bg-zinc-100">
        {value == null
          ? <div className="h-full w-1/3 animate-pulse rounded-full bg-brand-300" />
          : <div className="h-full rounded-full bg-brand-500 transition-[width]" style={{ width: `${Math.round(value * 100)}%` }} />}
      </div>
      {value != null && <p className="text-right text-xs tabular-nums text-zinc-500">{Math.round(value * 100)} %</p>}
      {children}
    </div>
  );
}
