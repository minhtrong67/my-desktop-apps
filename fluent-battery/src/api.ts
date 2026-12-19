import { invoke } from "@tauri-apps/api/core";

export type Status = "charging" | "discharging" | "full" | "notCharging" | "unknown";
export interface Battery {
  present: boolean; percent: number | null; status: Status; acOnline: boolean | null;
  remainingMinutes: number | null; fullMinutes: number | null;
  designCapacity: number | null; fullChargeCapacity: number | null; remainingCapacity: number | null;
  voltage: number | null; rate: number | null; cycleCount: number | null;
  manufacturer: string | null; name: string | null; serial: string | null; chemistry: string | null; readAt: number; errors: string[];
}
export interface Snapshot { timestamp: number; percent: number | null; status: string; fullChargeCapacity: number | null; designCapacity: number | null }
export interface Session { id: number; kind: string; start: number; end: number | null; startPercent: number | null; endPercent: number | null; duration: number | null }
export interface SysInfo {
  manufacturer: string | null; model: string | null; host: string | null; os: string | null; build: string | null; arch: string;
  cpu: string | null; cores: number | null; threads: number | null; ramGb: number | null; bios: string | null; uptimeHours: number | null; powerPlan: string | null;
}
export interface CapRow { period: string; full: number | null; design: number | null }
export interface Report {
  generatedAt: number; htmlPath: string; system: [string, string][]; batteries: [string, string][];
  capacityHistory: CapRow[]; recentUsage: string[][];
}
export interface DiagRow { id: number; timestamp: number; health: number | null; condition: string }

export const api = {
  battery: () => invoke<Battery>("get_battery"),
  snapshots: (since: number, until?: number) => invoke<Snapshot[]>("get_snapshots", { since, until }),
  sessions: (since: number, limit: number) => invoke<Session[]>("get_sessions", { since, limit }),
  settings: () => invoke<Record<string, string>>("get_settings"),
  setSetting: (key: string, value: string) => invoke<void>("set_setting", { key, value }),
  report: (refresh: boolean) => invoke<Report>("get_report", { refresh }),
  openReport: () => invoke<void>("open_report"),
  saveReportCopy: (path: string) => invoke<void>("save_report_copy", { path }),
  exportHistory: (path: string, format: "csv" | "json", since: number, until?: number) => invoke<number>("export_history", { path, format, since, until }),
  exportPdf: (path: string, lines: string[]) => invoke<void>("export_pdf", { path, lines }),
  writeText: (path: string, content: string) => invoke<void>("write_text", { path, content }),
  backup: (path: string) => invoke<void>("backup_data", { path }),
  restore: (path: string) => invoke<void>("restore_data", { path }),
  saveDiagnostic: (health: number | null, condition: string, data: string) => invoke<void>("save_diagnostic", { health, condition, data }),
  diagnostics: (limit: number) => invoke<DiagRow[]>("get_diagnostics", { limit }),
  clearHistory: () => invoke<void>("clear_history"),
  sysInfo: () => invoke<SysInfo>("get_system_info"),
};

export const NA = "—";
export const fmt = {
  mwh: (v: number | null | undefined) => (v == null ? NA : `${v.toLocaleString()} mWh`),
  mv: (v: number | null | undefined) => (v == null ? NA : `${v.toLocaleString()} mV`),
  volt: (v: number | null | undefined) => (v == null ? NA : `${(v / 1000).toFixed(2)} V`),
  watt: (v: number | null | undefined) => (v == null ? NA : `${(Math.abs(v) / 1000).toFixed(1)} W`),
  pct: (v: number | null | undefined, d = 1) => (v == null ? NA : `${v.toFixed(d).replace(/\.0+$/, "")}%`),
  dur: (m: number | null | undefined) => (m == null ? NA : m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`),
  secs: (s: number | null | undefined) => (s == null ? NA : fmt.dur(Math.round(s / 60))),
  time: (ts: number) => new Date(ts * 1000).toLocaleString(),
  day: (ts: number) => new Date(ts * 1000).toLocaleDateString(),
};
export function health(b: Battery | undefined | null): number | null {
  if (!b || !b.designCapacity || !b.fullChargeCapacity) return null;
  return Math.min(100, (b.fullChargeCapacity / b.designCapacity) * 100);
}
export function grade(h: number | null): { key: string; cls: "ok" | "warn" | "bad" | "neutral"; color: string } {
  if (h == null) return { key: "unknown", cls: "neutral", color: "var(--text3)" };
  if (h >= 90) return { key: "excellent", cls: "ok", color: "var(--ok)" };
  if (h >= 80) return { key: "good", cls: "ok", color: "var(--ok)" };
  if (h >= 70) return { key: "fair", cls: "warn", color: "var(--warn)" };
  return { key: "poor", cls: "bad", color: "var(--bad)" };
}
export function periodTs(p: string): number {
  const m = p.match(/(\d{4})-(\d{2})-(\d{2})/);
  const d = m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(p.split(" - ")[0]);
  return Math.floor(d.getTime() / 1000);
}
