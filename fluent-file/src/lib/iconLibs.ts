/* Icon collections of the Customize-folder dialog: Fluent System Icons (outline or solid) and brand logos. The glyph data is loaded with
   dynamic import() the first time a tab needs it, so neither start-up nor normal browsing pays for thousands of icons. */
export type VecKind = 'fluent' | 'solid' | 'logo';
export interface VecIcon { path: string; w: number; h: number; hex?: string }
export interface IconSet { names: string[]; search: string[]; label: (name: string) => string; get: (name: string) => VecIcon | null }

const cache: Partial<Record<VecKind, Promise<IconSet>>> = {};
const words = (s: string) => s.replace(/([a-z0-9])([A-Z])/g, '$1 $2');

async function build(kind: VecKind): Promise<IconSet> {
  if (kind === 'logo') {
    const { LOGOS } = await import('./logoGlyphs.generated');
    const names = Object.keys(LOGOS);
    return { names, search: names.map((n) => LOGOS[n][0].toLowerCase()), label: (n) => LOGOS[n]?.[0] ?? n, get: (n) => (LOGOS[n] ? { path: LOGOS[n][2], w: 24, h: 24, hex: '#' + LOGOS[n][1] } : null) };
  }
  const data = kind === 'solid' ? (await import('./fluentSolidGlyphs.generated')).FLUENT_SOLID : (await import('./fluentGlyphs.generated')).FLUENT;
  const names = Object.keys(data);
  const label = (n: string) => words(n);
  return { names, search: names.map((n) => label(n).toLowerCase()), label, get: (n) => (data[n] ? { path: data[n], w: 24, h: 24 } : null) };
}
export const loadSet = (kind: VecKind = 'fluent'): Promise<IconSet> => (cache[kind] ??= build(kind));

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

