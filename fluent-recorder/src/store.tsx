import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { listen } from "./tauri";
import {
  api,
  type RecordConfig,
  type RecordingResult,
  type RecordingState,
} from "./api";
import { resolveLang, translator, type Key, type Lang } from "./i18n";
import { DEFAULT_ACCENT, applyTheme, type TextSize } from "./theme";

export type ThemePref = "system" | "light" | "dark";
export type Backdrop = "mica" | "mica-alt" | "acrylic" | "smoke";

export interface Settings {
  // App
  language: "system" | "en" | "vi";
  theme: ThemePref;
  accentAuto: boolean;
  accent: string;
  textSize: TextSize;
  backdrop: Backdrop;
  rememberSize: boolean;
  startMaximized: boolean;
  // Recording
  source: "screen" | "window";
  monitorIndex: number;
  fps: number;
  codec: "h264" | "h265";
  bitrateMbps: number;
  cursor: boolean;
  border: boolean;
  mic: boolean;
  micDevice: string;
  systemAudio: boolean;
  boost: number;
  outputDir: string;
  startDelaySecs: number;
  stopAfterMins: number;
  hideFromRecording: boolean;
  minimizeOnStart: boolean;
  filePrefix: string;
  shortcut: string;
}

export const DEFAULTS: Settings = {
  language: "system",
  theme: "system",
  accentAuto: true,
  accent: DEFAULT_ACCENT,
  textSize: "medium",
  backdrop: "mica",
  rememberSize: true,
  startMaximized: false,
  source: "screen",
  monitorIndex: 1,
  fps: 30,
  codec: "h264",
  bitrateMbps: 12,
  cursor: true,
  border: false,
  mic: false,
  micDevice: "",
  systemAudio: true,
  boost: 100,
  outputDir: "",
  startDelaySecs: 0,
  stopAfterMins: 0,
  hideFromRecording: true,
  minimizeOnStart: true,
  filePrefix: "Fluent Recorder",
  shortcut: "Control+Shift+KeyR",
};

interface Ctx {
  ready: boolean;
  settings: Settings;
  update: (patch: Partial<Settings>) => void;
  reset: () => void;
  t: (key: Key) => string;
  lang: Lang;
  dark: boolean;
  accent: string;
  backdropOk: boolean;
  state: RecordingState;
  result: RecordingResult | null;
  clearResult: () => void;
  windowHandle: number;
  setWindowHandle: (h: number) => void;
  start: () => Promise<void>;
  stop: () => void;
  libraryVersion: number;
}

const AppContext = createContext<Ctx | null>(null);

export function useApp(): Ctx {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp outside provider");
  return ctx;
}

function systemDark(): boolean {
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [settings, setSettings] = useState<Settings>(DEFAULTS);
  const [prefersDark, setPrefersDark] = useState(systemDark());
  const [autoAccent, setAutoAccent] = useState(DEFAULT_ACCENT);
  const [backdropOk, setBackdropOk] = useState(true);
  const [state, setState] = useState<RecordingState>({ phase: "idle" });
  const [result, setResult] = useState<RecordingResult | null>(null);
  const [windowHandle, setWindowHandle] = useState(0);
  const [libraryVersion, setLibraryVersion] = useState(0);
  const loaded = useRef(false);

  // ---- load / save settings ----------------------------------------------
  useEffect(() => {
    (async () => {
      try {
        const saved = await api.loadSettings();
        setSettings({ ...DEFAULTS, ...(saved as Partial<Settings>) });
      } catch {
        /* use defaults */
      }
      loaded.current = true;
      setReady(true);
    })();
  }, []);

  const saveTimer = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (!loaded.current) return;
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      api.saveSettings(settings).catch(() => undefined);
    }, 250);
  }, [settings]);

  const update = useCallback((patch: Partial<Settings>) => {
    setSettings((s) => ({ ...s, ...patch }));
  }, []);

  const reset = useCallback(() => setSettings(DEFAULTS), []);

  // ---- theme ---------------------------------------------------------------
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const on = () => setPrefersDark(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  const dark = settings.theme === "system" ? prefersDark : settings.theme === "dark";

  // Window theme + backdrop (native side).
  useEffect(() => {
    if (!ready) return;
    api
      .setAppearance(settings.theme, settings.backdrop)
      .then(setBackdropOk)
      .catch(() => setBackdropOk(false));
  }, [ready, settings.theme, settings.backdrop]);

  // ---- automatic accent -------------------------------------------------------
  useEffect(() => {
    if (!settings.accentAuto) return;
    let cancelled = false;
    const load = () =>
      api
        .autoAccent()
        .then((c) => !cancelled && setAutoAccent(c))
        .catch(() => undefined);
    load();
    window.addEventListener("focus", load);
    return () => {
      cancelled = true;
      window.removeEventListener("focus", load);
    };
  }, [settings.accentAuto]);

  const accent = settings.accentAuto ? autoAccent : settings.accent;

  useEffect(() => {
    applyTheme(accent, dark, settings.textSize);
  }, [accent, dark, settings.textSize]);

  // ---- language -------------------------------------------------------------------
  const lang = resolveLang(settings.language);
  const t = useMemo(() => translator(lang), [lang]);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // ---- recording ------------------------------------------------------------------
  const toggleRef = useRef<() => void>(() => undefined);
  useEffect(() => {
    api.status().then(setState).catch(() => undefined);
    const offs: Promise<() => void>[] = [
      listen<RecordingState>("recording-state", setState),
      listen<RecordingResult>("recording-finished", (payload) => {
        if (!payload.cancelled) setResult(payload);
        setLibraryVersion((v) => v + 1);
      }),
      // Global shortcut (handled in Rust): start or stop.
      listen<null>("toggle-recording", () => toggleRef.current()),
    ];
    return () => {
      offs.forEach((p) => p.then((off) => off()));
    };
  }, []);

  const latest = useRef({ settings, windowHandle, state });
  latest.current = { settings, windowHandle, state };

  const start = useCallback(async () => {
    const { settings: s, windowHandle: handle } = latest.current;
    setResult(null);
    const config: RecordConfig = {
      source: s.source,
      monitorIndex: s.monitorIndex,
      windowHandle: handle,
      fps: s.fps,
      codec: s.codec,
      bitrateMbps: s.bitrateMbps,
      cursor: s.cursor,
      border: s.border,
      mic: s.mic,
      micDevice: s.micDevice,
      systemAudio: s.systemAudio,
      boost: s.boost,
      outputDir: s.outputDir,
      startDelaySecs: s.startDelaySecs,
      stopAfterSecs: s.stopAfterMins * 60,
      hideFromRecording: s.hideFromRecording,
      minimizeOnStart: s.minimizeOnStart,
      filePrefix: s.filePrefix,
    };
    try {
      await api.start(config);
    } catch (e) {
      setResult({ ok: false, error: String(e) });
    }
  }, []);

  const stop = useCallback(() => {
    api.stop().catch(() => undefined);
  }, []);

  toggleRef.current = () => {
    const { state: st, settings: cfg, windowHandle: handle } = latest.current;
    if (st.phase !== "idle") return stop();
    if (cfg.source === "window" && !handle) return;
    void start();
  };

  // Start or stop when the global shortcut fires, even if the window is minimized.
  const value: Ctx = {
    ready,
    settings,
    update,
    reset,
    t,
    lang,
    dark,
    accent,
    backdropOk,
    state,
    result,
    clearResult: () => setResult(null),
    windowHandle,
    setWindowHandle,
    start,
    stop,
    libraryVersion,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
