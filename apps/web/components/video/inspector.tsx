"use client";

import type { ReactNode } from "react";
import { Copy, Maximize, Minimize, RotateCcw, Scissors, Trash2, Volume2, VolumeX } from "lucide-react";
import { cx } from "@/components/ui";
import { clipDuration, formatTime, MIN_CLIP_SEC, type Clip, type TextOverlay } from "@/lib/video/timeline";
import type { StudioAsset } from "./types";

const BASE_COLORS = ["#ffffff", "#000000", "#facc15", "#f43f5e", "#22c55e", "#3b82f6"];

type Common = { begin: () => void; end: () => void };

export function ClipInspector({
  clip, asset, sourceDuration, onLive, onApply, onSplit, onDuplicate, onDelete, begin, end,
}: Common & {
  clip: Clip;
  asset: StudioAsset | undefined;
  sourceDuration: number | null;
  onLive: (patch: Partial<Clip>) => void;
  onApply: (patch: Partial<Clip>) => void;
  onSplit: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const max = sourceDuration ?? clip.out;
  return (
    <div className="space-y-5">
      <Header title="Clip" subtitle={asset?.name ?? "Video fehlt"} />

      <Group label="Zuschnitt im Original">
        <div className="grid grid-cols-2 gap-2">
          <NumberField label="Start (s)" value={clip.in} min={0} max={clip.out - MIN_CLIP_SEC} onChange={(v) => onApply({ in: v })} />
          <NumberField label="Ende (s)" value={clip.out} min={clip.in + MIN_CLIP_SEC} max={max} onChange={(v) => onApply({ out: v })} />
        </div>
        <p className="text-xs text-zinc-500">Länge {formatTime(clipDuration(clip))}{sourceDuration ? ` von ${formatTime(sourceDuration)}` : ""} · Ränder in der Timeline ziehen zum Kürzen</p>
      </Group>

      <Group label="Ton">
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => onApply({ volume: clip.volume > 0 ? 0 : 1 })} className="rounded-lg p-1.5 text-zinc-600 hover:bg-zinc-100" title={clip.volume > 0 ? "Stumm schalten" : "Ton an"}>
            {clip.volume > 0 ? <Volume2 size={16} /> : <VolumeX size={16} />}
          </button>
          <Slider value={clip.volume} min={0} max={1} step={0.01} begin={begin} end={end} onChange={(v) => onLive({ volume: v })} />
          <span className="w-10 text-right text-xs tabular-nums text-zinc-500">{Math.round(clip.volume * 100)} %</span>
        </div>
      </Group>

      <Group label="Bildausschnitt">
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-zinc-100/80 p-1">
          <Seg active={clip.fit === "cover"} onClick={() => onApply({ fit: "cover" })}><Maximize size={13} /> Füllen</Seg>
          <Seg active={clip.fit === "contain"} onClick={() => onApply({ fit: "contain" })}><Minimize size={13} /> Ganz zeigen</Seg>
        </div>
        <LabeledSlider label="Zoom" display={`${clip.zoom.toFixed(2)}×`} value={clip.zoom} min={1} max={3} step={0.01} begin={begin} end={end} onChange={(v) => onLive({ zoom: v })} />
        <LabeledSlider label="Horizontal" display={`${Math.round(clip.focusX * 100)} %`} value={clip.focusX} min={0} max={1} step={0.005} begin={begin} end={end} onChange={(v) => onLive({ focusX: v })} />
        <LabeledSlider label="Vertikal" display={`${Math.round(clip.focusY * 100)} %`} value={clip.focusY} min={0} max={1} step={0.005} begin={begin} end={end} onChange={(v) => onLive({ focusY: v })} />
        <p className="text-xs text-zinc-500">Tipp: Im Vorschaubild ziehen verschiebt den Ausschnitt.</p>
        <button type="button" onClick={() => onApply({ zoom: 1, focusX: 0.5, focusY: 0.5 })} className="inline-flex items-center gap-1 text-xs text-zinc-500 hover:text-zinc-900">
          <RotateCcw size={12} /> Ausschnitt zurücksetzen
        </button>
      </Group>

      <div className="flex flex-wrap gap-1.5 border-t border-zinc-100 pt-4">
        <SmallButton onClick={onSplit}><Scissors size={13} /> Teilen</SmallButton>
        <SmallButton onClick={onDuplicate}><Copy size={13} /> Duplizieren</SmallButton>
        <SmallButton onClick={onDelete} danger><Trash2 size={13} /> Entfernen</SmallButton>
      </div>
    </div>
  );
}

export function TextInspector({
  text, brandColors, onLive, onApply, onDelete, onDuplicate, begin, end,
}: Common & {
  text: TextOverlay;
  brandColors: string[];
  onLive: (patch: Partial<TextOverlay>) => void;
  onApply: (patch: Partial<TextOverlay>) => void;
  onDelete: () => void;
  onDuplicate: () => void;
}) {
  const colors = [...new Set([...brandColors, ...BASE_COLORS])].slice(0, 12);
  return (
    <div className="space-y-5">
      <Header title="Text" subtitle={`${formatTime(text.start)} – ${formatTime(text.end)}`} />
      <textarea
        value={text.text}
        rows={3}
        maxLength={300}
        onFocus={begin}
        onBlur={end}
        onChange={(e) => onLive({ text: e.target.value })}
        className="w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm shadow-xs outline-none focus:border-brand-400 focus:ring-4 focus:ring-brand-100"
        placeholder="Text eingeben …"
      />
      <Group label="Zeit">
        <div className="grid grid-cols-2 gap-2">
          <NumberField label="Von (s)" value={text.start} min={0} max={text.end - 0.1} onChange={(v) => onApply({ start: v })} />
          <NumberField label="Bis (s)" value={text.end} min={text.start + 0.1} max={86_400} onChange={(v) => onApply({ end: v })} />
        </div>
      </Group>
      <Group label="Aussehen">
        <LabeledSlider label="Größe" display={`${Math.round(text.size * 1000) / 10}`} value={text.size} min={0.03} max={0.16} step={0.001} begin={begin} end={end} onChange={(v) => onLive({ size: v })} />
        <LabeledSlider label="Position" display={text.y < 0.34 ? "oben" : text.y > 0.66 ? "unten" : "Mitte"} value={text.y} min={0.05} max={0.95} step={0.005} begin={begin} end={end} onChange={(v) => onLive({ y: v })} />
        <div>
          <p className="mb-1.5 text-xs text-zinc-500">Schriftfarbe{brandColors.length ? " (Markenfarben zuerst)" : ""}</p>
          <Swatches colors={colors} value={text.color} onPick={(c) => onApply({ color: c })} />
        </div>
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-zinc-100/80 p-1">
          <Seg active={text.style === "box"} onClick={() => onApply({ style: "box" })}>Box</Seg>
          <Seg active={text.style === "shadow"} onClick={() => onApply({ style: "shadow" })}>Kontur</Seg>
          <Seg active={text.style === "plain"} onClick={() => onApply({ style: "plain" })}>Schlicht</Seg>
        </div>
        {text.style === "box" && (
          <div>
            <p className="mb-1.5 text-xs text-zinc-500">Boxfarbe</p>
            <Swatches colors={colors} value={text.boxColor} onPick={(c) => onApply({ boxColor: c })} />
          </div>
        )}
        <label className="flex items-center gap-2 text-sm text-zinc-700">
          <input type="checkbox" checked={text.bold} onChange={(e) => onApply({ bold: e.target.checked })} className="accent-brand-600" /> Fett
        </label>
      </Group>
      <Group label="Animation">
        <div className="grid grid-cols-3 gap-1 rounded-xl bg-zinc-100/80 p-1">
          <Seg active={text.anim === "pop"} onClick={() => onApply({ anim: "pop" })}>Pop</Seg>
          <Seg active={text.anim === "fade"} onClick={() => onApply({ anim: "fade" })}>Blende</Seg>
          <Seg active={text.anim === "none"} onClick={() => onApply({ anim: "none" })}>Keine</Seg>
        </div>
      </Group>
      <div className="flex flex-wrap gap-1.5 border-t border-zinc-100 pt-4">
        <SmallButton onClick={onDuplicate}><Copy size={13} /> Duplizieren</SmallButton>
        <SmallButton onClick={onDelete} danger><Trash2 size={13} /> Entfernen</SmallButton>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

function Header({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-600">{title}</p>
      <p className="truncate text-sm font-medium text-zinc-900">{subtitle}</p>
    </div>
  );
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-2.5">
      <p className="text-xs font-semibold text-zinc-700">{label}</p>
      {children}
    </div>
  );
}

function Seg({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={cx("inline-flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium transition", active ? "bg-white text-brand-700 shadow-xs" : "text-zinc-500 hover:text-zinc-900")}>
      {children}
    </button>
  );
}

function SmallButton({ onClick, danger, children }: { onClick: () => void; danger?: boolean; children: ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={cx("inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition", danger ? "border-red-100 text-red-600 hover:bg-red-50" : "border-zinc-200 text-zinc-700 hover:border-brand-300 hover:bg-brand-50/40")}>
      {children}
    </button>
  );
}

function Slider({ value, min, max, step, onChange, begin, end }: { value: number; min: number; max: number; step: number; onChange: (v: number) => void } & Common) {
  return (
    <input
      type="range" value={value} min={min} max={max} step={step}
      onPointerDown={begin} onPointerUp={end} onKeyDown={begin} onKeyUp={end}
      onChange={(e) => onChange(Number(e.target.value))}
      className="h-1.5 w-full cursor-pointer accent-brand-600"
    />
  );
}

function LabeledSlider({ label, display, ...rest }: { label: string; display: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void } & Common) {
  return (
    <div>
      <div className="mb-1 flex justify-between text-xs text-zinc-500"><span>{label}</span><span className="tabular-nums">{display}</span></div>
      <Slider {...rest} />
    </div>
  );
}

function NumberField({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <label className="flex flex-col gap-1 text-xs text-zinc-500">
      {label}
      <input
        key={value}
        type="number" step={0.1} min={min} max={max} defaultValue={Math.round(value * 100) / 100}
        onBlur={(e) => {
          const v = Number(e.target.value);
          if (Number.isFinite(v) && Math.abs(v - value) > 0.0005) onChange(Math.round(Math.min(max, Math.max(min, v)) * 1000) / 1000);
        }}
        onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
        className="w-full rounded-lg border border-zinc-200 px-2 py-1.5 text-sm tabular-nums text-zinc-900 outline-none focus:border-brand-400 focus:ring-2 focus:ring-brand-100"
      />
    </label>
  );
}

function Swatches({ colors, value, onPick }: { colors: string[]; value: string; onPick: (c: string) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {colors.map((c) => (
        <button
          key={c} type="button" onClick={() => onPick(c)} title={c}
          className={cx("h-6 w-6 rounded-full ring-1 ring-zinc-300 transition", value === c && "ring-2 ring-brand-500 ring-offset-2")}
          style={{ background: c }}
        />
      ))}
      <label className="relative h-6 w-6 cursor-pointer overflow-hidden rounded-full bg-[conic-gradient(red,yellow,lime,cyan,blue,magenta,red)] ring-1 ring-zinc-300" title="Eigene Farbe">
        <input type="color" value={value} onChange={(e) => onPick(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" />
      </label>
    </div>
  );
}
