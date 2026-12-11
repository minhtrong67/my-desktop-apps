// Màu chủ đề: bảng màu Windows và cách sinh các biến màu từ một màu nhấn

export const DEFAULT_ACCENT = "#0078D4";

// 48 màu nhấn chuẩn của Windows (Settings > Personalization > Colors)
export const ACCENTS = [
  "#FFB900", "#FF8C00", "#F7630C", "#CA5010", "#DA3B01", "#EF6950", "#D13438", "#FF4343",
  "#E74856", "#E81123", "#EA005E", "#C30052", "#E3008C", "#BF0077", "#C239B3", "#9A0089",
  "#0078D7", "#0063B1", "#8E8CD8", "#6B69D6", "#8764B8", "#744DA9", "#B146C2", "#881798",
  "#0099BC", "#2D7D9A", "#00B7C3", "#038387", "#00B294", "#018574", "#00CC6A", "#10893E",
  "#7A7574", "#5D5A58", "#68768A", "#515C6B", "#567C73", "#486860", "#498205", "#107C10",
  "#767676", "#4C4A48", "#69797E", "#4A5459", "#647C64", "#525E54", "#847545", "#7E735F",
];

export const isHex = (v) => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);

const toRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

function toHsl([r, g, b]) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (!d) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, s, l];
}

function fromHsl(h, s, l) {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [r + m, g + m, b + m].map((v) => Math.round(v * 255));
}

const hex = (rgb) => "#" + rgb.map((v) => v.toString(16).padStart(2, "0")).join("");

const luminance = ([r, g, b]) => {
  const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

// Chữ trắng hay đen trên nền màu này sẽ dễ đọc hơn
export const onColor = (rgb) => (contrast(rgb, [255, 255, 255]) >= contrast(rgb, [0, 0, 0]) ? "#ffffff" : "#000000");

// Các biến CSS cho một màu nhấn: tối đi ở giao diện sáng, sáng lên ở giao diện tối (như WinUI)
export function accentVars(base, dark) {
  const rgb = toRgb(isHex(base) ? base : DEFAULT_ACCENT);
  const [h, s, l] = toHsl(rgb);
  const fill = dark ? fromHsl(h, s, l + (1 - l) * 0.5) : fromHsl(h, s, l * 0.86);
  const text = dark ? fromHsl(h, s, l + (1 - l) * 0.68) : fromHsl(h, s, l * 0.62);
  return {
    "--accent": hex(fill),
    "--on-accent": onColor(fill),
    "--accent-text": hex(text),
    "--info-bg": `rgba(${fill.join(",")},${dark ? 0.14 : 0.09})`,
  };
}

export const ACCENT_KEYS = ["--accent", "--on-accent", "--accent-text", "--info-bg"];
