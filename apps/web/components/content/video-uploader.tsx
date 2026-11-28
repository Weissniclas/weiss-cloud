"use client";

import { useRef, useState } from "react";
import { CircleCheck, CircleX, Film, LoaderCircle, Sparkles, CloudUpload } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { registerVideo } from "@/app/(app)/content/actions";
import { Textarea } from "@/components/ui";
import { fitForUpload, MAX_UPLOAD_BYTES } from "@/lib/video-compress";

const FRAME_COUNT = 5;

type Item = { name: string; state: "frames" | "compress" | "upload" | "ai" | "done" | "error"; message?: string; progress?: number };

async function extractFrames(file: File) {
  const url = URL.createObjectURL(file);
  try {
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    video.src = url;
    await new Promise<void>((resolve, reject) => {
      video.onloadeddata = () => resolve();
      video.onerror = () => reject(new Error("Das Video kann im Browser nicht gelesen werden (Format?)."));
    });
    const { duration, videoWidth: w, videoHeight: h } = video;
    const scale = Math.min(1, 768 / Math.max(w, h));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    const ctx = canvas.getContext("2d")!;
    const frames: Blob[] = [];
    for (let i = 0; i < FRAME_COUNT; i++) {
      video.currentTime = Math.min(duration - 0.1, (duration * (i + 0.5)) / FRAME_COUNT);
      await new Promise((r) => (video.onseeked = r));
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.8));
      if (blob) frames.push(blob);
    }
    return { frames, duration: Number.isFinite(duration) ? duration : null, width: w || null, height: h || null };
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function VideoUploader({ orgId, clientId }: { orgId: string; clientId: string }) {
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const noteRef = useRef<HTMLTextAreaElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const update = (i: number, patch: Partial<Item>) => setItems((all) => all.map((it, j) => (j === i ? { ...it, ...patch } : it)));

  async function handle(files: FileList | File[]) {
    const list = [...files].filter((f) => f.type.startsWith("video/") || /\.(mp4|mov|m4v|webm)$/i.test(f.name));
    if (list.length === 0) return;
    const offset = items.length;
    setItems((all) => [...all, ...list.map((f) => ({ name: f.name, state: "frames" as const }))]);
    setBusy(true);
    const supabase = createClient();
    const note = noteRef.current?.value.trim() || null;

    for (const [k, file] of list.entries()) {
      const i = offset + k;
      try {
        const meta = await extractFrames(file);
        let uploadFile = file;
        if (file.size > MAX_UPLOAD_BYTES) {
          update(i, { state: "compress", progress: 0 });
          const fitted = await fitForUpload(file, (p) => update(i, { progress: p }));
          uploadFile = fitted.file;
        }
        update(i, { state: "upload" });
        const id = crypto.randomUUID();
        const ext = (uploadFile.name.split(".").pop() || "mp4").toLowerCase().replace(/[^a-z0-9]/g, "");
        const base = `${orgId}/${clientId}`;
        const videoPath = `${base}/videos/${id}.${ext}`;
        const { error: upErr } = await supabase.storage.from("media").upload(videoPath, uploadFile, { contentType: uploadFile.type || "video/mp4" });
        if (upErr) throw new Error(upErr.message);
        const framePaths: string[] = [];
        for (const [n, blob] of meta.frames.entries()) {
          const p = `${base}/frames/${id}-${n}.jpg`;
          const { error } = await supabase.storage.from("media").upload(p, blob, { contentType: "image/jpeg" });
          if (!error) framePaths.push(p);
        }
        update(i, { state: "ai" });
        const res = await registerVideo({
          clientId, storagePath: videoPath, fileName: file.name, mimeType: uploadFile.type, sizeBytes: uploadFile.size,
          width: meta.width, height: meta.height, durationSec: meta.duration, framePaths, note,
        });
        if (res.error) throw new Error(res.error);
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
