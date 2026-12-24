import type { CSSProperties } from "react";
// tên, nền, chữ, khóa, từ khóa, chuỗi, số, phụ
export const THEMES: Record<string, string[]> = {
  app: ["Theo ứng dụng", "", ""],
  dracula: ["Dracula", "#282a36", "#f8f8f2", "#8be9fd", "#ff79c6", "#f1fa8c", "#bd93f9", "#7b88b8"],
  githubDark: ["GitHub Dark", "#0d1117", "#e6edf3", "#7ee787", "#ff7b72", "#a5d6ff", "#79c0ff", "#8b949e"],
  githubLight: ["GitHub Light", "#ffffff", "#1f2328", "#116329", "#cf222e", "#0a3069", "#0550ae", "#6e7781"],
  oneDark: ["One Dark", "#282c34", "#abb2bf", "#e06c75", "#c678dd", "#98c379", "#d19a66", "#7f848e"],
  mocha: ["Catppuccin Mocha", "#1e1e2e", "#cdd6f4", "#89b4fa", "#cba6f7", "#a6e3a1", "#fab387", "#7f849c"],
  latte: ["Catppuccin Latte", "#eff1f5", "#4c4f69", "#1e66f5", "#8839ef", "#40a02b", "#fe640b", "#7c7f93"],
  monokai: ["Monokai", "#272822", "#f8f8f2", "#66d9ef", "#f92672", "#e6db74", "#ae81ff", "#90908a"],
  nord: ["Nord", "#2e3440", "#d8dee9", "#88c0d0", "#81a1c1", "#a3be8c", "#b48ead", "#7b88a1"],
  solarized: ["Solarized Light", "#fdf6e3", "#586e75", "#268bd2", "#d33682", "#2aa198", "#cb4b16", "#93a1a1"],
  tokyo: ["Tokyo Night", "#1a1b26", "#c0caf5", "#7aa2f7", "#bb9af7", "#9ece6a", "#ff9e64", "#737aa2"],
};
export function themeVars(id: string) {
  const [, bg, fg, ...c] = THEMES[id] ?? THEMES.app;
  if (!bg) return undefined;
  return Object.fromEntries([["--code-bg", bg], ["--code-fg", fg], ...c.map((v, i) => [`--c${i + 1}`, v])]) as CSSProperties;
}
