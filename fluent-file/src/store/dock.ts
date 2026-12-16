import { create } from 'zustand';
import { samePath } from '../lib/paths';
import { toast } from './ui';
import { t } from '../lib/i18n';

/** Dock: a temporary shelf. Drop files here, browse to the folder you need, then drag them out. Items are paths (nothing is copied). */
const KEY = 'fluent-file.dock.v1';
const MAX = 10;
/** value of `dragging.target` while the pointer is over the Dock */
export const DOCK_TOKEN = '\u0000dock';

interface DockState {
  items: string[]; open: boolean;
  /** returns how many paths were really added (duplicates are skipped) */
  add: (paths: string[]) => number;
  remove: (path: string) => void;
  clear: () => void;
  setOpen: (open: boolean) => void;
  toggle: () => void;
}
function load(): { items: string[]; open: boolean } {
  try { const d = JSON.parse(localStorage.getItem(KEY) || '{}'); return { items: Array.isArray(d.items) ? d.items.filter((x: unknown) => typeof x === 'string').slice(0, MAX) : [], open: !!d.open }; } catch { return { items: [], open: false }; }
}
export const useDock = create<DockState>((set, get) => ({
  ...load(),
  add: (paths) => {
    const cur = get().items; const next = [...cur];
    for (const p of paths) if (p && !next.some((x) => samePath(x, p))) next.push(p);
    const added = Math.min(next.length, MAX) - cur.length;
    if (added > 0) set({ items: next.slice(0, MAX), open: true });
    return Math.max(0, added);
  },
  remove: (path) => set((s) => ({ items: s.items.filter((x) => !samePath(x, path)) })),
  clear: () => set({ items: [] }),
  setOpen: (open) => set({ open }),
  toggle: () => set((s) => ({ open: !s.open }))
}));
let timer = 0;
useDock.subscribe((s) => { window.clearTimeout(timer); timer = window.setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify({ items: s.items, open: s.open })); } catch { /* quota */ } }, 200); });

/** add files to the Dock (silently: the strip itself shows them) */
export function addToDock(paths: string[]) {
  const fresh = paths.filter((p) => !inDock(p)); const added = useDock.getState().add(paths);
  if (fresh.length > added) toast(t('dock.full', { n: MAX }), 'warning'); // the only message: some files did not fit
}
export const inDock = (p: string) => useDock.getState().items.some((x) => samePath(x, p));
