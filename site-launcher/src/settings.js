import { SEED_URL, cleanUrls } from "./sites.js";
import { DEFAULT_ACCENT, isHex } from "./theme.js";

const KEY = "site-launcher:settings";

export const EFFECTS = ["mica", "tabbed", "acrylic", "smoke"];
const pick = (v, list, fallback) => (list.includes(v) ? v : fallback);

// Ngôn ngữ thực sự dùng: "system" theo ngôn ngữ của Windows
export const resolveLang = (lang) =>
  lang === "vi" || lang === "en" ? lang : (navigator.language || "en").toLowerCase().startsWith("vi") ? "vi" : "en";

const defaults = () => ({
  lang: "system", // system | vi | en
  theme: "system", // light | dark | system
  accentAuto: true, // lấy màu nhấn từ Windows
  accent: DEFAULT_ACCENT, // màu chọn tay (khi tắt tự động)
  fontSize: "m", // s | m | l
  effect: "mica", // mica | tabbed (Mica Alt) | acrylic | smoke
  windowMode: "remember", // remember | maximized
  size: null, // { w, h } kích thước đã nhớ
  browser: "", // trình duyệt đang chọn
  tabs: [SEED_URL], // các trang mặc định sẽ mở (tối đa 5)
  profileTabs: {}, // "trình duyệt:profile" -> các trang riêng của profile
  sites: [{ url: SEED_URL, last: 0 }], // các trang đã lưu cho dropdown
});

export function loadSettings() {
  const d = defaults();
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "{}");
    const s = { ...d, ...raw };
    s.lang = pick(s.lang, ["system", "vi", "en"], d.lang);
    s.theme = pick(s.theme, ["light", "dark", "system"], d.theme);
    s.fontSize = pick(s.fontSize, ["s", "m", "l"], d.fontSize);
    s.effect = pick(s.effect, EFFECTS, d.effect);
    s.windowMode = pick(s.windowMode, ["remember", "maximized"], d.windowMode);
    s.accentAuto = typeof raw.accentAuto === "boolean" ? raw.accentAuto : true;
    if (!isHex(s.accent)) s.accent = d.accent;
    if (!(s.size && s.size.w >= 300 && s.size.h >= 300)) s.size = null;
    s.tabs = raw.tabs ? cleanUrls(raw.tabs) : d.tabs;
    s.profileTabs = Object.fromEntries(
      Object.entries(raw.profileTabs || {}).map(([k, v]) => [k, cleanUrls(v)])
    );
    s.sites = (Array.isArray(raw.sites) ? raw.sites : d.sites).filter((x) => x && typeof x.url === "string");
    return s;
  } catch {
    return d;
  }
}

export function saveSettings(s) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {}
}
