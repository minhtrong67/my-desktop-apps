export type Category = "image" | "video" | "audio" | "data" | "document";
export type Status = "pending" | "validating" | "processing" | "completed" | "failed" | "cancelled";

export interface Options {
  quality?: number;
  width?: number;
  height?: number;
  rotate?: number;
  flipH?: boolean;
  flipV?: boolean;
  videoCodec?: string;
  crf?: number;
  fps?: number;
  audioBitrate?: number;
  sampleRate?: number;
  channels?: number;
  audioTrack?: number;
  normalize?: boolean;
  start?: number;
  end?: number;
  delimiter?: string;
  pretty?: boolean;
  inferTypes?: boolean;
  xmlRoot?: string;
  bom?: boolean;
  level?: number;
}

export interface Task {
  id: string;
  category: Category;
  source: string;
  sourceName: string;
  sourceFormat: string;
  targetFormat: string;
  output: string | null;
  size: number;
  outputSize: number | null;
  progress: number;
  stage: string;
  status: Status;
  createdAt: number;
  startedAt: number | null;
  finishedAt: number | null;
  error: string | null;
  options: Options;
  outDir: string | null;
}

export interface FileInfo {
  path: string;
  name: string;
  ext: string;
  size: number;
  isDir: boolean;
  supported: boolean;
  reason: string | null;
  detail: string | null;
}

export interface HistoryRecord {
  id: number;
  category: string;
  sourceName: string;
  sourcePath: string;
  outputName: string;
  outputPath: string;
  sourceFormat: string;
  targetFormat: string;
  inputSize: number;
  outputSize: number;
  status: string;
  durationMs: number;
  createdAt: number;
  error: string | null;
  options: Options;
}

export interface HistoryQuery {
  search?: string;
  category?: string;
  status?: string;
  oldestFirst?: boolean;
  limit?: number;
  offset?: number;
}

export interface Stats {
  total: number;
  succeeded: number;
  failed: number;
  savedBytes: number;
  byCategory: [string, number][];
  recent: HistoryRecord[];
}

export interface Preset {
  id: number | null;
  name: string;
  category: Category;
  target: string;
  options: Options;
  favorite: boolean;
  isDefault: boolean;
}

export interface Settings {
  language: "system" | "en" | "vi";
  theme: "system" | "light" | "dark";
  accent: string;
  accentAuto: boolean;
  textSize: "small" | "medium" | "large";
  compact: boolean;
  animations: boolean;
  sidebarCollapsed: boolean;
  startMaximized: boolean;
  defaultOutDir: string | null;
  sameFolder: boolean;
  existingFiles: "rename" | "overwrite" | "skip";
  autoOpenFolder: boolean;
  maxConcurrent: number;
  naming: string;
  imageQuality: number;
  videoCrf: number;
  audioBitrate: number;
  compressionLevel: number;
  historyRetentionDays: number;
  ffmpegPath: string | null;
  libreofficePath: string | null;
  componentsBannerDismissed: boolean;
}

export interface OutputCap {
  format: string;
  lossy: boolean;
  note: string | null;
}
export interface CategoryCaps {
  category: string;
  available: boolean;
  inputs?: string[];
  outputs?: OutputCap[];
  requires?: string | null;
  limitations?: string[];
  matrix?: Record<string, string[]>;
  reason?: string;
}

export interface FfStatus {
  found: boolean;
  path: string | null;
  version: string | null;
  encoders: string[];
}

export interface OfficeStatus {
  found: boolean;
  path: string | null;
  version: string | null;
}

export interface StorageInfo {
  dbPath: string;
  dbBytes: number;
  historyCount: number;
  settingsPath: string;
  version: string;
}

export interface MetaItem {
  key: string;
  value: string;
}
export interface DirSize {
  files: number;
  folders: number;
  bytes: number;
}
export interface DupGroup {
  size: number;
  hash: string;
  files: string[];
}
export interface AppError {
  code: string;
  message: string;
}

export interface ComponentInfo {
  id: "ffmpeg" | "libreoffice";
  installed: boolean;
  path: string | null;
  version: string | null;
  source: "managed" | "custom" | "bundled" | "system" | null;
  installable: boolean;
  removable: boolean;
  installing: boolean;
}
export interface InstallEvent {
  id: string;
  stage: string;
  progress: number;
  done: boolean;
  error: string | null;
}
