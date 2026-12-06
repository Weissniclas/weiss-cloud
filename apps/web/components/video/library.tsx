"use client";

import { useRef, useState } from "react";
import { CloudUpload, Film, LoaderCircle, Plus, Trash2 } from "lucide-react";
import { cx } from "@/components/ui";
import { isVideoFile, storeVideo, STAGE_TEXT, type UploadStage } from "@/lib/upload-video";
import { formatTime } from "@/lib/video/timeline";
import { deleteRawFootage, registerRawFootage } from "@/app/(app)/video/actions";
import type { StudioAsset } from "./types";

type Upload = { key: string; name: string; stage: UploadStage; progress?: number; error?: string };

export function Library({
  orgId, clientId, assets, usedIds, durations, onAdd, onUploaded, onRemoved,
}: {
  orgId: string;
  clientId: string;
  assets: StudioAsset[];
  usedIds: Set<string>;
  durations: Map<string, number>;
  onAdd: (a: StudioAsset) => void;
  onUploaded: (a: StudioAsset) => void;
  onRemoved: (id: string) => void;
}) {
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [drag, setDrag] = useState(false);
  const [tab, setTab] = useState<"raw" | "all">("raw");
  const inputRef = useRef<HTMLInputElement>(null);

  const patch = (key: string, p: Partial<Upload>) => setUploads((all) => all.map((u) => (u.key === key ? { ...u, ...p } : u)));

  async function handle(files: FileList | File[]) {
    const list = [...files].filter(isVideoFile);
    for (const file of list) {
      const key = crypto.randomUUID();
      setUploads((all) => [...all, { key, name: file.name, stage: "frames" }]);
      try {
        const stored = await storeVideo(file, { orgId, clientId, folder: "raw", onStage: (stage, progress) => patch(key, { stage, progress }) });
        const res = await registerRawFootage(clientId, stored);
        if (res.error || !res.assetId) throw new Error(res.error ?? "Speichern fehlgeschlagen.");
        onUploaded({
          id: res.assetId, kind: "raw", name: stored.fileName, storagePath: stored.storagePath,
          url: URL.createObjectURL(file), // the local file plays instantly; the server copy is used for export
          thumbUrl: null, duration: stored.durationSec, width: stored.width, height: stored.height, createdAt: new Date().toISOString(),
        });
        setUploads((all) => all.filter((u) => u.key !== key));
      } catch (e) {
        patch(key, { error: e instanceof Error ? e.message : String(e) });
      }
    }
    if (inputRef.current) inputRef.current.value = "";
  }

  async function remove(a: StudioAsset) {
    if (!confirm(`„${a.name}“ endgültig löschen? Andere Schnitte, die das Video nutzen, verlieren den Clip.`)) return;
    const res = await deleteRawFootage(a.id);
    if (res.error) alert(res.error);
    else onRemoved(a.id);
  }

  const shown = tab === "raw" ? assets.filter((a) => a.kind === "raw") : assets;

  return (
    <div className="flex min-h-0 flex-col gap-3">
      <label
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); handle(e.dataTransfer.files); }}
        className={cx(
          "flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl border-2 border-dashed px-3 py-4 text-center transition",
          drag ? "border-brand-400 bg-brand-50" : "border-zinc-200 bg-zinc-50/50 hover:border-brand-300 hover:bg-brand-50/40",
        )}
      >
        <CloudUpload size={18} className="text-brand-600" />
        <span className="text-xs font-medium text-zinc-800">Rohmaterial hochladen</span>
        <span className="text-[11px] leading-tight text-zinc-500">Ablegen oder klicken · wird nicht automatisch eingeplant</span>
        <input ref={inputRef} type="file" accept="video/*" multiple className="hidden" onChange={(e) => e.target.files && handle(e.target.files)} />
      </label>

      {uploads.map((u) => (
        <div key={u.key} className="rounded-xl border border-zinc-200/80 bg-white px-3 py-2 text-xs">
          <p className="flex items-center gap-1.5 truncate font-medium">
            {!u.error && <LoaderCircle size={12} className="shrink-0 animate-spin text-brand-500" />}
            <span className="truncate">{u.name}</span>
          </p>
          <p className={u.error ? "text-pop-pink" : "text-zinc-500"}>
            {u.error ?? (u.stage === "compress" ? `${STAGE_TEXT.compress} ${Math.round((u.progress ?? 0) * 100)} %` : u.stage === "ai" ? "Wird gespeichert …" : STAGE_TEXT[u.stage])}
          </p>
        </div>
      ))}

      <div className="inline-flex gap-1 self-start rounded-lg bg-zinc-100/80 p-0.5 text-xs">
        {(["raw", "all"] as const).map((t) => (
          <button key={t} type="button" onClick={() => setTab(t)} className={cx("rounded-md px-2.5 py-1 font-medium transition", tab === t ? "bg-white text-brand-700 shadow-xs" : "text-zinc-500 hover:text-zinc-900")}>
            {t === "raw" ? "Rohmaterial" : "Alle Videos"}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="rounded-xl bg-zinc-50 px-3 py-4 text-center text-xs text-zinc-500">
          {tab === "raw" ? "Noch kein Rohmaterial für diesen Kunden." : "Noch keine Videos für diesen Kunden."}
        </p>
      ) : (
        <ul className="grid min-h-0 grid-cols-2 gap-2 overflow-y-auto pr-0.5 lg:max-h-[52vh]">
          {shown.map((a) => {
            const dur = durations.get(a.id) ?? a.duration;
            return (
              <li key={a.id} className="group relative">
                <button
                  type="button"
                  onClick={() => onAdd(a)}
                  title={`${a.name} an die Timeline anhängen`}
                  className="relative block aspect-[4/5] w-full overflow-hidden rounded-xl bg-zinc-900 ring-1 ring-zinc-200 transition hover:ring-2 hover:ring-brand-400"
                >
                  {a.thumbUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={a.thumbUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <span className="flex h-full items-center justify-center text-zinc-500"><Film size={20} /></span>
                  )}
                  <span className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition group-hover:opacity-100">
                    <Plus size={22} className="text-white" />
                  </span>
                  {dur != null && <span className="absolute bottom-1 right-1 rounded bg-black/70 px-1 text-[10px] tabular-nums text-white">{formatTime(dur, false)}</span>}
                  {usedIds.has(a.id) && <span className="absolute left-1 top-1 rounded bg-brand-500 px-1 text-[9px] font-medium text-white">in Timeline</span>}
                </button>
                <p className="mt-1 truncate text-[11px] text-zinc-600">{a.name}</p>
                {a.kind === "raw" && !usedIds.has(a.id) && (
                  <button type="button" onClick={() => remove(a)} title="Löschen" className="absolute right-1 top-1 rounded-md bg-white/90 p-1 text-zinc-500 opacity-0 shadow-xs transition hover:text-red-600 group-hover:opacity-100">
                    <Trash2 size={12} />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
