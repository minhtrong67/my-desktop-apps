import { useRef, useState } from 'react';
import { Copy, MapPin, Save, Trash2, X } from 'lucide-react';
import { COLORS, mins, pad, t, uid, type Ev } from '../lib/core';
import { dup, remove, upsert, useStore } from '../lib/store';
import { Btn, IconBtn, Modal, Select, Switch } from './ui';

const Field = ({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) => (
  <label className="block"><span className="text-xs font-semibold text-variant px-1">{label}</span>{children}{error && <span role="alert" className="block text-xs font-medium text-err px-1 mt-1">{error}</span>}</label>);
const tm = (m: number) => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;
type Init = { id?: string; date: string; start?: number };

export function EventSheet({ init, onClose }: { init: Init; onClose: () => void }) {
  const { events } = useStore(), ex = init.id ? events.find((e) => e.id === init.id) : undefined, s0 = init.start ?? 540;
  const [f, setF] = useState<Ev>(() => ex ?? { id: '', title: '', loc: '', desc: '', date: init.date, allDay: false, start: tm(s0), end: tm(Math.min(s0 + 60, 1439)), color: COLORS[0], repeat: 'none', remind: -1 });
  const [err, setErr] = useState<{ title?: string; date?: string; end?: string }>({});
  const done = useRef(false);
  const up = (p: Partial<Ev>) => setF((x) => ({ ...x, ...p }));
  const setStart = (start: string) => setF((x) => { // keep the duration when the start moves
    if (!start || !x.start || !x.end) return { ...x, start };
    const dur = mins(x.end) - mins(x.start); return { ...x, start, end: dur > 0 ? tm(Math.min(1439, mins(start) + dur)) : x.end };
  });
  const save = (close: () => void) => {
    if (done.current) return;
    const e: typeof err = {};
    if (!f.title.trim()) e.title = t('needTitle');
    if (!f.date) e.date = t('needDate');
    if (!f.allDay && f.end && f.start && mins(f.end) <= mins(f.start)) e.end = t('badTime');
    setErr(e); if (Object.keys(e).length) return;
    upsert({ ...f, title: f.title.trim(), id: f.id || uid(), start: f.allDay ? '' : f.start || '09:00', end: f.allDay ? '' : f.end }); done.current = true; close();
  };
  return (
    <Modal side label={ex ? t('editEvent') : t('newEvent')} onClose={onClose}>{(close) => (
      <div className="flex flex-col h-full min-h-0" onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) save(close); }}>
        <div className="flex items-center justify-between p-5 pb-2"><h2 className="text-2xl font-extrabold">{ex ? t('editEvent') : t('newEvent')}</h2><IconBtn tip={t('close')} onClick={close}><X /></IconBtn></div>
        <div className="flex-1 overflow-auto px-5 py-2 space-y-3">
          <Field label={t('title')} error={err.title}><input autoFocus className={`inp !h-14 text-lg font-semibold ${err.title ? '!border-err' : ''}`} value={f.title} maxLength={120}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey) save(close); }} onChange={(e) => { setErr((x) => ({ ...x, title: undefined })); up({ title: e.target.value }); }} /></Field>
          <Field label={t('loc')}><div className="relative"><MapPin className="absolute left-4 top-3.5 size-5 text-variant" /><input className="inp !pl-11" value={f.loc} onChange={(e) => up({ loc: e.target.value })} /></div></Field>
          <div className="flex items-end gap-3"><div className="flex-1"><Field label={t('date')} error={err.date}><input type="date" className="inp" value={f.date} onChange={(e) => { setErr((x) => ({ ...x, date: undefined })); up({ date: e.target.value }); }} /></Field></div>
            <label className="flex items-center gap-3 h-12 font-medium cursor-pointer">{t('allDay')}<Switch label={t('allDay')} on={f.allDay} onChange={(v) => up(v ? { allDay: true } : { allDay: false, start: f.start || '09:00', end: f.end || '10:00' })} /></label></div>
          {!f.allDay && <div className="grid grid-cols-2 gap-3"><Field label={t('start')}><input type="time" className="inp" value={f.start} onChange={(e) => setStart(e.target.value)} /></Field>
            <Field label={t('end')} error={err.end}><input type="time" className={`inp ${err.end ? '!border-err' : ''}`} value={f.end} onChange={(e) => { setErr((x) => ({ ...x, end: undefined })); up({ end: e.target.value }); }} /></Field></div>}
          <Field label={t('repeat')}><Select label={t('repeat')} value={f.repeat} onChange={(v) => up({ repeat: v })} options={['none', 'daily', 'weekly', 'monthly', 'yearly'].map((r) => [r, t('r.' + r)] as [string, string])} /></Field>
          {!f.allDay && <Field label={t('remind')}><Select label={t('remind')} value={String(f.remind)} onChange={(v) => up({ remind: Number(v) })} options={[-1, 0, 5, 15, 30, 60].map((r) => [String(r), t('rm.' + r)] as [string, string])} /></Field>}
          <div role="radiogroup" aria-label={t('color')} className="flex gap-2 flex-wrap py-1">{COLORS.map((c) => <button key={c} role="radio" aria-checked={f.color === c} aria-label={c} onClick={() => up({ color: c })} style={{ background: c }}
            className={`size-8 morph press ${f.color === c ? 'rounded-xl ring-2 ring-offset-2 ring-offset-[var(--surface-container-high)] ring-[var(--on-surface)]' : 'rounded-full'}`} />)}</div>
          <Field label={t('desc')}><textarea className="inp" value={f.desc} onChange={(e) => up({ desc: e.target.value })} /></Field>
        </div>
        <div className="p-4 flex flex-wrap gap-2 justify-end border-t border-ov">
          {ex && <><Btn v="danger" icon={<Trash2 className="size-4" />} onClick={() => { remove(ex.id, { msg: t('deleted'), undo: t('undo') }); close(); }}>{t('delete')}</Btn>
            <Btn v="tonal" icon={<Copy className="size-4" />} onClick={() => { dup(f); close(); }}>{t('duplicate')}</Btn></>}
          <span className="flex-1" /><Btn onClick={close}>{t('cancel')}</Btn><Btn v="filled" icon={<Save className="size-4" />} onClick={() => save(close)}>{t('save')}</Btn>
        </div>
      </div>)}</Modal>
  );
}
