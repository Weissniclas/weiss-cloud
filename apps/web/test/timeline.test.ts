import { describe, expect, it } from "vitest";
import {
  clipAt, exportBitrate, layoutClips, moveClip, newClip, placeSource, removeClip, sanitizeTimeline, splitAt, textsAt, totalDuration, trimClip,
  type Timeline,
} from "../lib/video/timeline";

const tl = (): Timeline => ({
  clips: [{ ...newClip("a", "asset1", 10), in: 2, out: 6 }, newClip("b", "asset2", 3)],
  texts: [],
});

describe("layout", () => {
  it("places clips back to back", () => {
    expect(layoutClips(tl().clips).map((p) => [p.start, p.end])).toEqual([[0, 4], [4, 7]]);
    expect(totalDuration(tl())).toBe(7);
  });
  it("maps output time to source time", () => {
    const placed = layoutClips(tl().clips);
    expect(clipAt(placed, 1)).toMatchObject({ index: 0, source: 3 });
    expect(clipAt(placed, 4)).toMatchObject({ index: 1, source: 0 });
    expect(clipAt(placed, 7)).toMatchObject({ index: 1, source: 3 }); // end shows last frame
    expect(clipAt(placed, 7.5)).toBeNull();
    expect(clipAt([], 0)).toBeNull();
  });
});

describe("editing", () => {
  it("splits at the playhead into two adjacent clips", () => {
    const { timeline, clipId } = splitAt(tl(), 1.5, "c");
    expect(clipId).toBe("c");
    expect(timeline.clips.map((c) => [c.id, c.in, c.out])).toEqual([["a", 2, 3.5], ["c", 3.5, 6], ["b", 0, 3]]);
    expect(totalDuration(timeline)).toBe(7);
  });
  it("does not split right at an edge", () => {
    expect(splitAt(tl(), 4.05, "c").clipId).toBeNull();
    expect(splitAt(tl(), 99, "c").clipId).toBeNull();
  });
  it("trims within the source and keeps a minimum length", () => {
    const c = tl().clips[0];
    expect(trimClip(c, "in", -3, 10)).toEqual({ in: 0, out: 6 });
    expect(trimClip(c, "in", 5.95, 10)).toEqual({ in: 5.8, out: 6 });
    expect(trimClip(c, "out", 20, 10)).toEqual({ in: 2, out: 10 });
    expect(trimClip(c, "out", 20, null)).toEqual({ in: 2, out: 20 });
  });
  it("moves and removes clips", () => {
    expect(moveClip(tl(), "a", 5).clips.map((c) => c.id)).toEqual(["b", "a"]);
    expect(removeClip(tl(), "a").clips.map((c) => c.id)).toEqual(["b"]);
  });
});

describe("texts", () => {
  it("only shows non-empty texts inside their time range", () => {
    const base = sanitizeTimeline({ texts: [{ id: "t", text: "Hi", start: 1, end: 2 }, { id: "e", text: "  ", start: 0, end: 5 }] });
    expect(textsAt(base.texts, 1.5).map((t) => t.id)).toEqual(["t"]);
    expect(textsAt(base.texts, 2)).toEqual([]);
  });
});

describe("placeSource", () => {
  it("covers a 9:16 frame with a 16:9 source, centred by default", () => {
    const r = placeSource(1920, 1080, 1080, 1920, { fit: "cover", zoom: 1, focusX: 0.5, focusY: 0.5 });
    expect(r.h).toBe(1920);
    expect(Math.round(r.w)).toBe(3413);
    expect(Math.round(r.x)).toBe(-1167);
  });
  it("focus moves the visible part, contain letterboxes", () => {
    expect(placeSource(1920, 1080, 1080, 1920, { fit: "cover", zoom: 1, focusX: 0, focusY: 0.5 }).x).toBeCloseTo(0);
    const r = placeSource(1920, 1080, 1080, 1920, { fit: "contain", zoom: 1, focusX: 0.5, focusY: 0.5 });
    expect(r.w).toBe(1080);
    expect(r.y).toBeGreaterThan(0);
  });
});

describe("sanitizeTimeline", () => {
  it("drops garbage and clamps values", () => {
    const t = sanitizeTimeline({
      clips: [
        { id: "ok", assetId: "x", in: 5, out: 2, volume: 9, zoom: 0, fit: "weird" },
        { id: "<script>", assetId: "x" },
        "nope",
      ],
      texts: [{ id: "t", text: "A".repeat(500), color: "red", start: -1, end: -5 }],
    });
    expect(t.clips).toHaveLength(1);
    expect(t.clips[0]).toMatchObject({ in: 5, out: 5.2, volume: 1, zoom: 1, fit: "cover" });
    expect(t.texts[0].text).toHaveLength(300);
    expect(t.texts[0]).toMatchObject({ color: "#ffffff", start: 0, end: 0.1 });
    expect(sanitizeTimeline(null)).toEqual({ clips: [], texts: [] });
  });
});

describe("exportBitrate", () => {
  it("is high for short reels and shrinks for long videos to stay under the upload limit", () => {
    expect(exportBitrate(30, 1080, 1920)).toBe(10_000_000);
    const long = exportBitrate(300, 1080, 1920);
    expect(long).toBeLessThan(1_300_000);
    expect((long + 128_000) * 300 / 8).toBeLessThan(50 * 1024 * 1024);
  });
});
