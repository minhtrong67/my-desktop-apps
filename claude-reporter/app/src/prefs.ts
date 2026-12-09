import { useCallback, useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Lang, LangPref, resolveLang } from "./i18n";
import { applyAccent, BRAND } from "./accent";
import { onActivity } from "./activity";

export type ThemePref = "system" | "light" | "dark";
export type ViewMode = "grid" | "list";
export type TextSize = "s" | "m" | "l";
/** Backdrop the user picks. */
export type Backdrop = "mica" | "alt" | "acrylic" | "smoke";
/** Backdrop actually in use: the pick, or "none" (solid) when Windows can't provide it. */
export type Material = Backdrop | "none";

export interface Prefs {
  theme: ThemePref;
  lang: LangPref;
  view: ViewMode;
  navOpen: boolean;
  /** Follow the Windows accent color (default). */
  accentAuto: boolean;
  /** Manual accent, used when accentAuto is off. */
  accent: string;
  size: TextSize;
  backdrop: Backdrop;
}

const KEY = "claude-reporter.prefs";
const FX_KEY = "claude-reporter.fx"; // last effective material (read by index.html before React)
const SEED_KEY = "claude-reporter.seed"; // last resolved accent (read by index.html before React)
const DEFAULTS: Prefs = { theme: "system", lang: "system", view: "grid", navOpen: true, accentAuto: true, accent: "#0078D4", size: "m", backdrop: "mica" };

function loadPrefs(): Prefs {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {
    return DEFAULTS;
  }
}
const store = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {}
};
const MATERIALS: Material[] = ["mica", "alt", "acrylic", "smoke", "none"];
const loadMaterial = (): Material => {
  try {
    const v = localStorage.getItem(FX_KEY) as Material;
    return MATERIALS.includes(v) ? v : "mica";
  } catch {
    return "mica";
  }
};

const darkQuery = () => window.matchMedia("(prefers-color-scheme: dark)");
const inTauri = () => "__TAURI_INTERNALS__" in window || document.documentElement.dataset.mock === "1";

export function usePrefs() {
  const [prefs, setPrefsState] = useState<Prefs>(loadPrefs);
  const [sysDark, setSysDark] = useState(() => darkQuery().matches);
  const [sysLang, setSysLang] = useState(0); // only forces a re-render when the system language changes
  const [material, setMaterialState] = useState<Material>(loadMaterial);
  const [sysAccent, setSysAccent] = useState<string | null>(() => {
    try {
      return localStorage.getItem(SEED_KEY);
    } catch {
      return null;
    }
  });

  const setMaterial = useCallback((m: string) => {
    const next = (MATERIALS.includes(m as Material) ? m : "none") as Material;
    setMaterialState(next);
    store(FX_KEY, next);
  }, []);

  useEffect(() => {
    const mq = darkQuery();
    const onTheme = () => setSysDark(mq.matches);
    const onLang = () => setSysLang((n) => n + 1);
    mq.addEventListener("change", onTheme);
    window.addEventListener("languagechange", onLang);
    return () => {
      mq.removeEventListener("change", onTheme);
      window.removeEventListener("languagechange", onLang);
    };
  }, []);

  const setPrefs = useCallback((p: Partial<Prefs>) => {
    setPrefsState((old) => {
      const next = { ...old, ...p };
      store(KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const colorMode: "light" | "dark" = prefs.theme === "system" ? (sysDark ? "dark" : "light") : prefs.theme;
  // Smoke is a dark translucent layer whatever the color mode is.
  const theme: "light" | "dark" = material === "smoke" ? "dark" : colorMode;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const lang: Lang = useMemo(() => resolveLang(prefs.lang), [prefs.lang, sysLang]);

  // Windows accent color: read at start and whenever the window comes back (the user may have changed it).
  useEffect(() => {
    if (!prefs.accentAuto || !inTauri()) return;
    const read = () =>
      invoke<string | null>("get_system_accent")
        .then((c) => {
          if (c) {
            setSysAccent(c);
            store(SEED_KEY, c);
          }
        })
        .catch(() => {});
    read();
    return onActivity(read);
  }, [prefs.accentAuto]);
  const seed = prefs.accentAuto ? sysAccent ?? BRAND : prefs.accent;

  // Reflect on <html> right away (CSS keys off data-*)
  useEffect(() => {
    const r = document.documentElement;
    r.dataset.theme = theme;
    r.dataset.fx = material;
    r.dataset.size = prefs.size;
    r.lang = lang;
  }, [theme, material, prefs.size, lang]);
  useEffect(() => {
    applyAccent(seed, theme === "dark");
    store(SEED_KEY, seed);
  }, [seed, theme]);

  // Tell the backend the color mode + backdrop: it applies the material and remembers both for the next launch.
  useEffect(() => {
    let alive = true;
    invoke<string>("set_appearance", { dark: colorMode === "dark", backdrop: prefs.backdrop })
      .then((m) => alive && setMaterial(m))
      .catch(() => alive && setMaterial("none")); // plain browser -> solid background
    return () => {
      alive = false;
    };
  }, [colorMode, prefs.backdrop, setMaterial]);

  // Keep the Windows frame (menus, system dialogs) in sync with the chosen mode.
  useEffect(() => {
    if (!inTauri()) return;
    import("@tauri-apps/api/window")
      .then((m) => m.getCurrentWindow().setTheme(prefs.theme === "system" ? null : prefs.theme))
      .catch(() => {});
  }, [prefs.theme]);

  /** First frame is ready: backend applies the backdrop and reveals the window (no blank flash). */
  const ready = useCallback(() => {
    invoke<string>("app_ready", { dark: colorMode === "dark", backdrop: prefs.backdrop })
      .then(setMaterial)
      .catch(() => {});
  }, [colorMode, prefs.backdrop, setMaterial]);

  return { prefs, setPrefs, lang, theme, material, seed, ready };
}
