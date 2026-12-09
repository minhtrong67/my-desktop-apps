/** Claude brand orange, used when the Windows accent color is unavailable. */
export const BRAND = "#C6613F";

/** The 48 Windows accent colors, ordered like the Windows 11 Settings palette. */
export const ACCENTS: { hex: string; name: string }[] = [
  ["#FFB900", "Yellow gold"], ["#FF8C00", "Gold"], ["#F7630C", "Orange bright"], ["#CA5010", "Orange dark"],
  ["#DA3B01", "Rust"], ["#EF6950", "Pale rust"], ["#D13438", "Brick red"], ["#FF4343", "Mod red"],
  ["#E74856", "Pale red"], ["#E81123", "Red"], ["#EA005E", "Rose bright"], ["#C30052", "Rose"],
  ["#E3008C", "Plum light"], ["#BF0077", "Plum"], ["#C239B3", "Orchid light"], ["#9A0089", "Orchid"],
  ["#0078D4", "Default blue"], ["#0063B1", "Navy blue"], ["#8E8CD8", "Purple shadow"], ["#6B69D6", "Purple shadow dark"],
  ["#8764B8", "Iris pastel"], ["#744DA9", "Iris spring"], ["#B146C2", "Violet red light"], ["#881798", "Violet red"],
  ["#0099BC", "Cool blue bright"], ["#2D7D9A", "Cool blue"], ["#00B7C3", "Seafoam"], ["#038387", "Seafoam teal"],
  ["#00B294", "Mint light"], ["#018574", "Mint dark"], ["#00CC6A", "Turf green"], ["#10893E", "Sport green"],
  ["#7A7574", "Gray"], ["#5D5A58", "Gray brown"], ["#68768A", "Steel blue"], ["#515C6B", "Metal blue"],
  ["#567C73", "Pale moss"], ["#486860", "Moss"], ["#498205", "Meadow green"], ["#107C10", "Green"],
  ["#767676", "Overcast"], ["#4C4A48", "Storm"], ["#69797E", "Blue gray"], ["#4A5459", "Gray dark"],
  ["#647C64", "Liddy green"], ["#525E54", "Sage"], ["#847545", "Camouflage gray"], ["#7E735F", "Lava gray"],
].map(([hex, name]) => ({ hex, name }));

const rgb = (hex: string): [number, number, number] => {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const lum = ([r, g, b]: number[]) => {
  const f = (c: number) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};

/**
 * Sets the accent seed on <html>. All other accent shades are derived in CSS (color-mix); only the text color
 * on top of the accent needs computing, so light accents (yellow) get dark text and dark ones get white.
 */
export function applyAccent(seed: string, dark: boolean) {
  const [r, g, b] = rgb(seed);
  // Same mix as styles.css: light = seed 86% + black, dark = seed 66% + white
  const fill = dark ? [r, g, b].map((c) => c * 0.66 + 255 * 0.34) : [r, g, b].map((c) => c * 0.86);
  const L = lum(fill);
  const onAccent = (L + 0.05) / 0.05 > 1.05 / (L + 0.05) ? "#000" : "#fff"; // higher contrast wins
  const root = document.documentElement.style;
  root.setProperty("--seed", seed);
  root.setProperty("--on-accent", onAccent);
}
