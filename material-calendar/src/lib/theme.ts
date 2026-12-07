import { setNativeTheme, systemAccent } from './window';
import type { Settings } from './store';

export const PRESETS = ['#b3261e', '#6750a4', '#0b57d0', '#006a6a', '#2e7d32', '#c25e00', '#9c3d8f', '#5f6368'];

/* Auto accent: the last known system colour is cached so the first frame is already right. */
let auto = (() => { try { return localStorage.getItem('cal.accent') || '#0b57d0'; } catch { return '#0b57d0'; } })();
export const autoAccent = () => auto;
export async function refreshAccent() {
  const c = await systemAccent();
  if (!c || c.toLowerCase() === auto.toLowerCase()) return false;
  auto = c; try { localStorage.setItem('cal.accent', c); } catch { /* ignore */ }
  return true;
}

function hs(hex: string) {
  const n = parseInt(hex.slice(1), 16), r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0;
  if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: Math.round((h * 60 + 360) % 360), s: d ? d / (1 - Math.abs(mx + mn - 1)) : 0 };
}
const c = (h: number, s: number, l: number) => `hsl(${h} ${Math.round(Math.min(1, Math.max(0, s)) * 100)}% ${Math.round(l * 1000) / 10}%)`;
function tokens(seed: string, dark: boolean): Record<string, string> {
  const { h, s: s0 } = hs(seed), s = Math.min(0.85, Math.max(0.35, s0)), n = Math.min(0.14, s * 0.2);
  return dark ? {
    primary: c(h, s, .8), 'on-primary': c(h, s, .2), 'primary-container': c(h, s, .3), 'on-primary-container': c(h, s, .9),
    'secondary-container': c(h, s * .3, .3), 'on-secondary-container': c(h, s * .4, .9), surface: c(h, n, .075), card: c(h, n, .105), 'surface-low': c(h, n, .1),
    'surface-container': c(h, n, .125), 'surface-container-high': c(h, n, .165), 'on-surface': c(h, n, .9), 'on-surface-variant': c(h, n, .78),
    outline: c(h, n * .8, .6), 'outline-variant': c(h, n, .3), inverse: c(h, n, .9), 'inverse-on': c(h, n, .15),
    error: '#f2b8b5', 'error-container': '#8c1d18', 'on-error-container': '#f9dedc',
  } : {
    primary: c(h, s, .4), 'on-primary': '#fff', 'primary-container': c(h, s, .9), 'on-primary-container': c(h, s, .12),
    'secondary-container': c(h, s * .4, .89), 'on-secondary-container': c(h, s * .4, .14), surface: c(h, n * 1.4, .975), card: c(h, n, .995), 'surface-low': c(h, n * 1.3, .955),
    'surface-container': c(h, n * 1.3, .94), 'surface-container-high': c(h, n * 1.3, .92), 'on-surface': c(h, n, .1), 'on-surface-variant': c(h, n, .3),
    outline: c(h, n * .8, .48), 'outline-variant': c(h, n * 1.2, .84), inverse: c(h, n, .2), 'inverse-on': c(h, n, .95),
    error: '#b3261e', 'error-container': '#f9dedc', 'on-error-container': '#410e0b',
  };
}

let last = '';
export function applyTheme(o: Pick<Settings, 'theme' | 'seed'>) {
  const dark = o.theme === 'dark' || (o.theme === 'system' && matchMedia('(prefers-color-scheme:dark)').matches);
  const seed = o.seed === 'auto' ? auto : o.seed, key = seed + dark;
  setNativeTheme(o.theme === 'system' ? null : o.theme);
  if (key === last) return; last = key;
  const r = document.documentElement, tk = tokens(seed, dark);
  for (const k in tk) r.style.setProperty('--' + k, tk[k]);
  r.dataset.theme = dark ? 'dark' : 'light'; r.style.colorScheme = dark ? 'dark' : 'light';
}
