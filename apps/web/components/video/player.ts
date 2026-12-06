// Live preview: plays the timeline with one hidden <video> per source and composes every frame onto a canvas
// with the same drawFrame() the export uses.
import { drawFrame } from "@/lib/video/draw";
import { clipAt, layoutClips, totalDuration, type Timeline } from "@/lib/video/timeline";
import type { StudioAsset } from "./types";

const SAME_POSITION = 0.15; // seconds; below this a cut within the same source plays through without seeking

export class Player {
  time = 0;
  playing = false;
  private timeline: Timeline = { clips: [], texts: [] };
  private assets = new Map<string, StudioAsset>();
  private videos = new Map<string, HTMLVideoElement>();
  private active: { clipId: string; el: HTMLVideoElement } | null = null;
  private listeners = new Set<() => void>();
  private canvas: HTMLCanvasElement | null = null;
  private host: HTMLElement | null = null;
  private raf = 0;
  private dirty = 3;
  private unlocked = false;
  onDuration?: (assetId: string, duration: number) => void;

  /** Starts the render loop (called from an effect, so nothing runs during server rendering). */
  start(onDuration?: (assetId: string, duration: number) => void) {
    if (onDuration) this.onDuration = onDuration;
    if (!this.raf) this.raf = requestAnimationFrame(this.tick);
  }

  // --- external store for React (useSyncExternalStore) ---
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  };
  getTime = () => this.time;
  getPlaying = () => this.playing;
  private emit() {
    for (const fn of this.listeners) fn();
  }

  attach(canvas: HTMLCanvasElement | null, host: HTMLElement | null) {
    this.canvas = canvas;
    this.host = host;
    if (host) for (const el of this.videos.values()) host.append(el);
    this.dirty = 3;
  }

  update(timeline: Timeline, assets: StudioAsset[]) {
    this.timeline = timeline;
    this.assets = new Map(assets.map((a) => [a.id, a]));
    const total = totalDuration(timeline);
    if (this.time > total) this.time = total;
    // preload every source on the timeline
    for (const c of timeline.clips) this.video(c.assetId);
    this.dirty = 3;
    this.emit();
  }

  get duration() {
    return totalDuration(this.timeline);
  }

  private video(assetId: string) {
    let el = this.videos.get(assetId);
    if (!el) {
      el = document.createElement("video");
      el.preload = "auto";
      el.playsInline = true;
      el.style.cssText = "position:absolute;inset:0;width:100%;height:100%;opacity:0;pointer-events:none";
      const asset = this.assets.get(assetId);
      if (asset) el.src = asset.url;
      const mark = () => (this.dirty = 3);
      el.addEventListener("seeked", mark);
      el.addEventListener("loadeddata", mark);
      el.addEventListener("loadedmetadata", () => {
        if (Number.isFinite(el!.duration)) this.onDuration?.(assetId, el!.duration);
      });
      this.host?.append(el);
      this.videos.set(assetId, el);
    }
    return el;
  }

  /** Must be called from a user gesture: browsers only allow sound after one. */
  play() {
    const total = this.duration;
    if (total <= 0) return;
    if (this.time >= total - 0.05) this.time = 0;
    if (!this.unlocked) {
      // Unlock every source once inside the gesture so later clip switches may play with sound.
      for (const el of this.videos.values()) {
        const v = el.volume;
        el.volume = 0;
        el.play().then(() => { if (this.active?.el !== el) el.pause(); el.volume = v; }).catch(() => { el.volume = v; });
      }
      this.unlocked = true;
    }
    this.playing = true;
    this.active = null;
    this.emit();
  }

  pause() {
    this.playing = false;
    for (const el of this.videos.values()) el.pause();
    this.active = null;
    this.dirty = 3;
    this.emit();
  }

  toggle() {
    if (this.playing) this.pause();
    else this.play();
  }

  seek(t: number) {
    this.time = Math.max(0, Math.min(this.duration, t));
    this.active = null;
    if (this.playing) for (const el of this.videos.values()) el.pause();
    this.dirty = 3;
    this.emit();
  }

  /** Redraw on the next frame (e.g. after a text or crop change). */
  invalidate() {
    this.dirty = 3;
  }

  /** Stops the loop and releases all video elements. start() + update() bring it back (React strict mode remounts). */
  destroy() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.playing = false;
    this.active = null;
    for (const el of this.videos.values()) {
      el.pause();
      el.removeAttribute("src");
      el.load();
      el.remove();
    }
    this.videos.clear();
  }

  private tick = () => {
    this.raf = requestAnimationFrame(this.tick);
    const placed = layoutClips(this.timeline.clips);
    const at = clipAt(placed, this.time);

    if (this.playing) {
      if (!at) {
        this.time = this.duration;
        this.pause();
      } else {
        const el = this.video(at.clip.assetId);
        if (!this.active || this.active.clipId !== at.clip.id || this.active.el !== el) {
          if (this.active && this.active.el !== el) this.active.el.pause();
          if (Math.abs(el.currentTime - at.source) > SAME_POSITION || this.active?.el !== el) el.currentTime = at.source;
          el.volume = at.clip.volume;
          if (el.paused) el.play().catch(() => this.pause());
          this.active = { clipId: at.clip.id, el };
        } else if (!el.seeking) {
          el.volume = at.clip.volume;
          if (el.currentTime >= at.clip.out - 0.01 || el.ended) {
            // jump to the next clip; the last one ends playback
            this.time = at.end + 0.0005;
            if (this.time >= this.duration) {
              this.time = this.duration;
              this.pause();
            }
          } else {
            this.time = at.start + Math.max(0, el.currentTime - at.clip.in);
          }
        }
        this.emit();
      }
    } else if (at) {
      const el = this.video(at.clip.assetId);
      if (!el.seeking && el.readyState >= 1 && Math.abs(el.currentTime - at.source) > 0.02) el.currentTime = at.source;
    }

    if (!this.canvas || (!this.playing && this.dirty <= 0)) return;
    this.dirty--;
    const ctx = this.canvas.getContext("2d");
    if (!ctx) return;
    const now = clipAt(placed, this.time);
    const el = now ? this.videos.get(now.clip.assetId) : undefined;
    const src = el && el.readyState >= 2 && el.videoWidth > 0 ? { image: el, width: el.videoWidth, height: el.videoHeight } : null;
    drawFrame(ctx, this.canvas.width, this.canvas.height, src, now?.clip ?? null, this.timeline.texts, this.time);
  };
}
