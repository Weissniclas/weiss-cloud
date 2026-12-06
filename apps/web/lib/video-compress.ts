// Browser-only: shrinks a video below the storage limit with WebCodecs (hardware encoder) via Mediabunny.
// Loaded lazily so normal pages don't pay for it.
import { describeCodec, describeUnsupported, ensureAacEncoder, RAW_FOLDER_HINT } from "@/lib/video/codecs";

export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024; // Supabase free plan limit per file
const TARGET_BYTES = 46 * 1024 * 1024; // safety margin for container overhead
const MAX_SHORT_SIDE = 1080;
const AUDIO_BPS = 128_000;
const MIN_VIDEO_BPS = 700_000;
const LOW_BITRATE_THRESHOLD = 3_000_000;

export class CompressionError extends Error {}

export async function compressVideo(file: File, onProgress?: (p: number) => void, targetBytes = TARGET_BYTES): Promise<File> {
  const { ALL_FORMATS, BlobSource, BufferTarget, Conversion, Input, Mp4OutputFormat, Output, Quality, canEncode } = await import("mediabunny");

  if (!(await canEncode("avc"))) {
    throw new CompressionError("Dieser Browser kann Videos nicht komprimieren. Bitte aktuelles Chrome oder Safari verwenden.");
  }
  await ensureAacEncoder();

  const input = new Input({ formats: ALL_FORMATS, source: new BlobSource(file) });
  const duration = await input.computeDuration();
  if (!duration || !Number.isFinite(duration)) throw new CompressionError("Videolänge konnte nicht gelesen werden.");

  const videoBps = Math.floor((targetBytes * 8) / duration - AUDIO_BPS);
  if (videoBps < MIN_VIDEO_BPS) {
    throw new CompressionError(`Das Video ist zu lang (${Math.round(duration / 60)} Min.), um im Browser unter 50 MB in guter Qualität zu bleiben. ${RAW_FOLDER_HINT}`);
  }

  const track = await input.getPrimaryVideoTrack();
  const portrait = track ? track.displayHeight >= track.displayWidth : true;
  const shortSide = track ? Math.min(track.displayWidth, track.displayHeight) : MAX_SHORT_SIDE;
  // Hardware H.264 encoders won't go much below ~2.7 Mbit/s at 1080p; long videos get 720p instead.
  const maxShort = videoBps < LOW_BITRATE_THRESHOLD ? 720 : MAX_SHORT_SIDE;
  const resize = shortSide > maxShort ? (portrait ? { width: maxShort } : { height: maxShort }) : {};

  const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target: new BufferTarget() });
  const conversion = await Conversion.init({
    input,
    output,
    tracks: "primary",
    video: { ...resize, codec: "avc", quality: new Quality({ bitrate: videoBps, bitrateMode: "constant" }), forceTranscode: true },
    audio: { codec: "aac", quality: new Quality({ bitrate: AUDIO_BPS }) },
  });
  const lostAudio = conversion.discardedTracks.some((d) => d.track.type === "audio" && d.reason !== "discarded_by_user");
  if (!conversion.isValid || lostAudio) {
    const profile = track ? describeCodec(track.codec, await track.getCodecParameterString().catch(() => null)) : null;
    throw new CompressionError(describeUnsupported(conversion.discardedTracks, { profile }));
  }
  conversion.onProgress = (p) => onProgress?.(p);
  await conversion.execute();

  const buffer = output.target.buffer;
  if (!buffer) throw new CompressionError("Komprimierung fehlgeschlagen.");
  const name = file.name.replace(/\.[^.]+$/, "") + ".mp4";
  return new File([buffer], name, { type: "video/mp4" });
}

/** Returns a file that fits the upload limit: unchanged if small enough, otherwise compressed (2 tries). */
export async function fitForUpload(file: File, onProgress?: (p: number) => void): Promise<{ file: File; compressed: boolean }> {
  if (file.size <= MAX_UPLOAD_BYTES) return { file, compressed: false };
  let out = await compressVideo(file, onProgress);
  if (out.size > MAX_UPLOAD_BYTES) {
    // Encoders overshoot on very busy footage: correct the target proportionally once.
    out = await compressVideo(file, onProgress, Math.floor(TARGET_BYTES * (TARGET_BYTES / out.size) * 0.95));
  }
  if (out.size > MAX_UPLOAD_BYTES) throw new CompressionError("Auch komprimiert noch über 50 MB. Bitte kürzer oder kleiner exportieren.");
  return { file: out, compressed: true };
}
