import { create } from 'zustand';
import { api } from '../lib/api';
import { ensureIcons } from '../lib/apps';

type ShellVerb = Awaited<ReturnType<typeof api.shellVerbs>>[number];
const KEY = 'fluent-file.shellverbs.v1';
const readCache = (): ShellVerb[] => { try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : []; } catch { return []; } };

/** The entries that installed programs add to the Windows right-click menu. The last list is kept for an instant first menu; it is refreshed in the
 *  background after start-up (and the program icons are loaded). Settings can hide single entries. */
export const useShellVerbs = create<{ list: ShellVerb[]; load: () => Promise<void> }>((set, get) => ({
  list: readCache(),
  load: async () => {
    try {
      const l = await api.shellVerbs(); await ensureIcons(l.map((v) => v.exe));
      if (JSON.stringify(l) !== JSON.stringify(get().list)) set({ list: l });
      try { localStorage.setItem(KEY, JSON.stringify(l)); } catch { /* quota */ }
    } catch { /* optional */ }
  }
}));
