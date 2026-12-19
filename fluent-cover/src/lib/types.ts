export type Scene = "frost" | "wallpaper" | "solid";
export type ThemeId = "blush" | "lavender" | "cream" | "midnight" | "black" | "white";
export type Mode = "system" | "light" | "dark";
export type ActionId = "veil" | "panic" | "scene" | "area" | "window";

export interface Shortcuts extends Record<ActionId, string> {}

export interface Settings {
  onboarded: boolean;
  language: string;
  themeMode: Mode;
  theme: ThemeId;
  accent: string;
  scene: Scene;
  blurOpacity: number;
  tint: string;
  solidColor: string;
  wallpaper: string | null;
  shortcuts: Shortcuts;
  autoVeil: { enabled: boolean; minutes: number; recover: "manual" | "auto" };
  lockEnabled: boolean;
  blockSwitching: boolean;
  fastActivation: boolean;
  windowStartup: "remember" | "maximized";
  window: { width: number; height: number; maximized: boolean };
  monitors: "all" | "primary";
  tracking: "smooth" | "eco";
}

export interface RuntimeState {
  veiled: boolean;
  autoVeiled: boolean;
  picking: boolean;
  areas: { label: string; locked: boolean }[];
  windows: { label: string; title: string }[];
}

export interface Env {
  blurSupported: boolean;
  mica: boolean;
  hasPin: boolean;
  autostart: boolean;
  version: string;
}

export interface ShortcutIssue {
  action: ActionId;
  message: string;
}

export const emptyState: RuntimeState = { veiled: false, autoVeiled: false, picking: false, areas: [], windows: [] };
