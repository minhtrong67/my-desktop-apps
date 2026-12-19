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
import { useT } from "./settings";

// ---------- toasts ----------

export interface Toast {
  id: number;
  kind: "ok" | "error" | "info";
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
  const nextId = useRef(1);
  const scanRef = useRef<Scan | null>(null);
  scanRef.current = scan;

  const toast = useCallback((kind: Toast["kind"], text: string) => {
    const id = nextId.current++;
    setToasts((t) => [...t.slice(-3), { id, kind, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === "error" ? 6000 : 3500);
  }, []);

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
export function useTaskProgress(task: string, active: boolean): Progress | null {
  const [p, setP] = useState<Progress | null>(null);
  useEffect(() => {
    if (!active) {
      setP(null);
      return;
    }
    let off: (() => void) | undefined;
    let dead = false;
    onProgress((e) => {
      if (e.task === task) setP(e);
    }).then((f) => (dead ? f() : (off = f)));
    return () => {
      dead = true;
      off?.();
    };
  }, [task, active]);
  return p;
}
