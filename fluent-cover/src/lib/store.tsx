import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { api } from "./api";
import { makeT, type T } from "./i18n";
import { applyTheme, watchSystemTheme } from "./theme";
import { emptyState, type Env, type RuntimeState, type Settings, type ShortcutIssue } from "./types";

interface Store {
  s: Settings;
  runtime: RuntimeState;
  env: Env;
  issues: ShortcutIssue[];
  dark: boolean;
  t: T;
  update: (patch: Partial<Settings>) => void;
  setEnv: (patch: Partial<Env>) => void;
  toast: (msg: string) => void;
  toastMsg: string;
}

const Ctx = createContext<Store>(null as unknown as Store);
export const useStore = () => useContext(Ctx);

const defaultEnv: Env = { blurSupported: true, mica: false, hasPin: false, autostart: false, version: "1.0.0" };

export function StoreProvider({ children }: { children: (ready: boolean) => ReactNode }) {
  const [s, setS] = useState<Settings | null>(null);
  const [runtime, setRuntime] = useState<RuntimeState>(emptyState);
  const [env, setEnvState] = useState<Env>(defaultEnv);
  const [issues, setIssues] = useState<ShortcutIssue[]>([]);
  const [dark, setDark] = useState(false);
  const [toastMsg, setToastMsg] = useState("");
  const latest = useRef<Settings | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const toastTimer = useRef<number | undefined>(undefined);

  const flush = useCallback(() => {
    window.clearTimeout(timer.current);
    timer.current = undefined;
    if (latest.current) api.saveSettings(latest.current).then(setIssues);
  }, []);

  useEffect(() => {
    const off: Promise<UnlistenFn>[] = [
      listen<Settings>("settings://changed", (e) => {
        if (timer.current !== undefined) return; // local edits in flight win
        latest.current = e.payload;
        setS(e.payload);
      }),
      listen<RuntimeState>("state://changed", (e) => setRuntime(e.payload)),
    ];
    (async () => {
      const cfg = await api.getSettings();
      if (!cfg.language) cfg.language = navigator.language.toLowerCase().startsWith("vi") ? "vi" : "en";
      latest.current = cfg;
      setS(cfg);
      if (!cfg.onboarded) api.saveSettings(cfg).then(setIssues);
      else api.getIssues().then(setIssues);
      api.getState().then(setRuntime);
      api.getEnv().then(setEnvState);
    })();
    return () => {
      off.forEach((p) => p.then((f) => f()));
    };
  }, []);

  const update = useCallback(
    (patch: Partial<Settings>) => {
      if (!latest.current) return;
      latest.current = { ...latest.current, ...patch };
      setS(latest.current);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(flush, 250);
    },
    [flush],
  );

  // Theme follows settings and the OS colour scheme.
  useEffect(() => {
    if (!s) return;
    const run = () => {
      const d = applyTheme(s);
      setDark(d);
      api.setBackdrop(d, s.themeMode === "system");
    };
    run();
    return s.themeMode === "system" ? watchSystemTheme(run) : undefined;
  }, [s?.theme, s?.themeMode, s?.accent]); // eslint-disable-line react-hooks/exhaustive-deps

  const t = useMemo(() => makeT(s?.language ?? "en"), [s?.language]);
  const setEnv = useCallback((p: Partial<Env>) => setEnvState((e) => ({ ...e, ...p })), []);
  const toast = useCallback((m: string) => {
    setToastMsg(m);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToastMsg(""), 2600);
  }, []);

  const value = s ? { s, runtime, env, issues, dark, t, update, setEnv, toast, toastMsg } : null;
  return <Ctx.Provider value={value as Store}>{children(!!s)}</Ctx.Provider>;
}
