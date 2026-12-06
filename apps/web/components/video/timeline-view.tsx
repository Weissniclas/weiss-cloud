"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type PointerEvent as ReactPointerEvent } from "react";
import { Type } from "lucide-react";
import { cx } from "@/components/ui";
import {
  clipDuration, formatTime, layoutClips, moveClip, trimClip, updateClip, updateText,
  type Timeline,
} from "@/lib/video/timeline";
import type { Player } from "./player";
import type { Selection, StudioAsset } from "./types";

type Props = {
  timeline: Timeline;
  timelineRef: { current: Timeline };
  player: Player | null;
  pps: number;
  selection: Selection;
  assets: Map<string, StudioAsset>;
  durations: Map<string, number>;
  onSelect: (s: Selection) => void;
  apply: (t: Timeline) => void;
  begin: () => void;
  live: (t: Timeline) => void;
  end: () => void;
};

const TICK_STEPS = [0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300];
const PAD = 16; // px left padding so the first trim handle is reachable

type Drag =
  | { kind: "trim-in" | "trim-out"; id: string }
  | { kind: "move-clip"; id: string; dx: number; moved: boolean }
  | { kind: "move-text" | "text-start" | "text-end"; id: string };

export function TimelineView(p: Props) {
  const { timeline, pps, selection, assets, durations } = p;
  const scrollRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const placed = layoutClips(timeline.clips);
  const total = placed.length ? placed[placed.length - 1].end : 0;
  const textEnd = timeline.texts.reduce((m, x) => Math.max(m, x.end), 0);
  const width = Math.max(total, textEnd, 10) * pps + PAD * 2 + 240;
  const step = TICK_STEPS.find((s) => s * pps >= 64) ?? 600;

  const timeFromX = (clientX: number) => {
    const el = scrollRef.current!;
    const rect = el.getBoundingClientRect();
    return Math.max(0, (clientX - rect.left + el.scrollLeft - PAD) / pps);
  };

  function scrub(e: ReactPointerEvent) {
    if (e.button !== 0) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    p.player?.seek(timeFromX(e.clientX));
    const move = (ev: PointerEvent) => p.player?.seek(timeFromX(ev.clientX));
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  function startDrag(e: ReactPointerEvent, d: Drag) {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();
    const x0 = e.clientX;
    const base = p.timelineRef.current;
    const isLive = d.kind !== "move-clip";
    if (isLive) p.begin();
    setDrag(d);

    const move = (ev: PointerEvent) => {
      const dxPx = ev.clientX - x0;
      const dx = dxPx / pps;
      if (d.kind === "trim-in" || d.kind === "trim-out") {
        const c = base.clips.find((x) => x.id === d.id)!;
        const src = durations.get(c.assetId) ?? assets.get(c.assetId)?.duration ?? null;
        const patch = d.kind === "trim-in" ? trimClip(c, "in", c.in + dx, src) : trimClip(c, "out", c.out + dx, src);
        p.live(updateClip(base, d.id, patch));
      } else if (d.kind === "move-clip") {
        setDrag({ ...d, dx: dxPx, moved: d.moved || Math.abs(dxPx) > 4 });
      } else {
        const t = base.texts.find((x) => x.id === d.id)!;
        const len = t.end - t.start;
        if (d.kind === "move-text") {
          const start = Math.max(0, t.start + dx);
          p.live(updateText(base, d.id, { start: r3(start), end: r3(start + len) }));
        } else if (d.kind === "text-start") {
          p.live(updateText(base, d.id, { start: r3(Math.min(t.end - 0.2, Math.max(0, t.start + dx))) }));
        } else {
          p.live(updateText(base, d.id, { end: r3(Math.max(t.start + 0.2, t.end + dx)) }));
        }
      }
    };
    const up = (ev: PointerEvent) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      setDrag(null);
      if (d.kind === "move-clip") {
        const dxPx = ev.clientX - x0;
        if (Math.abs(dxPx) > 4) {
          const items = layoutClips(base.clips);
          const me = items.find((x) => x.clip.id === d.id)!;
          const centre = (me.start + me.end) / 2 + dxPx / pps;
          const target = items.filter((x) => x.clip.id !== d.id && (x.start + x.end) / 2 < centre).length;
          p.apply(moveClip(base, d.id, target));
        } else {
          p.player?.seek(timeFromX(ev.clientX));
        }
      } else p.end();
      p.player?.invalidate();
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  }

  const ticks: number[] = [];
  for (let t = 0; t * pps < width; t += step) ticks.push(t);

  return (
    <div ref={scrollRef} className="relative overflow-x-auto overflow-y-hidden rounded-2xl border border-zinc-200/80 bg-white select-none">
      <div className="relative" style={{ width }}>
        {/* ruler */}
        <div className="relative h-7 cursor-text border-b border-zinc-100 bg-zinc-50/70" onPointerDown={scrub}>
          {ticks.map((t) => (
            <div key={t} className="absolute top-0 h-full border-l border-zinc-200 pl-1 text-[10px] tabular-nums leading-7 text-zinc-400" style={{ left: PAD + t * pps }}>
              {formatTime(t, false)}
            </div>
          ))}
        </div>

        {/* video track */}
        <div className="relative h-[72px] border-b border-zinc-100" onPointerDown={scrub}>
          {placed.length === 0 && (
            <p className="absolute inset-y-0 flex items-center text-xs text-zinc-400" style={{ left: PAD }}>
              Klick links in der Mediathek auf ein Video, um es hier anzuhängen.
            </p>
          )}
          {placed.map(({ clip, start }) => {
            const a = assets.get(clip.assetId);
            const isSel = selection?.type === "clip" && selection.id === clip.id;
            const dragging = drag?.kind === "move-clip" && drag.id === clip.id && drag.moved;
            const w = Math.max(6, clipDuration(clip) * pps);
            return (
              <div
                key={clip.id}
                className={cx(
                  "group absolute top-2 h-14 overflow-hidden rounded-lg bg-zinc-800 ring-2 transition-shadow",
                  isSel ? "z-10 ring-brand-500" : "ring-white hover:ring-brand-200",
                  !a && "bg-pink-700",
                  dragging && "z-20 opacity-80 shadow-xl",
                )}
                style={{
                  left: PAD + start * pps,
                  width: w,
                  transform: dragging ? `translateX(${drag.dx}px)` : undefined,
                  backgroundImage: a?.thumbUrl ? `url(${a.thumbUrl})` : undefined,
                  backgroundSize: "auto 100%",
                  backgroundRepeat: "repeat-x",
                }}
                onPointerDown={(e) => {
                  p.onSelect({ type: "clip", id: clip.id });
                  startDrag(e, { kind: "move-clip", id: clip.id, dx: 0, moved: false });
                }}
              >
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
                {w > 50 && (
                  <div className="pointer-events-none absolute inset-x-2 bottom-1 flex items-center justify-between gap-1 text-[10px] font-medium text-white">
                    <span className="truncate">{a?.name ?? "Video fehlt"}</span>
                    <span className="shrink-0 tabular-nums opacity-80">{formatTime(clipDuration(clip))}</span>
                  </div>
                )}
                {clip.volume === 0 && <span className="pointer-events-none absolute right-1.5 top-1 rounded bg-black/60 px-1 text-[9px] text-white">stumm</span>}
                <Handle side="left" active={isSel} onPointerDown={(e) => startDrag(e, { kind: "trim-in", id: clip.id })} />
                <Handle side="right" active={isSel} onPointerDown={(e) => startDrag(e, { kind: "trim-out", id: clip.id })} />
              </div>
            );
          })}
        </div>

        {/* text track */}
        <div className="relative h-10" onPointerDown={scrub}>
          {timeline.texts.map((t) => {
            const isSel = selection?.type === "text" && selection.id === t.id;
            return (
              <div
                key={t.id}
                className={cx(
                  "group absolute top-1.5 flex h-7 cursor-grab items-center gap-1 overflow-hidden rounded-md px-2 text-[11px] font-medium ring-2 active:cursor-grabbing",
                  isSel ? "z-10 bg-amber-300 text-amber-950 ring-amber-500" : "bg-amber-100 text-amber-900 ring-white hover:ring-amber-300",
                )}
                style={{ left: PAD + t.start * pps, width: Math.max(8, (t.end - t.start) * pps) }}
                onPointerDown={(e) => {
                  p.onSelect({ type: "text", id: t.id });
                  startDrag(e, { kind: "move-text", id: t.id });
                }}
              >
                <Type size={11} className="shrink-0" />
                <span className="truncate">{t.text || "Text"}</span>
                <Handle side="left" active={isSel} small onPointerDown={(e) => startDrag(e, { kind: "text-start", id: t.id })} />
                <Handle side="right" active={isSel} small onPointerDown={(e) => startDrag(e, { kind: "text-end", id: t.id })} />
              </div>
            );
          })}
        </div>

        <Playhead player={p.player} pps={pps} scrollRef={scrollRef} height={7 * 4 + 72 + 40} />
      </div>
    </div>
  );
}

function Handle({ side, active, small, onPointerDown }: { side: "left" | "right"; active: boolean; small?: boolean; onPointerDown: (e: ReactPointerEvent) => void }) {
  return (
    <div
      onPointerDown={onPointerDown}
      className={cx(
        "absolute inset-y-0 z-10 flex w-2.5 cursor-ew-resize items-center justify-center transition-opacity",
        side === "left" ? "left-0" : "right-0",
        small ? "bg-amber-500/80" : "bg-brand-500",
        active ? "opacity-100" : "opacity-0 group-hover:opacity-100",
      )}
    >
      <span className="h-1/3 w-0.5 rounded bg-white/90" />
    </div>
  );
}

function Playhead({ player, pps, scrollRef, height }: { player: Player | null; pps: number; scrollRef: React.RefObject<HTMLDivElement | null>; height: number }) {
  const subscribe = player?.subscribe ?? noop;
  const time = useSyncExternalStore(subscribe, () => player?.time ?? 0, () => 0);
  const playing = useSyncExternalStore(subscribe, () => player?.playing ?? false, () => false);
  const x = PAD + time * pps;

  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !playing) return;
    if (x > el.scrollLeft + el.clientWidth - 40 || x < el.scrollLeft) el.scrollLeft = x - 40;
  }, [x, playing, scrollRef]);

  return (
    <div className="pointer-events-none absolute top-0 z-30" style={{ left: x, height }}>
      <div className="absolute -left-[5px] top-0 h-3 w-[11px] rounded-b-sm bg-pink-500" />
      <div className="absolute left-0 top-0 h-full w-px bg-pink-500" />
    </div>
  );
}

const noop = () => () => {};
const r3 = (v: number) => Math.round(v * 1000) / 1000;
