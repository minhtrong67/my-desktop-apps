import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { api } from "./api";
import { translate, type Lang } from "./i18n";
import { applyBackdrop, isMaximized, onResize, restoreWindow, setWindowTheme, showWindow} from "./win";

export type ThemeMode = "system" | "light" | "dark";

export interface Settings {
  theme: ThemeMode;
  accent: string; // "auto" or a hex colour
  language: "system" | Lang;
  textSize: "small" | "medium" | "large";
  deleteMode: "trash" | "permanent";
  downloadDays: number;
  rememberSize: boolean;
  startMaximized: boolean;
}

const DEFAULTS: Settings = {
  theme: "system",
  accent: "auto",
  language: "system",
  textSize: "medium",
  deleteMode: "trash",
  downloadDays: 90,
  rememberSize: true,
  startMaximized: false,
};

const KEY = "fluent-cleaner.settings";
const SIZE_KEY = "fluent-cleaner.window";

function load(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch {
    /* ignore */
  }
  return DEFAULTS;
}

type TFn = (key: string, params?: Record<string, string | number>) => string;

interface Ctx {
  settings: Settings;
  set: (patch: Partial<Settings>) => void;
  t: TFn;
  lang: Lang;
  dark: boolean;
}

const SettingsCtx = createContext<Ctx>({ settings: DEFAULTS, set: () => {}, t: (k) => k, lang: "en", dark: false });
export const useSettings = () => useContext(SettingsCtx);
export const useT = () => useContext(SettingsCtx).t;

function luminance(hex: string): number {
  const n = parseInt(hex.replace("#", "").padEnd(6, "0").slice(0, 6), 16);
  const f = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f((n >> 16) & 255) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255);
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(load);
  const [systemAccent, setSystemAccent] = useState<string | null>(null);
  const [osDark, setOsDark] = useState(() => window.matchMedia("(prefers-color-scheme: dark)").matches);
  const ready = useRef(false);

  useEffect(() => {
    api.accent().then(setSystemAccent).catch(() => {});
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const h = () => setOsDark(mq.matches);
    mq.addEventListener("change", h);
    return () => mq.removeEventListener("change", h);
  }, []);

  const set = useCallback((patch: Partial<Settings>) => {
    setSettings((s) => {
      const n = { ...s, ...patch };
      try {
        localStorage.setItem(KEY, JSON.stringify(n));
      } catch {
        /* ignore */
      }
      return n;
    });
  }, []);

  const dark = settings.theme === "dark" || (settings.theme === "system" && osDark);

  // Theme + backdrop. The window theme decides how Mica and Acrylic are tinted.
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = dark ? "dark" : "light";
    let alive = true;
    (async () => {
      await setWindowTheme(settings.theme === "system" ? null : settings.theme);
      const ok = await applyBackdrop("mica", dark);
      if (!alive) return;
      root.dataset.backdrop = ok ? "mica" : "smoke";
      if (!ready.current) {
        ready.current = true;
        await showWindow();
      }
    })();
    return () => {
      alive = false;
    };
  }, [settings.theme, dark]);

  // Accent colour and derived tokens.
  useEffect(() => {
    const hex = settings.accent === "auto" ? systemAccent || "#0067c0" : settings.accent;
    const r = document.documentElement.style;
    r.setProperty("--accent", hex);
    r.setProperty("--on-accent", luminance(hex) > 0.5 ? "#000000" : "#ffffff");
  }, [settings.accent, systemAccent]);

  useEffect(() => {
    document.documentElement.dataset.text = settings.textSize;
  }, [settings.textSize]);

  // Window size and start-up state.
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    let size: { w: number; h: number } | null = null;
    try {
      const raw = localStorage.getItem(SIZE_KEY);
      if (raw) size = JSON.parse(raw);
    } catch {
      /* ignore */
    }
    restoreWindow({ maximized: settings.startMaximized, size: settings.rememberSize ? size : null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!settings.rememberSize) return;
    let timer: number | undefined;
    let off: (() => void) | undefined;
    let dead = false;
    onResize(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(async () => {
        if (await isMaximized()) return;
        try {
          localStorage.setItem(SIZE_KEY, JSON.stringify({ w: window.innerWidth, h: window.innerHeight }));
        } catch {
          /* ignore */
        }
      }, 400);
    }).then((f) => (dead ? f() : (off = f)));
    return () => {
      dead = true;
      window.clearTimeout(timer);
      off?.();
    };
  }, [settings.rememberSize]);

  const lang: Lang = settings.language === "system" ? (navigator.language.toLowerCase().startsWith("vi") ? "vi" : "en") : settings.language;
  const t = useCallback<TFn>((key, params) => translate(lang, key, params), [lang]);

  const value = useMemo(() => ({ settings, set, t, lang, dark }), [settings, set, t, lang, dark]);
  return <SettingsCtx.Provider value={value}>{children}</SettingsCtx.Provider>;
}
