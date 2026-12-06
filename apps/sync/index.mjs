#!/usr/bin/env node
// Weiss Cloud Sync – watches ~/Weiss Cloud/<Kunde>/ and uploads finished videos.
//   node index.mjs pair      connect this Mac (confirm the code in the browser)
//   node index.mjs run       watch loop (started by launchd)
//   node index.mjs install   register as login item (LaunchAgent) and start
//   node index.mjs status    show configuration
import { execFile, spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";
import ffmpegPath from "ffmpeg-static";
import { createClient } from "@supabase/supabase-js";
import {
  archivedName, DONE_DIR, ERROR_DIR, folderName, ID_FILE, isRetryable, isStable, MAX_UPLOAD_BYTES, parseProbe, proxyPlan, RAW_DIR, targetBitrate, VIDEO_EXT,
} from "./lib.mjs";

const run = promisify(execFile);
const HOME = os.homedir();
const ROOT = path.join(HOME, "Weiss Cloud");
const CONFIG_DIR = path.join(HOME, "Library", "Application Support", "Weiss Cloud Sync");
const CONFIG = path.join(CONFIG_DIR, "config.json");
const DEFAULT_API = process.env.WEISS_CLOUD_URL ?? "https://weiss-cloud.vercel.app";
const LABEL = "de.weiss-cloud.sync";
const SCAN_MS = 15_000;
const CLIENTS_MS = 5 * 60_000;

const log = (...a) => console.log(new Date().toISOString(), ...a);

function readConfig() {
  try {
    return JSON.parse(fs.readFileSync(CONFIG, "utf8"));
  } catch {
    return null;
  }
}
function writeConfig(cfg) {
  fs.mkdirSync(CONFIG_DIR, { recursive: true, mode: 0o700 });
  fs.writeFileSync(CONFIG, JSON.stringify(cfg, null, 2), { mode: 0o600 });
}

function notify(title, message) {
  const esc = (s) => String(s).replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  execFile("osascript", ["-e", `display notification "${esc(message)}" with title "${esc(title)}"`], () => {});
}

class ApiError extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
    this.retryable = status >= 500 || status === 429;
  }
}

async function api(cfg, method, route, body) {
  const res = await fetch(`${cfg.apiBase}/api/sync/${route}`, {
    method,
    headers: { "content-type": "application/json", ...(cfg.token ? { authorization: `Bearer ${cfg.token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok && data.status !== "pending") throw new ApiError(data.error ?? `HTTP ${res.status}`, res.status);
  return data;
}

// ---------------------------------------------------------------- pairing

async function pair() {
  const apiBase = process.argv.includes("--api") ? process.argv[process.argv.indexOf("--api") + 1] : DEFAULT_API;
  const deviceName = `${os.hostname().replace(/\.local$/, "")}`.slice(0, 60);
  const start = await api({ apiBase }, "POST", "pair/start", { deviceName });
  console.log(`\nCode: ${start.userCode}\nBestätigen unter: ${start.verifyUrl}\n`);
  execFile("open", [start.verifyUrl], () => {});
  const deadline = Date.now() + 15 * 60_000;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 3000));
    let res;
    try {
      res = await api({ apiBase }, "POST", "pair/poll", { pairingId: start.pairingId, pollSecret: start.pollSecret });
    } catch (e) {
      if (e.status === 410) throw new Error("Code abgelaufen. Bitte neu starten.");
      continue;
    }
    if (res.status === "approved") {
      writeConfig({ apiBase, token: res.token, supabaseUrl: res.supabaseUrl, publishableKey: res.publishableKey, deviceName });
      console.log("PAIRED: Mac ist verbunden.");
      notify("Weiss Cloud Sync", "Mac ist verbunden.");
      return;
    }
  }
  throw new Error("Zeit abgelaufen. Bitte neu starten.");
}

// ---------------------------------------------------------------- folders

function scanClientFolders() {
  const map = new Map(); // clientId -> folder path
  if (!fs.existsSync(ROOT)) return map;
  for (const entry of fs.readdirSync(ROOT, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name.startsWith(".")) continue;
    const dir = path.join(ROOT, entry.name);
    try {
      const id = fs.readFileSync(path.join(dir, ID_FILE), "utf8").trim();
      if (id) map.set(id, dir);
    } catch {
      /* folder without id file: ignored */
    }
  }
  return map;
}

async function syncFolders(cfg) {
  const { clients } = await api(cfg, "GET", "clients");
  fs.mkdirSync(ROOT, { recursive: true });
  const known = scanClientFolders();
  for (const c of clients) {
    let dir = known.get(c.id);
    if (!dir) {
      dir = path.join(ROOT, folderName(c.name));
      if (fs.existsSync(dir) && fs.existsSync(path.join(dir, ID_FILE))) dir = path.join(ROOT, `${folderName(c.name)} (${c.id.slice(0, 4)})`);
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(path.join(dir, ID_FILE), c.id);
      log("Ordner angelegt:", dir);
    }
    for (const sub of [DONE_DIR, ERROR_DIR, RAW_DIR, path.join(RAW_DIR, DONE_DIR), path.join(RAW_DIR, ERROR_DIR)]) {
      fs.mkdirSync(path.join(dir, sub), { recursive: true });
    }
  }
  return scanClientFolders();
}

// ---------------------------------------------------------------- video work

export async function probe(file) {
  try {
    await run(ffmpegPath, ["-hide_banner", "-i", file]);
    return { duration: null, width: null, height: null };
  } catch (e) {
    return parseProbe(String(e.stderr ?? "")); // ffmpeg exits 1 without an output file; stderr holds the info
  }
}

export async function extractFrames(file, duration, tmp) {
  const frames = [];
  const n = 5;
  for (let i = 0; i < n; i++) {
    const t = duration ? Math.max(0, (duration * (i + 0.5)) / n) : i;
    const out = path.join(tmp, `frame-${i}.jpg`);
    try {
      await run(ffmpegPath, ["-hide_banner", "-loglevel", "error", "-y", "-ss", t.toFixed(2), "-i", file, "-frames:v", "1", "-vf", "scale=768:768:force_original_aspect_ratio=decrease", "-q:v", "4", out]);
      if (fs.existsSync(out)) frames.push(out);
    } catch {
      /* skip unreadable frame */
    }
  }
  return frames;
}

export async function compress(file, info, tmp) {
  if (!info.duration) throw new Error("Videolänge unbekannt, kann nicht verkleinern.");
  let target = 46 * 1024 * 1024;
  for (let attempt = 0; attempt < 2; attempt++) {
    const vbps = targetBitrate(info.duration, target);
    if (vbps < 700_000) throw new Error("Video ist zu lang, um unter 50 MB in guter Qualität zu bleiben.");
    const short = vbps < 3_000_000 ? 720 : 1080;
    const out = path.join(tmp, `compressed-${attempt}.mp4`);
    await encodeH264(file, out, vbps, short);
    const size = fs.statSync(out).size;
    if (size <= MAX_UPLOAD_BYTES) return out;
    target = Math.floor(target * (target / size) * 0.95);
  }
  throw new Error("Auch komprimiert noch über 50 MB. Bitte kürzer exportieren.");
}

const scaleFilter = (short) => `scale='if(gt(iw,ih),-2,min(${short},iw))':'if(gt(iw,ih),min(${short},ih),-2)',format=yuv420p`;

/**
 * Browser-friendly H.264 (8-bit 4:2:0) + AAC. Camera formats like Sony XAVC 10-bit 4:2:2 are decoded by ffmpeg.
 * Uses the Mac's hardware encoder and falls back to x264 if that is unavailable.
 */
async function encodeH264(file, out, vbps, short) {
  const common = ["-hide_banner", "-loglevel", "error", "-y", "-i", file, "-map", "0:v:0", "-map", "0:a:0?", "-vf", scaleFilter(short)];
  const rate = ["-b:v", String(vbps), "-maxrate", String(Math.round(vbps * 1.1)), "-bufsize", String(vbps * 2)];
  const tail = ["-c:a", "aac", "-b:a", "128k", "-ac", "2", "-movflags", "+faststart", out];
  const opts = { maxBuffer: 10 * 1024 * 1024 };
  try {
    await run(ffmpegPath, [...common, "-c:v", "h264_videotoolbox", "-profile:v", "high", ...rate, ...tail], opts);
  } catch (e) {
    log("Hardware-Encoder nicht verfügbar, nutze x264:", String(e.stderr ?? e.message).split("\n")[0]);
    await run(ffmpegPath, [...common, "-c:v", "libx264", "-preset", "veryfast", "-profile:v", "high", ...rate, ...tail], opts);
  }
}

/** Raw footage -> editable proxy below the upload limit. */
export async function toProxy(file, info, tmp) {
  const plan = proxyPlan(info.duration);
  if (!plan) throw new Error(info.duration ? "Clip ist zu lang für einen Proxy unter 50 MB. Bitte vorher in kürzere Stücke teilen." : "Videolänge unbekannt.");
  let { vbps } = plan;
  let best = null;
  // The hardware encoder often lands well below the target: re-encode once with a corrected bitrate
  // when much of the 50 MB stays unused (the export is rendered from this proxy), or when it overshoots.
  for (let attempt = 0; attempt < 3; attempt++) {
    const out = path.join(tmp, `proxy-${attempt}.mp4`);
    await encodeH264(file, out, vbps, plan.shortSide);
    const size = fs.statSync(out).size;
    if (size <= MAX_UPLOAD_BYTES && (!best || size > best.size)) best = { out, size };
    const ratio = (MAX_UPLOAD_BYTES * 0.88) / size;
    if (size <= MAX_UPLOAD_BYTES && (ratio < 1.4 || vbps >= 12_000_000)) break;
    vbps = Math.min(12_000_000, Math.floor(vbps * Math.min(ratio, 2.5)));
  }
  if (best) return best.out;
  throw new Error("Proxy ist noch über 50 MB. Bitte den Clip kürzen.");
}

async function uploadSigned(cfg, supabase, clientId, kind, ext, id, filePath, contentType) {
  const { path: storagePath, token } = await api(cfg, "POST", "upload-url", { clientId, kind, ext, id });
  const { error } = await supabase.storage.from("media").uploadToSignedUrl(storagePath, token, fs.readFileSync(filePath), { contentType });
  if (error) throw Object.assign(new Error(error.message), { retryable: true });
  return storagePath;
}

function moveInto(dir, subdir, file) {
  const target = path.join(dir, subdir);
  fs.mkdirSync(target, { recursive: true });
  const name = archivedName(path.basename(file), new Date(), (c) => fs.existsSync(path.join(target, c)));
  fs.renameSync(file, path.join(target, name));
  const note = file.replace(VIDEO_EXT, ".txt");
  if (fs.existsSync(note)) fs.renameSync(note, path.join(target, name.replace(VIDEO_EXT, ".txt")));
  return path.join(target, name);
}

async function processVideo(cfg, supabase, clientId, dir, file) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "weiss-sync-"));
  try {
    const info = await probe(file);
    const frames = await extractFrames(file, info.duration, tmp);
    let upload = file;
    if (fs.statSync(file).size > MAX_UPLOAD_BYTES) {
      log("Verkleinere", path.basename(file));
      upload = await compress(file, info, tmp);
    }
    const id = randomUUID();
    const ext = upload === file ? path.extname(file).slice(1).toLowerCase() : "mp4";
    const mime = ext === "mov" ? "video/quicktime" : "video/mp4";
    const storagePath = await uploadSigned(cfg, supabase, clientId, "video", ext, id, upload, mime);
    const framePaths = [];
    for (const [i, f] of frames.entries()) framePaths.push(await uploadSigned(cfg, supabase, clientId, "frame", "jpg", `${id}-${i}`, f, "image/jpeg"));
    const notePath = file.replace(VIDEO_EXT, ".txt");
    const note = fs.existsSync(notePath) ? fs.readFileSync(notePath, "utf8").slice(0, 2000) : null;
    const res = await api(cfg, "POST", "register", {
      clientId, storagePath, fileName: path.basename(file), mimeType: mime, sizeBytes: fs.statSync(upload).size,
      width: info.width, height: info.height, durationSec: info.duration, framePaths, note,
    });
    moveInto(dir, DONE_DIR, file);
    const when = res.scheduledAt
      ? new Date(res.scheduledAt).toLocaleString("de-DE", { timeZone: "Europe/Berlin", weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })
      : "ohne Termin";
    log("Hochgeladen:", path.basename(file), "→", when);
    notify(`${path.basename(dir)}: Video eingeplant`, `${path.basename(file)} · ${when}${res.captioned ? "" : " · Caption offen"}`);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

async function processRaw(cfg, supabase, clientId, dir, file) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "weiss-sync-raw-"));
  const rawDir = path.join(dir, RAW_DIR);
  try {
    const info = await probe(file);
    const frames = await extractFrames(file, info.duration, tmp);
    log("Wandle Rohmaterial um", path.basename(file));
    const proxy = await toProxy(file, info, tmp);
    const id = randomUUID();
    const storagePath = await uploadSigned(cfg, supabase, clientId, "raw", "mp4", id, proxy, "video/mp4");
    const framePaths = [];
    for (const [i, f] of frames.entries()) framePaths.push(await uploadSigned(cfg, supabase, clientId, "frame", "jpg", `${id}-${i}`, f, "image/jpeg"));
    const res = await api(cfg, "POST", "register", {
      raw: true, clientId, storagePath, fileName: path.basename(file), mimeType: "video/mp4", sizeBytes: fs.statSync(proxy).size,
      width: info.width, height: info.height, durationSec: info.duration, framePaths,
    });
    if (res.error) throw new Error(res.error);
    moveInto(rawDir, DONE_DIR, file);
    log("Rohmaterial bereit:", path.basename(file));
    notify(`${path.basename(dir)}: Rohmaterial bereit`, `${path.basename(file)} ist jetzt im Video-Studio.`);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

// ---------------------------------------------------------------- main loop

async function watch() {
  const cfg = readConfig();
  if (!cfg?.token) throw new Error("Nicht verbunden. Erst `pair` ausführen.");
  const supabase = createClient(cfg.supabaseUrl, cfg.publishableKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const seen = new Map(); // file -> {size, mtimeMs}
  const retryAfter = new Map(); // file -> timestamp
  let folders = new Map();
  let lastClients = 0;
  let authWarned = false;
  log("Weiss Cloud Sync läuft. Ordner:", ROOT);

  for (;;) {
    try {
      if (Date.now() - lastClients > CLIENTS_MS) {
        folders = await syncFolders(cfg);
        lastClients = Date.now();
        authWarned = false;
      }
      for (const [clientId, dir] of folders) {
        if (!fs.existsSync(dir)) continue;
        const targets = [
          { folder: dir, handle: processVideo },
          { folder: path.join(dir, RAW_DIR), handle: processRaw },
        ];
        for (const { folder, handle } of targets) {
          if (!fs.existsSync(folder)) continue;
          for (const name of fs.readdirSync(folder)) {
            if (name.startsWith(".") || !VIDEO_EXT.test(name)) continue;
            const file = path.join(folder, name);
            const st = fs.statSync(file);
            const cur = { size: st.size, mtimeMs: st.mtimeMs };
            const prev = seen.get(file);
            seen.set(file, cur);
            if (!isStable(prev, cur, Date.now()) || (retryAfter.get(file) ?? 0) > Date.now()) continue;
            try {
              log("Verarbeite", name);
              await handle(cfg, supabase, clientId, dir, file);
              seen.delete(file);
            } catch (e) {
              if (e.status === 401) throw e;
              if (isRetryable(e)) {
                log("Später nochmal:", name, e.message);
                retryAfter.set(file, Date.now() + 2 * 60_000);
              } else {
                log("Fehler:", name, e.message);
                const moved = moveInto(folder, ERROR_DIR, file);
                fs.writeFileSync(moved.replace(VIDEO_EXT, " – Fehler.txt"), `${e.message}\n\nZum erneuten Versuch das Video wieder in den Ordner ziehen.\n`);
                notify("Weiss Cloud Sync: Fehler", `${name}: ${e.message}`);
                seen.delete(file);
              }
            }
          }
        }
      }
    } catch (e) {
      if (e.status === 401) {
        if (!authWarned) notify("Weiss Cloud Sync", "Mac ist nicht mehr verbunden. Bitte neu koppeln.");
        authWarned = true;
        log("Nicht autorisiert:", e.message);
        await new Promise((r) => setTimeout(r, 10 * 60_000));
        continue;
      }
      log("Fehler im Durchlauf:", e.message);
    }
    await new Promise((r) => setTimeout(r, SCAN_MS));
  }
}

// ---------------------------------------------------------------- launchd

function install() {
  const plistPath = path.join(HOME, "Library", "LaunchAgents", `${LABEL}.plist`);
  const logPath = path.join(HOME, "Library", "Logs", "Weiss Cloud Sync.log");
  const script = fileURLToPath(import.meta.url);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>${LABEL}</string>
  <key>ProgramArguments</key><array><string>${process.execPath}</string><string>${script}</string><string>run</string></array>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>ThrottleInterval</key><integer>30</integer>
  <key>ProcessType</key><string>Background</string>
  <key>StandardOutPath</key><string>${logPath}</string>
  <key>StandardErrorPath</key><string>${logPath}</string>
</dict></plist>
`;
  fs.mkdirSync(path.dirname(plistPath), { recursive: true });
  fs.writeFileSync(plistPath, xml);
  const uid = process.getuid();
  spawn("launchctl", ["bootout", `gui/${uid}/${LABEL}`], { stdio: "ignore" }).on("close", () => {
    spawn("launchctl", ["bootstrap", `gui/${uid}`, plistPath], { stdio: "inherit" }).on("close", (code) => {
      console.log(code === 0 ? `Installiert. Läuft jetzt und startet automatisch mit dem Mac.\nLog: ${logPath}` : "launchctl bootstrap fehlgeschlagen.");
    });
  });
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href;
const cmd = process.argv[2] ?? "run";
const commands = { pair, run: watch, install, status: () => console.log(JSON.stringify({ ...readConfig(), token: readConfig()?.token ? "***" : null, root: ROOT }, null, 2)) };
if (isMain) {
  if (!commands[cmd]) {
    console.log("Befehle: pair | run | install | status");
    process.exit(1);
  }
  Promise.resolve(commands[cmd]()).catch((e) => {
    console.error("Fehler:", e.message);
    process.exit(1);
  });
}
