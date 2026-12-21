import { useSettings, TEXT_SIZE_PX, type Settings } from "../store/settings";
import { applyScheme, resolveDark, setMica } from "./theme";
import { isTauri, micaSupported, systemAccent, win } from "./tauri";
import { useUi } from "../store/ui";
import { resolveLang } from "./i18n";

let lastScheme = "";

/** Mica is the only backdrop; on Windows 10 the page keeps a solid background. */
export async function enableMica() {
  setMica(await micaSupported());
}
let fadeTimer = 0;

/** Writes the colour scheme, font, text size and zoom to CSS variables. Runs synchronously on every change. */
export function applyAppearance(s: Settings) {
  const root = document.documentElement;
  const dark = resolveDark(s.theme);
  const seed = s.systemAccent && useUi.getState().systemAccent ? (useUi.getState().systemAccent as string) : s.seed;
  const key = `${seed}|${dark}`;
  if (key !== lastScheme) {
    const colourOnly = lastScheme.endsWith(`|${dark}`) && lastScheme !== "";
    // a palette change (same mode) fades smoothly; a light/dark flip is handled by the view transition
    if (colourOnly) {
      root.classList.add("theme-fade");
      clearTimeout(fadeTimer);
      fadeTimer = window.setTimeout(() => root.classList.remove("theme-fade"), 360);
    }
    applyScheme(seed, dark);
    lastScheme = key;
    void win()?.setTheme(dark ? "dark" : "light").catch(() => {});
  }
  const base = TEXT_SIZE_PX[s.textSize];
  root.style.setProperty("--root-size", base + "px");
  root.style.setProperty("--editor-size", ((base * s.zoom) / 100).toFixed(2) + "px");
  const lang = resolveLang(s.lang);
  if (root.lang !== lang) root.lang = lang;
  if (s.font) root.style.setProperty("--editor-font", `"${s.font}", var(--app-font)`);
  else root.style.removeProperty("--editor-font");
}

/** Reads the Windows accent colour; re-applies the theme when it changed (e.g. the user picked a new colour in Windows). */
export async function refreshSystemAccent() {
  const c = await systemAccent();
  if (c !== useUi.getState().systemAccent) {
    useUi.setState({ systemAccent: c });
    applyAppearance(useSettings.getState());
  }
}

export function initAppearance() {
  applyAppearance(useSettings.getState());
  if (isTauri) {
    void refreshSystemAccent();
    window.addEventListener("focus", () => void refreshSystemAccent());
  }
  useSettings.subscribe((s) => applyAppearance(s));
  // follow the OS when the mode is "system"
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
    if (useSettings.getState().theme === "system") applyAppearance(useSettings.getState());
  });
}
