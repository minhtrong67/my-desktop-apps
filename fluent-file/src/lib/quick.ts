import { create } from 'zustand';
import { getSettings } from '../store/settings';
import { api } from './api';
import { pk } from './paths';
import type { Place } from './types';

/** The folders of the user's Quick access in File Explorer (read once at start-up and when asked): pinned ones, or all when pins cannot be told apart. */
export const useWinQuick = create<{ list: string[]; load: () => Promise<void> }>((set) => ({
  list: [],
  load: async () => {
    try { const all = await api.explorerQuickAccess(); const pinned = all.filter((e) => e.pinned); set({ list: (pinned.length ? pinned : all).slice(0, 16).map((e) => e.path) }); } catch { /* Explorer's list is optional */ }
  }
}));

/** One entry of Quick access: a default place ("p:desktop") or a pinned folder ("d:<path key>"). */
interface QuickItem { key: string; path: string; placeId?: string }

/** The Quick access list in the user's own order (new items go to the end). */
export function quickItems(places: Place[], pinned: string[], unpinned: string[], order: string[], win: string[] = useWinQuick.getState().list): QuickItem[] {
  const base: QuickItem[] = places.filter((p) => p.id !== 'home' && !unpinned.includes(p.id)).map((p) => ({ key: 'p:' + p.id, path: p.path, placeId: p.id }));
  const seen = new Set(base.map((b) => pk(b.path)));
  for (const path of [...win, ...pinned]) { // Explorer's Quick access first, then what was pinned in this app; Windows' default folders are already there
    const k = pk(path); if (seen.has(k) || unpinned.includes('d:' + k)) continue;
    seen.add(k); base.push({ key: 'd:' + k, path });
  }
  const rank = new Map(order.map((k, i) => [k, i]));
  return base.map((it, i) => ({ it, r: rank.has(it.key) ? rank.get(it.key)! : 1e6 + i })).sort((a, b) => a.r - b.r).map((x) => x.it);
}

/** Moves `key` to position `to` and saves the whole order. */
export function moveQuick(items: QuickItem[], key: string, to: number) {
  const list = items.map((i) => i.key);
  const from = list.indexOf(key); if (from < 0) return;
  list.splice(from, 1); list.splice(Math.max(0, Math.min(list.length, to)), 0, key);
  getSettings().set({ quickOrder: list });
}
