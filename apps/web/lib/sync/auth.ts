import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import type { MemberRole } from "@/lib/types";

export const sha256 = (v: string) => createHash("sha256").update(v).digest("hex");
export const randomToken = (bytes = 32) => randomBytes(bytes).toString("base64url");

/** Human-friendly pairing code without look-alike characters, e.g. "K7QM-4PXA". */
export function userCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const b = randomBytes(8);
  const s = [...b].map((x) => alphabet[x % alphabet.length]).join("");
  return `${s.slice(0, 4)}-${s.slice(4)}`;
}

export class SyncAuthError extends Error {}

/** Resolves the device token from `Authorization: Bearer ...` to user, org and role. */
export async function authenticateDevice(request: Request) {
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (token.length < 20) throw new SyncAuthError("Kein Geräte-Token.");
  const admin = createAdminClient();
  const { data: device } = await admin
    .from("sync_devices")
    .select("id, org_id, user_id, revoked_at")
    .eq("token_hash", sha256(token))
    .maybeSingle();
  if (!device || device.revoked_at) throw new SyncAuthError("Gerät ist nicht (mehr) verbunden.");
  const { data: membership } = await admin
    .from("memberships")
    .select("role")
    .eq("org_id", device.org_id)
    .eq("user_id", device.user_id)
    .maybeSingle();
  if (!membership || membership.role === "client") throw new SyncAuthError("Kein Zugriff mehr auf diese Agentur.");
  await admin.from("sync_devices").update({ last_seen_at: new Date().toISOString() }).eq("id", device.id);
  return { supabase: admin, orgId: device.org_id, userId: device.user_id, role: membership.role as MemberRole };
}

/** Mirrors private.can_access_client(): staff sees all org clients, freelancers only assigned ones. */
export async function accessibleClients(ctx: Awaited<ReturnType<typeof authenticateDevice>>) {
  const { data: clients } = await ctx.supabase.from("clients").select("id, name, status").eq("org_id", ctx.orgId).neq("status", "churned").order("name");
  if (ctx.role !== "freelancer") return clients ?? [];
  const { data: assigned } = await ctx.supabase.from("client_assignments").select("client_id").eq("user_id", ctx.userId);
  const ids = new Set((assigned ?? []).map((a) => a.client_id));
  return (clients ?? []).filter((c) => ids.has(c.id));
}

export function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "cache-control": "no-store" } });
}

export function errorResponse(e: unknown) {
  if (e instanceof SyncAuthError) return json({ error: e.message }, 401);
  const message =
    e instanceof Error ? e.message : typeof e === "object" && e && "message" in e ? String((e as { message: unknown }).message) : "Unbekannter Fehler";
  console.error("sync api:", message);
  return json({ error: message }, 500);
}
