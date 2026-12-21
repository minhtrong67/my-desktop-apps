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
import { api, errText, onProgress, type Opened, type Progress, type ScanSummary } from "./api";
import { useSettings, useT } from "./settings";
import { translate } from "./i18n";

// ---------- toasts ----------

export interface Toast {
  id: number;
  kind: "ok" | "error" | "info" | "critical";
  text: string;
}

// ---------- shared app state ----------

export type Page = "overview" | "analyzer" | "history" | "search" | "cleanup" | "apps" | "optimize" | "settings";

interface Scan {
  handle: number;
  summary: ScanSummary;
}

interface AppCtx {
  page: Page;
  go: (p: Page) => void;
  scan: Scan | null;
  scanning: string | null;
  progress: Progress | null;
  startScan: (root: string) => Promise<void>;
  openScan: (o: Opened) => void;
  toasts: Toast[];
  toast: (kind: Toast["kind"], text: string) => void;
}

const Ctx = createContext<AppCtx>(null as unknown as AppCtx);
export const useApp = () => useContext(Ctx);

export function AppProvider({ children }: { children: ReactNode }) {
  const [page, setPage] = useState<Page>("overview");
  const [scan, setScan] = useState<Scan | null>(null);
  const [scanning, setScanning] = useState<string | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const t = useT();
  const { lang } = useSettings();
  const nextId = useRef(1);
  const scanRef = useRef<Scan | null>(null);
  scanRef.current = scan;

  const timers = useRef(new Map<string, number>());
  const toast = useCallback(
    (kind: Toast["kind"], raw: string) => {
      const text = translate(lang, raw);
      // One toast per message: repeats refresh the existing one instead of stacking.
      const key = `${kind}:${text}`;
      window.clearTimeout(timers.current.get(key));
      setToasts((list) => {
        const rest = list.filter((x) => `${x.kind}:${x.text}` !== key);
        return [...rest.slice(-2), { id: nextId.current++, kind, text }];
      });
      timers.current.set(
        key,
        window.setTimeout(() => {
          timers.current.delete(key);
          setToasts((list) => list.filter((x) => `${x.kind}:${x.text}` !== key));
        }, kind === "critical" ? 9000 : kind === "error" ? 6000 : 3500),
      );
    },
    [lang],
  );

  useEffect(() => {
    let off: (() => void) | undefined;
    onProgress((p) => {
      if (p.task === "scan") setProgress(p);
    }).then((f) => (off = f));
    return () => off?.();
  }, []);

  const setCurrent = useCallback((o: Opened) => {
    const prev = scanRef.current;
    setScan({ handle: o.handle, summary: o.summary });
    if (prev && prev.handle !== o.handle) api.release(prev.handle).catch(() => {});
  }, []);

  const startScan = useCallback(
    async (root: string) => {
      if (scanning) return;
      setScanning(root);
      setProgress(null);
      setPage("analyzer");
      try {
        const o = await api.scanStart(root);
        setCurrent(o);
        if (!o.summary.complete) toast("info", t("Scan stopped. Results are partial and not saved."));
      } catch (e) {
        toast("error", errText(e));
      } finally {
        setScanning(null);
        setProgress(null);
      }
    },
    [scanning, setCurrent, toast, t],
  );

  const value = useMemo<AppCtx>(
    () => ({
      page,
      go: setPage,
      scan,
      scanning,
      progress,
      startScan,
      openScan: (o) => {
        setCurrent(o);
        setPage("analyzer");
      },
      toasts,
      toast,
    }),
    [page, scan, scanning, progress, startScan, setCurrent, toasts, toast],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Subscribes to progress events of one task. */
export function useTaskProgress(task: string, active: boolean): (Progress & { n: number }) | null {
  const [p, setP] = useState<(Progress & { n: number }) | null>(null);
  useEffect(() => {
    if (!active) {
      setP(null);
      return;
    }
    let off: (() => void) | undefined;
    let dead = false;
    let n = 0;
    onProgress((e) => {
      if (e.task !== task) return;
      if (e.done === true) n++;
      setP({ ...e, n });
    }).then((f) => (dead ? f() : (off = f)));
    return () => {
      dead = true;
      off?.();
    };
  }, [task, active]);
  return p;
}
