import { invoke } from "@tauri-apps/api/core";

export interface AppError { code: string; message: string }
export const errMsg = (e: unknown): string =>
  e && typeof e === "object" && "message" in e ? String((e as AppError).message) : String(e);

export interface ShortcutCfg { id: string; accel: string; enabled: boolean }
export interface Settings {
  theme: "system" | "light" | "dark";
  language: "system" | "en" | "vi";
  showTray: boolean;
  idleSaver: boolean;
  closeToTray: boolean;
  startWithWindows: boolean;
  shortcuts: ShortcutCfg[];
  shortcutsPaused: boolean;
  defaultMode: "rectangle" | "window" | "screen" | "freeform";
  quickMarkup: boolean;
  autoCopy: boolean;
  autoSave: boolean;
  saveDir: string;
  format: "png" | "jpeg";
  jpegQuality: number;
  notifications: boolean;
  delay: number;
  magnetic: boolean;
  ocrLanguage: string;
  ocrAutoCopy: boolean;
  ocrKeepBreaks: boolean;
  ocrDetectSensitive: boolean;
  recordingDir: string;
}
export interface MonitorInfo { index: number; x: number; y: number; w: number; h: number; scale: number; primary: boolean; name: string }
export interface WinInfo { title: string; x: number; y: number; w: number; h: number }
export interface OcrWord { text: string; x: number; y: number; w: number; h: number }
export interface OcrLine { text: string; words: OcrWord[] }
export interface OcrOutput { lines: OcrLine[]; qr: string[]; language: string; ocrError: string | null }
export interface OcrLanguage { tag: string; name: string }
export interface HistoryItem { path: string; name: string; kind: "image" | "video"; modified: number; size: number; width: number; height: number }
export interface FinishResult { path: string | null; copied: boolean }

export type CaptureKind = "screenshot" | "ocr" | "color";
export interface ReadyPayload {
  seq: number; kind: CaptureKind; monitor: MonitorInfo;
  settings: Settings; focus: boolean; monitorCount: number;
}

export const api = {
  getSettings: () => invoke<Settings>("get_settings"),
  updateSettings: (settings: Settings) => invoke<Settings>("update_settings", { settings }),
  resetSettings: () => invoke<Settings>("reset_settings"),
  setShortcutsPaused: (paused: boolean) => invoke<Settings>("set_shortcuts_paused", { paused }),
  accent: () => invoke<string | null>("get_accent_color"),
  trigger: (kind: CaptureKind, delay?: number) => invoke<void>("trigger_capture", { kind, delay }),
  overlayLoaded: (label: string) => invoke<void>("overlay_loaded", { label }),
  overlayReady: (label: string, focus: boolean) => invoke<void>("overlay_ready", { label, focus }),
  overlayClose: () => invoke<void>("overlay_close"),
  ocrRegion: (region: { monitor: number; x: number; y: number; w: number; h: number }) => invoke<OcrOutput>("ocr_region", { region }),
  ocrLanguages: () => invoke<OcrLanguage[]>("get_ocr_languages"),
  copyText: (text: string) => invoke<void>("copy_text", { text }),
  openImageFile: (path: string) => invoke<void>("open_image_file", { path }),
  openDefault: (path: string) => invoke<void>("open_with_default", { path }),
  openEditor: () => invoke<void>("open_editor_window"),
  showMain: (page?: string) => invoke<void>("show_main_window", { page }),
  history: (limit?: number) => invoke<HistoryItem[]>("get_history", { limit }),
  deleteCapture: (path: string) => invoke<void>("delete_capture", { path }),
  reveal: (path: string) => invoke<void>("reveal_in_folder", { path }),
  openFolder: (path: string) => invoke<void>("open_folder", { path }),
  copyFileImage: (path: string) => invoke<void>("copy_file_image", { path }),
  saveCopyOf: (path: string, dest: string) => invoke<void>("save_copy_of", { path, dest }),
  cacheInfo: () => invoke<{ files: number; bytes: number }>("get_cache_info"),
  clearCache: () => invoke<void>("clear_cache"),
  clearHistory: () => invoke<number>("clear_history"),
  quit: () => invoke<void>("quit_app"),
};

/** Raw binary command (no JSON/base64 round trip). */
export async function sendBytes<T>(cmd: string, blob: Blob, headers: Record<string, string>): Promise<T> {
  const buf = new Uint8Array(await blob.arrayBuffer());
  return invoke<T>(cmd, buf, { headers });
}

export const capUrl = (path: string) => `http://capture.localhost/${path}`;
export const thumbUrl = (p: string) => capUrl(`thumb?p=${encodeURIComponent(p)}`);
