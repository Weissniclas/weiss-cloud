"use server";

import { requireSession } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";
import type { ActionResult } from "@/lib/form";

export async function approvePairing(_p: ActionResult, fd: FormData): Promise<ActionResult> {
  const s = await requireSession();
  const code = String(fd.get("code") ?? "").trim().toUpperCase();
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("sync_pairings")
    .update({ status: "approved", org_id: s.orgId, user_id: s.userId })
    .eq("user_code", code)
    .eq("status", "pending")
    .gt("expires_at", new Date().toISOString())
    .select("id");
  if (error) return { error: error.message };
  if (!data?.length) return { error: "Der Code ist ungültig oder abgelaufen. Starte die Verbindung auf dem Mac neu." };
  return { ok: true, message: "Verbunden! Dein Mac lädt ab jetzt neue Videos aus dem Ordner „Weiss Cloud“ hoch." };
}
