import { tr } from "./i18n";

export const basename = (p: string) => p.split("\\").pop() || p;

export const fmtTime = (ts: number) =>
  ts ? new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "—";

export const fmtInterval = (ms: number) => (ms % 1000 === 0 ? `${ms / 1000}s` : `${ms}ms`);

export const scopeLabel = (s: string | null) =>
  s === "all" ? tr("All interfaces") : s === "localhost" ? tr("Localhost") : s === "interface" ? tr("Network interface") : "—";

export const displayName = (name: string, pid: number | null) =>
  name || (pid ? `PID ${pid}` : "—");
