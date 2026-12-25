import { call } from "./ipc";
import type { AppInfo, AppSettings, EqPreset, Preferences } from "../types";

export type SettingsPatch = { [K in keyof AppSettings]?: AppSettings[K] extends object ? Partial<AppSettings[K]> : AppSettings[K] };

export const settingsService = {
  get: () => call<AppSettings>("get_app_settings"),
  update: (patch: SettingsPatch) => call<AppSettings>("update_app_settings", { patch }),
  reset: () => call<AppSettings>("reset_app_settings"),
  preferences: () => call<Preferences>("get_preferences"),
  clearDevicePrefs: () => call<void>("clear_device_preferences"),
  savePreset: (name: string, gains: number[]) => call<EqPreset[]>("save_eq_preset", { name, gains }),
  deletePreset: (name: string) => call<EqPreset[]>("delete_eq_preset", { name }),
  exportTo: (path: string) => call<void>("export_settings", { path }),
  importFrom: (path: string) => call<AppSettings>("import_settings", { path }),
  info: () => call<AppInfo>("get_app_info"),
  systemAccent: () => call<string | null>("get_system_accent"),
  applyWindowTheme: (theme: string) => call<void>("apply_window_theme", { theme }),
  hideWindow: () => call<void>("hide_main_window"),
  quit: () => call<void>("quit_app"),
};
