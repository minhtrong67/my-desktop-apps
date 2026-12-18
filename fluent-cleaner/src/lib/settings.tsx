import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api } from "./api";

export type ThemeMode = "system" | "light" | "dark";

export interface Settings {
  theme: ThemeMode;
  accent: string; // "auto" or a hex colour
  deleteMode: "trash" | "permanent";
  downloadDays: number;
  textSize: "small" | "medium" | "large";
}

const DEFAULTS: Settings = {
  theme: "system",
  accent: "auto",
  deleteMode: "trash",
  downloadDays: 90,
  textSize: "medium",
};

const KEY = "fluent-cleaner.settings";

function load(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch {
    /* ignore */
  }
  return DEFAULTS;
}

interface Ctx {
  settings: Settings;
  set: (patch: Partial<Settings>) => void;
}

const SettingsCtx = createContext<Ctx>({ settings: DEFAULTS, set: () => {} });
export const useSettings = () => useContext(SettingsCtx);

function applyAccent(hex: string) {
  const r = document.documentElement.style;
  r.setProperty("--accent", hex);
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(load);
  const [systemAccent, setSystemAccent] = useState<string | null>(null);

  useEffect(() => {
    api.accent().then(setSystemAccent).catch(() => {});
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

  useEffect(() => {
    const root = document.documentElement;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = settings.theme === "dark" || (settings.theme === "system" && mq.matches);
      root.dataset.theme = dark ? "dark" : "light";
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [settings.theme]);

  useEffect(() => {
    const hex = settings.accent === "auto" ? systemAccent || "#0067c0" : settings.accent;
    applyAccent(hex);
  }, [settings.accent, systemAccent]);

  useEffect(() => {
    document.documentElement.dataset.text = settings.textSize;
  }, [settings.textSize]);

  const value = useMemo(() => ({ settings, set }), [settings, set]);
  return <SettingsCtx.Provider value={value}>{children}</SettingsCtx.Provider>;
}
