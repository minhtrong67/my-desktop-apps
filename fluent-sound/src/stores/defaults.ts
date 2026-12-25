import type { AppSettings } from "../types";

export const DEFAULT_SETTINGS: AppSettings = {
  theme: "system",
  accent: "system",
  density: "comfortable",
  sidebarCollapsed: false,
  lastPage: "routing",
  routingView: "matrix",
  launchOnStartup: false,
  startMinimized: false,
  minimizeToTray: true,
  closeToTray: true,
  confirmQuit: false,
  restoreLayout: true,
  freeMemoryWhenHidden: true,
  autoRefreshDevices: true,
  sessionMonitoring: true,
  rememberRouting: true,
  autoRestoreRouting: true,
  rememberVolumes: false,
  activeOnly: false,
  sessionIntervalMs: 500,
  backgroundIntervalMs: 2000,
  micMeterFps: 30,
  notifications: {
    enabled: true,
    deviceConnected: true,
    deviceDisconnected: true,
    routingSuccess: true,
    routingFailure: true,
  },
  autoCheckUpdates: true,
  updateRepo: "",
  eq: { enabled: false, gains: [0, 0, 0, 0, 0], sourceDeviceId: "", targetDeviceId: "", preset: "Flat" },
};

export const ACCENTS: { name: string; value: string }[] = [
  { name: "Windows blue", value: "#0f6cbd" },
  { name: "Teal", value: "#0e7a7a" },
  { name: "Green", value: "#107c10" },
  { name: "Purple", value: "#7160e8" },
  { name: "Magenta", value: "#c239b3" },
  { name: "Red", value: "#c42b1c" },
  { name: "Orange", value: "#d86a00" },
];

export const EQ_BANDS_HZ = [60, 230, 910, 3600, 14000];

export const BUILTIN_EQ_PRESETS: { name: string; gains: number[] }[] = [
  { name: "Flat", gains: [0, 0, 0, 0, 0] },
  { name: "Bass boost", gains: [6, 4, 0, 0, 0] },
  { name: "Vocal", gains: [-2, 0, 3, 3, -1] },
  { name: "Treble boost", gains: [0, 0, 0, 3, 6] },
  { name: "Loudness", gains: [5, 2, -1, 2, 5] },
];
