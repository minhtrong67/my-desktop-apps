
export type Scope = "localhost" | "all" | "interface";

export interface Endpoint {
  protocol: "TCP" | "UDP";
  localAddr: string;
  localPort: number;
  remoteAddr: string;
  remotePort: number;
  state: string;
  pid: number;
  process: string;
  path: string;
  scope: Scope;
}

export interface ScanResult {
  hash: string;
  unchanged: boolean;
  endpoints: Endpoint[];
}

const inTauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

/** Calls a Rust command through Tauri's injected bridge. No @tauri-apps/api package needed,
 *  so the npm package can never drift out of sync with the `tauri` crate version. */
function invoke<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  const bridge = (window as unknown as { __TAURI_INTERNALS__: { invoke: (c: string, a?: unknown) => Promise<T> } }).__TAURI_INTERNALS__;
  return bridge.invoke(cmd, args);
}

// ---- Browser preview mock (only used when running `pnpm dev` in a normal browser) ----
const mk = (
  protocol: "TCP" | "UDP", localAddr: string, localPort: number, pid: number, process: string, path: string,
  state = "LISTEN", remoteAddr = "", remotePort = 0,
): Endpoint => ({
  protocol, localAddr, localPort, remoteAddr, remotePort, state, pid, process, path,
  scope: localAddr === "0.0.0.0" || localAddr === "::" ? "all" : localAddr === "127.0.0.1" || localAddr === "::1" ? "localhost" : "interface",
});
const MOCK: Endpoint[] = [
  mk("TCP", "127.0.0.1", 5173, 8120, "node.exe", "C:\\Program Files\\nodejs\\node.exe"),
  mk("TCP", "::1", 5173, 8120, "node.exe", "C:\\Program Files\\nodejs\\node.exe"),
  mk("TCP", "0.0.0.0", 3000, 9244, "node.exe", "C:\\Program Files\\nodejs\\node.exe"),
  mk("TCP", "0.0.0.0", 5432, 4412, "postgres.exe", "C:\\Program Files\\PostgreSQL\\16\\bin\\postgres.exe"),
  mk("TCP", "127.0.0.1", 6379, 5120, "redis-server.exe", "C:\\Tools\\Redis\\redis-server.exe"),
  mk("TCP", "0.0.0.0", 445, 4, "System", ""),
  mk("TCP", "0.0.0.0", 135, 1104, "svchost.exe", "C:\\Windows\\System32\\svchost.exe"),
  mk("TCP", "0.0.0.0", 3389, 1288, "svchost.exe", "C:\\Windows\\System32\\svchost.exe"),
  mk("TCP", "192.168.1.20", 139, 4, "System", ""),
  mk("TCP", "127.0.0.1", 1420, 7710, "fluent-port.exe", "D:\\Desktop\\target\\debug\\fluent-port.exe"),
  mk("UDP", "0.0.0.0", 5353, 2210, "chrome.exe", "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", "—"),
  mk("UDP", "0.0.0.0", 1900, 3320, "svchost.exe", "C:\\Windows\\System32\\svchost.exe", "—"),
  mk("TCP", "192.168.1.20", 52114, 2210, "chrome.exe", "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", "ESTABLISHED", "142.250.66.46", 443),
  mk("TCP", "192.168.1.20", 52131, 6120, "Code.exe", "C:\\Users\\dev\\AppData\\Local\\Programs\\Microsoft VS Code\\Code.exe", "ESTABLISHED", "20.189.173.7", 443),
  mk("TCP", "192.168.1.20", 52150, 2210, "chrome.exe", "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", "TIME_WAIT", "151.101.1.69", 443),
];

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const api = {
  async scan(includeConnections: boolean, knownHash: string | null): Promise<ScanResult> {
    if (inTauri) return invoke<ScanResult>("scan_ports", { includeConnections, knownHash });
    await sleep(60);
    const endpoints = MOCK.filter((e) => includeConnections || e.state === "LISTEN" || e.protocol === "UDP");
    const hash = String(endpoints.length) + (includeConnections ? "c" : "l");
    return hash === knownHash ? { hash, unchanged: true, endpoints: [] } : { hash, unchanged: false, endpoints };
  },
  async kill(pid: number): Promise<void> {
    if (inTauri) return invoke<void>("kill_process", { pid });
    await sleep(120);
  },
  async isElevated(): Promise<boolean> {
    return inTauri ? invoke<boolean>("is_elevated") : false;
  },
  async relaunchAsAdmin(): Promise<void> {
    if (inTauri) return invoke<void>("relaunch_as_admin");
  },
  async reveal(path: string): Promise<void> {
    if (inTauri) return invoke<void>("reveal_in_explorer", { path });
  },
  async applyAppearance(theme: string, dark: boolean): Promise<boolean> {
    return inTauri ? invoke<boolean>("apply_appearance", { theme, dark }) : false;
  },
  async showWindow(): Promise<void> {
    if (inTauri) await invoke<void>("show_window");
  },
};
