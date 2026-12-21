import { createEffect, createMemo, createSignal } from "solid-js";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { api, errMsg, type Settings } from "./ipc";

const DEFAULTS: Settings = {
  theme: "system", language: "system", showTray: true, idleSaver: true, closeToTray: true, startWithWindows: false,
  shortcuts: [], shortcutsPaused: false, defaultMode: "rectangle", quickMarkup: true, autoCopy: true,
  autoSave: false, saveDir: "", format: "png", jpegQuality: 90, notifications: true, delay: 0, magnetic: true,
  ocrLanguage: "auto", ocrAutoCopy: true, ocrKeepBreaks: true, ocrDetectSensitive: true, recordingDir: "",
};

export const [settings, setSettings] = createSignal<Settings>(DEFAULTS);
const [sysDark, setSysDark] = createSignal(matchMedia("(prefers-color-scheme: dark)").matches);
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", (e) => setSysDark(e.matches));

export const resolvedTheme = createMemo<"light" | "dark">(() => {
  const t = settings().theme;
  return t === "system" ? (sysDark() ? "dark" : "light") : t;
});

// ---------------------------------------------------------------- toasts
export interface ToastItem { id: number; kind: "info" | "error"; message: string; leaving?: boolean }
export const [toasts, setToasts] = createSignal<ToastItem[]>([]);
let toastId = 1;
const short = (m: string) => {
  const one = m.replace(/\s+/g, " ").trim();
  return one.length > 90 ? one.slice(0, 87).trimEnd() + "…" : one;
};
/** Short, self-dismissing message. Info ~2.2 s, errors stay a little longer (max 3 visible). */
export function toast(message: string, kind: "info" | "error" = "info") {
  const id = toastId++;
  const text = short(message);
  setToasts((l) => [...l.filter((x) => !x.leaving).slice(-2), { id, kind, message: text }]);
  const life = kind === "error" ? Math.min(6500, 3600 + text.length * 25) : 2200;
  setTimeout(() => setToasts((l) => l.map((x) => (x.id === id ? { ...x, leaving: true } : x))), life);
  setTimeout(() => setToasts((l) => l.filter((x) => x.id !== id)), life + 220);
}

// ---------------------------------------------------------------- settings
export async function loadSettings() {
  try { setSettings(await api.getSettings()); } catch (e) { toast(errMsg(e), "error"); }
}

/** Persist a change. The backend validates (e.g. shortcut conflicts) and may refuse it. */
export async function patch(p: Partial<Settings>): Promise<boolean> {
  try {
    setSettings(await api.updateSettings({ ...settings(), ...p }));
    return true;
  } catch (e) {
    toast(errMsg(e), "error");
    await loadSettings();
    return false;
  }
}

/** Theme, accent colour and live updates. Call once per window, inside the component tree. */
export function useAppChrome(listenToasts = false) {
  void loadSettings();
  void listen<Settings>("settings-changed", (e) => setSettings(e.payload));
  if (listenToasts) void listen<{ kind: "info" | "error"; message: string }>("toast", (e) => toast(e.payload.message, e.payload.kind));

  createEffect(resolvedTheme, (th) => { document.documentElement.dataset.theme = th; });
  createEffect(
    () => settings().theme,
    (t) => { void getCurrentWindow().setTheme(t === "system" ? null : t).catch(() => {}); },
  );
  const accent = async () => {
    try {
      const c = await api.accent();
      if (c) document.documentElement.style.setProperty("--accent-base", c);
    } catch { /* keep default */ }
  };
  void accent();
  window.addEventListener("focus", () => void accent());
}
