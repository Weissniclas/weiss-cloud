"use server";

import { refresh } from "next/cache";
import { requireSession, requireStaff, type Session } from "@/lib/session";
import { logActivity } from "@/lib/activity";
import { fail, str, type ActionResult } from "@/lib/form";
import { berlinToUtcIso } from "@/lib/berlin-time";
import { nextFreeSlot, type Platform } from "@/lib/slots";
import { captionsEnabled, composeCaption, generateCaption } from "@/lib/ai/caption";

const PLATFORMS: Platform[] = ["instagram", "facebook", "tiktok", "linkedin", "youtube"];
const MAX_FRAMES = 6;

export type RegisterVideoInput = {
  clientId: string;
  storagePath: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  durationSec: number | null;
  framePaths: string[];
  note: string | null;
  /** Set when the video was dropped onto a specific calendar slot. */
  scheduledAt?: string | null;
};

export type PlanResult = ActionResult & { postId?: string; scheduledAt?: string | null; captioned?: boolean };

/** Called by the uploader after the file and its frames are in storage. */
export async function registerVideo(input: RegisterVideoInput): Promise<PlanResult> {
  const s = await requireSession();
  const prefix = `${s.orgId}/${input.clientId}/`;
  if (!input.storagePath.startsWith(prefix) || input.framePaths.some((p) => !p.startsWith(prefix))) {
    return { error: "Ungültiger Speicherpfad." };
  }
  const { data: asset, error } = await s.supabase
    .from("media_assets")
    .insert({
      org_id: s.orgId,
      client_id: input.clientId,
      storage_path: input.storagePath,
      file_name: input.fileName.slice(0, 200),
      mime_type: input.mimeType || "video/mp4",
      size_bytes: input.sizeBytes,
      width: input.width,
      height: input.height,
      duration_sec: input.durationSec,
      frame_paths: input.framePaths.slice(0, MAX_FRAMES),
      note: input.note?.slice(0, 2000) || null,
      created_by: s.userId,
    })
    .select("id")
    .single();
  if (error) return fail(error);
  const result = await planAsset(s, asset.id, input.scheduledAt ?? null);
  refresh();
  return result;
}

async function downloadFrames(s: Session, paths: string[]) {
  const frames: { data: string; mediaType: "image/jpeg" }[] = [];
  for (const p of paths.slice(0, MAX_FRAMES)) {
    const { data } = await s.supabase.storage.from("media").download(p);
    if (data) frames.push({ data: Buffer.from(await data.arrayBuffer()).toString("base64"), mediaType: "image/jpeg" });
  }
  return frames;
}

async function captionFor(s: Session, asset: { client_id: string; frame_paths: string[]; note: string | null; file_name: string; duration_sec: number | null }, platforms: Platform[]) {
  if (!captionsEnabled()) return null;
  const [{ data: client }, { data: kit }] = await Promise.all([
    s.supabase.from("clients").select("name, industry").eq("id", asset.client_id).single(),
    s.supabase.from("brand_kits").select("tone_of_voice, dos, donts, hashtag_sets, sample_captions").eq("client_id", asset.client_id).maybeSingle(),
  ]);
  const frames = await downloadFrames(s, asset.frame_paths);
  const { result, usage } = await generateCaption({
    clientName: client?.name ?? "Kunde",
    industry: client?.industry ?? null,
    platforms,
    brandKit: kit,
    note: asset.note,
    fileName: asset.file_name,
    durationSec: asset.duration_sec,
    frames,
  });
  await s.supabase.from("ai_usage").insert({
    org_id: s.orgId, client_id: asset.client_id, purpose: "video_caption", model: usage.model,
    input_tokens: usage.input, output_tokens: usage.output, created_by: s.userId,
  });
  return result;
}

/** Caption + next free slot -> post in "internal_review". */
async function planAsset(s: Session, assetId: string, fixedAt: string | null = null): Promise<PlanResult> {
  const { data: asset } = await s.supabase.from("media_assets").select("*").eq("id", assetId).single();
  if (!asset) return { error: "Video nicht gefunden." };
  await s.supabase.from("media_assets").update({ status: "processing", error: null }).eq("id", assetId);

  try {
    const [{ data: slots }, { data: taken }] = await Promise.all([
      s.supabase.from("posting_slots").select("weekday, time_of_day, platforms, active").eq("client_id", asset.client_id),
      s.supabase.from("posts").select("scheduled_at").eq("client_id", asset.client_id).not("scheduled_at", "is", null).neq("status", "failed"),
    ]);
    const auto = nextFreeSlot(slots ?? [], (taken ?? []).map((t) => t.scheduled_at!));
    const slot = fixedAt ? { at: fixedAt, platforms: auto?.platforms ?? (slots ?? []).find((x) => x.active)?.platforms ?? [] } : auto;
    const platforms = slot?.platforms.length ? slot.platforms : (["instagram"] as Platform[]);

    let caption = "";
    let firstComment: string | null = null;
    let title = asset.file_name.replace(/\.[^.]+$/, "");
    let captionError: string | null = null;
    try {
      const r = await captionFor(s, asset, platforms);
      if (r) {
        caption = composeCaption(r);
        firstComment = r.first_comment.trim() || null;
        title = r.hook.slice(0, 120);
      } else {
        captionError = "KI-Caption ist noch nicht aktiviert (ANTHROPIC_API_KEY fehlt).";
      }
    } catch (e) {
      captionError = e instanceof Error ? e.message : String(e);
    }

    const { data: post, error } = await s.supabase
      .from("posts")
      .insert({
        org_id: s.orgId,
        client_id: asset.client_id,
        title,
        caption,
        first_comment: firstComment,
        format: "reel",
        platforms,
        status: "internal_review",
        scheduled_at: slot?.at ?? null,
        created_by: s.userId,
      })
      .select("id")
      .single();
    if (error) throw error;

    await s.supabase.from("media_assets").update({ status: "planned", post_id: post.id, error: captionError }).eq("id", assetId);
    await logActivity(s, { client_id: asset.client_id, type: "video_planned", summary: `Video „${asset.file_name}“ eingeplant${slot ? "" : " (kein freier Slot)"}` });
    return { ok: true, postId: post.id, scheduledAt: slot?.at ?? null, captioned: !captionError, message: captionError ?? undefined };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    await s.supabase.from("media_assets").update({ status: "failed", error: message }).eq("id", assetId);
    return { error: message };
  }
}

/** Drag & drop in the planner: new time (UTC ISO) or null to unschedule. */
export async function movePost(postId: string, at: string | null): Promise<ActionResult> {
  const s = await requireSession();
  const { data: post } = await s.supabase.from("posts").select("status").eq("id", postId).single();
  if (!post) return { error: "Post nicht gefunden." };
  if (post.status === "published" || post.status === "publishing") return { error: "Bereits veröffentlichte Posts können nicht verschoben werden." };
  const status = at === null && post.status === "scheduled" ? "approved" : at !== null && post.status === "approved" ? "scheduled" : post.status;
  const { error } = await s.supabase.from("posts").update({ scheduled_at: at, status }).eq("id", postId);
  if (error) return fail(error);
  refresh();
  return { ok: true };
}

export async function retryAsset(fd: FormData) {
  const s = await requireSession();
  await planAsset(s, String(fd.get("id")));
  refresh();
}

export async function regenerateCaption(fd: FormData) {
  const s = await requireSession();
  const postId = String(fd.get("post_id"));
  const [{ data: post }, { data: asset }] = await Promise.all([
    s.supabase.from("posts").select("platforms").eq("id", postId).single(),
    s.supabase.from("media_assets").select("*").eq("post_id", postId).order("position").limit(1).maybeSingle(),
  ]);
  if (!post || !asset) return;
  try {
    const r = await captionFor(s, asset, post.platforms);
    if (r) {
      await s.supabase.from("posts").update({ caption: composeCaption(r), first_comment: r.first_comment.trim() || null, title: r.hook.slice(0, 120) }).eq("id", postId);
      await s.supabase.from("media_assets").update({ error: null }).eq("id", asset.id);
    }
  } catch (e) {
    await s.supabase.from("media_assets").update({ error: e instanceof Error ? e.message : String(e) }).eq("id", asset.id);
  }
  refresh();
}

export async function savePost(_p: ActionResult, fd: FormData): Promise<ActionResult> {
  const s = await requireSession();
  const id = String(fd.get("post_id"));
  const date = str(fd, "date");
  const time = str(fd, "time") ?? "18:00";
  const platforms = PLATFORMS.filter((p) => fd.get(`p_${p}`) === "on");
  if (platforms.length === 0) return { error: "Mindestens eine Plattform auswählen." };
  const { error } = await s.supabase
    .from("posts")
    .update({
      caption: String(fd.get("caption") ?? ""),
      first_comment: str(fd, "first_comment"),
      platforms,
      scheduled_at: date ? berlinToUtcIso(date, time) : null,
    })
    .eq("id", id);
  if (error) return fail(error);
  refresh();
  return { ok: true, message: "Gespeichert." };
}

export async function approvePost(fd: FormData) {
  const s = await requireSession();
  const id = String(fd.get("post_id"));
  const { data: post } = await s.supabase.from("posts").select("client_id, scheduled_at, caption, title").eq("id", id).single();
  if (!post) return;
  await s.supabase.from("posts").update({ status: post.scheduled_at ? "scheduled" : "approved" }).eq("id", id);
  await logActivity(s, { client_id: post.client_id, type: "post_approved", summary: `Freigegeben: ${post.title ?? "Post"}` });
  refresh();
}

export async function reopenPost(fd: FormData) {
  const s = await requireSession();
  await s.supabase.from("posts").update({ status: "internal_review" }).eq("id", String(fd.get("post_id")));
  refresh();
}

export async function markPublished(fd: FormData) {
  const s = await requireSession();
  const id = String(fd.get("post_id"));
  const { data: post } = await s.supabase.from("posts").update({ status: "published", published_at: new Date().toISOString() }).eq("id", id).select("client_id, title").single();
  if (post) await logActivity(s, { client_id: post.client_id, type: "post_published", summary: `Veröffentlicht: ${post.title ?? "Post"}` });
  refresh();
}

export async function deletePost(fd: FormData) {
  const s = await requireSession();
  const id = String(fd.get("post_id"));
  const { data: assets } = await s.supabase.from("media_assets").select("id, storage_path, frame_paths").eq("post_id", id);
  const paths = (assets ?? []).flatMap((a) => [a.storage_path, ...a.frame_paths]);
  if (paths.length) await s.supabase.storage.from("media").remove(paths);
  if (assets?.length) await s.supabase.from("media_assets").delete().in("id", assets.map((a) => a.id));
  await s.supabase.from("posts").delete().eq("id", id);
  refresh();
}

export async function deleteAsset(fd: FormData) {
  const s = await requireSession();
  const { data: a } = await s.supabase.from("media_assets").select("id, storage_path, frame_paths").eq("id", String(fd.get("id"))).single();
  if (!a) return;
  await s.supabase.storage.from("media").remove([a.storage_path, ...a.frame_paths]);
  await s.supabase.from("media_assets").delete().eq("id", a.id);
  refresh();
}

// --- Posting slots ------------------------------------------------------------

export async function addSlot(_p: ActionResult, fd: FormData): Promise<ActionResult> {
  const s = await requireStaff();
  const weekdays = [1, 2, 3, 4, 5, 6, 7].filter((d) => fd.get(`d_${d}`) === "on");
  const time = str(fd, "time");
  const platforms = PLATFORMS.filter((p) => fd.get(`p_${p}`) === "on");
  if (weekdays.length === 0 || !time) return { error: "Bitte Wochentag(e) und Uhrzeit wählen." };
  if (platforms.length === 0) return { error: "Mindestens eine Plattform auswählen." };
  const clientId = String(fd.get("client_id"));
  const { error } = await s.supabase.from("posting_slots").upsert(
    weekdays.map((weekday) => ({ org_id: s.orgId, client_id: clientId, weekday, time_of_day: time, platforms, active: true })),
    { onConflict: "client_id,weekday,time_of_day" },
  );
  if (error) return fail(error);
  const scheduled = await scheduleUnplanned(s, clientId);
  refresh();
  return { ok: true, message: scheduled ? `${scheduled} Video(s) ohne Termin wurden eingeplant.` : undefined };
}

/** Gives posts that are still waiting without a date the next free slots, oldest first. */
async function scheduleUnplanned(s: Session, clientId: string) {
  const [{ data: slots }, { data: posts }] = await Promise.all([
    s.supabase.from("posting_slots").select("weekday, time_of_day, platforms, active").eq("client_id", clientId),
    s.supabase.from("posts").select("id, scheduled_at, status, created_at").eq("client_id", clientId).neq("status", "failed"),
  ]);
  const taken = (posts ?? []).filter((p) => p.scheduled_at).map((p) => p.scheduled_at!);
  const waiting = (posts ?? [])
    .filter((p) => !p.scheduled_at && ["idea", "in_progress", "internal_review", "client_review", "approved"].includes(p.status))
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  let count = 0;
  for (const p of waiting) {
    const slot = nextFreeSlot(slots ?? [], taken);
    if (!slot) break;
    taken.push(slot.at);
    const { error } = await s.supabase.from("posts").update({ scheduled_at: slot.at, platforms: slot.platforms }).eq("id", p.id);
    if (!error) count++;
  }
  return count;
}

export async function deleteSlot(fd: FormData) {
  const s = await requireStaff();
  await s.supabase.from("posting_slots").delete().eq("id", String(fd.get("id")));
  refresh();
}
