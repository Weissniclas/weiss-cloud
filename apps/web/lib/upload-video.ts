// Browser-only upload pipeline shared by the client inbox and the planner.
import { createClient } from "@/lib/supabase/client";
import { registerVideo, type PlanResult } from "@/app/(app)/content/actions";
import { fitForUpload, MAX_UPLOAD_BYTES } from "@/lib/video-compress";

const FRAME_COUNT = 5;

export type UploadStage = "frames" | "compress" | "upload" | "ai";

export const isVideoFile = (f: File) => f.type.startsWith("video/") || /\.(mp4|mov|m4v|webm)$/i.test(f.name);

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

export type StoredVideo = {
  storagePath: string;
  framePaths: string[];
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  durationSec: number | null;
};

/** Frames + (if needed) compression + upload into the client's folder. Does not register anything in the database. */
export async function storeVideo(
  file: File,
  opts: { orgId: string; clientId: string; folder?: "videos" | "raw"; onStage?: (s: UploadStage, progress?: number) => void },
): Promise<StoredVideo> {
  const { orgId, clientId, folder = "videos", onStage } = opts;
  onStage?.("frames");
  const meta = await extractFrames(file);
  let uploadFile = file;
  if (file.size > MAX_UPLOAD_BYTES) {
    onStage?.("compress", 0);
    uploadFile = (await fitForUpload(file, (p) => onStage?.("compress", p))).file;
  }
  onStage?.("upload");
  const supabase = createClient();
  const id = crypto.randomUUID();
  const ext = (uploadFile.name.split(".").pop() || "mp4").toLowerCase().replace(/[^a-z0-9]/g, "");
  const base = `${orgId}/${clientId}`;
  const videoPath = `${base}/${folder}/${id}.${ext}`;
  const { error: upErr } = await supabase.storage.from("media").upload(videoPath, uploadFile, { contentType: uploadFile.type || "video/mp4" });
  if (upErr) throw new Error(upErr.message);
  const framePaths: string[] = [];
  for (const [n, blob] of meta.frames.entries()) {
    const p = `${base}/frames/${id}-${n}.jpg`;
    const { error } = await supabase.storage.from("media").upload(p, blob, { contentType: "image/jpeg" });
    if (!error) framePaths.push(p);
  }
  return {
    storagePath: videoPath, framePaths, fileName: file.name, mimeType: uploadFile.type || "video/mp4", sizeBytes: uploadFile.size,
    width: meta.width, height: meta.height, durationSec: meta.duration,
  };
}

export async function uploadVideo(
  file: File,
  opts: { orgId: string; clientId: string; note: string | null; scheduledAt?: string | null; onStage?: (s: UploadStage, progress?: number) => void },
): Promise<PlanResult> {
  const { orgId, clientId, note, scheduledAt, onStage } = opts;
  const stored = await storeVideo(file, { orgId, clientId, onStage });
  onStage?.("ai");
  const res = await registerVideo({ clientId, ...stored, note, scheduledAt: scheduledAt ?? null });
  if (res.error) throw new Error(res.error);
  return res;
}

export const STAGE_TEXT: Record<UploadStage, string> = {
  frames: "Standbilder werden erstellt …",
  compress: "Wird für den Upload verkleinert …",
  upload: "Wird hochgeladen …",
  ai: "KI schreibt die Caption …",
};
