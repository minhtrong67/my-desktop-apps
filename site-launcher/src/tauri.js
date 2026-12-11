// Mọi lời gọi Tauri đi qua đây
import { invoke } from "@tauri-apps/api/core";
import { Effect, getCurrentWindow } from "@tauri-apps/api/window";
import { LogicalSize } from "@tauri-apps/api/dpi";

export { invoke };
export const appWindow = () => {
  try {
    return getCurrentWindow();
  } catch {
    return null;
  }
};
export const logicalSize = (w, h) => new LogicalSize(w, h);

const isWin = /Windows/i.test(navigator.userAgent);

// Phiên bản nền tảng Windows: < 13 là Windows 10, 13 là Windows 11 21H2, từ 14 là 22H2 trở lên
let platform;
const winVersion = async () => {
  if (platform !== undefined) return platform;
  try {
    const v = await navigator.userAgentData.getHighEntropyValues(["platformVersion"]);
    platform = parseInt(v.platformVersion, 10) || 0;
  } catch {
    platform = 14;
  }
  return platform;
};

// Hiệu ứng nền mà máy này hỗ trợ
export async function effectSupport() {
  if (!isWin || !appWindow()) return { mica: false, tabbed: false, acrylic: false, smoke: false };
  const v = await winVersion();
  return { mica: v >= 13, tabbed: v >= 14, acrylic: true, smoke: true };
}

const EFFECTS = { mica: Effect.Mica, tabbed: Effect.Tabbed, acrylic: Effect.Acrylic };

// Áp dụng hiệu ứng nền. Trả về hiệu ứng thực sự đang dùng:
// mica | tabbed | acrylic | smoke, hoặc "none" (nền đặc) khi Windows không hỗ trợ
export async function applyEffect(want, dark) {
  const w = appWindow();
  if (!w || !isWin) return "none";
  const sup = await effectSupport();
  let eff = want;
  if (eff === "tabbed" && !sup.tabbed) eff = "mica";
  if (eff === "mica" && !sup.mica) eff = "none";
  try {
    if (eff === "none" || eff === "smoke") {
      // Smoke: cửa sổ trong suốt, lớp phủ đen do CSS vẽ
      await w.clearEffects();
    } else {
      const tint = dark ? [32, 32, 32, 150] : [243, 243, 243, 150];
      await w.setEffects({ effects: [EFFECTS[eff]], ...(eff === "acrylic" && { color: tint }) });
    }
    return eff;
  } catch {
    return "none";
  }
}
