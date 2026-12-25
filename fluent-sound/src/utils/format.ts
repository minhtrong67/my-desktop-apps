export const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export const pct = (v: number | null | undefined) => (v == null ? "—" : `${Math.round(v * 100)}%`);

export function dbfs(peak: number): number {
  if (peak <= 0.0000316) return -90;
  return Math.max(-90, 20 * Math.log10(peak));
}

export function formatDb(db: number): string {
  if (db <= -90) return "−∞ dBFS";
  const v = Math.abs(db) < 0.05 ? 0 : db;
  return `${v.toFixed(1).replace("-", "−")} dBFS`;
}

export function formatGain(db: number): string {
  const v = Math.round(db * 10) / 10;
  return `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(v).toFixed(v % 1 === 0 ? 0 : 1)} dB`;
}

export function formatHz(hz: number): string {
  return hz >= 1000 ? `${(hz / 1000).toString().replace(/\.0$/, "")} kHz` : `${hz} Hz`;
}

export function timeAgo(epochSeconds: number): string {
  if (!epochSeconds) return "never";
  const s = Math.max(0, Date.now() / 1000 - epochSeconds);
  if (s < 90) return "just now";
  if (s < 5400) return `${Math.round(s / 60)} min ago`;
  if (s < 129600) return `${Math.round(s / 3600)} h ago`;
  return `${Math.round(s / 86400)} d ago`;
}

export function initials(name: string): string {
  const parts = name.replace(/[^\p{L}\p{N} ]/gu, "").split(" ").filter(Boolean);
  return ((parts[0]?.[0] ?? "?") + (parts[1]?.[0] ?? "")).toUpperCase();
}

export function hueOf(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360;
  return h;
}

export const DEVICE_KIND_LABEL: Record<string, string> = {
  speakers: "Speakers",
  headphones: "Headphones",
  headset: "Headset",
  hdmi: "HDMI / DisplayPort",
  usb: "USB audio",
  bluetooth: "Bluetooth",
  microphone: "Microphone",
  lineIn: "Line in",
  spdif: "Digital (S/PDIF)",
  other: "Audio device",
};

export const DEVICE_STATE_LABEL: Record<string, string> = {
  active: "Connected",
  disabled: "Disabled",
  notPresent: "Not present",
  unplugged: "Unplugged",
};
