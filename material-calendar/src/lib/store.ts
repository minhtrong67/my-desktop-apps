import { useSyncExternalStore } from 'react';
import { addDays, diffDays, mins, pad, parse, sod, uid, ymd, type Ev } from './core';

export type Toast = { id: number; type: 'info' | 'success' | 'warning' | 'error'; msg: string; ms: number; out?: boolean; act?: { label: string; fn: () => void } };
export type Settings = {
  lang: 'system' | 'en' | 'vi'; theme: 'system' | 'light' | 'dark'; seed: string; windowMode: 'remember' | 'maximized';
  weekStart: number; timeFmt: '24' | '12'; lunar: boolean; notify: boolean; view: 'month' | 'week' | 'day' | 'agenda';
};
export const DEF: Settings = { lang: 'system', theme: 'system', seed: '#b3261e', windowMode: 'remember', weekStart: 1, timeFmt: '24', lunar: true, notify: true, view: 'month' };

const rd = <T,>(k: string, f: T): T => { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? f; } catch { return f; } };
const wr = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage full or blocked */ } };

function loadSettings(): Settings {
  const raw = rd<Record<string, unknown>>('cal.settings', {}), s: Record<string, unknown> = { ...DEF };
  for (const k in DEF) if (k in raw && typeof raw[k] === typeof (DEF as Record<string, unknown>)[k]) s[k] = raw[k];
  if (raw.lang === 'auto') s.lang = 'system'; // legacy value
  if (!['system', 'en', 'vi'].includes(s.lang as string)) s.lang = 'system';
  if (s.seed !== 'auto' && !/^#[0-9a-f]{6}$/i.test(s.seed as string)) s.seed = DEF.seed;
  return s as Settings;
}
const loadEvents = (): Ev[] => { const e = rd<unknown>('cal.events', []); return Array.isArray(e) ? (e as Ev[]) : []; };

let st = { s: loadSettings(), events: loadEvents(), toasts: [] as Toast[], cursor: sod(new Date()) };
const subs = new Set<() => void>();
const emit = (n: Partial<typeof st>) => { st = { ...st, ...n }; subs.forEach((f) => f()); };
export const useStore = () => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f); }; }, () => st);
export const get = () => st;

export const setS = (p: Partial<Settings>) => { const s = { ...st.s, ...p }; wr('cal.settings', s); emit({ s }); };
export const setCursor = (cursor: Date) => emit({ cursor });

/* ── events (with a small undo history) ── */
const history: Ev[][] = [];
const saveEv = (events: Ev[], track = true) => {
  if (track) { history.push(st.events); if (history.length > 30) history.shift(); }
  wr('cal.events', events); emit({ events });
};
export const undo = () => { const prev = history.pop(); if (prev) saveEv(prev, false); return !!prev; };
export const upsert = (e: Ev) => saveEv(st.events.some((x) => x.id === e.id) ? st.events.map((x) => (x.id === e.id ? e : x)) : [...st.events, e]);
export const dup = (e: Ev) => saveEv([...st.events, { ...e, id: uid() }]);
export const addMany = (list: Ev[]) => saveEv([...st.events, ...list]);
export const remove = (id: string, label: { msg: string; undo: string }) => {
  const i = st.events.findIndex((e) => e.id === id), e = st.events[i]; if (!e) return;
  saveEv(st.events.filter((x) => x.id !== id));
  toast('info', label.msg, { label: label.undo, fn: () => { if (st.events.some((x) => x.id === e.id)) return; const a = [...st.events]; a.splice(Math.min(i, a.length), 0, e); saveEv(a); } });
};

/** Move an event (or a whole series) so that the occurrence on `occ` lands on `date` (and `startMin` for timed events). */
export const moveEvent = (id: string, occ: string, date: string, startMin?: number) => {
  const e = st.events.find((x) => x.id === id); if (!e) return;
  const shift = diffDays(parse(date), parse(occ)), next: Ev = { ...e, date: ymd(addDays(parse(e.date), shift)) };
  if (startMin != null && !e.allDay) {
    const dur = e.end ? Math.max(0, mins(e.end) - mins(e.start)) : 0, a = Math.min(Math.max(0, startMin), 1439 - dur), tm = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
    next.start = tm(a); next.end = e.end ? tm(a + dur) : '';
  }
  if (next.date !== e.date || next.start !== e.start) upsert(next);
};

/* ── toasts: few, short, auto-dismissed, pause on hover ── */
let tid = 0;
const timers = new Map<number, { h: number; left: number; at: number }>();
const arm = (id: number, ms: number) => { timers.set(id, { h: window.setTimeout(() => dismiss(id), ms), left: ms, at: Date.now() }); };
export const toast = (type: Toast['type'], msg: string, act?: Toast['act']) => {
  const live = st.toasts.filter((x) => !x.out), same = live.find((x) => x.msg === msg);
  if (same) dismiss(same.id, true);
  if (live.length >= 3) dismiss(live[0].id, true);
  const id = ++tid, ms = act ? 6000 : type === 'error' || type === 'warning' ? 5000 : 3500;
  emit({ toasts: [...st.toasts, { id, type, msg, ms, act }] }); arm(id, ms);
};
export const pauseToast = (id: number) => { const t = timers.get(id); if (!t) return; clearTimeout(t.h); t.left -= Date.now() - t.at; };
export const resumeToast = (id: number) => { const t = timers.get(id); if (t) arm(id, Math.max(1500, t.left)); };
export const dismiss = (id: number, instant = false) => {
  const t = timers.get(id); if (t) { clearTimeout(t.h); timers.delete(id); }
  if (instant) return emit({ toasts: st.toasts.filter((x) => x.id !== id) });
  emit({ toasts: st.toasts.map((x) => (x.id === id ? { ...x, out: true } : x)) });
  setTimeout(() => emit({ toasts: st.toasts.filter((x) => x.id !== id) }), 200);
};
