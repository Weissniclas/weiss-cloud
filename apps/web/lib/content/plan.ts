import "server-only";
import { logActivity } from "@/lib/activity";
import { captionsEnabled, composeCaption, generateCaption } from "@/lib/ai/caption";
import { nextFreeSlot, type Platform } from "@/lib/slots";
import type { ActionResult } from "@/lib/form";
import type { Session } from "@/lib/session";

/** What planning needs: a Supabase client scoped to the acting user (RLS) or the service role after auth checks. */
export type PlanContext = Pick<Session, "supabase" | "orgId" | "userId">;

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

export async function registerAndPlan(s: PlanContext, input: RegisterVideoInput): Promise<PlanResult> {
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
  if (error) return { error: error.message };
  return planAsset(s, asset.id, input.scheduledAt ?? null);
}

async function downloadFrames(s: PlanContext, paths: string[]) {
  const frames: { data: string; mediaType: "image/jpeg" }[] = [];
  for (const p of paths.slice(0, MAX_FRAMES)) {
    const { data } = await s.supabase.storage.from("media").download(p);
    if (data) frames.push({ data: Buffer.from(await data.arrayBuffer()).toString("base64"), mediaType: "image/jpeg" });
  }
  return frames;
}

export async function captionFor(s: PlanContext, asset: { client_id: string; frame_paths: string[]; note: string | null; file_name: string; duration_sec: number | null }, platforms: Platform[]) {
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
export async function planAsset(s: PlanContext, assetId: string, fixedAt: string | null = null): Promise<PlanResult> {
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

