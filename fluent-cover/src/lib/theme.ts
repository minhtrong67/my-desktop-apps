import type { Mode, Settings, ThemeId } from "./types";

export const THEMES: { id: ThemeId; accent: string; mode?: Mode }[] = [
  { id: "blush", accent: "#d9577f" },
  { id: "lavender", accent: "#7b61e8" },
  { id: "cream", accent: "#b9791f" },
  { id: "midnight", accent: "#5b8def", mode: "dark" },
  { id: "black", accent: "#8c9eff", mode: "dark" },
  { id: "white", accent: "#0f6cbd", mode: "light" },
];

export const ACCENTS = ["#d9577f", "#7b61e8", "#b9791f", "#5b8def", "#0f6cbd", "#1e9e75", "#e0662d", "#8c9eff"];

const mq = () => window.matchMedia("(prefers-color-scheme: dark)");

export function isDark(mode: Mode): boolean {
  return mode === "dark" || (mode === "system" && mq().matches);
}

function onAccent(hex: string): string {
  const v = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(v >> 16) & 255, (v >> 8) & 255, v & 255];
  return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? "#111111" : "#ffffff";
}

export function rgba(hex: string, a: number): string {
  const v = parseInt(hex.replace("#", ""), 16);
  return `rgba(${(v >> 16) & 255}, ${(v >> 8) & 255}, ${v & 255}, ${a})`;
}

export function applyTheme(s: Pick<Settings, "theme" | "themeMode" | "accent">): boolean {
  const el = document.documentElement;
  const dark = isDark(s.themeMode);
  el.dataset.theme = s.theme;
  el.dataset.mode = dark ? "dark" : "light";
  el.style.setProperty("--accent", s.accent);
  el.style.setProperty("--on-accent", onAccent(s.accent));
  return dark;
}

/** Re-run `fn` when the OS colour scheme changes. */
export function watchSystemTheme(fn: () => void): () => void {
  const m = mq();
  m.addEventListener("change", fn);
  return () => m.removeEventListener("change", fn);
}
