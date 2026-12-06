"use server";

import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { requireSession } from "@/lib/session";
import { fail, str, type ActionResult } from "@/lib/form";
import { logActivity } from "@/lib/activity";
import { sanitizeTimeline, VIDEO_FORMATS, type Timeline, type VideoFormat } from "@/lib/video/timeline";
import type { StoredVideo } from "@/lib/upload-video";

const isFormat = (v: unknown): v is VideoFormat => VIDEO_FORMATS.includes(v as VideoFormat);

export async function createEdit(_p: ActionResult, fd: FormData): Promise<ActionResult> {
  const s = await requireSession();
  const clientId = str(fd, "client_id");
  if (!clientId) return { error: "Bitte einen Kunden wählen." };
  const format = str(fd, "format");
  const { data, error } = await s.supabase
    .from("video_edits")
    .insert({
      org_id: s.orgId,
      client_id: clientId,
      title: (str(fd, "title") ?? "Neuer Schnitt").slice(0, 200),
      format: isFormat(format) ? format : "9:16",
      created_by: s.userId,
    })
    .select("id")
    .single();
  if (error) return fail(error);
  redirect(`/video/${data.id}`);
}

export async function saveEdit(id: string, input: { title: string; format: VideoFormat; timeline: Timeline }): Promise<ActionResult> {
  const s = await requireSession();
  const title = input.title.trim().slice(0, 200) || "Neuer Schnitt";
  if (!isFormat(input.format)) return { error: "Unbekanntes Format." };
  const { data, error } = await s.supabase
    .from("video_edits")
    .update({ title, format: input.format, timeline: sanitizeTimeline(input.timeline) })
    .eq("id", id)
    .select("id");
  if (error) return fail(error);
  if (!data?.length) return { error: "Schnitt nicht gefunden oder keine Rechte." };
  return { ok: true };
}

export async function duplicateEdit(fd: FormData) {
  const s = await requireSession();
  const { data: src } = await s.supabase.from("video_edits").select("*").eq("id", String(fd.get("id"))).single();
  if (!src) return;
  const { data } = await s.supabase
    .from("video_edits")
    .insert({ org_id: src.org_id, client_id: src.client_id, title: `${src.title} (Kopie)`.slice(0, 200), format: src.format, timeline: src.timeline, created_by: s.userId })
    .select("id")
    .single();
  if (data) redirect(`/video/${data.id}`);
}

export async function deleteEdit(fd: FormData) {
  const s = await requireSession();
  await s.supabase.from("video_edits").delete().eq("id", String(fd.get("id")));
  if (fd.get("back")) redirect("/video");
  refresh();
}

/** Raw footage for the studio: stored like other media, but never planned as a post. */
export async function registerRawFootage(clientId: string, v: StoredVideo): Promise<ActionResult & { assetId?: string }> {
  const s = await requireSession();
  const prefix = `${s.orgId}/${clientId}/`;
  if (!v.storagePath.startsWith(prefix) || v.framePaths.some((p) => !p.startsWith(prefix))) return { error: "Ungültiger Speicherpfad." };
  const { data, error } = await s.supabase
    .from("media_assets")
    .insert({
      org_id: s.orgId,
      client_id: clientId,
      kind: "raw",
      storage_path: v.storagePath,
      file_name: v.fileName.slice(0, 200),
      mime_type: v.mimeType || "video/mp4",
      size_bytes: v.sizeBytes,
      width: v.width,
      height: v.height,
      duration_sec: v.durationSec,
      frame_paths: v.framePaths.slice(0, 6),
      created_by: s.userId,
    })
    .select("id")
    .single();
  if (error) return fail(error);
  return { ok: true, assetId: data.id };
}

export async function deleteRawFootage(assetId: string): Promise<ActionResult> {
  const s = await requireSession();
  const { data: a } = await s.supabase.from("media_assets").select("id, kind, storage_path, frame_paths").eq("id", assetId).single();
  if (!a) return { error: "Datei nicht gefunden." };
  if (a.kind !== "raw") return { error: "Nur Rohmaterial kann hier gelöscht werden. Geplante Videos löschst du im Planer." };
  await s.supabase.storage.from("media").remove([a.storage_path, ...a.frame_paths]);
  const { error } = await s.supabase.from("media_assets").delete().eq("id", a.id);
  return error ? fail(error) : { ok: true };
}

/** Called after the rendered video went through the normal upload/plan pipeline. */
export async function markExported(id: string, postId: string | null): Promise<ActionResult> {
  const s = await requireSession();
  const { data, error } = await s.supabase
    .from("video_edits")
    .update({ exported_at: new Date().toISOString(), post_id: postId })
    .eq("id", id)
    .select("client_id, title")
    .single();
  if (error) return fail(error);
  await logActivity(s, { client_id: data.client_id, type: "video_edit_exported", summary: `Schnitt „${data.title}“ exportiert und eingeplant` });
  return { ok: true };
}
