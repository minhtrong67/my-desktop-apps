import { invoke } from "@tauri-apps/api/core";
import type { Env, RuntimeState, Settings, ShortcutIssue } from "./types";

export const api = {
  getSettings: () => invoke<Settings>("get_settings"),
  getState: () => invoke<RuntimeState>("get_state"),
  getEnv: () => invoke<Env>("get_env"),
  getIssues: () => invoke<ShortcutIssue[]>("get_issues"),
  saveSettings: (settings: Settings) => invoke<ShortcutIssue[]>("save_settings", { settings }),
  toggleVeil: () => invoke<void>("toggle_veil"),
  panicVeil: () => invoke<void>("panic_veil"),
  switchScene: () => invoke<void>("switch_scene"),
  addArea: () => invoke<void>("add_area"),
  pickWindow: () => invoke<void>("pick_window"),
  removeCover: (label: string) => invoke<void>("remove_cover", { label }),
  removeAllCovers: () => invoke<void>("remove_all_covers"),
  areaLock: (label: string, locked: boolean) => invoke<void>("area_lock", { label, locked }),
  setPin: (pin: string) => invoke<void>("set_pin", { pin }),
  clearPin: () => invoke<void>("clear_pin"),
  unlock: (pin: string) => invoke<boolean>("unlock", { pin }),
  pickWallpaper: () => invoke<string | null>("pick_wallpaper"),
  clearWallpaper: () => invoke<void>("clear_wallpaper"),
  setAutostart: (enabled: boolean) => invoke<boolean>("set_autostart", { enabled }),
  mainReady: (dark: boolean, system: boolean) => invoke<boolean>("main_ready", { dark, system }),
  setBackdrop: (dark: boolean, system: boolean) => invoke<void>("set_backdrop", { dark, system }),
  quit: () => invoke<void>("quit_app"),
};
