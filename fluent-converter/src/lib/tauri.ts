import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { open, save } from "@tauri-apps/plugin-dialog";
import type * as T from "./types";

export function errorMessage(e: unknown): string {
  if (typeof e === "string") return e;
  if (e && typeof e === "object" && "message" in e) return String((e as T.AppError).message);
  return "Unexpected error";
}

export const api = {
  getSettings: () => invoke<T.Settings>("get_settings"),
  saveSettings: (settings: T.Settings) => invoke<T.Settings>("save_settings", { settings }),
  resetSettings: () => invoke<T.Settings>("reset_settings"),
  capabilities: () => invoke<T.CategoryCaps[]>("get_capabilities"),
  ffmpegStatus: () => invoke<T.FfStatus>("ffmpeg_status"),
  officeStatus: () => invoke<T.OfficeStatus>("office_status"),
  componentsStatus: () => invoke<T.ComponentInfo[]>("components_status"),
  installComponent: (id: string) => invoke<void>("install_component", { id }),
  cancelInstall: (id: string) => invoke<void>("cancel_install", { id }),
  removeFfmpeg: () => invoke<void>("remove_ffmpeg"),
  openComponentPage: (id: string) => invoke<void>("open_component_page", { id }),
  inspect: (paths: string[], category: T.Category) => invoke<T.FileInfo[]>("inspect_files", { paths, category }),
  metadata: (path: string) => invoke<T.MetaItem[]>("file_metadata", { path }),
  hashFile: (path: string, algo: string) => invoke<string>("hash_file", { path, algo }),
  dirSize: (path: string) => invoke<T.DirSize>("dir_size", { path }),
  findDuplicates: (path: string) => invoke<T.DupGroup[]>("find_duplicates", { path }),
  enqueue: (request: { category: T.Category; files: string[]; target: string; options: T.Options; outDir: string | null }) =>
    invoke<T.Task[]>("enqueue", { request }),
  listTasks: () => invoke<T.Task[]>("list_tasks"),
  cancelTask: (id: string) => invoke<void>("cancel_task", { id }),
  cancelAll: () => invoke<void>("cancel_all"),
  retryTasks: (ids: string[]) => invoke<T.Task[]>("retry_tasks", { ids }),
  removeFinished: () => invoke<T.Task[]>("remove_finished"),
  clearQueue: () => invoke<T.Task[]>("clear_queue"),
  historyList: (query: T.HistoryQuery) => invoke<T.HistoryRecord[]>("history_list", { query }),
  historyDelete: (ids: number[]) => invoke<void>("history_delete", { ids }),
  historyClear: () => invoke<void>("history_clear"),
  historyRetry: (id: number) => invoke<T.Task[]>("history_retry", { id }),
  stats: () => invoke<T.Stats>("get_stats"),
  presets: () => invoke<T.Preset[]>("presets_list"),
  savePreset: (preset: T.Preset) => invoke<T.Preset[]>("preset_save", { preset }),
  deletePreset: (id: number) => invoke<T.Preset[]>("preset_delete", { id }),
  exportPresets: (path: string) => invoke<number>("presets_export", { path }),
  importPresets: (path: string) => invoke<T.Preset[]>("presets_import", { path }),
  storageInfo: () => invoke<T.StorageInfo>("storage_info"),
  openPath: (path: string, reveal = false) => invoke<void>("open_path", { path, reveal }),
};

export const onTaskUpdate = (cb: (t: T.Task) => void): Promise<UnlistenFn> => listen<T.Task>("task-update", (e) => cb(e.payload));

export const onComponentProgress = (cb: (e: T.InstallEvent) => void): Promise<UnlistenFn> =>
  listen<T.InstallEvent>("component-progress", (e) => cb(e.payload));

export const onFilesDropped = (cb: (paths: string[]) => void, onHover?: (over: boolean) => void): Promise<UnlistenFn> =>
  getCurrentWebview().onDragDropEvent((e) => {
    const p = e.payload;
    if (p.type === "enter" || p.type === "over") onHover?.(true);
    else if (p.type === "leave") onHover?.(false);
    else if (p.type === "drop") {
      onHover?.(false);
      if (p.paths.length) cb(p.paths);
    }
  });

export async function pickFiles(extensions?: string[], multiple = true): Promise<string[]> {
  const r = await open({
    multiple,
    directory: false,
    filters: extensions ? [{ name: "Supported files", extensions }] : undefined,
  });
  if (!r) return [];
  return Array.isArray(r) ? r : [r];
}
export async function pickFolder(): Promise<string | null> {
  const r = await open({ directory: true, multiple: false });
  return typeof r === "string" ? r : null;
}
export const pickSavePath = (defaultPath: string) => save({ defaultPath, filters: [{ name: "JSON", extensions: ["json"] }] });
export const pickJson = async () => {
  const r = await open({ multiple: false, filters: [{ name: "JSON", extensions: ["json"] }] });
  return typeof r === "string" ? r : null;
};

export const win = {
  minimize: () => getCurrentWindow().minimize(),
  toggleMaximize: () => getCurrentWindow().toggleMaximize(),
  close: () => getCurrentWindow().close(),
  show: () => getCurrentWindow().show(),
  isMaximized: () => getCurrentWindow().isMaximized(),
  onResized: (cb: () => void) => getCurrentWindow().onResized(cb),
};
