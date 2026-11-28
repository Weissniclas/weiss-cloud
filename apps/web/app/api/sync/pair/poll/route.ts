import { createAdminClient } from "@/lib/supabase/admin";
import { errorResponse, json, randomToken, sha256 } from "@/lib/sync/auth";
import { supabaseEnv } from "@/lib/env";

export async function POST(request: Request) {
  try {
    const { pairingId, pollSecret } = (await request.json()) as { pairingId?: string; pollSecret?: string };
    if (!pairingId || !pollSecret) return json({ error: "Ungültige Anfrage." }, 400);
    const admin = createAdminClient();
    const { data: p } = await admin.from("sync_pairings").select("*").eq("id", pairingId).maybeSingle();
    if (!p || p.poll_secret_hash !== sha256(pollSecret)) return json({ error: "Unbekannte Kopplung." }, 404);
    if (p.status === "consumed") return json({ error: "Bereits abgeschlossen." }, 410);
    if (new Date(p.expires_at) < new Date()) {
      await admin.from("sync_pairings").update({ status: "expired" }).eq("id", p.id);
      return json({ status: "expired" }, 410);
    }
    if (p.status !== "approved" || !p.org_id || !p.user_id) return json({ status: "pending" });

    // Single use: flip to consumed first so a second poll can't mint another token.
    const { data: claimed } = await admin.from("sync_pairings").update({ status: "consumed" }).eq("id", p.id).eq("status", "approved").select("id");
    if (!claimed?.length) return json({ error: "Bereits abgeschlossen." }, 410);
    const token = randomToken();
    const { error } = await admin.from("sync_devices").insert({ org_id: p.org_id, user_id: p.user_id, name: p.device_name, token_hash: sha256(token) });
    if (error) throw error;
    const { url, key } = supabaseEnv();
    return json({ status: "approved", token, supabaseUrl: url, publishableKey: key });
  } catch (e) {
    return errorResponse(e);
  }
}
