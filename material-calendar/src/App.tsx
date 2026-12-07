import { useEffect, useRef, useState } from 'react';
import { CalendarClock, CalendarDays, CalendarRange, ChevronLeft, ChevronRight, List, Plus, Settings } from 'lucide-react';
import { addDays, cap, fmt, parse, setLang, sod, t, ymd } from './lib/core';
import { get, setCursor, setS, undo, useStore } from './lib/store';
import { applyTheme, refreshAccent } from './lib/theme';
import { useReminders } from './lib/remind';
import { appReady, syncWindowMode } from './lib/window';
import { Agenda, MonthView, TimeGrid, weekStart } from './components/Views';
import { EventSheet } from './components/EventSheet';
import { SettingsDialog } from './components/SettingsDialog';
import { Btn, IconBtn, Toasts } from './components/ui';

const VIEWS = [['month', CalendarDays], ['week', CalendarRange], ['day', CalendarClock], ['agenda', List]] as const;

/** Current time, re-rendered only when the minute changes. */
function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const id = setInterval(() => setNow((p) => { const n = new Date(); return n.getMinutes() === p.getMinutes() && n.getDate() === p.getDate() ? p : n; }), 15000); return () => clearInterval(id); }, []);
  return now;
}

export default function App() {
  const { s, events, cursor: cur } = useStore(), now = useNow(), today = ymd(now);
  const [sheet, setSheet] = useState<{ id?: string; date: string; start?: number } | null>(null);
  const [cfg, setCfg] = useState(false), [anim, setAnim] = useState('view-fade'), ready = useRef(false);
  setLang(s.lang);
  useReminders();

  useEffect(() => { applyTheme(s); }, [s.theme, s.seed]);
  useEffect(() => { syncWindowMode(s.windowMode); }, [s.windowMode]);
  useEffect(() => {
    const m = matchMedia('(prefers-color-scheme:dark)'), h = () => applyTheme(get().s), f = () => { if (get().s.seed === 'auto') refreshAccent().then((c) => c && applyTheme(get().s)); };
    m.addEventListener('change', h); addEventListener('focus', f); f();
    return () => { m.removeEventListener('change', h); removeEventListener('focus', f); };
  }, []);
  useEffect(() => { // first paint → drop the splash and reveal the window
    if (ready.current) return; ready.current = true;
    requestAnimationFrame(() => requestAnimationFrame(() => { appReady(); const sp = document.getElementById('splash'); sp?.classList.add('gone'); setTimeout(() => sp?.remove(), 300); }));
  }, []);
  useEffect(() => { // production polish: no browser context menu / reload, but keep it for text fields
    if (import.meta.env.DEV) return;
    const c = (e: MouseEvent) => { if (!(e.target as HTMLElement).closest('input,textarea')) e.preventDefault(); };
    const k = (e: KeyboardEvent) => { if (e.key === 'F5' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'r')) e.preventDefault(); };
    addEventListener('contextmenu', c); addEventListener('keydown', k); return () => { removeEventListener('contextmenu', c); removeEventListener('keydown', k); };
  }, []);

  const v = s.view;
  const go = (d: Date, dir: number) => { setAnim(dir > 0 ? 'view-next' : dir < 0 ? 'view-prev' : 'view-fade'); setCursor(d); };
  const step = (n: number) => go(v === 'month' ? new Date(cur.getFullYear(), cur.getMonth() + n, 1) : addDays(cur, n * (v === 'week' ? 7 : v === 'day' ? 1 : 30)), n);
  const toToday = () => { const d = sod(new Date()); go(d, +d - +cur); };
  const setView = (k: typeof v) => { if (k !== v) { setAnim('view-fade'); setS({ view: k }); } };
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (sheet || cfg || /INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName)) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); return; }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase(), m: Record<string, typeof v> = { m: 'month', w: 'week', d: 'day', a: 'agenda' };
      if (m[k]) setView(m[k]); else if (k === 'n') setSheet({ date: ymd(cur) }); else if (k === 't') toToday();
      else if (k === 'arrowleft') step(-1); else if (k === 'arrowright') step(1);
    };
    addEventListener('keydown', h); return () => removeEventListener('keydown', h);
  });

  const title = v === 'week' ? (() => { const a = weekStart(cur, s), b = addDays(a, 6); return `${fmt({ day: 'numeric', month: 'short' }, a)} – ${fmt({ day: 'numeric', month: 'short', year: 'numeric' }, b)}`; })()
    : v === 'day' ? cap(fmt({ weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }, cur)) : cap(fmt({ month: 'long', year: 'numeric' }, cur));
  const p = { evs: events, cur, s, today, onNew: (date: string, start?: number) => setSheet({ date, start }), onEdit: (id: string) => setSheet({ id, date: ymd(cur) }), onDay: (d: string) => { go(parse(d), 0); setS({ view: 'day' }); } };
  const days = v === 'week' ? Array.from({ length: 7 }, (_, i) => addDays(weekStart(cur, s), i)) : [cur];

  return (
    <div className="h-full flex bg-surface text-on">
      <nav className="w-[88px] shrink-0 flex flex-col items-center gap-3 py-5" aria-label="Views">
        <IconBtn side="r" tip={`${t('create')} (N)`} onClick={() => setSheet({ date: ymd(cur) })} className="!size-14 bg-pc text-onpc shadow-md hover:!rounded-full"><Plus className="size-7" /></IconBtn>
        <div className="mt-4 flex flex-col gap-3">{VIEWS.map(([k, Ic]) => (
          <button key={k} onClick={() => setView(k)} aria-current={v === k} className="group flex flex-col items-center gap-1 text-xs font-semibold press">
            <span className={`w-14 h-8 grid place-items-center morph ${v === k ? 'bg-sc text-onsc rounded-full' : 'rounded-2xl group-hover:bg-cont group-hover:rounded-full'}`}><Ic className="size-5" /></span>{t(k)}</button>))}</div>
        <span className="flex-1" /><IconBtn side="r" tip={t('settings')} onClick={() => setCfg(true)}><Settings /></IconBtn>
      </nav>
      <main className="flex-1 min-w-0 flex flex-col pr-3 pb-3">
        <header className="h-[76px] flex items-center gap-2 px-2 shrink-0">
          <h1 className="text-3xl lg:text-4xl font-extrabold tracking-tight truncate mr-2">{title}</h1>
          <IconBtn tip={`${t('prev')} (←)`} onClick={() => step(-1)}><ChevronLeft /></IconBtn><IconBtn tip={`${t('next')} (→)`} onClick={() => step(1)}><ChevronRight /></IconBtn>
          <Btn v="tonal" disabled={ymd(cur) === today} onClick={toToday}>{t('today')}</Btn>
        </header>
        <div key={v + (v === 'month' ? `${cur.getFullYear()}-${cur.getMonth()}` : ymd(cur))} className={`${anim} flex-1 min-h-0 rounded-[32px] bg-card overflow-hidden shadow-sm`}>
          {v === 'month' ? <MonthView {...p} /> : v === 'agenda' ? <Agenda {...p} /> : <TimeGrid {...p} now={now} days={days} />}
        </div>
      </main>
      {sheet && <EventSheet init={sheet} onClose={() => setSheet(null)} />}
      {cfg && <SettingsDialog onClose={() => setCfg(false)} />}
      <Toasts />
    </div>
  );
}
