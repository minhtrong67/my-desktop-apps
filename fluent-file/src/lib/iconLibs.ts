/* Icon collections of the Customize-folder dialog: Lucide icons and brand logos. The glyph data is loaded with dynamic import() the first time
   a tab needs it, so neither start-up nor normal browsing pays for thousands of icons. */
export type VecKind = 'lucide' | 'logo';
/** `stroke`: the path is drawn as lines (Lucide) and its parts are separated by | */
export interface VecIcon { path: string; w: number; h: number; hex?: string; stroke?: boolean }
export interface IconSet { names: string[]; search: string[]; label: (name: string) => string; get: (name: string) => VecIcon | null }

const cache: Partial<Record<VecKind, Promise<IconSet>>> = {};
const words = (s: string) => s.replace(/([a-z0-9])([A-Z])/g, '$1 $2');

async function build(kind: VecKind): Promise<IconSet> {
  if (kind === 'logo') {
    const { LOGOS } = await import('./logoGlyphs.generated');
    const names = Object.keys(LOGOS);
    return { names, search: names.map((n) => LOGOS[n][0].toLowerCase()), label: (n) => LOGOS[n]?.[0] ?? n, get: (n) => (LOGOS[n] ? { path: LOGOS[n][2], w: 24, h: 24, hex: '#' + LOGOS[n][1] } : null) };
  }
  const { LUCIDE } = await import('./lucideGlyphs.generated');
  const names = Object.keys(LUCIDE);
  return { names, search: names.map((n) => words(n).toLowerCase()), label: words, get: (n) => (LUCIDE[n] ? { path: LUCIDE[n], w: 24, h: 24, stroke: true } : null) };
}
export const loadSet = (kind: VecKind = 'lucide'): Promise<IconSet> => (cache[kind] ??= build(kind));

export interface EmojiItem { e: string; q: string }
export interface EmojiData { categories: { icon: string; list: EmojiItem[] }[]; all: EmojiItem[] }
const GROUPS = [{ group: 0, icon: '😀' }, { group: 1, icon: '👍' }, { group: 3, icon: '🐶' }, { group: 4, icon: '🍔' }, { group: 6, icon: '⚽' }, { group: 5, icon: '🚗' }, { group: 7, icon: '💡' }, { group: 8, icon: '❤️' }];
let emojiCache: Promise<EmojiData> | null = null;
/** skips emoji newer than Unicode 14 so they never show as empty boxes on Windows */
export function loadEmoji(): Promise<EmojiData> {
  if (!emojiCache) {
    emojiCache = import('emojibase-data/en/data.json').then((m) => {
      type Raw = { emoji: string; label: string; tags?: string[]; group?: number; version: number; order?: number };
      const raw = ((m as unknown as { default: Raw[] }).default ?? (m as unknown as Raw[])).filter((x) => x.group !== undefined && x.group !== 2 && x.group !== 9 && x.version <= 14);
      raw.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
      const toItem = (x: Raw): EmojiItem => ({ e: x.emoji, q: (x.label + ' ' + (x.tags ?? []).join(' ')).toLowerCase() });
      const categories = GROUPS.map((g) => ({ icon: g.icon, list: raw.filter((x) => x.group === g.group).map(toItem) }));
      return { categories, all: categories.flatMap((c) => c.list) };
    });
  }
  return emojiCache;
}

