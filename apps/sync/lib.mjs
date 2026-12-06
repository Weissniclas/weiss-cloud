// Pure helpers (unit-tested in test/lib.test.mjs).

export const VIDEO_EXT = /\.(mp4|mov|m4v)$/i;
export const MAX_UPLOAD_BYTES = 50 * 1024 * 1024;
export const DONE_DIR = "Hochgeladen";
export const ERROR_DIR = "Fehler";
export const ID_FILE = ".weiss-client-id";
/** Camera originals go here: they are converted to an editable proxy and land in the video studio (not the planner). */
export const RAW_DIR = "Rohmaterial";

/** Finder-safe folder name for a client. */
export function folderName(name) {
  const cleaned = name.replace(/[/:\\]/g, "-").replace(/[\u0000-\u001f]/g, "").replace(/\s+/g, " ").trim();
  return cleaned.replace(/^\.+/, "").slice(0, 80) || "Kunde";
}

/** A file counts as finished when size and mtime didn't change between two scans and it is quiet for `quietMs`. */
export function isStable(prev, cur, now, quietMs = 20_000) {
  return Boolean(prev) && prev.size === cur.size && prev.mtimeMs === cur.mtimeMs && cur.size > 0 && now - cur.mtimeMs >= quietMs;
}

/** Parses `ffmpeg -i` stderr: duration, display size (rotation aware). */
export function parseProbe(stderr) {
  const d = stderr.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  const duration = d ? Number(d[1]) * 3600 + Number(d[2]) * 60 + Number(d[3]) : null;
  const v = stderr.match(/Stream #\S+.*?Video:.*?(\d{2,5})x(\d{2,5})/);
  let width = v ? Number(v[1]) : null;
  let height = v ? Number(v[2]) : null;
  const rot = stderr.match(/rotation of (-?\d+(?:\.\d+)?) degrees/) ?? stderr.match(/rotate\s*:\s*(-?\d+)/);
  if (rot && Math.abs(Number(rot[1])) % 180 === 90 && width && height) [width, height] = [height, width];
  const f = stderr.match(/Stream #\S+.*?Video:.*?(\d+(?:\.\d+)?) fps/);
  const fps = f ? Number(f[1]) : null;
  return { duration, width, height, fps };
}

/** Video bitrate that keeps the result below the upload limit. */
export function targetBitrate(durationSec, targetBytes = 46 * 1024 * 1024, audioBps = 128_000) {
  return Math.floor((targetBytes * 8) / durationSec - audioBps);
}

/** "2026-11-28 18-05 Name.mp4" without clobbering existing files. */
export function archivedName(name, date, exists) {
  const stamp = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  let candidate = `${stamp} ${name}`;
  for (let i = 2; exists(candidate); i++) candidate = `${stamp} (${i}) ${name}`;
  return candidate;
}

/** Network problems and server errors are retried later; everything else goes to "Fehler". */
export function isRetryable(err) {
  return err?.retryable === true || err?.name === "TypeError" || err?.code === "ECONNRESET" || err?.code === "ENOTFOUND";
}

/**
 * Proxy settings for raw footage: as sharp as the 50 MB upload limit allows (max 12 Mbit/s),
 * 1080p when the bitrate carries it, else 720p. Returns null when the clip is too long for usable quality.
 */
export function proxyPlan(durationSec, targetBytes = 46 * 1024 * 1024) {
  if (!durationSec || durationSec <= 0) return null;
  const vbps = Math.min(12_000_000, targetBitrate(durationSec, targetBytes));
  if (vbps < 700_000) return null;
  return { vbps, shortSide: vbps >= 3_000_000 ? 1080 : 720 };
}
