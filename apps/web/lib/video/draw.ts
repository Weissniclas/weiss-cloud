// Draws one output frame. Used by the live preview (with <video> elements) and the export (decoded frames),
// so what you see in the editor is what gets rendered.
import { placeSource, textsAt, type Clip, type TextOverlay } from "./timeline";

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
export type FrameSource = { image: CanvasImageSource; width: number; height: number } | null;

export const TEXT_FONT = `"Inter", "Helvetica Neue", Arial, sans-serif`;

export function drawFrame(ctx: Ctx, W: number, H: number, src: FrameSource, clip: Clip | null, texts: TextOverlay[], t: number) {
  ctx.save();
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, W, H);
  if (src && clip && src.width > 0 && src.height > 0) {
    if (clip.fit === "contain" && clip.zoom < 1.01) {
      // Social-style background: the same frame, filled and darkened behind the letterboxed video.
      const bg = placeSource(src.width, src.height, W, H, { fit: "cover", zoom: 1.15, focusX: 0.5, focusY: 0.5 });
      ctx.globalAlpha = 0.35;
      ctx.drawImage(src.image, bg.x, bg.y, bg.w, bg.h);
      ctx.globalAlpha = 1;
    }
    const r = placeSource(src.width, src.height, W, H, clip);
    ctx.drawImage(src.image, r.x, r.y, r.w, r.h);
  }
  for (const text of textsAt(texts, t)) drawText(ctx, W, H, text, t);
  ctx.restore();
}

function wrap(ctx: Ctx, text: string, maxWidth: number) {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > maxWidth) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    lines.push(line);
  }
  return lines;
}

function drawText(ctx: Ctx, W: number, H: number, o: TextOverlay, t: number) {
  const age = t - o.start;
  const left = o.end - t;
  let alpha = 1;
  let scale = 1;
  if (o.anim === "fade") alpha = Math.min(1, age / 0.25, left / 0.25);
  if (o.anim === "pop") {
    const p = Math.min(1, age / 0.18);
    scale = 0.7 + 0.3 * (1 - (1 - p) ** 3) + Math.sin(p * Math.PI) * 0.06;
    alpha = Math.min(1, age / 0.08);
  }
  if (alpha <= 0) return;

  const size = Math.round(o.size * W);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `${o.bold ? 800 : 500} ${size}px ${TEXT_FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const lines = wrap(ctx, o.text, W * 0.84);
  const lineH = size * 1.22;
  const cx = W / 2;
  const cy = o.y * H;
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  const top = -((lines.length - 1) * lineH) / 2;

  if (o.style === "box") {
    const padX = size * 0.45;
    const padY = size * 0.2;
    ctx.fillStyle = o.boxColor;
    lines.forEach((line, i) => {
      if (!line) return;
      const w = ctx.measureText(line).width + padX * 2;
      const h = lineH + padY * 0.5;
      roundRect(ctx, -w / 2, top + i * lineH - h / 2, w, h, size * 0.22);
      ctx.fill();
    });
  }
  if (o.style === "shadow") {
    ctx.shadowColor = "rgba(0,0,0,0.75)";
    ctx.shadowBlur = size * 0.35;
    ctx.shadowOffsetY = size * 0.06;
    ctx.lineWidth = Math.max(2, size * 0.08);
    ctx.strokeStyle = "rgba(0,0,0,0.85)";
    ctx.lineJoin = "round";
    lines.forEach((line, i) => ctx.strokeText(line, 0, top + i * lineH));
    ctx.shadowColor = "transparent";
  }
  ctx.fillStyle = o.color;
  lines.forEach((line, i) => ctx.fillText(line, 0, top + i * lineH));
  ctx.restore();
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
