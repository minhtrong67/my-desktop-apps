import { createSignal } from "solid-js";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow, Effect } from "@tauri-apps/api/window";
import { api, type Battery, type Report, type SysInfo } from "./api";
import { setLang } from "./i18n";

export const [battery, setBattery] = createSignal<Battery>();
export const [settings, setSettings] = createSignal<Record<string, string>>({});
export const [error, setError] = createSignal<string>();
export const [toast, setToast] = createSignal<string>();
export const [report, setReport] = createSignal<Report>();
export const [sys, setSys] = createSignal<SysInfo>();

// Defaults mirror the Rust side (db::setting defaults in monitor.rs).
export const DEFAULTS: Record<string, string> = {
  theme: "system", accent: "#0067c0", lang: "en", effect: "mica", density: "comfortable", interval: "30", retention: "0",
  notify: "true", low: "20", critical: "10", notifyFull: "true", notifyHealth: "true", healthWarn: "70", notifyCharge: "false", chargeLimit: "80",
  closeTray: "true", startMinimized: "false",
};
export const getS = (k: string) => settings()[k] ?? DEFAULTS[k];

export async function setS(key: string, value: string) {
  setSettings({ ...settings(), [key]: value });
  if (key === "lang") setLang(value as "en" | "vi");
  try { await api.setSetting(key, value); } catch (e) { setError(String(e)); }
}
let timer: number | undefined;
export function flash(msg: string) { setToast(msg); clearTimeout(timer); timer = window.setTimeout(() => setToast(undefined), 2600); }

export async function refresh() {
  try { setBattery(await api.battery()); setError(undefined); } catch (e) { setError(String(e)); }
}

export async function applyWindow(theme: string, effect: string) {
  const w = getCurrentWindow();
  document.documentElement.dataset.effect = effect;
  try {
    await w.setTheme(theme === "system" ? null : (theme as "light" | "dark"));
    if (effect === "none") await w.clearEffects();
    else await w.setEffects({ effects: [effect === "acrylic" ? Effect.Acrylic : effect === "micaAlt" ? Effect.Tabbed : Effect.Mica] });
  } catch { /* effect not supported on this Windows version */ }
}

export async function initStore() {
  try { setSettings(await api.settings()); setLang(getS("lang") as "en" | "vi"); } catch (e) { setError(String(e)); }
  api.sysInfo().then((s) => {
    setSys(s);
    if (settings().effect == null && Number(s.build) < 22000) setSettings({ ...settings(), effect: "none" });
  }).catch(() => {});
  api.report(false).then(setReport).catch(() => {});
  await refresh();
  await listen<Battery>("battery-updated", (e) => { setBattery(e.payload); api.report(false).then(setReport).catch(() => {}); });
}
