export type TextSize = "small" | "medium" | "large";

export interface AccentColor {
  id: string;
  name: string;
  hex: string;
}

/** Microsoft's Windows accent palette. */
export const ACCENTS: AccentColor[] = [
  { id: "gold", name: "Gold", hex: "#FFB900" },
  { id: "orange", name: "Orange", hex: "#F7630C" },
  { id: "rust", name: "Rust", hex: "#DA3B01" },
  { id: "brick", name: "Brick red", hex: "#D13438" },
  { id: "red", name: "Red", hex: "#E81123" },
  { id: "rose", name: "Rose", hex: "#EA005E" },
  { id: "plum", name: "Plum", hex: "#E3008C" },
  { id: "orchid", name: "Orchid", hex: "#B146C2" },
  { id: "violet", name: "Violet", hex: "#744DA9" },
  { id: "iris", name: "Iris", hex: "#8764B8" },
  { id: "purple", name: "Purple", hex: "#6B69D6" },
  { id: "navy", name: "Navy blue", hex: "#0063B1" },
  { id: "blue", name: "Blue", hex: "#0078D4" },
  { id: "sky", name: "Sky blue", hex: "#0099BC" },
  { id: "cool", name: "Cool blue", hex: "#2D7D9A" },
  { id: "seafoam", name: "Seafoam", hex: "#00B7C3" },
  { id: "teal", name: "Teal", hex: "#038387" },
  { id: "mint", name: "Mint", hex: "#00B294" },
  { id: "forest", name: "Forest", hex: "#018574" },
  { id: "turf", name: "Turf green", hex: "#10893E" },
  { id: "green", name: "Green", hex: "#107C10" },
  { id: "meadow", name: "Meadow", hex: "#498205" },
  { id: "steel", name: "Steel", hex: "#68768A" },
  { id: "gray", name: "Gray", hex: "#7A7574" },
];

export const DEFAULT_ACCENT = "#0078D4";

// ---- color helpers ----------------------------------------------------------

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.replace(/./g, "$&$&") : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHsl([r, g, b]: [number, number, number]): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60;
  if (h < 0) h += 360;
  return [h, s, l];
}

function hslToHex(h: number, s: number, l: number): string {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] =
    h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  const to = (v: number) =>
    Math.round((v + m) * 255)
      .toString(16)
      .padStart(2, "0");
  return `#${to(r)}${to(g)}${to(b)}`;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Readable text color on top of a fill. */
export function onColor(hex: string): string {
  const [r, g, b] = hexToRgb(hex);
  return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? "#000000" : "#FFFFFF";
}

const FONT_PX: Record<TextSize, number> = { small: 13, medium: 14, large: 16 };

/**
 * Set the CSS variables the whole UI uses. Runs outside React rendering, so a theme change
 * costs one style recalculation and no re-render.
 */
export function applyTheme(accent: string, dark: boolean, size: TextSize) {
  const [h, s0, l0] = rgbToHsl(hexToRgb(accent));
  const s = clamp(s0, 0.3, 1);
  const fillL = dark ? clamp(l0, 0.5, 0.64) : clamp(l0, 0.3, 0.48);
  const fill = hslToHex(h, s, fillL);
  const step = dark ? 0.05 : -0.05;
  const hover = hslToHex(h, s, clamp(fillL + step, 0.1, 0.9));
  const active = hslToHex(h, s, clamp(fillL + step * 2, 0.1, 0.9));
  const text = hslToHex(h, clamp(s, 0.5, 1), dark ? 0.74 : 0.34);

  const root = document.documentElement;
  const set = (k: string, v: string) => root.style.setProperty(k, v);
  set("--accent", fill);
  set("--accent-hover", hover);
  set("--accent-active", active);
  set("--accent-text", text);
  set("--on-accent", onColor(fill));
  root.classList.toggle("dark", dark);
  root.style.colorScheme = dark ? "dark" : "light";
  root.style.fontSize = `${FONT_PX[size]}px`;
}
