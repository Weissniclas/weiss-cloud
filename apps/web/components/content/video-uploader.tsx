"use client";

import { useRef, useState } from "react";
import { CircleCheck, CircleX, Film, LoaderCircle, Sparkles, CloudUpload } from "lucide-react";
import { Textarea } from "@/components/ui";
import { isVideoFile, uploadVideo } from "@/lib/upload-video";

type Item = { name: string; state: "frames" | "compress" | "upload" | "ai" | "done" | "error"; message?: string; progress?: number };

export function VideoUploader({ orgId, clientId }: { orgId: string; clientId: string }) {
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const noteRef = useRef<HTMLTextAreaElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const update = (i: number, patch: Partial<Item>) => setItems((all) => all.map((it, j) => (j === i ? { ...it, ...patch } : it)));

  async function handle(files: FileList | File[]) {
    const list = [...files].filter(isVideoFile);
    if (list.length === 0) return;
    const offset = items.length;
    setItems((all) => [...all, ...list.map((f) => ({ name: f.name, state: "frames" as const }))]);
    setBusy(true);
    const note = noteRef.current?.value.trim() || null;

    for (const [k, file] of list.entries()) {
      const i = offset + k;
      try {
        const res = await uploadVideo(file, {
          orgId, clientId, note,
          onStage: (stage, progress) => update(i, { state: stage, progress }),
        });
        const when = res.scheduledAt
          ? new Date(res.scheduledAt).toLocaleString("de-DE", { timeZone: "Europe/Berlin", weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })
          : "ohne Termin (keine Posting-Slots)";
        update(i, { state: "done", message: `Eingeplant: ${when}${res.message ? ` · ${res.message}` : ""}` });
      } catch (e) {
        update(i, { state: "error", message: e instanceof Error ? e.message : String(e) });
      }
    }
    setBusy(false);
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <div className="space-y-3">
      <label
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); if (!busy) handle(e.dataTransfer.files); }}
        className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-6 py-8 text-center transition ${
          drag ? "border-brand-400 bg-brand-50" : "border-zinc-200 bg-zinc-50/50 hover:border-brand-300 hover:bg-brand-50/40"
        } ${busy ? "pointer-events-none opacity-70" : ""}`}
      >
        <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-brand-600 shadow-xs ring-1 ring-brand-100"><CloudUpload size={20} /></span>
        <span className="text-sm font-medium text-zinc-800">Fertige Videos hier ablegen</span>
        <span className="text-xs text-zinc-500">oder klicken zum Auswählen · MP4/MOV · große Videos werden automatisch verkleinert</span>
        <input ref={inputRef} type="file" accept="video/*" multiple className="hidden" onChange={(e) => e.target.files && handle(e.target.files)} />
      </label>
      <Textarea ref={noteRef} rows={2} placeholder="Optional: Worum geht's in den Videos? (hilft der KI bei der Caption)" />
      {items.length > 0 && (
        <ul className="space-y-2 text-sm">
          {items.map((it, i) => (
            <li key={i} className="flex items-start gap-3 rounded-xl border border-zinc-200/80 bg-white px-3 py-2.5">
              <span className="mt-0.5">
                {it.state === "done" ? <CircleCheck size={18} className="text-lime-600" /> : it.state === "error" ? <CircleX size={18} className="text-pop-pink" /> : <LoaderCircle size={18} className="animate-spin text-brand-500" />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 truncate font-medium"><Film size={14} className="shrink-0 text-zinc-400" />{it.name}</p>
                <p className={`text-xs ${it.state === "error" ? "text-pop-pink" : "text-zinc-500"}`}>
                  {it.state === "frames" && "Standbilder werden erstellt …"}
                  {it.state === "compress" && `Wird für den Upload verkleinert … ${Math.round((it.progress ?? 0) * 100)} %`}
                  {it.state === "upload" && "Wird hochgeladen …"}
                  {it.state === "ai" && <span className="inline-flex items-center gap-1"><Sparkles size={12} className="text-brand-500" /> KI schreibt die Caption und sucht den nächsten Slot …</span>}
                  {(it.state === "done" || it.state === "error") && it.message}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
