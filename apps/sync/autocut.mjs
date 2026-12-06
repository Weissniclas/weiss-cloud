// Auto-cut helpers (pure, unit-tested in test/autocut.test.mjs): cut list, subtitles, colour LUT, ffmpeg graph.

export const OUT_W = 1080;
export const OUT_H = 1920;

// ---------------------------------------------------------------- cut list

/**
 * Word ranges -> source segments. Inside a range, gaps longer than maxGap become jump cuts.
 * Boundaries are snapped to frame times so audio (sample accurate) and video (frame accurate) stay in sync.
 */
export function segmentsFromRanges(words, ranges, { fps = 25, duration = Infinity, maxGap = 0.35, padIn = 0.06, padOut = 0.14 } = {}) {
  const snapDown = (t) => Math.floor(t * fps + 1e-6) / fps;
  const snapUp = (t) => Math.ceil(t * fps - 1e-6) / fps;
  const out = [];
  for (const { from, to } of ranges) {
    let cur = null;
    for (let i = from; i <= to && i < words.length; i++) {
      const w = words[i];
      if (!w) continue;
      if (cur && w.s - words[i - 1].e > maxGap) {
        out.push(cur);
        cur = null;
      }
      if (!cur) cur = { start: Math.max(0, w.s - padIn), end: w.e + padOut, words: [] };
      cur.end = Math.min(duration, w.e + padOut);
      cur.words.push(i);
    }
    if (cur) out.push(cur);
  }
  // snap, drop slivers, and merge neighbours that overlap after padding
  const snapped = out
    .map((s) => ({ ...s, start: snapDown(s.start), end: Math.min(snapUp(s.end), duration === Infinity ? snapUp(s.end) : snapDown(duration)) }))
    .filter((s) => s.end - s.start >= 2 / fps);
  const merged = [];
  for (const s of snapped) {
    const prev = merged[merged.length - 1];
    if (prev && s.start <= prev.end && s.start >= prev.start) {
      prev.end = Math.max(prev.end, s.end);
      prev.words.push(...s.words);
    } else merged.push({ ...s, words: [...s.words] });
  }
  return merged;
}

/** Everything that is spoken, minus pauses: the cut when no AI plan is available. */
export const allWords = (words) => (words.length ? [{ from: 0, to: words.length - 1 }] : []);

export const cutDuration = (segments) => segments.reduce((sum, s) => sum + (s.end - s.start), 0);

/** Source time -> output time (null when the moment was cut out). */
export function mapTime(segments, t) {
  let offset = 0;
  for (const s of segments) {
    if (t >= s.start && t < s.end) return offset + (t - s.start);
    offset += s.end - s.start;
  }
  return null;
}

// ---------------------------------------------------------------- subtitles

const assTime = (t) => {
  const cs = Math.max(0, Math.round(t * 100));
  const h = Math.floor(cs / 360000);
  const m = Math.floor((cs % 360000) / 6000);
  const s = Math.floor((cs % 6000) / 100);
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(cs % 100).padStart(2, "0")}`;
};
const assEscape = (s) => s.replace(/\\/g, "\\\\").replace(/[{}]/g, "").replace(/\n/g, " ");

/**
 * Word-by-word captions in the house style: one (short words: two) word(s) at a time,
 * white, bold, soft shadow, slightly below the centre, with a quick pop-in.
 */
export function buildAss(words, segments, { y = 0.6, size = 76, font = "Helvetica Neue" } = {}) {
  const kept = [];
  for (const s of segments) for (const i of s.words) {
    const start = mapTime(segments, Math.max(s.start, words[i].s));
    if (start != null) kept.push({ text: words[i].w, start, end: mapTime(segments, Math.min(words[i].e, s.end - 1e-3)) ?? start + 0.3 });
  }
  // join very short words with the next one ("zu beantworten.")
  const cues = [];
  for (let i = 0; i < kept.length; i++) {
    const w = kept[i];
    const next = kept[i + 1];
    if (next && w.text.replace(/[^\p{L}\p{N}]/gu, "").length <= 3 && next.start - w.end < 0.2 && !/[.!?,]$/.test(w.text)) {
      cues.push({ text: `${w.text} ${next.text}`, start: w.start, end: next.end });
      i++;
    } else cues.push({ ...w });
  }
  for (let i = 0; i < cues.length; i++) {
    const next = cues[i + 1];
    cues[i].end = next ? Math.min(next.start, Math.max(cues[i].end, cues[i].start + 0.25) + 0.35) : cues[i].end + 0.4;
    if (cues[i].end <= cues[i].start) cues[i].end = cues[i].start + 0.1;
  }
  const header = `[Script Info]
ScriptType: v4.00+
PlayResX: ${OUT_W}
PlayResY: ${OUT_H}
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Word,${font},${size},&H00FFFFFF,&H00FFFFFF,&H50000000,&H78000000,-1,0,0,0,100,100,0,0,1,1.2,3,5,40,40,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;
  const pos = `\\pos(${OUT_W / 2},${Math.round(OUT_H * y)})`;
  const lines = cues.map((c) => `Dialogue: 0,${assTime(c.start)},${assTime(c.end)},Word,,0,0,0,,{${pos}\\fscx86\\fscy86\\t(0,90,\\fscx100\\fscy100)}${assEscape(c.text)}`);
  return header + lines.join("\n") + "\n";
}

// ---------------------------------------------------------------- colour (Sony S-Log3 / S-Gamut3 -> Rec.709)

/** Sony's published S-Log3 curve: code value (0..1) -> scene-linear reflection (0.18 = mid grey). */
export function slog3ToLinear(x) {
  const cv = x * 1023;
  return cv >= 171.2102946929 ? 10 ** ((cv - 420) / 261.5) * 0.19 - 0.01 : ((cv - 95) * 0.01125) / (171.2102946929 - 95);
}

function rgbToXyz([[xr, yr], [xg, yg], [xb, yb]], [xw, yw]) {
  const P = [
    [xr / yr, xg / yg, xb / yb],
    [1, 1, 1],
    [(1 - xr - yr) / yr, (1 - xg - yg) / yg, (1 - xb - yb) / yb],
  ];
  const W = [xw / yw, 1, (1 - xw - yw) / yw];
  const S = mul3(inv3(P), W);
  return P.map((row) => row.map((v, j) => v * S[j]));
}
const mul3 = (M, v) => M.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
const mulM = (A, B) => A.map((r) => [0, 1, 2].map((j) => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
function inv3(m) {
  const [[a, b, c], [d, e, f], [g, h, i]] = m;
  const A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g;
  const det = a * A + b * B + c * C;
  return [
    [A / det, -(b * i - c * h) / det, (b * f - c * e) / det],
    [B / det, (a * i - c * g) / det, -(a * f - c * d) / det],
    [C / det, -(a * h - b * g) / det, (a * e - b * d) / det],
  ];
}

const D65 = [0.3127, 0.329];
/** Linear S-Gamut3 RGB -> linear Rec.709 RGB, derived from the published primaries. */
export const SGAMUT3_TO_709 = mulM(
  inv3(rgbToXyz([[0.64, 0.33], [0.3, 0.6], [0.15, 0.06]], D65)),
  rgbToXyz([[0.73, 0.28], [0.14, 0.855], [0.1, -0.05]], D65),
);

const filmic = (x) => Math.max(0, (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14)); // ACES-fitted tone curve
const rec709Oetf = (l) => (l < 0.018 ? 4.5 * l : 1.099 * l ** 0.45 - 0.099);

/** One pixel through the grade: S-Log3 code values in, display Rec.709 out (all 0..1). */
export function gradePixel([r, g, b], { exposure = 1.25, saturation = 0.88, warmth = -0.035 } = {}) {
  let lin = mul3(SGAMUT3_TO_709, [slog3ToLinear(r), slog3ToLinear(g), slog3ToLinear(b)]).map((v) => Math.max(0, v) * exposure);
  lin = [lin[0] * (1 + warmth), lin[1], lin[2] * (1 - warmth)];
  let out = lin.map((v) => Math.min(1, Math.max(0, rec709Oetf(filmic(v)))));
  const luma = 0.2126 * out[0] + 0.7152 * out[1] + 0.0722 * out[2];
  out = out.map((v) => Math.min(1, Math.max(0, luma + (v - luma) * saturation)));
  return out;
}

/** .cube 3D LUT for ffmpeg's lut3d filter. */
export function buildSlog3Cube(size = 33, opts) {
  const lines = [`TITLE "Weiss Cloud S-Log3 to Rec709"`, `LUT_3D_SIZE ${size}`, ""];
  for (let b = 0; b < size; b++) for (let g = 0; g < size; g++) for (let r = 0; r < size; r++) {
    const o = gradePixel([r / (size - 1), g / (size - 1), b / (size - 1)], opts);
    lines.push(o.map((v) => v.toFixed(6)).join(" "));
  }
  return lines.join("\n") + "\n";
}

/** Sony writes the recording gamma into the XML sidecar next to the clip (C1506.MP4 -> C1506M01.XML). */
export function gammaFromSidecar(xml) {
  const m = xml?.match(/CaptureGammaEquation"\s+value="([^"]+)"/i);
  return m ? m[1].toLowerCase() : null;
}

/** Fallback without sidecar: log footage has a squeezed tonal range (signalstats YLOW/YHIGH on 0..1). */
export function looksLikeLog(stats) {
  if (!stats.length) return false;
  const range = stats.reduce((s, x) => s + (x.high - x.low), 0) / stats.length;
  const avg = stats.reduce((s, x) => s + x.avg, 0) / stats.length;
  return range < 0.5 && avg > 0.3 && avg < 0.6;
}

// ---------------------------------------------------------------- ffmpeg graph

const filterPath = (p) => p.replace(/\\/g, "/").replace(/:/g, "\\:").replace(/'/g, "\\'");

/**
 * One pass from the original: frame-accurate video select, sample-accurate audio trims with micro fades,
 * cover-scale to 1080x1920, optional log LUT, word captions and colour flashes, loudness for social.
 */
export function buildFilterGraph({ segments, lutPath, assPath, fontsDir, flashes }) {
  const sel = segments.map((s) => `between(t,${s.start.toFixed(4)},${(s.end - 0.0005).toFixed(4)})`).join("+");
  const v = [
    `[0:v:0]select='${sel}',setpts=N/FRAME_RATE/TB`,
    `scale=${OUT_W}:${OUT_H}:force_original_aspect_ratio=increase:in_range=full:in_color_matrix=bt709`,
    `crop=${OUT_W}:${OUT_H}`,
  ];
  if (lutPath) v.push("format=gbrp16le", `lut3d=file='${filterPath(lutPath)}':interp=tetrahedral`);
  if (assPath) v.push(`ass='${filterPath(assPath)}'${fontsDir ? `:fontsdir='${filterPath(fontsDir)}'` : ""}`);
  for (const f of flashes ?? []) {
    const color = f.color === "green" ? "0x22c55e@0.3" : "0xef4444@0.3";
    v.push(`drawbox=x=0:y=0:w=iw:h=ih:color=${color}:t=fill:enable='between(t,${f.at.toFixed(3)},${(f.at + 0.5).toFixed(3)})'`);
  }
  v.push("format=yuv420p[v]");

  const a = [`[0:a:0]asplit=${segments.length}${segments.map((_, i) => `[a${i}]`).join("")}`];
  segments.forEach((s, i) => {
    const d = s.end - s.start;
    const fade = Math.min(0.008, d / 4);
    a.push(`[a${i}]atrim=${s.start.toFixed(4)}:${s.end.toFixed(4)},asetpts=PTS-STARTPTS,afade=t=in:d=${fade},afade=t=out:st=${(d - fade).toFixed(4)}:d=${fade}[c${i}]`);
  });
  a.push(`${segments.map((_, i) => `[c${i}]`).join("")}concat=n=${segments.length}:v=0:a=1,loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[a]`);
  return `${v.join(",")};${a.join(";")}`;
}
