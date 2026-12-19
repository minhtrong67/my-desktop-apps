import { create } from 'zustand';
import { api } from '../lib/api';
import { ensureIcons } from '../lib/apps';

type ShellVerb = Awaited<ReturnType<typeof api.shellVerbs>>[number];

/** The entries that installed programs add to the Windows right-click menu. Read once in the background after start-up; Settings can hide single entries. */
export const useShellVerbs = create<{ list: ShellVerb[]; load: () => Promise<void> }>((set, get) => ({
  list: [],
  load: async () => {
    if (get().list.length) return;
    try { const l = await api.shellVerbs(); await ensureIcons(l.map((v) => v.exe)); set({ list: l }); } catch { /* optional */ }
  }
}));
