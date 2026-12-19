const UNITS = ["B", "KB", "MB", "GB", "TB", "PB"];

export function fmtSize(n: number, digits = 1): string {
  if (!isFinite(n) || n <= 0) return "0 B";
  let i = 0;
  let v = n;
  while (v >= 1024 && i < UNITS.length - 1) {
    v /= 1024;
    i++;
  }
  return `${i === 0 ? v : v.toFixed(v >= 100 ? 0 : digits)} ${UNITS[i]}`;
}

export const fmtNum = (n: number) => n.toLocaleString("en-US");

export function fmtDate(ts: number, time = false): string {
  if (!ts) return "—";
  const d = new Date(ts * 1000);
  return time
    ? d.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })
    : d.toLocaleDateString(undefined, { dateStyle: "medium" });
}

export function fmtDuration(ms: number): string {
  const s = ms / 1000;
  if (s < 60) return `${s.toFixed(1)} s`;
  const m = Math.floor(s / 60);
  return `${m} min ${Math.round(s - m * 60)} s`;
}

export const pct = (a: number, b: number) => (b > 0 ? Math.min(100, (a / b) * 100) : 0);

export function baseName(p: string): string {
  const t = p.replace(/[\\/]+$/, "");
  const i = Math.max(t.lastIndexOf("\\"), t.lastIndexOf("/"));
  return i >= 0 ? t.slice(i + 1) || t : t;
}

export function parentDir(p: string): string {
  const t = p.replace(/[\\/]+$/, "");
  const i = Math.max(t.lastIndexOf("\\"), t.lastIndexOf("/"));
  return i > 0 ? t.slice(0, i) : t;
}

export function kebab(s: string): string {
  return s.replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-+|-+$/g, "").toLowerCase() || "disk";
}

/** Stable hue for a name, used by charts. */
export function hueOf(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h) % 360;
}

export type Cat = "video" | "audio" | "image" | "doc" | "archive" | "code" | "app" | "data" | "other";

const CATS: Record<Cat, string[]> = {
  video: ["mp4", "mkv", "avi", "mov", "wmv", "flv", "webm", "m4v", "mpg", "mpeg"],
  audio: ["mp3", "flac", "wav", "aac", "ogg", "m4a", "wma", "opus", "mid"],
  image: ["jpg", "jpeg", "png", "gif", "bmp", "webp", "heic", "tif", "tiff", "svg", "ico", "raw", "psd", "avif"],
  doc: ["pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "txt", "md", "rtf", "odt", "csv", "epub"],
  archive: ["zip", "rar", "7z", "tar", "gz", "bz2", "xz", "iso", "cab", "tgz", "vhd", "vhdx", "vmdk", "wim"],
  code: ["js", "jsx", "ts", "tsx", "rs", "py", "java", "c", "cpp", "h", "cs", "go", "json", "html", "css", "php", "sql", "xml", "yml", "yaml", "toml"],
  app: ["exe", "dll", "msi", "sys", "msix", "appx", "bat", "cmd", "lib"],
  data: ["db", "sqlite", "log", "tmp", "bak", "dmp", "etl", "dat", "bin", "cache"],
  other: [],
};
const EXT_MAP = new Map<string, Cat>();
(Object.keys(CATS) as Cat[]).forEach((c) => CATS[c].forEach((e) => EXT_MAP.set(e, c)));

export const catOf = (ext: string): Cat => EXT_MAP.get(ext.toLowerCase()) ?? "other";

export const CAT_COLOR: Record<Cat, string> = {
  video: "#e74856",
  audio: "#8764b8",
  image: "#00b294",
  doc: "#0078d4",
  archive: "#ca5010",
  code: "#498205",
  app: "#68768a",
  data: "#c19c00",
  other: "#7a7574",
};

/** Fluent colours used for charts and tiles. */
export const PALETTE = ["#0078d4", "#00b294", "#ffb900", "#e74856", "#8764b8", "#0099bc", "#ca5010", "#498205", "#e3008c", "#68768a"];
