import { open, save } from '@tauri-apps/plugin-dialog';
import { readTextFile, writeTextFile } from '@tauri-apps/plugin-fs';
import { COLORS, t, uid, ymd, type Ev } from './core';
import { addMany, get, toast } from './store';

export async function exportEvents() {
  try {
    const path = await save({ defaultPath: `material-calendar-${ymd(new Date())}.json`, filters: [{ name: 'JSON', extensions: ['json'] }] });
    if (!path) return;
    await writeTextFile(path, JSON.stringify({ app: 'material-calendar', version: 1, events: get().events }, null, 2));
    toast('success', t('exported'));
  } catch (e) { console.warn(e); toast('error', t('exportBad')); }
}

const sig = (e: Pick<Ev, 'title' | 'date' | 'start' | 'end' | 'repeat' | 'allDay'>) => [e.title, e.date, e.start, e.end, e.repeat, e.allDay].join('|');

export async function importEvents() {
  try {
    const path = await open({ multiple: false, filters: [{ name: 'JSON', extensions: ['json'] }] });
    if (typeof path !== 'string') return;
    const data = JSON.parse(await readTextFile(path)), list: Partial<Ev>[] = Array.isArray(data) ? data : data?.events;
    if (!Array.isArray(list)) throw new Error('bad file');
    const ids = new Set(get().events.map((e) => e.id)), seen = new Set(get().events.map(sig)), hm = (v?: string) => (/^\d\d:\d\d$/.test(v || '') ? v! : '');
    let skipped = 0; const ok: Ev[] = [];
    for (const r of list) {
      if (!r || typeof r.title !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.date || '')) continue;
      const allDay = !!r.allDay, e: Ev = {
        id: r.id && !ids.has(r.id) ? r.id : uid(), title: r.title.slice(0, 120), loc: String(r.loc || ''), desc: String(r.desc || ''), date: r.date!, allDay,
        start: allDay ? '' : hm(r.start) || '09:00', end: allDay ? '' : hm(r.end), color: COLORS.includes(r.color || '') ? r.color! : COLORS[0],
        repeat: ['none', 'daily', 'weekly', 'monthly', 'yearly'].includes(r.repeat || '') ? r.repeat! : 'none', remind: [-1, 0, 5, 15, 30, 60].includes(r.remind as number) ? r.remind! : -1,
      };
      if (seen.has(sig(e))) { skipped++; continue; }
      seen.add(sig(e)); ids.add(e.id); ok.push(e);
    }
    if (!ok.length) return void toast(skipped ? 'info' : 'error', t(skipped ? 'importNone' : 'importBad'));
    addMany(ok); toast('success', t(skipped ? 'importedSkip' : 'imported', { n: ok.length, k: skipped }));
  } catch (e) { console.warn(e); toast('error', t('importBad')); }
}
