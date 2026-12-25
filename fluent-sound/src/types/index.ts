// Mirrors the serde models in src-tauri/src/models (camelCase).

export type DeviceFlow = "render" | "capture";
export type DeviceState = "active" | "disabled" | "notPresent" | "unplugged";
export type DeviceKind =
  | "speakers" | "headphones" | "headset" | "hdmi" | "usb"
  | "bluetooth" | "microphone" | "lineIn" | "spdif" | "other";

export interface AudioDevice {
  id: string;
  name: string;
  flow: DeviceFlow;
  state: DeviceState;
  kind: DeviceKind;
  isDefault: boolean;
  isDefaultCommunications: boolean;
  volume: number | null;
  muted: boolean | null;
  peak: number | null;
}

export interface KnownDevice {
  id: string;
  name: string;
  flow: DeviceFlow;
  kind: DeviceKind;
  lastSeen: number;
}

export interface DeviceSnapshot {
  playback: AudioDevice[];
  recording: AudioDevice[];
}

export type SessionState = "active" | "inactive" | "expired";

export interface SessionInfo {
  id: string;
  pid: number;
  state: SessionState;
  volume: number;
  muted: boolean;
  peak: number;
  isSystem: boolean;
}

export type AppState = "active" | "inactive" | "muted";

export interface AppAudio {
  id: string;
  exeKey: string;
  name: string;
  processName: string;
  pids: number[];
  flow: DeviceFlow;
  deviceId: string;
  deviceName: string;
  state: AppState;
  volume: number;
  muted: boolean;
  peak: number;
  routed: boolean;
  icon: string | null;
  sessions: SessionInfo[];
}

export interface SessionSnapshot {
  render: AppAudio[];
  capture: AppAudio[];
}

export interface PeakUpdate {
  apps: [string, number][];
  devices: [string, number][];
}

export interface RouteRequest {
  exeKey: string;
  appName: string;
  pids: number[];
  deviceId: string;
}

export interface RouteResult {
  confirmed: boolean;
  moved: boolean;
  message: string;
}

export interface SavedRoute {
  exeKey: string;
  appName: string;
  deviceId: string;
  deviceName: string;
}

export interface RoutingCapability {
  supported: boolean;
  detail: string;
}

export interface NotificationSettings {
  enabled: boolean;
  deviceConnected: boolean;
  deviceDisconnected: boolean;
  routingSuccess: boolean;
  routingFailure: boolean;
}

export interface EqSettings {
  enabled: boolean;
  gains: number[];
  sourceDeviceId: string;
  targetDeviceId: string;
  preset: string;
}

export type ThemeMode = "light" | "dark" | "system";
export type PageId = "routing" | "devices" | "microphone" | "sessions" | "settings";

export interface AppSettings {
  theme: ThemeMode;
  accent: string;
  density: "comfortable" | "compact";
  sidebarCollapsed: boolean;
  lastPage: PageId;
  routingView: "matrix" | "graph";
  launchOnStartup: boolean;
  startMinimized: boolean;
  minimizeToTray: boolean;
  closeToTray: boolean;
  confirmQuit: boolean;
  restoreLayout: boolean;
  freeMemoryWhenHidden: boolean;
  autoRefreshDevices: boolean;
  sessionMonitoring: boolean;
  rememberRouting: boolean;
  autoRestoreRouting: boolean;
  rememberVolumes: boolean;
  activeOnly: boolean;
  sessionIntervalMs: number;
  backgroundIntervalMs: number;
  micMeterFps: number;
  notifications: NotificationSettings;
  autoCheckUpdates: boolean;
  updateRepo: string;
  eq: EqSettings;
}

export interface EqPreset {
  name: string;
  gains: number[];
}

export interface SavedVolume {
  volume: number;
  muted: boolean;
}

export interface Preferences {
  routes: SavedRoute[];
  volumes: Record<string, SavedVolume>;
  knownDevices: KnownDevice[];
  eqPresets: EqPreset[];
}

export interface EqStatus {
  running: boolean;
  sourceId: string;
  targetId: string;
}

export interface AppInfo {
  name: string;
  version: string;
  windowEffect: boolean;
  dataDir: string;
}

export interface UpdateInfo {
  available: boolean;
  currentVersion: string;
  latestVersion: string | null;
  notes: string | null;
  date: string | null;
}

export interface AppNotice {
  kind: string;
  title: string;
  body: string;
}

export interface MicLevel {
  peak: number;
  db: number;
  clipped: boolean;
}

export interface VolumeState {
  volume: number | null;
  muted: boolean | null;
}

/** Error shape returned by every Rust command. */
export interface BackendError {
  code: string;
  message: string;
}
