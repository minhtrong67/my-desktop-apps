import { createStore, reconcile, snapshot } from "solid-js";
import { api, errorMessage } from "../lib/tauri";
import { setLanguage } from "../lib/i18n";
import type { Settings } from "../lib/types";
import { toast } from "./toast";

export const defaultSettings: Settings = {
  language: "system", theme: "system", accent: "#0F6CBD", accentAuto: true, textSize: "medium",
  compact: false, animations: true, sidebarCollapsed: false, startMaximized: false, defaultOutDir: null, sameFolder: true,
  existingFiles: "rename", autoOpenFolder: false, maxConcurrent: 2, naming: "{name}", imageQuality: 85, videoCrf: 23,
  audioBitrate: 192, compressionLevel: 6, historyRetentionDays: 0, ffmpegPath: null, libreofficePath: null, componentsBannerDismissed: false,
};

export const [settings, setSettings] = createStore<Settings>({ ...defaultSettings });

const media = window.matchMedia("(prefers-color-scheme: dark)");

export function applyAppearance(s: Settings) {
  const root = document.documentElement;
  const dark = s.theme === "dark" || (s.theme === "system" && media.matches);
  root.dataset.theme = dark ? "dark" : "light";
  root.dataset.text = s.textSize;
  root.dataset.compact = String(s.compact);
  root.dataset.motion = s.animations ? "on" : "off";
  root.style.setProperty("--accent-base", s.accentAuto ? "AccentColor" : s.accent);
  setLanguage(s.language);
  try {
    localStorage.setItem("fs-theme", JSON.stringify({ theme: s.theme, accent: s.accentAuto ? "AccentColor" : s.accent }));
  } catch { /* storage unavailable */ }
}

export async function loadSettings() {
  try {
    const s = await api.getSettings();
    setSettings(reconcile(s));
    applyAppearance(s);
  } catch (e) {
    applyAppearance(defaultSettings);
    toast.error(errorMessage(e));
  }
  media.addEventListener("change", () => applyAppearance(snapshot(settings)));
}

/** Persist a partial settings change (optimistic UI, rolled back on failure). */
export async function updateSettings(patch: Partial<Settings>) {
  const prev = snapshot(settings);
  const next = { ...prev, ...patch };
  setSettings(reconcile(next));
  applyAppearance(next);
  try {
    const saved = await api.saveSettings(next);
    setSettings(reconcile(saved));
  } catch (e) {
    setSettings(reconcile(prev));
    applyAppearance(prev);
    toast.error(errorMessage(e));
  }
}

export async function resetSettings() {
  try {
    const s = await api.resetSettings();
    setSettings(reconcile(s));
    applyAppearance(s);
  } catch (e) {
    toast.error(errorMessage(e));
  }
}
