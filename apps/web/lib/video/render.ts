// Browser-only: renders a timeline to an MP4 with WebCodecs (hardware encoder) via Mediabunny.
// Sources are downloaded once as Blobs, decoded frame by frame, composed with drawFrame and re-encoded.
import { ensureAacEncoder } from "./codecs";
import { drawFrame } from "./draw";
import { clipDuration, exportBitrate, FORMAT_SIZE, layoutClips, totalDuration, type Timeline, type VideoFormat } from "./timeline";

export const EXPORT_FPS = 30;
const SAMPLE_RATE = 48_000;
const AUDIO_BPS = 128_000;
const FADE_SEC = 0.012; // tiny fade at every cut, avoids clicks

export class RenderError extends Error {}

export type RenderStage = "load" | "audio" | "video" | "finish";

type Opts = {
  timeline: Timeline;
  format: VideoFormat;
  fileName: string;
  /** Returns the source file of an asset. */
  loadSource: (assetId: string) => Promise<Blob>;
  onProgress?: (stage: RenderStage, progress: number) => void;
  signal?: AbortSignal;
};

export async function renderTimeline({ timeline, format, fileName, loadSource, onProgress, signal }: Opts): Promise<File> {
  const mb = await import("mediabunny");
  const { ALL_FORMATS, AudioBufferSink, AudioBufferSource, BlobSource, BufferTarget, CanvasSink, CanvasSource, Input, Mp4OutputFormat, Output, Quality, canEncodeVideo } = mb;

  const total = totalDuration(timeline);
  if (timeline.clips.length === 0 || total < 0.1) throw new RenderError("Die Timeline ist leer.");
  const { width: W, height: H } = FORMAT_SIZE[format];
  if (!(await canEncodeVideo("avc", { width: W, height: H }))) {
    throw new RenderError("Dieser Browser kann keine Videos erzeugen. Bitte aktuelles Chrome oder Safari verwenden.");
  }

  await ensureAacEncoder();

  // 1. Sources
  const inputs = new Map<string, InstanceType<typeof Input>>();
  const ids = [...new Set(timeline.clips.map((c) => c.assetId))];
  for (const [i, assetId] of ids.entries()) {
    checkAbort(signal);
    onProgress?.("load", i / ids.length);
    const blob = await loadSource(assetId);
    inputs.set(assetId, new Input({ formats: ALL_FORMATS, source: new BlobSource(blob) }));
  }
  onProgress?.("load", 1);

  const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target: new BufferTarget() });
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d", { alpha: false })!;
  const video = new CanvasSource(canvas, { codec: "avc", quality: new Quality({ bitrate: exportBitrate(total, W, H) }), keyFrameInterval: 2 });
  const audio = new AudioBufferSource({ codec: "aac", quality: new Quality({ bitrate: AUDIO_BPS }) });
  output.addVideoTrack(video, { frameRate: EXPORT_FPS });
  output.addAudioTrack(audio);

  try {
    await output.start();

    // 2. Audio: mix every clip into one buffer (resampled, with volume and short fades at the cuts).
    const placed = layoutClips(timeline.clips);
    const mix = new OfflineAudioContext(2, Math.max(1, Math.ceil(total * SAMPLE_RATE)), SAMPLE_RATE);
    for (const [i, p] of placed.entries()) {
      checkAbort(signal);
      onProgress?.("audio", i / placed.length);
      if (p.clip.volume <= 0) continue;
      const track = await inputs.get(p.clip.assetId)!.getPrimaryAudioTrack();
      if (!track || !(await track.canDecode())) continue;
      const parts: AudioBuffer[] = [];
      let firstTs: number | null = null;
      for await (const w of new AudioBufferSink(track).buffers(Math.max(0, p.clip.in - 0.1), p.clip.out + 0.05)) {
        firstTs ??= w.timestamp;
        parts.push(w.buffer);
      }
      if (parts.length === 0 || firstTs == null) continue;
      const joined = concatBuffers(mix, parts);
      const node = mix.createBufferSource();
      node.buffer = joined;
      const gain = mix.createGain();
      const dur = clipDuration(p.clip);
      const fade = Math.min(FADE_SEC, dur / 4);
      gain.gain.setValueAtTime(0, p.start);
      gain.gain.linearRampToValueAtTime(p.clip.volume, p.start + fade);
      gain.gain.setValueAtTime(p.clip.volume, p.end - fade);
      gain.gain.linearRampToValueAtTime(0, p.end);
      node.connect(gain).connect(mix.destination);
      node.start(p.start, Math.max(0, p.clip.in - firstTs), dur);
    }
    onProgress?.("audio", 1);
    await audio.add(await mix.startRendering());
    audio.close();

    // 3. Video: frame by frame at a constant frame rate.
    const totalFrames = Math.max(1, Math.round(total * EXPORT_FPS));
    let frame = 0;
    for (const p of placed) {
      const track = await inputs.get(p.clip.assetId)!.getPrimaryVideoTrack();
      if (!track || !(await track.canDecode())) throw new RenderError("Ein Video in der Timeline kann im Browser nicht gelesen werden. Bitte als MP4 (H.264) hochladen.");
      const first = await track.getFirstTimestamp();
      const sink = new CanvasSink(track, { poolSize: 3 });
      const endFrame = Math.min(totalFrames, Math.round(p.end * EXPORT_FPS));
      const startFrame = frame;
      const times = function* () {
        for (let f = startFrame; f < endFrame; f++) yield Math.max(first, p.clip.in + (f / EXPORT_FPS - p.start));
      };
      let last: { image: CanvasImageSource; width: number; height: number } | null = null;
      for await (const wrapped of sink.canvasesAtTimestamps(times())) {
        checkAbort(signal);
        if (wrapped) last = { image: wrapped.canvas, width: wrapped.canvas.width, height: wrapped.canvas.height };
        const t = frame / EXPORT_FPS;
        drawFrame(ctx, W, H, last, p.clip, timeline.texts, t);
        await video.add(t, 1 / EXPORT_FPS);
        frame++;
        if (frame % 10 === 0) onProgress?.("video", frame / totalFrames);
      }
    }
    video.close();
    onProgress?.("finish", 0);
    await output.finalize();
  } catch (e) {
    await output.cancel().catch(() => {});
    throw e;
  } finally {
    for (const input of inputs.values()) input.dispose();
  }

  const buffer = output.target.buffer;
  if (!buffer) throw new RenderError("Export fehlgeschlagen.");
  onProgress?.("finish", 1);
  const name = `${fileName.replace(/[^\p{L}\p{N} _-]+/gu, "").trim() || "Schnitt"}.mp4`;
  return new File([buffer], name, { type: "video/mp4" });
}

function concatBuffers(ctx: BaseAudioContext, parts: AudioBuffer[]) {
  const channels = Math.max(...parts.map((b) => b.numberOfChannels));
  const length = parts.reduce((n, b) => n + b.length, 0);
  const out = ctx.createBuffer(channels, length, parts[0].sampleRate);
  for (let ch = 0; ch < channels; ch++) {
    const target = out.getChannelData(ch);
    let offset = 0;
    for (const b of parts) {
      target.set(b.getChannelData(Math.min(ch, b.numberOfChannels - 1)), offset);
      offset += b.length;
    }
  }
  return out;
}

function checkAbort(signal?: AbortSignal) {
  if (signal?.aborted) throw new RenderError("Export abgebrochen.");
}
