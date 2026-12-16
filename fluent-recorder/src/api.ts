import { invoke } from "./tauri";

export interface MonitorInfo {
  index: number;
  name: string;
  width: number;
  height: number;
  primary: boolean;
}

export interface WindowInfo {
  handle: number;
  title: string;
  process: string;
  width: number;
  height: number;
}

export interface MicInfo {
  id: string;
  name: string;
  isDefault: boolean;
}

export interface Recording {
  path: string;
  name: string;
  size: number;
  modifiedMs: number;
  durationSecs: number | null;
}

export interface RecordConfig {
  source: "screen" | "window";
  monitorIndex: number;
  windowHandle: number;
  fps: number;
  codec: "h264" | "h265";
  bitrateMbps: number;
  cursor: boolean;
  border: boolean;
  mic: boolean;
  micDevice: string;
  systemAudio: boolean;
  boost: number;
  outputDir: string;
  startDelaySecs: number;
  stopAfterSecs: number;
  hideFromRecording: boolean;
  minimizeOnStart: boolean;
  filePrefix: string;
}

export type Phase = "idle" | "waiting" | "recording" | "stopping";

export interface RecordingState {
  phase: Phase;
  startsAt?: number;
  startedAt?: number;
  stopAfterSecs?: number;
  warnings?: string[];
}

export interface RecordingResult {
  ok: boolean;
  cancelled?: boolean;
  error?: string;
  path?: string;
  durationSecs?: number | null;
  size?: number;
  codecFallback?: boolean;
  warnings?: string[];
}

export const api = {
  loadSettings: () => invoke<Record<string, unknown>>("load_settings"),
  saveSettings: (settings: unknown) => invoke<void>("save_settings", { settings }),
  defaultOutputDir: () => invoke<string>("get_default_output_dir"),
  setAppearance: (theme: string, effect: string) =>
    invoke<boolean>("set_appearance", { theme, effect }),
  autoAccent: () => invoke<string>("get_auto_accent"),
  monitors: () => invoke<MonitorInfo[]>("list_monitors"),
  windows: () => invoke<WindowInfo[]>("list_windows"),
  microphones: () => invoke<MicInfo[]>("list_microphones"),
  start: (config: RecordConfig) => invoke<void>("start_recording", { config }),
  stop: () => invoke<void>("stop_recording"),
  status: () => invoke<RecordingState>("recording_status"),
  recordings: (dir: string) => invoke<Recording[]>("list_recordings", { dir }),
  openFile: (path: string) => invoke<void>("open_file", { path }),
  showInFolder: (path: string) => invoke<void>("show_in_folder", { path }),
  openFolder: (dir: string) => invoke<void>("open_folder", { dir }),
  deleteRecording: (path: string) => invoke<void>("delete_recording", { path }),
  appReady: () => invoke<void>("app_ready"),
  pickFolder: (start: string) => invoke<string | null>("pick_folder", { start }),
  openUrl: (url: string) => invoke<void>("open_url", { url }),
  openSettingsFolder: () => invoke<void>("open_settings_folder"),
  setShortcut: (shortcut: string, previous: string) =>
    invoke<void>("set_shortcut", { shortcut, previous }),
};
