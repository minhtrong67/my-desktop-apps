import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { open, save } from "@tauri-apps/plugin-dialog";

// ---------- types (mirror the Rust structs) ----------

export interface Drive {
  path: string;
  label: string;
  fs: string;
  kind: string;
  total: number;
  free: number;
  removable: boolean;
}
export interface SysInfo {
  os: string;
  version: string;
  build: string;
  arch: string;
  cpu: string;
  cores: number;
  ram_total: number;
  ram_used: number;
  computer: string;
  drives: Drive[];
  recycle_size: number;
  recycle_items: number;
}
export interface ScanSummary {
  id: number | null;
  root: string;
  started: number;
  duration_ms: number;
  total_size: number;
  files: number;
  dirs: number;
  errors: number;
  drive_total: number;
  drive_free: number;
  complete: boolean;
}
export interface Opened {
  handle: number;
  summary: ScanSummary;
}
export interface DirRow {
  id: number;
  name: string;
  size: number;
  files: number;
  dirs: number;
  mtime: number;
}
export interface Crumb {
  id: number;
  name: string;
}
export interface Viz {
  id: number;
  name: string;
  size: number;
  kind: 0 | 1 | 2;
  children: Viz[];
}
export interface Row {
  name: string;
  path: string;
  is_dir: boolean;
  size: number;
  mtime: number;
  files: number;
  id: number | null;
  ext: string;
}
export interface ExtRow {
  ext: string;
  category: string;
  count: number;
  size: number;
}
export interface FileRec {
  path: string;
  size: number;
  mtime: number;
  ext: string;
}
export interface ScanIssue {
  path: string;
  kind: string;
  message: string;
}
export interface Coverage {
  complete: boolean;
  denied: number;
  errors: number;
  skipped_links: number;
  issues: ScanIssue[];
}
export interface TrendPoint {
  id: number;
  root: string;
  started: number;
  total_size: number;
  drive_total: number;
  drive_free: number;
}
export interface Diff {
  path: string;
  before: number;
  after: number;
  status: "added" | "removed" | "grown" | "shrunk" | "modified";
}
export interface CompareResult {
  a: ScanSummary;
  b: ScanSummary;
  folders: Diff[];
  files: Diff[];
  added_folders: number;
  removed_folders: number;
  changed_folders: number;
}
export interface IndexRoot {
  id: number;
  path: string;
  live: boolean;
  updated: number;
  state: "empty" | "building" | "ready";
  entries: number;
}
export interface SearchQuery {
  text: string;
  ext: string[];
  min_size?: number | null;
  max_size?: number | null;
  location?: string | null;
  after?: number | null;
  before?: number | null;
  kind: "" | "file" | "dir";
  sort: "name" | "size" | "mtime" | "path";
  desc: boolean;
  limit: number;
  offset: number;
}
export interface Hit {
  path: string;
  name: string;
  ext: string;
  size: number;
  mtime: number;
  is_dir: boolean;
}
export interface SearchResult {
  hits: Hit[];
  total: number;
  capped: boolean;
}
export interface CleanupItem {
  id: string;
  path: string;
  label: string;
  size: number;
  files: number;
  kind: "contents" | "path";
  mtime: number;
  selectable: boolean;
  note: string | null;
}
export interface CleanupGroup {
  key: string;
  title: string;
  description: string;
  risk: "safe" | "review";
  items: CleanupItem[];
  total: number;
}
export interface DupGroup {
  size: number;
  wasted: number;
  files: { path: string; mtime: number }[];
}
export interface EmptyDir {
  path: string;
  mtime: number;
}
export interface ExecItem {
  path: string;
  kind: "contents" | "path";
  size: number;
}
export interface ExecResult {
  ok: number;
  failed: { path: string; error: string }[];
  freed: number;
  mode: string;
}
export interface JournalRow {
  id: number;
  ts: number;
  mode: string;
  items: number;
  bytes: number;
  failed: number;
  details: string;
}
export interface InstalledApp {
  id: string;
  name: string;
  publisher: string;
  version: string;
  install_location: string;
  size: number;
  install_date: string;
  scope: string;
  can_uninstall: boolean;
  icon?: string | null;
}
export interface FootItem {
  path: string;
  size: number;
  kind: string;
}
export interface Leftover {
  path: string;
  size: number;
  location: string;
  confidence: string;
  modified: number;
}
export interface StartupEntry {
  id: string;
  name: string;
  command: string;
  location: string;
  scope: string;
  enabled: boolean;
  icon?: string | null;
}
export interface ChangeRow {
  id: number;
  ts: number;
  kind: string;
  target: string;
  label: string;
  before: string;
  after: string;
  reverted: boolean;
}

// ---------- commands ----------

const c = <T>(cmd: string, args?: Record<string, unknown>) => invoke<T>(cmd, args);

export const api = {
  guardCheck: (paths: string[]) => c<{ path: string; reason: string }[]>("guard_check", { paths }),
  drives: () => c<Drive[]>("list_drives"),
  systemInfo: () => c<SysInfo>("system_info"),
  accent: () => c<string | null>("accent_color"),
  reveal: (path: string) => c<void>("reveal", { path }),
  openPath: (path: string) => c<void>("open_path", { path }),
  tool: (name: string) => c<void>("system_tool", { name }),
  emptyRecycle: () => c<void>("empty_recycle_bin"),
  cancel: (name: string) => c<void>("cancel_task", { name }),
  defaultRoots: () => c<string[]>("default_roots"),
  dataDir: () => c<string>("data_dir"),
  clearAll: () => c<void>("clear_all_data"),

  scanStart: (root: string) => c<Opened>("scan_start", { root }),
  scanSummary: (handle: number) => c<ScanSummary>("scan_summary", { handle }),
  crumbs: (handle: number, id: number) => c<Crumb[]>("scan_crumbs", { handle, id }),
  dirs: (handle: number, id: number) => c<DirRow[]>("scan_dirs", { handle, id }),
  viz: (handle: number, id: number, depth: number) => c<Viz>("scan_viz", { handle, id, depth }),
  list: (handle: number, id: number, sort: string, desc: boolean, filter: string, limit = 2000) =>
    c<{ rows: Row[]; total: number }>("scan_list", { handle, id, sort, desc, filter, limit }),
  exts: (handle: number) => c<ExtRow[]>("scan_exts", { handle }),
  extFiles: (handle: number, ext: string) => c<FileRec[]>("scan_ext_files", { handle, ext }),
  large: (handle: number, limit = 500) => c<FileRec[]>("scan_large", { handle, limit }),
  coverage: (handle: number) => c<Coverage>("scan_coverage", { handle }),
  release: (handle: number) => c<void>("scan_release", { handle }),

  historyList: () => c<ScanSummary[]>("history_list"),
  historyOpen: (id: number) => c<Opened>("history_open", { id }),
  historyDelete: (ids: number[]) => c<void>("history_delete", { ids }),
  trends: () => c<TrendPoint[]>("history_trends"),
  compare: (a: number, b: number) => c<CompareResult>("history_compare", { a, b }),
  exportReport: (handle: number, format: string, path: string) =>
    c<void>("export_report", { handle, format, path }),

  indexRoots: () => c<IndexRoot[]>("index_roots"),
  indexAdd: (path: string, live: boolean) => c<number>("index_add", { path, live }),
  indexRemove: (id: number) => c<void>("index_remove", { id }),
  indexBuild: (id: number) => c<number>("index_build", { id }),
  indexLive: (id: number, on: boolean) => c<void>("index_set_live", { id, on }),
  search: (query: SearchQuery) => c<SearchResult>("index_search", { query }),

  cleanupScan: (downloadDays: number) => c<CleanupGroup[]>("cleanup_scan", { downloadDays }),
  dups: (roots: string[], minSize: number) => c<DupGroup[]>("cleanup_dups", { roots, minSize }),
  largeFiles: (roots: string[], minSize: number) => c<FileRec[]>("cleanup_large", { roots, minSize }),
  emptyDirs: (roots: string[]) => c<EmptyDir[]>("cleanup_empty", { roots }),
  exec: (items: ExecItem[], mode: "trash" | "permanent") => c<ExecResult>("cleanup_exec", { items, mode }),
  journal: () => c<JournalRow[]>("cleanup_journal"),
  journalClear: () => c<void>("journal_clear"),

  apps: () => c<InstalledApp[]>("apps_list"),
  footprint: (name: string, publisher: string, install: string) =>
    c<FootItem[]>("apps_footprint", { name, publisher, install }),
  uninstall: (id: string) => c<void>("apps_uninstall", { id }),
  leftovers: () => c<Leftover[]>("apps_leftovers"),
  startup: () => c<StartupEntry[]>("startup_list"),
  startupSet: (id: string, name: string, enabled: boolean) => c<void>("startup_set", { id, name, enabled }),
  changes: () => c<ChangeRow[]>("changes_list"),
  revert: (id: number) => c<void>("changes_revert", { id }),
};

export const errText = (e: unknown): string =>
  typeof e === "string" ? e : e instanceof Error ? e.message : "Something went wrong";

// ---------- dialogs ----------

export async function pickFolder(title = "Choose a folder"): Promise<string | null> {
  const r = await open({ directory: true, multiple: false, title });
  return typeof r === "string" ? r : null;
}
export async function pickFolders(title = "Choose folders"): Promise<string[]> {
  const r = await open({ directory: true, multiple: true, title });
  return Array.isArray(r) ? r : typeof r === "string" ? [r] : [];
}
export function pickSave(defaultPath: string, name: string, ext: string): Promise<string | null> {
  return save({ defaultPath, title: "Save report", filters: [{ name, extensions: [ext] }] });
}

// ---------- progress events ----------

export type Progress = Record<string, any> & { task: string };

export function onProgress(fn: (p: Progress) => void): Promise<() => void> {
  return listen<Progress>("progress", (e) => fn(e.payload));
}
