// Pure timeline model of the video studio. Shared by the editor, the browser renderer and the server (sanitizing saves).

export const VIDEO_FORMATS = ["9:16", "1:1", "4:5", "16:9"] as const;
export type VideoFormat = (typeof VIDEO_FORMATS)[number];

export const FORMAT_SIZE: Record<VideoFormat, { width: number; height: number; label: string }> = {
  "9:16": { width: 1080, height: 1920, label: "Reel / Story / TikTok" },
  "1:1": { width: 1080, height: 1080, label: "Quadrat" },
  "4:5": { width: 1080, height: 1350, label: "Feed hochkant" },
  "16:9": { width: 1920, height: 1080, label: "YouTube / quer" },
};

export const MIN_CLIP_SEC = 0.2;
export const MAX_CLIPS = 300;
export const MAX_TEXTS = 100;

export type Fit = "cover" | "contain";

export type Clip = {
  id: string;
  assetId: string;
  /** Start and end within the source video, in seconds. */
  in: number;
  out: number;
  /** 0..1 */
  volume: number;
  fit: Fit;
  /** 1..3, applied on top of the fit. */
  zoom: number;
  /** Which part of the source stays visible when cropping, 0..1 (0.5 = centre). */
  focusX: number;
  focusY: number;
};

export type TextStyle = "box" | "shadow" | "plain";
export type TextAnim = "none" | "pop" | "fade";

export type TextOverlay = {
  id: string;
  text: string;
  /** Position on the output timeline, in seconds. */
  start: number;
  end: number;
  /** Vertical centre, 0..1 of the frame height. */
  y: number;
  /** Font size relative to the frame width. */
  size: number;
  color: string;
  style: TextStyle;
  boxColor: string;
  bold: boolean;
  anim: TextAnim;
};

export type Timeline = { clips: Clip[]; texts: TextOverlay[] };

export const emptyTimeline = (): Timeline => ({ clips: [], texts: [] });

// ---------------------------------------------------------------------------
// Layout & queries
// ---------------------------------------------------------------------------

export const clipDuration = (c: Pick<Clip, "in" | "out">) => Math.max(0, c.out - c.in);

export type PlacedClip = { clip: Clip; index: number; start: number; end: number };

export function layoutClips(clips: Clip[]): PlacedClip[] {
  let t = 0;
  return clips.map((clip, index) => {
    const start = t;
    t += clipDuration(clip);
    return { clip, index, start, end: t };
  });
}

export const totalDuration = (tl: Pick<Timeline, "clips">) => tl.clips.reduce((sum, c) => sum + clipDuration(c), 0);

/** The clip visible at output time t (the last clip also covers t === total), with its source time. */
export function clipAt(placed: PlacedClip[], t: number): (PlacedClip & { source: number }) | null {
  if (placed.length === 0 || t < 0) return null;
  const last = placed[placed.length - 1];
  if (t > last.end) return null;
  const p = placed.find((x) => t < x.end) ?? last;
  return { ...p, source: Math.min(p.clip.out, p.clip.in + (t - p.start)) };
}

export const textsAt = (texts: TextOverlay[], t: number) => texts.filter((x) => t >= x.start && t < x.end && x.text.trim() !== "");

// ---------------------------------------------------------------------------
// Edits (all return a new timeline)
// ---------------------------------------------------------------------------

export function splitAt(tl: Timeline, t: number, newId: string): { timeline: Timeline; clipId: string | null } {
  const hit = clipAt(layoutClips(tl.clips), t);
  if (!hit) return { timeline: tl, clipId: null };
  const cut = hit.source;
  if (cut - hit.clip.in < MIN_CLIP_SEC || hit.clip.out - cut < MIN_CLIP_SEC) return { timeline: tl, clipId: null };
  const left: Clip = { ...hit.clip, out: cut };
  const right: Clip = { ...hit.clip, id: newId, in: cut };
  const clips = [...tl.clips.slice(0, hit.index), left, right, ...tl.clips.slice(hit.index + 1)];
  return { timeline: { ...tl, clips }, clipId: newId };
}

export function removeClip(tl: Timeline, clipId: string): Timeline {
  return { ...tl, clips: tl.clips.filter((c) => c.id !== clipId) };
}

export function moveClip(tl: Timeline, clipId: string, toIndex: number): Timeline {
  const from = tl.clips.findIndex((c) => c.id === clipId);
  if (from < 0) return tl;
  const clips = [...tl.clips];
  const [c] = clips.splice(from, 1);
  clips.splice(Math.max(0, Math.min(clips.length, toIndex)), 0, c);
  return { ...tl, clips };
}

export function updateClip(tl: Timeline, clipId: string, patch: Partial<Clip>): Timeline {
  return { ...tl, clips: tl.clips.map((c) => (c.id === clipId ? { ...c, ...patch } : c)) };
}

export function updateText(tl: Timeline, textId: string, patch: Partial<TextOverlay>): Timeline {
  return { ...tl, texts: tl.texts.map((x) => (x.id === textId ? { ...x, ...patch } : x)) };
}

/** Moves one edge of a clip, keeping it at least MIN_CLIP_SEC long and inside the source. */
export function trimClip(c: Clip, edge: "in" | "out", value: number, sourceDuration: number | null): Pick<Clip, "in" | "out"> {
  const max = sourceDuration && sourceDuration > 0 ? sourceDuration : Number.POSITIVE_INFINITY;
  if (edge === "in") return { in: round3(clamp(value, 0, c.out - MIN_CLIP_SEC)), out: c.out };
  return { in: c.in, out: round3(clamp(value, c.in + MIN_CLIP_SEC, max)) };
}

export function newClip(id: string, assetId: string, duration: number): Clip {
  return { id, assetId, in: 0, out: round3(duration), volume: 1, fit: "cover", zoom: 1, focusX: 0.5, focusY: 0.5 };
}

export function newText(id: string, start: number, total: number, color = "#ffffff"): TextOverlay {
  const s = round3(clamp(start, 0, Math.max(0, total - 0.5)));
  return {
    id, text: "Dein Text", start: s, end: round3(Math.min(Math.max(total, s + 0.5), s + 3)), y: 0.75, size: 0.065,
    color, style: "box", boxColor: "#000000", bold: true, anim: "pop",
  };
}

// ---------------------------------------------------------------------------
// Geometry
// ---------------------------------------------------------------------------

export type Rect = { x: number; y: number; w: number; h: number };

/**
 * Where the source lands in a W×H frame. "cover" fills the frame (cropping), "contain" shows everything.
 * zoom > 1 enlarges further; focus decides which part stays visible when the image is larger than the frame.
 */
export function placeSource(srcW: number, srcH: number, W: number, H: number, c: Pick<Clip, "fit" | "zoom" | "focusX" | "focusY">): Rect {
  if (srcW <= 0 || srcH <= 0) return { x: 0, y: 0, w: W, h: H };
  const base = c.fit === "cover" ? Math.max(W / srcW, H / srcH) : Math.min(W / srcW, H / srcH);
  const scale = base * clamp(c.zoom, 1, 3);
  const w = srcW * scale;
  const h = srcH * scale;
  const x = w > W ? -(w - W) * clamp(c.focusX, 0, 1) : (W - w) / 2;
  const y = h > H ? -(h - H) * clamp(c.focusY, 0, 1) : (H - h) / 2;
  return { x, y, w, h };
}

/** Video bitrate that keeps the export below ~46 MB (upload limit) while staying sharp for short reels. */
export function exportBitrate(durationSec: number, width: number, height: number) {
  const pixels = width * height;
  const ideal = pixels >= 1920 * 1080 ? 10_000_000 : 8_000_000;
  const budget = Math.floor((46 * 1024 * 1024 * 8) / Math.max(1, durationSec) - 128_000);
  return Math.max(1_000_000, Math.min(ideal, budget));
}

// ---------------------------------------------------------------------------
// Validation (server saves and loads use the same rules)
// ---------------------------------------------------------------------------

const HEX = /^#[0-9a-f]{6}$/i;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const round3 = (v: number) => Math.round(v * 1000) / 1000;
const num = (v: unknown, fallback: number, lo: number, hi: number) => (typeof v === "number" && Number.isFinite(v) ? clamp(v, lo, hi) : fallback);
const id = (v: unknown) => (typeof v === "string" && /^[\w-]{1,64}$/.test(v) ? v : null);
const pick = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T => (allowed.includes(v as T) ? (v as T) : fallback);
const color = (v: unknown, fallback: string) => (typeof v === "string" && HEX.test(v) ? v.toLowerCase() : fallback);

export function sanitizeTimeline(raw: unknown): Timeline {
  const o = (raw && typeof raw === "object" ? raw : {}) as { clips?: unknown; texts?: unknown };
  const clips: Clip[] = [];
  for (const r of Array.isArray(o.clips) ? o.clips.slice(0, MAX_CLIPS) : []) {
    const c = (r ?? {}) as Record<string, unknown>;
    const cid = id(c.id);
    const assetId = id(c.assetId);
    if (!cid || !assetId) continue;
    const start = num(c.in, 0, 0, 86_400);
    const end = num(c.out, start + 1, start + MIN_CLIP_SEC, 86_400);
    clips.push({
      id: cid, assetId, in: round3(start), out: round3(end),
      volume: num(c.volume, 1, 0, 1), fit: pick(c.fit, ["cover", "contain"] as const, "cover"),
      zoom: num(c.zoom, 1, 1, 3), focusX: num(c.focusX, 0.5, 0, 1), focusY: num(c.focusY, 0.5, 0, 1),
    });
  }
  const texts: TextOverlay[] = [];
  for (const r of Array.isArray(o.texts) ? o.texts.slice(0, MAX_TEXTS) : []) {
    const x = (r ?? {}) as Record<string, unknown>;
    const tid = id(x.id);
    if (!tid) continue;
    const start = num(x.start, 0, 0, 86_400);
    texts.push({
      id: tid, text: typeof x.text === "string" ? x.text.slice(0, 300) : "",
      start: round3(start), end: round3(num(x.end, start + 2, start + 0.1, 86_400)),
      y: num(x.y, 0.75, 0, 1), size: num(x.size, 0.065, 0.02, 0.2),
      color: color(x.color, "#ffffff"), style: pick(x.style, ["box", "shadow", "plain"] as const, "box"),
      boxColor: color(x.boxColor, "#000000"), bold: x.bold !== false, anim: pick(x.anim, ["none", "pop", "fade"] as const, "pop"),
    });
  }
  return { clips, texts };
}

export function formatTime(sec: number, withTenths = true) {
  const s = Math.max(0, sec);
  const m = Math.floor(s / 60);
  const rest = s - m * 60;
  const whole = Math.floor(rest);
  const base = `${m}:${String(whole).padStart(2, "0")}`;
  return withTenths ? `${base},${Math.floor((rest - whole) * 10)}` : base;
}
