import { create } from 'zustand';
import { api } from '../lib/api';
import { baseName, extOf, samePath } from '../lib/paths';
import { useExplorer } from './explorer';
import { getSettings } from './settings';

/** The Drop Dock: a temporary shelf. Files and folders are put on it by reference (nothing is copied), kept while the user browses to the
 *  place they belong, then dragged out into a folder. Items survive a restart. */
export interface DockItem { path: string; name: string; isDir: boolean }
interface DockState { open: boolean; items: DockItem[] }
const KEY = 'expressive-file.dock.v1';
const load = (): DockState => { try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); return { open: !!o.open, items: Array.isArray(o.items) ? o.items.filter((i: DockItem) => i && typeof i.path === 'string') : [] }; } catch { return { open: false, items: [] }; } };
export const useDock = create<DockState>(() => load());
useDock.subscribe((s) => { try { localStorage.setItem(KEY, JSON.stringify({ open: s.open, items: s.items })); } catch { /* storage unavailable */ } });

/** the dock holds at most this many items */
export const DOCK_MAX = 10;
export const toggleDock = (open?: boolean) => { if (getSettings().dockEnabled) useDock.setState((s) => ({ open: open ?? !s.open })); };
export const removeFromDock = (path: string) => useDock.setState((s) => ({ items: s.items.filter((i) => !samePath(i.path, path)) }));
export const clearDock = () => useDock.setState({ items: [] });

/** puts paths on the dock (duplicates are ignored) and opens it */
export function addToDock(paths: string[]) {
  if (!getSettings().dockEnabled) return;
  const st = useExplorer.getState(); const known = [st.panes.a, st.panes.b].flatMap((p) => p?.entries ?? []);
  const have = useDock.getState().items; const fresh: DockItem[] = [];
  for (const p of paths) {
    if (have.some((i) => samePath(i.path, p)) || fresh.some((i) => samePath(i.path, p))) continue;
    const name = baseName(p) || p; const e = known.find((k) => samePath(k.path, p));
    fresh.push({ path: p, name, isDir: e ? e.isDir : !extOf(name) });
  }
  const room = DOCK_MAX - have.length; fresh.splice(Math.max(room, 0)); // only what still fits
  if (!fresh.length) { useDock.setState({ open: true }); return; }
  useDock.setState((s) => ({ open: true, items: [...s.items, ...fresh] }));
  for (const f of fresh) if (!known.some((k) => samePath(k.path, f.path))) void api.itemProperties(f.path).then((pr) => { if (pr.isDir !== f.isDir) useDock.setState((s) => ({ items: s.items.map((i) => (samePath(i.path, f.path) ? { ...i, isDir: pr.isDir } : i)) })); }).catch(() => {});
}
/** after a move out of the dock: items whose file is gone from its old place leave the shelf */
export async function pruneDock(paths: string[]) {
  for (const p of paths) { try { await api.itemProperties(p); } catch { removeFromDock(p); } }
}
