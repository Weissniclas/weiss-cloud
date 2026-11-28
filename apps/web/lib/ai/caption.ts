import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";

export const CAPTION_MODEL = "claude-opus-5-5";

const CaptionSchema = z.object({
  video_summary: z.string().describe("1-2 Sätze: Was ist im Video zu sehen? Nur für das interne Team."),
  hook: z.string().describe("Die erste Zeile der Caption, die zum Weiterlesen bringt."),
  caption: z.string().describe("Komplette Caption inkl. Hook, ohne Hashtags."),
  hashtags: z.array(z.string()).describe("5-10 passende Hashtags ohne #-Zeichen."),
  first_comment: z.string().describe("Optionaler erster Kommentar, leer wenn nicht sinnvoll."),
});
export type CaptionResult = z.infer<typeof CaptionSchema>;

export type CaptionInput = {
  clientName: string;
  industry: string | null;
  platforms: string[];
  brandKit: {
    tone_of_voice: string | null;
    dos: string | null;
    donts: string | null;
    hashtag_sets: string[];
    sample_captions: string | null;
  } | null;
  note: string | null;
  fileName: string;
  durationSec: number | null;
  frames: { data: string; mediaType: "image/jpeg" | "image/png" }[];
};

const SYSTEM = `Du schreibst Social-Media-Captions für Kunden einer deutschen Social-Media-Agentur.
Ziel jeder Caption: echten Mehrwert für die Zielgruppe des Kunden schaffen (ein Tipp, eine Einordnung, ein Aha-Moment) und zur Interaktion einladen, nicht nur das Video beschreiben.

So arbeitest du:
- Du siehst einige Standbilder aus dem Video, nicht das ganze Video und keinen Ton. Beschreibe nur, was die Bilder und der Hinweis des Teams hergeben; erfinde keine Fakten, Preise, Namen oder Versprechen. Wenn der Inhalt unklar ist, bleib allgemeiner.
- Halte dich strikt an das Brand Kit (Tonalität, Do's, Don'ts). Sprache: Deutsch, außer das Brand Kit sagt etwas anderes.
- Erste Zeile = Hook (kurz, konkret, neugierig machend). Danach 2-5 kurze Absätze oder Zeilen, am Ende ein klarer Call-to-Action.
- Plattform-tauglich: Instagram/TikTok locker und kompakt, LinkedIn etwas sachlicher. Keine Hashtags in der Caption selbst, die kommen separat.
- Emojis sparsam und nur, wenn sie zur Tonalität passen.`;

function brandKitText(input: CaptionInput) {
  const k = input.brandKit;
  if (!k) return "Kein Brand Kit hinterlegt.";
  return [
    k.tone_of_voice && `Tonalität: ${k.tone_of_voice}`,
    k.dos && `Do's: ${k.dos}`,
    k.donts && `Don'ts: ${k.donts}`,
    k.hashtag_sets.length > 0 && `Hashtag-Sets des Kunden:\n${k.hashtag_sets.join("\n")}`,
    k.sample_captions && `Beispiel-Captions:\n${k.sample_captions}`,
  ].filter(Boolean).join("\n") || "Brand Kit ist leer.";
}

export function captionsEnabled() {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

export async function generateCaption(input: CaptionInput) {
  const client = new Anthropic();
  const content: Anthropic.Beta.BetaContentBlockParam[] = [
    ...input.frames.map((f) => ({
      type: "image" as const,
      source: { type: "base64" as const, media_type: f.mediaType, data: f.data },
    })),
    {
      type: "text",
      text: [
        `Kunde: ${input.clientName}${input.industry ? ` (Branche: ${input.industry})` : ""}`,
        `Plattformen: ${input.platforms.join(", ") || "instagram"}`,
        `Video: ${input.fileName}${input.durationSec ? `, ca. ${Math.round(input.durationSec)} Sekunden` : ""}`,
        `Hinweis vom Team: ${input.note?.trim() || "keiner"}`,
        "",
        "Brand Kit:",
        brandKitText(input),
        "",
        `Die ${input.frames.length} Bilder oben sind gleichmäßig verteilte Standbilder aus dem Video. Schreib die Caption.`,
      ].join("\n"),
    },
  ];

  const response = await client.beta.messages.parse({
    model: CAPTION_MODEL,
    max_tokens: 4000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "medium", format: betaZodOutputFormat(CaptionSchema) },
    system: SYSTEM,
    messages: [{ role: "user", content }],
  });

  if (response.stop_reason === "refusal" || !response.parsed_output) {
    throw new Error("Die KI konnte für dieses Video keine Caption erstellen.");
  }
  return {
    result: response.parsed_output,
    usage: { model: response.model, input: response.usage.input_tokens, output: response.usage.output_tokens },
  };
}

export function composeCaption(r: CaptionResult) {
  const tags = r.hashtags.map((h) => `#${h.replace(/^#/, "").replace(/\s+/g, "")}`).join(" ");
  return tags ? `${r.caption.trim()}\n\n${tags}` : r.caption.trim();
}
