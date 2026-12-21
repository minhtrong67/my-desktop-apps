// Demo backend for screenshots: same surface as src/lib/tauri.ts, fake (but realistic) data.
import type * as T from "../../src/lib/types";
import { go, goComponents } from "../../src/stores/nav";

const scene = new URLSearchParams(location.search).get("scene") ?? "overview";
const light = scene === "office";
const ffmpegOk = true;
const officeOk = scene === "office";

const settings: T.Settings = {
  language: "en", theme: light ? "light" : "dark", accent: "#0F6CBD", accentAuto: false, textSize: "medium", compact: false, animations: true,
  sidebarCollapsed: false, startMaximized: false, defaultOutDir: null, sameFolder: true, existingFiles: "rename", autoOpenFolder: false,
  maxConcurrent: 2, naming: "{name}", imageQuality: 85, videoCrf: 23, audioBitrate: 192, compressionLevel: 6, historyRetentionDays: 0,
  ffmpegPath: null, libreofficePath: null, componentsBannerDismissed: false,
};
const out = (formats: string[], lossy: string[] = [], notes: Record<string, string> = {}) => formats.map((f) => ({ format: f, lossy: lossy.includes(f), note: notes[f] ?? null }));
const docIn = ["doc", "docx", "odt", "rtf", "txt", "html", "htm", "xls", "xlsx", "ods", "ppt", "pptx", "odp"];
const caps: T.CategoryCaps[] = [
  { category: "image", available: true, inputs: ["jpg", "jpeg", "png", "webp", "gif", "bmp", "tif", "tiff", "ico"], outputs: out(["jpg", "png", "webp", "gif", "bmp", "tiff", "ico"], ["jpg"], { webp: "Lossless WebP only", gif: "Static image (first frame)", ico: "Resized to fit 256×256" }), requires: null, limitations: ["AVIF, HEIC/HEIF, SVG and camera RAW files are not supported yet.", "Re-encoding always removes EXIF metadata.", "Animated GIF/WebP: only the first frame is converted."] },
  { category: "video", available: true, inputs: ["mp4", "mkv", "mov", "avi", "webm", "wmv", "flv", "mpg", "mpeg", "3gp", "m4v", "ts", "gif"], outputs: out(["mp4", "mkv", "mov", "avi", "webm", "wmv", "flv", "mpeg", "3gp", "gif"], ["mp4", "mkv", "mov", "avi", "webm", "wmv", "flv", "mpeg", "3gp", "gif"]), requires: "FFmpeg", limitations: [] },
  { category: "audio", available: true, inputs: ["mp3", "wav", "flac", "aac", "m4a", "ogg", "oga", "opus", "wma", "aiff", "aif"], outputs: out(["mp3", "wav", "flac", "aac", "m4a", "ogg", "opus", "wma", "aiff"], ["mp3", "aac", "m4a", "ogg", "opus", "wma"]), requires: "FFmpeg", limitations: [] },
  { category: "data", available: true, inputs: ["json", "yaml", "yml", "toml", "csv", "tsv", "xml", "xlsx", "xls", "ods"], outputs: out(["json", "yaml", "toml", "csv", "tsv", "xml", "xlsx"]), requires: null, limitations: ["Only the first worksheet of a workbook is read."] },
  { category: "document", available: true, inputs: docIn, outputs: out(["pdf", "docx", "odt", "rtf", "txt", "html", "xlsx", "ods", "csv", "pptx", "odp"]), requires: "LibreOffice",
    matrix: { docx: ["pdf", "odt", "rtf", "txt", "html"], doc: ["pdf", "docx", "odt", "rtf", "txt", "html"], xlsx: ["pdf", "ods", "csv", "html"], pptx: ["pdf", "odp"], odt: ["pdf", "docx"], txt: ["pdf", "docx"] },
    limitations: ["Needs LibreOffice (free) installed.", "PDF is an output only.", "Password-protected files cannot be converted."] },
];
const components: T.ComponentInfo[] = [
  { id: "ffmpeg", installed: ffmpegOk, path: "C:\\Users\\you\\AppData\\Local\\com.minhtrong67.fluentconverter\\tools\\ffmpeg\\ffmpeg.exe", version: "ffmpeg version 7.1.1-essentials_build-www.gyan.dev", source: "managed", installable: true, removable: true, installing: false },
  { id: "libreoffice", installed: officeOk, path: officeOk ? "C:\\Program Files\\LibreOffice\\program\\soffice.exe" : null, version: officeOk ? "LibreOffice 24.8.4.2" : null, source: officeOk ? "system" : null, installable: true, removable: false, installing: false },
];
const now = Date.now();
const rec = (id: number, cat: string, name: string, s: string, t: string, a: number, b: number, status = "completed", ago = 0): T.HistoryRecord => ({ id, category: cat, sourceName: name, sourcePath: `C:\\Users\\you\\${name}`, outputName: name, outputPath: `C:\\Users\\you\\${name}`, sourceFormat: s, targetFormat: t, inputSize: a, outputSize: b, status, durationMs: 1800, createdAt: now - ago, error: null, options: {} });
const history = [
  rec(5, "image", "Holiday-photo-0421.png", "png", "webp", 4_820_000, 1_310_000, "completed", 120_000),
  rec(4, "document", "Quarterly report.docx", "docx", "pdf", 912_000, 604_000, "completed", 900_000),
  rec(3, "video", "Product demo.mov", "mov", "mp4", 182_000_000, 38_400_000, "completed", 3_600_000),
  rec(2, "data", "customers.csv", "csv", "json", 2_100_000, 3_400_000, "completed", 7_200_000),
  rec(1, "audio", "Podcast ep12.wav", "wav", "mp3", 58_000_000, 9_100_000, "completed", 9_000_000),
];
const stats: T.Stats = { total: 128, succeeded: 121, failed: 7, savedBytes: 842_000_000, byCategory: [["image", 64], ["document", 28], ["video", 17], ["data", 9], ["audio", 3]], recent: history };

const task = (id: string, name: string, s: string, t: string, size: number, status: T.Status, progress: number, stage: string, outSize: number | null = null): T.Task => ({
  id, category: "image", source: `C:\\Users\\you\\Pictures\\${name}`, sourceName: name, sourceFormat: s, targetFormat: t, output: outSize ? `C:\\Users\\you\\Pictures\\${name.replace(/\.\w+$/, "." + t)}` : null,
  size, outputSize: outSize, progress, stage, status, createdAt: now, startedAt: now, finishedAt: status === "completed" ? now : null, error: null, options: {}, outDir: null,
});
const tasks: T.Task[] = scene === "image" ? [
  task("t1", "Sunset-over-Da-Lat.png", "png", "webp", 6_200_000, "completed", 100, "Completed", 1_480_000),
  task("t2", "Team-offsite-045.png", "png", "webp", 4_900_000, "processing", 64, "Encoding"),
  task("t3", "Product-shot-final.png", "png", "webp", 5_300_000, "pending", 0, "Waiting"),
] : [];

const fileFor = (p: string): T.FileInfo => {
  const name = p.split(/[\\/]/).pop() ?? p; const ext = name.split(".").pop()?.toLowerCase() ?? "";
  const sizes: Record<string, number> = { png: 5_400_000, jpg: 2_900_000, docx: 640_000, xlsx: 410_000, pptx: 3_200_000 };
  return { path: p, name, ext, size: sizes[ext] ?? 1_000_000, isDir: false, supported: true, reason: null, detail: ["png", "jpg"].includes(ext) ? "3840×2160" : null };
};

export const errorMessage = (e: unknown) => String(e);
const ok = <V,>(v: V) => () => Promise.resolve(v);
let booted = false;
function boot() {
  if (booted) return; booted = true;
  setTimeout(() => {
    if (scene === "image") go("image", ["C:\\Users\\you\\Pictures\\Beach-sunrise.png", "C:\\Users\\you\\Pictures\\Mountain-trail.png", "C:\\Users\\you\\Pictures\\City-night.jpg", "C:\\Users\\you\\Pictures\\Notes-scan.bmp"]);
    if (scene === "office") go("document", ["C:\\Users\\you\\Documents\\Quarterly report.docx", "C:\\Users\\you\\Documents\\Budget 2027.xlsx", "C:\\Users\\you\\Documents\\Launch deck.pptx"]);
    if (scene === "components") goComponents();
  }, 500);
}

export const api = {
  getSettings: () => { boot(); return Promise.resolve(settings); }, saveSettings: (s: T.Settings) => Promise.resolve(s), resetSettings: ok(settings),
  capabilities: ok(caps), ffmpegStatus: ok({ found: ffmpegOk, path: components[0]!.path, version: components[0]!.version, encoders: ["libx264", "libx265", "libvpx-vp9", "libvpx", "libsvtav1", "aac", "libopus", "libmp3lame", "libvorbis", "flac", "wmav2", "pcm_s16le", "pcm_s16be", "mp2", "mpeg2video", "wmv2", "flv"] }),
  officeStatus: ok({ found: officeOk, path: components[1]!.path, version: components[1]!.version }), componentsStatus: ok(components),
  installComponent: ok(undefined), cancelInstall: ok(undefined), removeFfmpeg: ok(undefined), openComponentPage: ok(undefined),
  inspect: (paths: string[]) => Promise.resolve(paths.map(fileFor)), metadata: ok([]), hashFile: ok(""), dirSize: ok({ files: 0, folders: 0, bytes: 0 }), findDuplicates: ok([]),
  enqueue: ok([]), listTasks: ok(tasks), cancelTask: ok(undefined), cancelAll: ok(undefined), retryTasks: ok([]), removeFinished: ok([]), clearQueue: ok([]),
  historyList: ok(history), historyDelete: ok(undefined), historyClear: ok(undefined), historyRetry: ok([]), stats: ok(stats),
  presets: ok([{ id: 1, name: "Web-optimized WebP", category: "image", target: "webp", options: {}, favorite: true, isDefault: false }, { id: 2, name: "Small MP4 (720p)", category: "video", target: "mp4", options: {}, favorite: true, isDefault: false }]),
  savePreset: ok([]), deletePreset: ok([]), exportPresets: ok(0), importPresets: ok([]),
  storageInfo: ok({ dbPath: "C:\\Users\\you\\AppData\\Roaming\\com.minhtrong67.fluentconverter\\fluent-converter.db", dbBytes: 94_000, historyCount: 128, settingsPath: "C:\\Users\\you\\AppData\\Roaming\\com.minhtrong67.fluentconverter\\settings.json", version: "0.1.0" }),
  openPath: ok(undefined),
};
export const onTaskUpdate = () => Promise.resolve(() => {});
export const onComponentProgress = () => Promise.resolve(() => {});
export const onFilesDropped = () => Promise.resolve(() => {});
export const pickFiles = ok([] as string[]);
export const pickFolder = ok(null as string | null);
export const pickSavePath = ok(null as string | null);
export const pickJson = ok(null as string | null);
export const win = { minimize: ok(undefined), toggleMaximize: ok(undefined), close: ok(undefined), show: ok(undefined), isMaximized: ok(false), onResized: () => Promise.resolve(() => {}) };
