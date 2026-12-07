import { invoke } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';

export const isTauri = () => '__TAURI_INTERNALS__' in window;

/** Tell the backend how to restore the window next launch (it saves the size itself). */
export const syncWindowMode = (mode: string) => { if (isTauri()) invoke('set_window_mode', { mode }).catch(() => {}); };

/** Show the (initially hidden) window once the first frame is painted. */
export const appReady = () => { if (isTauri()) invoke('app_ready').catch(() => {}); };

/** Keep the native title bar in step with the app theme (null = follow the OS). */
let lastNative: string | null | undefined;
export const setNativeTheme = (theme: 'light' | 'dark' | null) => {
  if (!isTauri() || lastNative === theme) return; lastNative = theme;
  getCurrentWindow().setTheme(theme).catch(() => {});
};

const hex = (n: number) => n.toString(16).padStart(2, '0');
function cssAccent(): string | null {
  try {
    if (!CSS.supports('color', 'AccentColor')) return null;
    const el = document.createElement('i'); el.style.color = 'AccentColor'; document.body.append(el);
    const m = getComputedStyle(el).color.match(/\d+/g); el.remove();
    return m && m.length >= 3 ? '#' + m.slice(0, 3).map((v) => hex(+v)).join('') : null;
  } catch { return null; }
}
/** System accent colour: Windows registry via the backend, CSS `AccentColor` elsewhere. */
export async function systemAccent(): Promise<string | null> {
  if (isTauri()) { try { const c = await invoke<string | null>('system_accent'); if (c) return c; } catch { /* fall through */ } }
  return cssAccent();
}
