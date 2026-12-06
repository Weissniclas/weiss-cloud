import assert from "node:assert/strict";
import { test } from "node:test";
import { archivedName, folderName, isRetryable, isStable, parseProbe, targetBitrate } from "../lib.mjs";

test("folderName makes Finder-safe names", () => {
  assert.equal(folderName("Bäckerei Müller / Filiale: Nord"), "Bäckerei Müller - Filiale- Nord");
  assert.equal(folderName("..versteckt"), "versteckt");
  assert.equal(folderName("   "), "Kunde");
});

test("isStable waits for two identical scans and a quiet period", () => {
  const now = 1_000_000;
  const cur = { size: 100, mtimeMs: now - 30_000 };
  assert.equal(isStable(undefined, cur, now), false);
  assert.equal(isStable({ size: 90, mtimeMs: cur.mtimeMs }, cur, now), false);
  assert.equal(isStable({ ...cur }, { size: 100, mtimeMs: now - 5_000 }, now), false);
  assert.equal(isStable({ ...cur }, cur, now), true);
  assert.equal(isStable({ size: 0, mtimeMs: cur.mtimeMs }, { size: 0, mtimeMs: cur.mtimeMs }, now), false);
});

test("parseProbe reads duration, size and rotation", () => {
  const out = `Input #0, mov,mp4
  Duration: 00:01:02.50, start: 0.000000, bitrate: 9000 kb/s
  Stream #0:0[0x1](und): Video: h264 (High) (avc1 / 0x31637661), yuv420p(tv, bt709), 1920x1080, 8000 kb/s, 30 fps
      Side data:
        displaymatrix: rotation of -90.00 degrees
  Stream #0:1[0x2](und): Audio: aac (LC), 48000 Hz, stereo`;
  assert.deepEqual(parseProbe(out), { duration: 62.5, width: 1080, height: 1920, fps: 30 });
  assert.deepEqual(parseProbe("garbage"), { duration: null, width: null, height: null, fps: null });
});

test("targetBitrate fits 46 MB", () => {
  assert.equal(targetBitrate(60), Math.floor((46 * 1024 * 1024 * 8) / 60 - 128_000));
});

test("archivedName avoids collisions", () => {
  const taken = new Set(["2026-11-28 a.mp4"]);
  assert.equal(archivedName("a.mp4", new Date(2026, 10, 28), (n) => taken.has(n)), "2026-11-28 (2) a.mp4");
});

test("isRetryable separates network/server errors from real failures", () => {
  assert.equal(isRetryable(new TypeError("fetch failed")), true);
  assert.equal(isRetryable({ retryable: true }), true);
  assert.equal(isRetryable(new Error("Kein Zugriff")), false);
});

test("proxyPlan keeps raw proxies sharp but under the upload limit", async () => {
  const { proxyPlan } = await import("../lib.mjs");
  assert.deepEqual(proxyPlan(20), { vbps: 12_000_000, shortSide: 1080 });
  const long = proxyPlan(235); // 3:55 Sony clip
  assert.equal(long.shortSide, 720);
  assert.ok(((long.vbps + 128_000) * 235) / 8 < 50 * 1024 * 1024);
  assert.equal(proxyPlan(1200), null);
  assert.equal(proxyPlan(null), null);
});
