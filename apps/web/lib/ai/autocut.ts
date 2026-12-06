import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";

export const AUTOCUT_MODEL = "claude-opus-5-5";

export type Word = { w: string; s: number; e: number };

const PlanSchema = z.object({
  title: z.string().describe("Kurzer interner Titel für das Reel (max. 60 Zeichen)."),
  summary: z.string().describe("1-2 Sätze fürs Team: Worum geht es im Reel, warum diese Auswahl?"),
  keep: z
    .array(z.object({ from: z.number().int(), to: z.number().int() }))
    .describe("Wortbereiche (Indizes aus dem Transkript, inklusive), die im Reel bleiben, in Abspielreihenfolge."),
  flashes: z
    .array(z.object({ word: z.number().int(), color: z.enum(["red", "green"]) }))
    .describe("Farbblitze: rot bei falscher Antwort / Fehler, grün bei richtiger Antwort / Auflösung. Leer, wenn es kein Quiz ist."),
});
export type AutocutPlan = z.infer<typeof PlanSchema>;

export const DEFAULT_STYLE = `Hausstil (abgeleitet aus den bisherigen Physio-Fit-Reels):
- Hochkant 9:16, Ziel-Länge 20-50 Sekunden, maximal 60 Sekunden.
- Der erste behaltene Satz ist der Hook: eine starke, neugierig machende Aussage oder Frage. Kein Begrüßungs-Smalltalk, kein "Hallo, ich bin ...", keine Regieanweisungen ("Kamera läuft", "nochmal", "Intro bleibt so").
- Schnelle Jump-Cuts: Versprecher, Wiederholungen, "ähm", Denkpausen und abgebrochene Sätze fliegen raus. Jeder behaltene Bereich ist ein vollständiger Gedanke.
- Quiz-Format ("Physiofragen" mit Buzzer): Frage, Antwortversuch(e), Auflösung behalten. Rot-Blitz auf das Wort, an dem klar wird, dass die Antwort falsch ist; Grün-Blitz, wenn sie richtig ist bzw. aufgelöst wird. Lieber 2-4 knackige Fragen als alle.
- Erklär-Format (eine Person spricht in die Kamera): ein klarer Tipp oder Aha-Moment, am Ende ein kurzer Abschluss oder Call-to-Action, falls gesagt.
- Inhaltlich nichts verfälschen: Aussagen nicht so zusammenschneiden, dass sich ihr Sinn ändert.`;

const SYSTEM = `Du bist Cutter einer deutschen Social-Media-Agentur. Du bekommst das Transkript eines Rohvideos mit Wort-Indizes und Zeitstempeln und entscheidest, welche Stellen ins fertige Reel kommen.

Regeln für die Ausgabe:
- "keep" enthält Wortbereiche [from, to] mit Indizes aus dem Transkript (inklusive). Nutze nur Indizes, die im Transkript vorkommen.
- Die Bereiche bleiben in chronologischer Reihenfolge (aufsteigende Indizes, ohne Überschneidung). Wähle den Einstieg so, dass der erste behaltene Satz schon ein Hook ist.
- Schneide an Satz- oder Gedankengrenzen, nie mitten im Wort oder Halbsatz.
- Pausen innerhalb eines Bereichs werden automatisch entfernt, darum musst du dich nicht kümmern.`;

/** Transcript as compact phrases ("[12-25] 3.4s-7.9s: text") so the model can pick ranges by word index. */
export function transcriptForPrompt(words: Word[], gap = 0.6) {
  const lines: string[] = [];
  let from = 0;
  for (let i = 1; i <= words.length; i++) {
    const end = i === words.length || words[i].s - words[i - 1].e > gap || /[.!?]$/.test(words[i - 1].w);
    if (!end) continue;
    const chunk = words.slice(from, i);
    lines.push(`[${from}-${i - 1}] ${chunk[0].s.toFixed(1)}s-${chunk[chunk.length - 1].e.toFixed(1)}s: ${chunk.map((w) => w.w).join(" ")}`);
    from = i;
  }
  return lines.join("\n");
}

/** Drops invalid / overlapping ranges and flashes outside the kept words. */
export function sanitizePlan(plan: AutocutPlan, wordCount: number): AutocutPlan {
  const keep = plan.keep
    .map((r) => ({ from: Math.max(0, Math.min(r.from, r.to)), to: Math.min(wordCount - 1, Math.max(r.from, r.to)) }))
    .filter((r) => r.from < wordCount && r.to >= 0);
  const used = new Set<number>();
  keep.sort((a, b) => a.from - b.from);
  const unique = keep.filter((r) => {
    for (let i = r.from; i <= r.to; i++) if (used.has(i)) return false;
    for (let i = r.from; i <= r.to; i++) used.add(i);
    return true;
  });
  const flashes = plan.flashes.filter((f) => used.has(f.word)).slice(0, 20);
  return { ...plan, title: plan.title.slice(0, 80), keep: unique.slice(0, 200), flashes };
}

export async function planAutocut(input: { clientName: string; fileName: string; durationSec: number; words: Word[]; style: string | null; note: string | null }) {
  const client = new Anthropic();
  const response = await client.beta.messages.parse({
    model: AUTOCUT_MODEL,
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "high", format: betaZodOutputFormat(PlanSchema) },
    system: SYSTEM,
    messages: [
      {
        role: "user",
        content: [
          `Kunde: ${input.clientName}`,
          `Rohvideo: ${input.fileName}, ${Math.round(input.durationSec)} Sekunden`,
          input.note ? `Hinweis vom Team: ${input.note}` : "",
          "",
          input.style?.trim() || DEFAULT_STYLE,
          "",
          "Transkript:",
          transcriptForPrompt(input.words),
        ].filter((l) => l !== null).join("\n"),
      },
    ],
  });
  if (response.stop_reason === "refusal" || !response.parsed_output) {
    throw new Error("Die KI konnte für dieses Video keinen Schnitt vorschlagen.");
  }
  return {
    plan: sanitizePlan(response.parsed_output, input.words.length),
    usage: { model: response.model, input: response.usage.input_tokens, output: response.usage.output_tokens },
  };
}
