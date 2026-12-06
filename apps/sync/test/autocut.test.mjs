import assert from "node:assert/strict";
import { test } from "node:test";
import {
  allWords, buildAss, buildFilterGraph, buildSlog3Cube, cutDuration, gammaFromSidecar, gradePixel, looksLikeLog, mapTime,
  segmentsFromRanges, slog3ToLinear,
} from "../autocut.mjs";

const words = [
  { w: "Was", s: 1.0, e: 1.2 },
  { w: "ist", s: 1.25, e: 1.4 },
  { w: "das?", s: 1.45, e: 1.8 },
  // long pause
  { w: "Ein", s: 3.0, e: 3.2 },
  { w: "Nerv.", s: 3.25, e: 3.6 },
  { w: "Ähm", s: 5.0, e: 5.3 },
];

test("segments: pauses inside a range become jump cuts, boundaries snap to frames", () => {
  const seg = segmentsFromRanges(words, [{ from: 0, to: 4 }], { fps: 25 });
  assert.equal(seg.length, 2);
  assert.deepEqual(seg.map((s) => s.words), [[0, 1, 2], [3, 4]]);
  for (const s of seg) {
    assert.ok(Math.abs(s.start * 25 - Math.round(s.start * 25)) < 1e-6);
    assert.ok(Math.abs(s.end * 25 - Math.round(s.end * 25)) < 1e-6);
  }
  assert.ok(seg[0].start <= 1.0 && seg[0].end >= 1.8);
});

test("segments: only chosen ranges, clamped to the clip duration", () => {
  const seg = segmentsFromRanges(words, [{ from: 5, to: 5 }], { fps: 25, duration: 5.32 });
  assert.equal(seg.length, 1);
  assert.ok(seg[0].end <= 5.32);
  assert.deepEqual(allWords(words), [{ from: 0, to: 5 }]);
});

test("mapTime follows the cut", () => {
  const seg = [{ start: 1, end: 2, words: [] }, { start: 5, end: 6, words: [] }];
  assert.equal(mapTime(seg, 1.5), 0.5);
  assert.equal(mapTime(seg, 5.25), 1.25);
  assert.equal(mapTime(seg, 3), null);
  assert.equal(cutDuration(seg), 2);
});

test("captions: one cue per word (short words joined), all inside the reel", () => {
  const seg = segmentsFromRanges(words, [{ from: 0, to: 4 }], { fps: 25 });
  const ass = buildAss(words, seg);
  const cues = ass.split("\n").filter((l) => l.startsWith("Dialogue:"));
  assert.ok(cues.some((l) => l.endsWith("Was ist")));
  assert.ok(cues.some((l) => l.endsWith("Nerv.")));
  assert.ok(!ass.includes("Ähm"));
  assert.match(ass, /PlayResX: 1080/);
});

test("S-Log3 grade: published curve anchors and a sane mid grey", () => {
  assert.ok(Math.abs(slog3ToLinear(420 / 1023) - 0.18) < 1e-6); // 18 % grey sits at code 420
  assert.ok(Math.abs(slog3ToLinear(95 / 1023)) < 0.0001); // black
  const grey = gradePixel([420 / 1023, 420 / 1023, 420 / 1023]);
  assert.ok(grey[1] > 0.4 && grey[1] < 0.7, `mid grey ${grey[1]}`);
  const cube = buildSlog3Cube(5).trim().split("\n");
  assert.equal(cube.filter((l) => /^[\d.]+ [\d.]+ [\d.]+$/.test(l)).length, 125);
});

test("log detection: Sony sidecar and tonal-range fallback", () => {
  assert.equal(gammaFromSidecar('<Item name="CaptureGammaEquation" value="s-log3"/>'), "s-log3");
  assert.equal(gammaFromSidecar("<x/>"), null);
  assert.equal(looksLikeLog([{ low: 0.25, high: 0.62, avg: 0.42 }]), true);
  assert.equal(looksLikeLog([{ low: 0.02, high: 0.98, avg: 0.45 }]), false);
});

test("filter graph: one select, one trim per segment, flashes and captions", () => {
  const seg = [{ start: 1, end: 2, words: [] }, { start: 5, end: 6.5, words: [] }];
  const g = buildFilterGraph({ segments: seg, lutPath: "/tmp/a b/x.cube", assPath: "/tmp/c.ass", fontsDir: "/System/Library/Fonts", flashes: [{ color: "red", at: 1.2 }] });
  assert.match(g, /select='between\(t,1\.0000,1\.9995\)\+between\(t,5\.0000,6\.4995\)'/);
  assert.match(g, /asplit=2\[a0\]\[a1\]/);
  assert.match(g, /concat=n=2:v=0:a=1/);
  assert.match(g, /lut3d=file='\/tmp\/a b\/x\.cube'/);
  assert.match(g, /drawbox=.*0xef4444@0\.3.*between\(t,1\.200,1\.700\)/);
});
