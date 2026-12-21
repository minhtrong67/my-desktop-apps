import { createSignal } from "solid-js";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { api, type Battery, type Report, type SysInfo } from "./api";
import { resolveLang, setLang } from "./i18n";

export const [battery, setBattery] = createSignal<Battery>();
export const [settings, setSettings] = createSignal<Record<string, string>>({});
export const [error, setError] = createSignal<string>();
export const [toast, setToast] = createSignal<string>();
export const [report, setReport] = createSignal<Report>();
export const [sys, setSys] = createSignal<SysInfo>();

// Defaults mirror the Rust side (db::setting defaults in monitor.rs).
export const DEFAULTS: Record<string, string> = {
  theme: "system", accent: "#0067c0", lang: "system", density: "comfortable", interval: "30", retention: "0",
  notify: "true", low: "20", critical: "10", notifyFull: "true", notifyHealth: "true", healthWarn: "70", notifyCharge: "false", chargeLimit: "80",
  closeTray: "true", startMinimized: "false",
};
export const getS = (k: string) => settings()[k] ?? DEFAULTS[k];

export async function setS(key: string, value: string) {
  setSettings({ ...settings(), [key]: value });
  if (key === "lang") setLang(resolveLang(value));
  try { await api.setSetting(key, value); } catch (e) { setError(String(e)); }
}
let timer: number | undefined;
export function flash(msg: string) { setToast(msg); clearTimeout(timer); timer = window.setTimeout(() => setToast(undefined), 2600); }

export async function refresh() {
  try { setBattery(await api.battery()); setError(undefined); } catch (e) { setError(String(e)); }
}

/** Keeps the Mica tint in step with the app theme (Mica itself is set in tauri.conf.json). */
export async function applyWindow(theme: string) {
  try { await getCurrentWindow().setTheme(theme === "system" ? null : (theme as "light" | "dark")); } catch { /* ignore */ }
}

export async function initStore() {
  try { setSettings(await api.settings()); setLang(resolveLang(getS("lang"))); } catch (e) { setError(String(e)); }
  api.sysInfo().then((s) => {
    setSys(s);
    // Mica needs Windows 11 (build 22000+); older builds get a solid background.
    if (Number(s.build) < 22000) document.documentElement.dataset.effect = "none";
  }).catch(() => {});
  api.report(false).then(setReport).catch(() => {});
  await refresh();
  await listen<Battery>("battery-updated", (e) => { setBattery(e.payload); if (!report()) api.report(false).then(setReport).catch(() => {}); });
}
