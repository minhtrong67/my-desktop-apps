export const basename = (p: string) => p.split("\\").pop() || p;

export const fmtTime = (ts: number) =>
  ts ? new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "—";

export const fmtInterval = (ms: number) => (ms % 1000 === 0 ? `${ms / 1000}s` : `${ms}ms`);

export const scopeLabel = (s: string | null) =>
  s === "all" ? "All interfaces" : s === "localhost" ? "Localhost" : s === "interface" ? "Network interface" : "—";

export const displayName = (name: string, pid: number | null) =>
  name || (pid ? `PID ${pid}` : "—");
