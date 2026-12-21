import { useCallback, useEffect, useMemo, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Lang, LangPref, resolveLang } from "./i18n";
import { applyAccent, BRAND } from "./accent";
import { onActivity } from "./activity";

export type ThemePref = "system" | "light" | "dark";
export type ViewMode = "grid" | "list";
/** Window material: always Mica; "none" (solid background) when Windows can't provide it (e.g. Windows 10). */
export type Material = "mica" | "none";

export interface Prefs {
  theme: ThemePref;
  lang: LangPref;
  view: ViewMode;
  navOpen: boolean;
  /** Follow the Windows accent color (default). */
  accentAuto: boolean;
  /** Manual accent, used when accentAuto is off. */
  accent: string;
}

const KEY = "claude-reporter.prefs";
const FX_KEY = "claude-reporter.fx"; // last effective material (read by index.html before React)
const SEED_KEY = "claude-reporter.seed"; // last resolved accent (read by index.html before React)
const DEFAULTS: Prefs = { theme: "system", lang: "system", view: "grid", navOpen: true, accentAuto: true, accent: "#0078D4" };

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
const loadMaterial = (): Material => {
  try {
    return localStorage.getItem(FX_KEY) === "none" ? "none" : "mica";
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
    const next: Material = m === "mica" ? "mica" : "none";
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

  const theme: "light" | "dark" = prefs.theme === "system" ? (sysDark ? "dark" : "light") : prefs.theme;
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
    r.lang = lang;
  }, [theme, material, lang]);
  useEffect(() => {
    applyAccent(seed, theme === "dark");
    store(SEED_KEY, seed);
  }, [seed, theme]);

  // Tell the backend the color mode: it (re)applies Mica only when the mode changed and remembers it for the next launch.
  useEffect(() => {
    let alive = true;
    invoke<string>("set_appearance", { dark: theme === "dark" })
      .then((m) => alive && setMaterial(m))
      .catch(() => alive && setMaterial("none")); // plain browser -> solid background
    return () => {
      alive = false;
    };
  }, [theme, setMaterial]);

  // Keep the Windows frame (menus, system dialogs) in sync with the chosen mode.
  useEffect(() => {
    if (!inTauri()) return;
    import("@tauri-apps/api/window")
      .then((m) => m.getCurrentWindow().setTheme(prefs.theme === "system" ? null : prefs.theme))
      .catch(() => {});
  }, [prefs.theme]);

  /** First frame is ready: backend applies the backdrop and reveals the window (no blank flash). */
  const ready = useCallback(() => {
    invoke<string>("app_ready", { dark: theme === "dark" })
      .then(setMaterial)
      .catch(() => {});
  }, [theme, setMaterial]);

  return { prefs, setPrefs, lang, theme, material, seed, ready };
}
