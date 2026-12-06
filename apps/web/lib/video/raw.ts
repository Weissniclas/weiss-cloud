import "server-only";
import { fail, type ActionResult } from "@/lib/form";
import type { PlanContext } from "@/lib/content/plan";

/** A video already uploaded to the client's storage folder (by the browser or the Mac sync). */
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

/** Raw footage for the video studio: stored like other media, but never planned as a post. */
export async function registerRaw(s: PlanContext, clientId: string, v: StoredVideo): Promise<ActionResult & { assetId?: string }> {
  const prefix = `${s.orgId}/${clientId}/`;
  if (typeof v.storagePath !== "string" || !v.storagePath.startsWith(prefix) || !Array.isArray(v.framePaths) || v.framePaths.some((p) => typeof p !== "string" || !p.startsWith(prefix))) {
    return { error: "Ungültiger Speicherpfad." };
  }
  const { data, error } = await s.supabase
    .from("media_assets")
    .insert({
      org_id: s.orgId,
      client_id: clientId,
      kind: "raw",
      storage_path: v.storagePath,
      file_name: String(v.fileName ?? "Rohmaterial").slice(0, 200),
      mime_type: v.mimeType || "video/mp4",
      size_bytes: Number(v.sizeBytes) || 0,
      width: v.width ?? null,
      height: v.height ?? null,
      duration_sec: v.durationSec ?? null,
      frame_paths: v.framePaths.slice(0, 6),
      created_by: s.userId,
    })
    .select("id")
    .single();
  if (error) return fail(error);
  return { ok: true, assetId: data.id };
}
