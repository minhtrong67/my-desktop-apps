import { useEffect, useMemo } from "react";
import { api } from "./api";
import { tr } from "./i18n";
import { buildListening, type PortRow } from "./rows";
import { refresh, scanStore } from "./scanner";
import { settingsStore, updateSettings, type CustomPort } from "./settings";
import { createStore, useStore } from "./store";

// ---------- Navigation & selection ----------
export type Page = "overview" | "ports" | "developer" | "exposed" | "connections" | "watchlist" | "settings";

export const navStore = createStore<{ page: Page }>({ page: "overview" });
export const selStore = createStore<{ key: string | null; snapshot: PortRow | null }>({ key: null, snapshot: null });

export const navigate = (page: Page) => {
  navStore.set({ page });
  selStore.set({ key: null, snapshot: null });
};
export const select = (row: PortRow | null) => selStore.set(row ? { key: row.key, snapshot: row } : { key: null, snapshot: null });

// ---------- Toasts ----------
export interface Toast {
  id: number;
  kind: "success" | "error" | "info";
  title: string;
  text?: string;
  action?: { label: string; run: () => void };
}
export const toastStore = createStore<{ items: Toast[] }>({ items: [] });
let toastId = 0;
export function toast(t: Omit<Toast, "id">) {
  const id = ++toastId;
  toastStore.set({ items: [...toastStore.get().items.slice(-3), { ...t, id }] });
  window.setTimeout(() => dismissToast(id), t.action ? 8000 : 4200);
}
export const dismissToast = (id: number) => toastStore.set({ items: toastStore.get().items.filter((t) => t.id !== id) });

// ---------- Terminate flow ----------
export interface KillTarget {
  pid: number;
  name: string;
  ports: number[];
}
export const killStore = createStore<{ target: KillTarget | null }>({ target: null });

export async function relaunchAsAdmin() {
  try {
    await api.relaunchAsAdmin();
  } catch {
    toast({ kind: "info", title: tr("Elevation cancelled"), text: tr("Fluent Port is still running with standard permissions.") });
  }
}

export async function performKill(t: KillTarget) {
  try {
    await api.kill(t.pid);
    toast({ kind: "success", title: tr("Terminated {name}", { name: t.name }), text: `PID ${t.pid}` });
  } catch (e) {
    const m = String(e);
    if (m.includes("access_denied")) {
      toast({
        kind: "error",
        title: tr("Administrator rights required"),
        text: tr("Windows denied access to {name}. Restart Fluent Port as administrator to terminate it.", { name: t.name }),
        action: { label: tr("Restart as admin"), run: () => void relaunchAsAdmin() },
      });
    } else if (m.includes("protected")) {
      toast({ kind: "error", title: tr("Protected process"), text: tr("Windows system processes cannot be terminated from here.") });
    } else if (m.includes("open_failed:87")) {
      toast({ kind: "info", title: tr("Process already exited"), text: tr("{name} is no longer running.", { name: t.name }) });
    } else {
      toast({ kind: "error", title: tr("Could not terminate process"), text: m });
    }
  }
  window.setTimeout(() => void refresh(), 250);
}

export function askKill(row: PortRow) {
  if (row.pid === null) return;
  const ports = [...new Set([row.port])];
  const target: KillTarget = { pid: row.pid, name: row.process || `PID ${row.pid}`, ports };
  if (settingsStore.get().confirmKill) killStore.set({ target });
  else void performKill(target);
}

// ---------- Watchlist ----------
export function addCustomPort(port: number, label: string): string | null {
  if (!Number.isInteger(port) || port < 1 || port > 65535) return tr("Enter a port between 1 and 65535.");
  const list = settingsStore.get().customPorts;
  if (list.some((c) => c.port === port)) return tr("Port {port} is already in your watchlist.", { port });
  updateSettings({ customPorts: [...list, { port, label: label.trim() }].sort((a, b) => a.port - b.port) });
  return null;
}
export const removeCustomPort = (port: number) =>
  updateSettings({ customPorts: settingsStore.get().customPorts.filter((c) => c.port !== port) });

// ---------- Derived rows (memoized by input identity) ----------
const toMap = (list: CustomPort[]) => new Map(list.map((c) => [c.port, c.label] as const));

export function useCustomMap() {
  const { customPorts } = useStore(settingsStore);
  return useMemo(() => toMap(customPorts), [customPorts]);
}

export function useListening() {
  const { endpoints, loaded, error, scanning } = useStore(scanStore);
  const { includeUdp } = useStore(settingsStore);
  const custom = useCustomMap();
  const rows = useMemo(() => buildListening(endpoints, includeUdp, custom), [endpoints, includeUdp, custom]);
  return { rows, custom, loaded, error, scanning };
}

// ---------- Watchlist change notifications ----------
export function useWatchNotifier() {
  useEffect(() => {
    let prev: Map<number, string> | null = null;
    let lastList: CustomPort[] | null = null;
    return scanStore.subscribe(() => {
      const s = settingsStore.get();
      const { endpoints, loaded } = scanStore.get();
      if (!loaded || !s.notifyWatch) {
        prev = null;
        return;
      }
      if (lastList !== s.customPorts) {
        lastList = s.customPorts;
        prev = null;
      }
      const watched = new Set(s.customPorts.map((c) => c.port));
      const occ = new Map<number, string>();
      for (const e of endpoints) {
        if (e.protocol === "TCP" && e.state === "LISTEN" && watched.has(e.localPort) && !occ.has(e.localPort))
          occ.set(e.localPort, e.process || `PID ${e.pid}`);
      }
      if (prev) {
        for (const [p, name] of occ) if (!prev.has(p)) toast({ kind: "info", title: tr("Port {port} is now in use", { port: p }), text: name });
        for (const p of prev.keys()) if (!occ.has(p)) toast({ kind: "success", title: tr("Port {port} is free", { port: p }), text: tr("The process released the port.") });
      }
      prev = occ;
    });
  }, []);
}

// ---------- Appearance ----------
export function useAppearance() {
  const { theme } = useStore(settingsStore);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = async () => {
      const dark = theme === "dark" || (theme === "system" && mq.matches);
      document.documentElement.classList.toggle("dark", dark);
      const ok = await api.applyAppearance(theme, dark).catch(() => false);
      document.documentElement.dataset.effect = ok ? "mica" : "none";
      void api.showWindow();
    };
    void apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [theme]);
}
