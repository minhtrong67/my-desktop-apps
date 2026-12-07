import { useState } from 'react';
import { CalendarX2 } from 'lucide-react';
import { addDays, eventsOn, fmt, ft, isoWeek, isVi, lanes, mins, pad, t, ymd, type Ev } from '../lib/core';
import { holiday } from '../lib/holidays';
import { lunar } from '../lib/lunar';
import { moveEvent, type Settings } from '../lib/store';

type P = { evs: Ev[]; cur: Date; s: Settings; today: string; onNew: (date: string, start?: number) => void; onEdit: (id: string) => void; onDay: (date: string) => void };
export const weekStart = (d: Date, s: Settings) => addDays(d, -((d.getDay() - s.weekStart + 7) % 7));

/* drag & drop: the payload carries the event id, the occurrence being dragged and the grab offset */
const MIME = 'application/x-material-calendar';
const hasDrag = (x: React.DragEvent) => x.dataTransfer.types.includes(MIME);
const dropData = (x: React.DragEvent): { id: string; occ: string; off: number } | null => { try { return JSON.parse(x.dataTransfer.getData(MIME)); } catch { return null; } };

const Chip = ({ e, occ, s, onEdit }: { e: Ev; occ: string; s: Settings; onEdit: (id: string) => void }) => (
  <button draggable onDragStart={(x) => { x.dataTransfer.effectAllowed = 'move'; x.dataTransfer.setData(MIME, JSON.stringify({ id: e.id, occ, off: 0 })); }} onClick={(x) => { x.stopPropagation(); onEdit(e.id); }} title={e.title}
    style={{ background: `color-mix(in srgb,${e.color} 22%,transparent)`, borderColor: e.color }} className="block w-full truncate text-left text-xs px-1.5 py-0.5 rounded-md border-l-[3px] hover:rounded-xl morph">
    {!e.allDay && <b className="font-semibold">{ft(e.start, s.timeFmt)} </b>}{e.title}</button>
);

export function MonthView({ evs, cur, s, today, onNew, onEdit, onDay }: P) {
  const [over, setOver] = useState('');
  const first = new Date(cur.getFullYear(), cur.getMonth(), 1), start = addDays(first, -((first.getDay() - s.weekStart + 7) % 7));
  return (
    <div className="h-full flex flex-col p-3 gap-2">
      <div className="grid grid-cols-7 text-center text-xs font-semibold text-variant">{Array.from({ length: 7 }, (_, i) => <span key={i}>{fmt({ weekday: 'short' }, new Date(2024, 0, 7 + s.weekStart + i))}</span>)}</div>
      <div className="grid grid-cols-7 grid-rows-6 gap-1.5 flex-1 min-h-0">
        {Array.from({ length: 42 }, (_, i) => {
          const d = addDays(start, i), ds = ymd(d), list = eventsOn(evs, d), isT = ds === today, hol = holiday(d), max = hol ? 2 : 3, l = s.lunar ? lunar(d) : null;
          return (
            <div key={ds} onClick={() => onNew(ds)} data-over={over === ds} onDragOver={(x) => { if (hasDrag(x)) { x.preventDefault(); setOver(ds); } }} onDragLeave={() => setOver((o) => (o === ds ? '' : o))}
              onDrop={(x) => { x.preventDefault(); setOver(''); const p = dropData(x); if (p) moveEvent(p.id, p.occ, ds); }}
              className={`morph min-h-0 overflow-hidden p-1.5 cursor-pointer hover:rounded-[28px] hover:bg-cont ${isT ? 'bg-pc rounded-[24px]' : 'bg-low rounded-2xl'} ${d.getMonth() !== cur.getMonth() ? 'opacity-50' : ''}`}>
              <div className="flex items-center justify-between mb-0.5">
                {i % 7 === 0 && <small className="text-[10px] text-variant mr-auto ml-1">{t('week_n')}{isoWeek(d)}</small>}
                <span className={`size-7 grid place-items-center text-sm font-bold morph ${isT ? 'bg-primary text-onp rounded-full' : 'rounded-lg'}`}>{d.getDate()}</span>
                {l && <span className="text-[11px] text-variant ml-1">{l.d === 1 ? `${l.d}/${l.m}` : l.d}</span>}
              </div>
              {hol && <div title={hol[+isVi()]} className="truncate text-[11px] font-semibold text-err px-1">{hol[+isVi()]}</div>}
              <div className="space-y-0.5">{list.slice(0, max).map((e) => <Chip key={e.id} e={e} occ={ds} s={s} onEdit={onEdit} />)}
                {list.length > max && <button onClick={(x) => { x.stopPropagation(); onDay(ds); }} className="text-xs font-semibold text-primary px-1.5 hover:underline">+{list.length - max} {t('more')}</button>}</div>
            </div>);
        })}
      </div>
    </div>
  );
}

const HOUR = 56;
export function TimeGrid({ evs, s, today, now, onNew, onEdit, onDay, days }: P & { days: Date[]; now: Date }) {
  const [over, setOver] = useState(''), cols = `56px repeat(${days.length},1fr)`;
  return (
    <div className="h-full flex flex-col">
      <div className="grid gap-1 px-3 pt-3 pb-1" style={{ gridTemplateColumns: cols }}><span />
        {days.map((d) => <button key={+d} onClick={() => onDay(ymd(d))} className="flex flex-col items-center py-1 rounded-2xl hover:bg-cont morph hover:rounded-3xl">
          <small className="text-xs text-variant font-semibold">{fmt({ weekday: 'short' }, d)}</small>
          <b className={`size-9 grid place-items-center text-lg morph ${ymd(d) === today ? 'bg-primary text-onp rounded-full' : 'rounded-xl'}`}>{d.getDate()}</b>
          {s.lunar && <small className="text-[11px] text-variant">{lunar(d).d}/{lunar(d).m}</small>}</button>)}</div>
      <div className="grid gap-1 px-3 pb-1 text-xs" style={{ gridTemplateColumns: cols }}><span className="text-variant self-center">{t('allDay')}</span>
        {days.map((d) => { const ds = ymd(d); return (
          <div key={ds} data-over={over === 'a' + ds} className="space-y-0.5 min-h-7 rounded-xl morph" onDragOver={(x) => { if (hasDrag(x)) { x.preventDefault(); setOver('a' + ds); } }} onDragLeave={() => setOver('')}
            onDrop={(x) => { x.preventDefault(); setOver(''); const p = dropData(x); if (p) moveEvent(p.id, p.occ, ds); }}>
            {eventsOn(evs, d).filter((e) => e.allDay).map((e) => <Chip key={e.id} e={e} occ={ds} s={s} onEdit={onEdit} />)}</div>); })}</div>
      <div className="flex-1 overflow-auto px-3 pb-3" ref={(el) => { if (el && !el.dataset.sc) { el.dataset.sc = '1'; el.scrollTop = Math.max(0, (now.getHours() - 1.5) * HOUR); } }}>
        <div className="grid relative" style={{ gridTemplateColumns: cols, height: 24 * HOUR }}>
          <div className="relative">{Array.from({ length: 23 }, (_, i) => <span key={i} className="absolute right-2 -translate-y-1/2 text-[11px] text-variant" style={{ top: (i + 1) * HOUR }}>{ft(`${pad(i + 1)}:00`, s.timeFmt)}</span>)}</div>
          {days.map((d) => { const ds = ymd(d); return (
            <div key={ds} data-over={over === ds} onClick={(x) => { const r = x.currentTarget.getBoundingClientRect(); onNew(ds, Math.min(1380, Math.floor(((x.clientY - r.top) / HOUR) * 2) * 30)); }}
              onDragOver={(x) => { if (hasDrag(x)) { x.preventDefault(); setOver(ds); } }} onDragLeave={() => setOver('')}
              onDrop={(x) => { x.preventDefault(); setOver(''); const p = dropData(x); if (!p) return; const r = x.currentTarget.getBoundingClientRect(); moveEvent(p.id, p.occ, ds, Math.round(((x.clientY - r.top) / HOUR) * 4 - p.off / 15) * 15); }}
              className="relative border-l border-ov rounded-xl" style={{ backgroundImage: `repeating-linear-gradient(var(--outline-variant) 0 1px,transparent 1px ${HOUR}px)` }}>
              {lanes(eventsOn(evs, d).filter((e) => !e.allDay)).map(({ e, s: a, en, lane, n }) => (
                <button key={e.id} draggable onDragStart={(x) => { const r = x.currentTarget.getBoundingClientRect(); x.dataTransfer.effectAllowed = 'move'; x.dataTransfer.setData(MIME, JSON.stringify({ id: e.id, occ: ds, off: Math.max(0, ((x.clientY - r.top) / HOUR) * 60) })); }}
                  onClick={(x) => { x.stopPropagation(); onEdit(e.id); }} className="absolute text-left text-xs p-1.5 overflow-hidden rounded-xl hover:rounded-2xl morph border-l-4"
                  style={{ top: (a / 60) * HOUR, height: Math.max(((en - a) / 60) * HOUR - 2, 24), left: `calc(${(lane / n) * 100}% + 2px)`, width: `calc(${100 / n}% - 4px)`, background: `color-mix(in srgb,${e.color} 24%,var(--card))`, borderColor: e.color }}>
                  <b className="block truncate">{e.title}</b><span className="text-variant">{ft(e.start, s.timeFmt)}{e.end ? '–' + ft(e.end, s.timeFmt) : ''}</span></button>))}
              {ds === today && <div className="absolute left-0 right-0 h-0.5 bg-primary z-10 pointer-events-none" style={{ top: ((now.getHours() * 60 + now.getMinutes()) / 60) * HOUR }}><i className="absolute -left-1.5 -top-[5px] size-3 rounded-full bg-primary" /></div>}
            </div>); })}
        </div>
      </div>
    </div>
  );
}

export function Agenda({ evs, cur, s, today, onEdit, onNew }: P) {
  const rows = Array.from({ length: 60 }, (_, i) => addDays(cur, i)).map((d) => ({ d, l: eventsOn(evs, d) })).filter((r) => r.l.length);
  if (!rows.length) return <div className="h-full grid place-items-center text-center text-variant"><div className="space-y-3">
    <span className="mx-auto size-20 grid place-items-center rounded-[28px] bg-sc text-onsc"><CalendarX2 className="size-9" /></span>
    <div><b className="block text-lg text-on">{t('nothing')}</b><span className="text-sm">{t('nothingHint')}</span></div>
    <button onClick={() => onNew(ymd(cur))} className="btn bg-primary text-onp">{t('create')}</button></div></div>;
  return <div className="h-full overflow-auto p-4 space-y-3">{rows.map(({ d, l }) => { const ds = ymd(d); return (
    <section key={ds} className="flex gap-4">
      <div className="w-16 text-center pt-2"><b className={`block text-3xl font-extrabold leading-none ${ds === today ? 'text-primary' : ''}`}>{d.getDate()}</b><small className="text-variant">{fmt({ weekday: 'short', month: 'short' }, d)}</small></div>
      <div className="flex-1 space-y-2">{l.map((e) => <button key={e.id} onClick={() => onEdit(e.id)} style={{ borderColor: e.color, background: `color-mix(in srgb,${e.color} 14%,var(--surface-low))` }}
        className="w-full text-left p-3 rounded-2xl hover:rounded-[28px] morph border-l-4"><small className="text-variant">{e.allDay ? t('allDay') : ft(e.start, s.timeFmt) + (e.end ? ' – ' + ft(e.end, s.timeFmt) : '')}</small><b className="block">{e.title}</b>{e.loc && <small className="text-variant">{e.loc}</small>}</button>)}</div>
    </section>); })}</div>;
}
