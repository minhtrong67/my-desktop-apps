import { createStore } from './store'
import { invoke, isTauri } from './tauri'

/** Last system accent colour seen (cached so the first paint already uses the right colour). */
export const accentStore = createStore<{ hex: string }>('ms2.accent', { hex: '' })

const HEX = /^#[0-9a-f]{6}$/i

/** Reads the system accent colour (Windows). Returns null when unavailable. */
export async function readSystemAccent(): Promise<string | null> {
  if (!isTauri()) return null
  try {
    const hex = await invoke<string>('get_accent_color')
    if (HEX.test(hex)) { if (hex.toLowerCase() !== accentStore.get().hex) accentStore.set({ hex: hex.toLowerCase() }); return hex }
  } catch { /* not supported on this OS */ }
  return null
}
