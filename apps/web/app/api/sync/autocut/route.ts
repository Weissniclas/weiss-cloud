import { accessibleClients, authenticateDevice, errorResponse, json } from "@/lib/sync/auth";
import { captionsEnabled } from "@/lib/ai/caption";
import { planAutocut, type Word } from "@/lib/ai/autocut";

const MAX_WORDS = 20_000;

/** The Mac sync sends a local transcript; Claude decides what goes into the reel. */
export async function POST(request: Request) {
  try {
    const ctx = await authenticateDevice(request);
    const body = (await request.json()) as { clientId: string; fileName: string; durationSec: number; words: Word[]; note?: string | null };
    const clients = await accessibleClients(ctx);
    const client = clients.find((c) => c.id === body.clientId);
    if (!client) return json({ error: "Kein Zugriff auf diesen Kunden." }, 403);
    if (!captionsEnabled()) return json({ error: "KI ist nicht aktiviert (ANTHROPIC_API_KEY fehlt in Vercel).", disabled: true }, 503);
    const words = (Array.isArray(body.words) ? body.words : [])
      .slice(0, MAX_WORDS)
      .filter((w) => typeof w?.w === "string" && Number.isFinite(w.s) && Number.isFinite(w.e))
      .map((w) => ({ w: w.w.slice(0, 60), s: Number(w.s), e: Number(w.e) }));
    if (words.length < 3) return json({ error: "Im Video wird kaum gesprochen." }, 422);

    const { data: kit } = await ctx.supabase.from("brand_kits").select("tone_of_voice, dos, donts").eq("client_id", client.id).maybeSingle();
    const style = [kit?.tone_of_voice && `Tonalität: ${kit.tone_of_voice}`, kit?.dos && `Do's: ${kit.dos}`, kit?.donts && `Don'ts: ${kit.donts}`].filter(Boolean).join("\n");
    const { plan, usage } = await planAutocut({
      clientName: client.name, fileName: String(body.fileName ?? "").slice(0, 200), durationSec: Number(body.durationSec) || 0,
      words, style: null, note: [body.note, style].filter(Boolean).join("\n") || null,
    });
    await ctx.supabase.from("ai_usage").insert({
      org_id: ctx.orgId, client_id: client.id, purpose: "video_autocut", model: usage.model,
      input_tokens: usage.input, output_tokens: usage.output, created_by: ctx.userId,
    });
    return json({ plan });
  } catch (e) {
    return errorResponse(e);
  }
}
