/* Material 3 Expressive theming with Material You dynamic colour. A seed colour (the user's pick, or the Windows accent colour when
   "Dynamic" is on) is turned into a full tonal scheme by Google's material-color-utilities; the palette style (Tonal Spot, Vibrant,
   Expressive, Neutral, Fidelity) decides how colourful the surfaces are. All roles are written to <html> as CSS variables. */
import { Blend, Hct, MaterialDynamicColors as M, SchemeContent, SchemeExpressive, SchemeNeutral, SchemeTonalSpot, SchemeVibrant, argbFromHex, hexFromArgb, type DynamicScheme } from '@material/material-color-utilities';

export interface SwatchDef { hex: string; en: string; vi: string }
/** seed colours offered in Settings (the first one is the Material baseline purple) */
export const PALETTE: SwatchDef[] = [
  { hex: '#6750A4', en: 'Baseline', vi: 'Mặc định' }, { hex: '#7F67BE', en: 'Lavender', vi: 'Oải hương' },
  { hex: '#B146C2', en: 'Orchid', vi: 'Phong lan' }, { hex: '#C2185B', en: 'Raspberry', vi: 'Mâm xôi' },
  { hex: '#E53935', en: 'Red', vi: 'Đỏ' }, { hex: '#F4511E', en: 'Vermilion', vi: 'Cam đỏ' },
  { hex: '#FB8C00', en: 'Orange', vi: 'Cam' }, { hex: '#F9A825', en: 'Amber', vi: 'Hổ phách' },
  { hex: '#AFB42B', en: 'Lime', vi: 'Chanh' }, { hex: '#43A047', en: 'Green', vi: 'Xanh lá' },
  { hex: '#00897B', en: 'Teal', vi: 'Xanh mòng két' }, { hex: '#00ACC1', en: 'Cyan', vi: 'Xanh lơ' },
  { hex: '#1E88E5', en: 'Blue', vi: 'Xanh dương' }, { hex: '#3949AB', en: 'Indigo', vi: 'Chàm' },
  { hex: '#6D4C41', en: 'Brown', vi: 'Nâu' }, { hex: '#607D8B', en: 'Slate', vi: 'Xám xanh' }
];
export const DEFAULT_SEED = '#6750A4';
export const LIGHT_SWATCH = new Set(['#f9a825', '#afb42b', '#fb8c00', '#00acc1']);

/** colour scheme style (like the palette styles in Android's Wallpaper & style) */
export const VARIANTS = ['tonalSpot', 'vibrant', 'expressive', 'neutral', 'fidelity'] as const;
export type SchemeVariant = (typeof VARIANTS)[number];
const SCHEMES = { tonalSpot: SchemeTonalSpot, vibrant: SchemeVibrant, expressive: SchemeExpressive, neutral: SchemeNeutral, fidelity: SchemeContent } as const;

interface FontDef { id: string; label: string; stack: string }
/** Material fonts, six in total: Google Sans Flex is the Material 3 Expressive standard (default) and the system font is the last one.
 *  The first five are bundled with the app (all cover Vietnamese). */
export const FONTS: FontDef[] = [
  { id: 'expressive', label: 'Google Sans Flex', stack: '"Google Sans Flex Variable", "Roboto Flex Variable", system-ui, "Segoe UI", sans-serif' },
  { id: 'robotoflex', label: 'Roboto Flex', stack: '"Roboto Flex Variable", system-ui, "Segoe UI", sans-serif' },
  { id: 'roboto', label: 'Roboto', stack: '"Roboto Variable", system-ui, "Segoe UI", sans-serif' },
  { id: 'inter', label: 'Inter', stack: '"Inter Variable", system-ui, "Segoe UI", sans-serif' },
  { id: 'notosans', label: 'Noto Sans', stack: '"Noto Sans Variable", system-ui, "Segoe UI", sans-serif' },
  { id: 'system', label: 'System font', stack: 'system-ui, "Segoe UI Variable Text", "Segoe UI", -apple-system, "Noto Sans", sans-serif' }
];
/** the fonts offered in the list; the system font has its own switch */
export const MATERIAL_FONTS = FONTS.filter((f) => f.id !== 'system');
const fontById = (id: string) => FONTS.find((f) => f.id === id) || FONTS[0];

/** Window look: Frosted = translucent frosted glass (Android 17 "Cinnamon Bun" style, the system blurs what is behind the window and the
 *  surfaces blur and tint what is behind them); Solid = the plain Material 3 Expressive surfaces. One on/off switch in Settings. */
export const EFFECTS = ['frosted', 'solid'] as const;
export type WindowEffect = (typeof EFFECTS)[number];

/** the UI font size (body text, px) the layout was designed for; rem-based sizes scale with the chosen value */
const BASE_UI_FONT = 14;
export const uiScale = (uiFont: number) => (uiFont || BASE_UI_FONT) / BASE_UI_FONT;

/** Windows accent colour, filled in by the app when the accent is set to "Dynamic". */
let systemAccent: string | null = null;
export const setSystemAccent = (hex: string | null) => { systemAccent = hex && /^#[0-9a-f]{6}$/i.test(hex) ? hex : null; };
/** dominant colour of the desktop wallpaper (Material You "wallpaper colours"); preferred over the Windows accent when known */
let wallpaperSeed: string | null = null;
export const setWallpaperSeed = (hex: string | null) => { wallpaperSeed = hex && /^#[0-9a-f]{6}$/i.test(hex) ? hex : null; };
export const AUTO_SEED = 'auto';

export const validHex = (s: unknown): s is string => typeof s === 'string' && /^#[0-9a-f]{6}$/i.test(s);
const mq = typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: dark)') : null;
const systemDark = () => !!mq?.matches;
export const onSystemSchemeChange = (cb: () => void) => { mq?.addEventListener('change', cb); return () => mq?.removeEventListener('change', cb); };
const isDark = (mode: string) => mode === 'dark' || (mode === 'system' && systemDark());

/** a Material scheme for a seed colour */
export function schemeFor(seed: string, dark: boolean, variant: SchemeVariant): DynamicScheme {
  const S = SCHEMES[variant] ?? SchemeTonalSpot;
  return new S(Hct.fromInt(argbFromHex(seed)), dark, 0);
}

/** semantic colours (success / warning / info) are fixed hues pulled gently toward the seed, so they feel part of the palette */
function semantic(hex: string, primary: number, dark: boolean) {
  const base = argbFromHex(hex); const a = Blend.harmonize(base, primary); const h = Hct.fromInt(a);
  return hexFromArgb(Hct.from(h.hue, Math.max(h.chroma, 36), dark ? 80 : 38).toInt());
}

interface ThemeInput { theme: string; seed: string; font: string; /** use the OS font instead */ systemFont?: boolean; effect: WindowEffect; uiFont: number; density: string; variant?: SchemeVariant }

/** Applies mode, Material You colours, font, UI size and density to <html>. Returns true when dark. */
export function applyTheme(s: ThemeInput): boolean {
  const root = document.documentElement;
  const seed = s.seed === AUTO_SEED ? wallpaperSeed || systemAccent || DEFAULT_SEED : validHex(s.seed) ? s.seed : DEFAULT_SEED;
  const dark = isDark(s.theme);
  const scheme = schemeFor(seed, dark, s.variant ?? 'tonalSpot');
  const c = (d: { getArgb: (x: DynamicScheme) => number }) => hexFromArgb(d.getArgb(scheme));
  const set = (k: string, v: string) => root.style.setProperty(k, v);
  root.dataset.scheme = dark ? 'dark' : 'light';
  set('--font', fontById(s.systemFont ? 'system' : s.font).stack);
  // roles that never get a see-through layer
  const direct: [string, ReturnType<typeof c>][] = [
    ['--primary', c(M.primary)], ['--on-primary', c(M.onPrimary)], ['--primary-container', c(M.primaryContainer)], ['--on-primary-container', c(M.onPrimaryContainer)],
    ['--secondary', c(M.secondary)], ['--on-secondary', c(M.onSecondary)], ['--secondary-container', c(M.secondaryContainer)], ['--on-secondary-container', c(M.onSecondaryContainer)],
    ['--tertiary', c(M.tertiary)], ['--on-tertiary', c(M.onTertiary)], ['--tertiary-container', c(M.tertiaryContainer)], ['--on-tertiary-container', c(M.onTertiaryContainer)],
    ['--error', c(M.error)], ['--on-error', c(M.onError)], ['--error-container', c(M.errorContainer)], ['--on-error-container', c(M.onErrorContainer)],
    ['--on-surface', c(M.onSurface)], ['--on-surface-variant', c(M.onSurfaceVariant)], ['--outline', c(M.outline)], ['--outline-variant', c(M.outlineVariant)],
    ['--inverse-surface', c(M.inverseSurface)], ['--inverse-on-surface', c(M.inverseOnSurface)], ['--inverse-primary', c(M.inversePrimary)]
  ];
  for (const [k, v] of direct) set(k, v);
  // surfaces: the opaque Material value; index.css turns them into frosted layers when a glass effect is on
  const surf: [string, ReturnType<typeof c>][] = [
    ['--m-surface', c(M.surface)], ['--m-surface-dim', c(M.surfaceDim)], ['--m-surface-bright', c(M.surfaceBright)],
    ['--m-surface-container-lowest', c(M.surfaceContainerLowest)], ['--m-surface-container-low', c(M.surfaceContainerLow)], ['--m-surface-container', c(M.surfaceContainer)],
    ['--m-surface-container-high', c(M.surfaceContainerHigh)], ['--m-surface-container-highest', c(M.surfaceContainerHighest)]
  ];
  for (const [k, v] of surf) set(k, v);
  const primary = scheme.primaryPalette.tone(dark ? 80 : 40);
  set('--success', semantic('#2E9E4F', primary, dark)); set('--warning', semantic('#E0A100', primary, dark)); set('--info', hexFromArgb(primary));
  // folders keep a warm hue (so they stay recognisable) but are tuned to the scheme's chroma
  set('--folder', dark ? '#FFD36B' : '#F5B731');
  root.style.fontSize = 16 * uiScale(s.uiFont) + 'px';
  root.dataset.density = s.density;
  return dark;
}
