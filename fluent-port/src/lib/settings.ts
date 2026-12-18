import { createStore } from "./store";

export type ThemeMode = "system" | "light" | "dark";
export type Effect = "mica" | "acrylic" | "mica-alt" | "none";

export interface CustomPort {
  port: number;
  label: string;
}

export interface Settings {
  theme: ThemeMode;
  effect: Effect;
  autoRefresh: boolean;
  refreshMs: number;
  includeUdp: boolean;
  inspectConnections: boolean;
  notifyWatch: boolean;
  advice: boolean;
  confirmKill: boolean;
  navCollapsed: boolean;
  customPorts: CustomPort[];
}

const KEY = "fluent-port:settings:v1";

export const defaultSettings: Settings = {
  theme: "system",
  effect: "mica",
  autoRefresh: true,
  refreshMs: 3000,
  includeUdp: true,
  inspectConnections: false,
  notifyWatch: true,
  advice: true,
  confirmKill: true,
  navCollapsed: false,
  customPorts: [
    { port: 3000, label: "" },
    { port: 5173, label: "" },
    { port: 8080, label: "" },
  ],
};

function load(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    return { ...defaultSettings, ...(raw ? JSON.parse(raw) : {}) };
  } catch {
    return defaultSettings;
  }
}

export const settingsStore = createStore<Settings>(load());

export function updateSettings(patch: Partial<Settings>) {
  settingsStore.set(patch);
  try {
    localStorage.setItem(KEY, JSON.stringify(settingsStore.get()));
  } catch {
    /* storage unavailable: keep in-memory only */
  }
}

export function resetSettings() {
  updateSettings({ ...defaultSettings });
}
