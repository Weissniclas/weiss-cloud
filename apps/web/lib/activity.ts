import "server-only";
import type { Session } from "./session";

export async function logActivity(
  s: Pick<Session, "supabase" | "orgId">,
  entry: { client_id?: string | null; deal_id?: string | null; type: string; summary: string },
) {
  // Best effort: the timeline must never block the actual change.
  await s.supabase.from("activities").insert({ org_id: s.orgId, ...entry });
}
