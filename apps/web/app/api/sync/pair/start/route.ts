import { createAdminClient } from "@/lib/supabase/admin";
import { errorResponse, json, randomToken, sha256, userCode } from "@/lib/sync/auth";
import { appOrigin } from "@/lib/origin";

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as { deviceName?: string };
    const pollSecret = randomToken();
    const code = userCode();
    const { data, error } = await createAdminClient()
      .from("sync_pairings")
      .insert({ user_code: code, poll_secret_hash: sha256(pollSecret), device_name: (body.deviceName ?? "Mac").slice(0, 60) })
      .select("id")
      .single();
    if (error) throw error;
    const origin = await appOrigin();
    return json({ pairingId: data.id, userCode: code, pollSecret, verifyUrl: `${origin}/verbinden?code=${encodeURIComponent(code)}` });
  } catch (e) {
    return errorResponse(e);
  }
}
