import type { Endpoint, Scope } from "./api";
import { DEV_PORTS, PORT_INFO, portName } from "./ports-info";

export type Status = "occupied" | "system" | "available";
export type Tag = "developer" | "common" | "system" | "custom";

export interface PortRow {
  key: string;
  port: number;
  protocol: "TCP" | "UDP";
  pid: number | null;
  process: string;
  path: string;
  addrs: string[];
  scope: Scope | null;
  status: Status;
  tags: Tag[];
  label: string;
  /** Lower-cased search haystack. */
  hay: string;
}

const SYSTEM_NAMES = new Set([
  "system", "system idle process", "svchost.exe", "lsass.exe", "services.exe", "wininit.exe",
  "winlogon.exe", "csrss.exe", "smss.exe", "spoolsv.exe", "dns.exe", "lsm.exe", "searchindexer.exe",
]);
const SCOPE_RANK: Record<Scope, number> = { localhost: 0, interface: 1, all: 2 };

export const isSystemProcess = (pid: number, name: string, path: string) =>
  pid <= 4 || /^[a-z]:\\windows\\/i.test(path) || SYSTEM_NAMES.has(name.toLowerCase());

export const isExposed = (r: PortRow) => r.status !== "available" && r.scope !== null && r.scope !== "localhost";

function tagsFor(port: number, system: boolean, custom: Map<number, string>): Tag[] {
  const t: Tag[] = [];
  if (custom.has(port)) t.push("custom");
  if (PORT_INFO[port]?.dev) t.push("developer");
  else if (PORT_INFO[port]) t.push("common");
  if (system) t.push("system");
  return t;
}

function finish(r: PortRow): PortRow {
  r.hay = [r.port, r.protocol, r.process, r.pid ?? "", r.path, r.label, r.addrs.join(" "), r.status].join(" ").toLowerCase();
  return r;
}

export function availableRow(port: number, custom: Map<number, string>): PortRow {
  return finish({
    key: `free:${port}`, port, protocol: "TCP", pid: null, process: "", path: "", addrs: [], scope: null,
    status: "available", tags: tagsFor(port, false, custom), label: custom.get(port) || portName(port), hay: "",
  });
}

export function buildListening(eps: Endpoint[], includeUdp: boolean, custom: Map<number, string>): PortRow[] {
  const map = new Map<string, PortRow>();
  for (const e of eps) {
    if (e.protocol === "TCP" && e.state !== "LISTEN") continue;
    if (e.protocol === "UDP" && !includeUdp) continue;
    const key = `${e.protocol}:${e.localPort}:${e.pid}`;
    const ex = map.get(key);
    if (ex) {
      if (!ex.addrs.includes(e.localAddr)) ex.addrs.push(e.localAddr);
      if (ex.scope && SCOPE_RANK[e.scope] > SCOPE_RANK[ex.scope]) ex.scope = e.scope;
      continue;
    }
    const system = isSystemProcess(e.pid, e.process, e.path);
    map.set(key, {
      key, port: e.localPort, protocol: e.protocol, pid: e.pid, process: e.process, path: e.path,
      addrs: [e.localAddr], scope: e.scope, status: system ? "system" : "occupied",
      tags: tagsFor(e.localPort, system, custom), label: custom.get(e.localPort) || portName(e.localPort), hay: "",
    });
  }
  const rows = [...map.values()].map(finish);
  rows.sort((a, b) => a.port - b.port || a.protocol.localeCompare(b.protocol));
  return rows;
}

/** One row per listening endpoint on the given ports, or a placeholder when the port is free. */
export function buildForPorts(listening: PortRow[], ports: number[], custom: Map<number, string>): PortRow[] {
  const byPort = new Map<number, PortRow[]>();
  for (const r of listening) {
    const a = byPort.get(r.port);
    if (a) a.push(r);
    else byPort.set(r.port, [r]);
  }
  const out: PortRow[] = [];
  for (const p of ports) out.push(...(byPort.get(p) ?? [availableRow(p, custom)]));
  return out;
}

export const devPorts = () => DEV_PORTS;

export function resolveRow(key: string, snapshot: PortRow | null, listening: PortRow[], custom: Map<number, string>): PortRow | null {
  const live = listening.find((r) => r.key === key);
  if (live) return live;
  const port = snapshot?.port ?? Number(key.split(":")[1] ?? key.split(":")[0]);
  if (!Number.isFinite(port)) return null;
  const sameport = listening.find((r) => r.port === port);
  return key.startsWith("free:") && sameport ? sameport : availableRow(port, custom);
}
