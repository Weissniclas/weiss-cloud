// Browser-only helpers around Mediabunny's codec support.

let aacReady: Promise<void> | null = null;

/** Safari and Firefox lack a WebCodecs AAC encoder in some versions: fall back to a WASM build of FFmpeg's encoder. */
export function ensureAacEncoder() {
  aacReady ??= (async () => {
    const { canEncodeAudio } = await import("mediabunny");
    if (await canEncodeAudio("aac")) return;
    const { registerAacEncoder } = await import("@mediabunny/aac-encoder");
    registerAacEncoder();
  })().catch(() => {
    aacReady = null;
  });
  return aacReady;
}

export const RAW_FOLDER_HINT =
  "Leg die Originaldatei in den Ordner „Rohmaterial“ des Kunden unter ~/Weiss Cloud. Der Mac-Sync wandelt sie automatisch um und sie erscheint hier im Studio.";

const AVC_PROFILES: Record<number, string> = { 66: "Baseline", 77: "Main", 100: "High", 110: "High 10-Bit", 122: "High 4:2:2 10-Bit", 244: "High 4:4:4" };

/** "avc1.7A0033" -> "H.264 High 4:2:2 10-Bit"; other codecs are returned as they are. */
export function describeCodec(codec: string | null | undefined, parameterString: string | null | undefined) {
  const m = parameterString?.match(/^avc[13]\.([0-9a-f]{2})/i);
  if (m) return `H.264 ${AVC_PROFILES[parseInt(m[1], 16)] ?? "Profil " + parseInt(m[1], 16)}`;
  if (parameterString?.startsWith("hvc1.2") || parameterString?.startsWith("hev1.2")) return "H.265 10-Bit";
  return parameterString ?? codec ?? "unbekannt";
}

type Discarded = { track: { type: string; codec?: string | null }; reason: string };

/** Human-readable German reason why a file can't be converted in the browser. */
export function describeUnsupported(discarded: Discarded[], videoInfo?: { profile?: string | null }) {
  const video = discarded.find((d) => d.track.type === "video" && d.reason !== "discarded_by_user");
  const audio = discarded.find((d) => d.track.type === "audio" && d.reason !== "discarded_by_user");
  if (video) {
    const what = videoInfo?.profile ?? video.track.codec ?? "unbekannt";
    return `Der Browser kann dieses Kameraformat nicht lesen (Video: ${what}, z. B. 10-Bit/4:2:2 von Sony, Canon oder Panasonic). ${RAW_FOLDER_HINT}`;
  }
  if (audio) {
    return `Der Ton dieses Videos (${audio.track.codec ?? "unbekannt"}) kann im Browser nicht umgewandelt werden. ${RAW_FOLDER_HINT}`;
  }
  return `Dieses Videoformat kann im Browser nicht umgewandelt werden. ${RAW_FOLDER_HINT}`;
}
