import { useEffect, useState } from 'react';
import { Bell, Check, Download, Maximize2, Monitor, Moon, Pipette, Save, Sparkles, Sun, Upload, X } from 'lucide-react';
import { t } from '../lib/core';
import { setS, useStore } from '../lib/store';
import { PRESETS, autoAccent, refreshAccent } from '../lib/theme';
import { exportEvents, importEvents } from '../lib/data';
import { Btn, IconBtn, Modal, Seg, Switch } from './ui';

/* Segmented list: outer corners large, inner corners small (M3 Expressive grouped list). */
const Group = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section><h3 className="text-[13px] font-bold text-primary px-4 mb-2">{title}</h3>
    <div className="flex flex-col gap-0.5 [&>*]:rounded-md [&>:first-child]:rounded-t-[28px] [&>:last-child]:rounded-b-[28px]">{children}</div></section>);
const Row = ({ label, hint, children }: { label: string; hint?: string; children?: React.ReactNode }) => (
  <div className="bg-card px-4 py-3 min-h-[60px] flex items-center justify-between gap-4"><div className="min-w-0"><b className="block font-semibold">{label}</b>{hint && <small className="block text-variant">{hint}</small>}</div>{children && <div className="shrink-0">{children}</div>}</div>);

export function SettingsDialog({ onClose }: { onClose: () => void }) {
  const { s } = useStore(), [busy, setBusy] = useState<'' | 'in' | 'out'>(''), [, bump] = useState(0);
  useEffect(() => { if (s.seed === 'auto') refreshAccent().then((c) => c && bump((n) => n + 1)); }, [s.seed]);
  const run = async (k: 'in' | 'out') => { setBusy(k); try { await (k === 'in' ? importEvents() : exportEvents()); } finally { setBusy(''); } };
  const ic = 'size-4';
  const swatch = (selected: boolean) => `size-10 morph press grid place-items-center text-white ${selected ? 'rounded-2xl' : 'rounded-full'}`;
  return (
    <Modal label={t('settings')} onClose={onClose}>{(close) => (<>
      <div className="flex items-center gap-3 px-6 pt-5 pb-3"><h2 className="text-2xl font-extrabold flex-1">{t('settings')}</h2><IconBtn tip={t('close')} onClick={close}><X /></IconBtn></div>
      <div className="overflow-auto px-5 pb-5 space-y-5">
        <Group title={t('appearance')}>
          <Row label={t('theme')}><div className="w-[320px]"><Seg label={t('theme')} value={s.theme} onChange={(v) => setS({ theme: v })}
            options={[['system', <><Monitor className={ic} />{t('system')}</>], ['light', <><Sun className={ic} />{t('light')}</>], ['dark', <><Moon className={ic} />{t('dark')}</>]]} /></div></Row>
          <div className="bg-card px-4 py-3">
            <b className="block font-semibold">{t('accent')}</b>{s.seed === 'auto' && <small className="block text-variant">{t('autoHint')}</small>}
            <div className="flex flex-wrap gap-2.5 mt-3">
              <button aria-label={t('auto')} aria-pressed={s.seed === 'auto'} title={t('auto')} onClick={() => { setS({ seed: 'auto' }); refreshAccent().then((c) => c && setS({ seed: 'auto' })); }} style={{ background: autoAccent() }}
                className={`${swatch(s.seed === 'auto')} ring-2 ring-offset-2 ring-offset-[var(--card)] ring-ov`}>{s.seed === 'auto' ? <Check className="size-5" /> : <Sparkles className="size-5" />}</button>
              {PRESETS.map((c) => <button key={c} aria-label={c} aria-pressed={s.seed === c} onClick={() => setS({ seed: c })} style={{ background: c }} className={swatch(s.seed === c)}>{s.seed === c && <Check className="size-5" />}</button>)}
              <label title={t('custom')} className={`${swatch(false)} relative overflow-hidden cursor-pointer !text-on bg-cont ring-2 ring-ov focus-within:ring-primary`}><Pipette className="size-5 pointer-events-none" />
                <input type="color" aria-label={t('custom')} className="absolute inset-0 opacity-0 cursor-pointer" value={/^#/.test(s.seed) ? s.seed : autoAccent()} onChange={(e) => setS({ seed: e.target.value })} /></label>
            </div></div>
          <Row label={t('language')}><div className="w-[300px]"><Seg label={t('language')} value={s.lang} onChange={(v) => setS({ lang: v })} options={[['en', t('english')], ['vi', t('vietnamese')], ['system', t('system')]]} /></div></Row>
        </Group>

        <Group title={t('startup')}>
          <div className="grid grid-cols-2 gap-0.5 !bg-transparent [&>*]:rounded-md [&>:first-child]:rounded-l-[28px] [&>:last-child]:rounded-r-[28px]">
            {([['remember', 'rememberD', Save], ['maximized', 'maximizedD', Maximize2]] as const).map(([k, d, Ic]) => (
              <button key={k} aria-pressed={s.windowMode === k} onClick={() => setS({ windowMode: k })} className={`text-left p-4 flex gap-3 items-start morph press ${s.windowMode === k ? 'bg-pc text-onpc' : 'bg-card'}`}>
                <Ic className="size-5 mt-0.5 shrink-0" /><span><b className="block font-semibold">{t(k)}</b><small className="opacity-80">{t(d)}</small></span></button>))}</div>
        </Group>

        <Group title={t('calendar')}>
          <Row label={t('weekStart')}><div className="w-[170px]"><Seg label={t('weekStart')} value={s.weekStart} onChange={(v) => setS({ weekStart: v })} options={[[1, t('mon')], [0, t('sun')]]} /></div></Row>
          <Row label={t('timeFmt')}><div className="w-[170px]"><Seg label={t('timeFmt')} value={s.timeFmt} onChange={(v) => setS({ timeFmt: v })} options={[['24', '24h'], ['12', '12h']]} /></div></Row>
          <Row label={t('lunar')} hint={t('lunarD')}><Switch label={t('lunar')} on={s.lunar} onChange={(v) => setS({ lunar: v })} /></Row>
          <Row label={t('notify')} hint={t('notifyD')}><Switch label={t('notify')} on={s.notify} onChange={(v) => setS({ notify: v })} /></Row>
        </Group>

        <Group title={t('data')}>
          <Row label={t('export')} hint={t('exportD')}><Btn v="tonal" icon={<Download className={ic} />} busy={busy === 'out'} disabled={!!busy} onClick={() => run('out')}>{t('export')}</Btn></Row>
          <Row label={t('import')} hint={t('importD')}><Btn v="tonal" icon={<Upload className={ic} />} busy={busy === 'in'} disabled={!!busy} onClick={() => run('in')}>{t('import')}</Btn></Row>
        </Group>

        <section><h3 className="text-[13px] font-bold text-primary px-4 mb-2">{t('about')}</h3>
          <div className="rounded-[28px] bg-pc text-onpc p-5 relative overflow-hidden">
            <div className="flex items-center gap-4"><img src="/icon.png" alt="" width={72} height={72} className="size-[72px] shrink-0" />
              <div className="min-w-0"><h4 className="text-xl font-extrabold leading-tight">Material Calendar</h4><p className="text-sm opacity-80">{t('tagline')}</p>
                <span className="inline-block mt-1.5 px-2.5 py-0.5 rounded-full bg-primary text-onp text-xs font-bold">v{__APP_VERSION__}</span></div></div>
            <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
              {[[t('author'), 'minhtrong67'], [t('ai'), 'Claude Sonnet 5.5'], [t('license'), 'MIT'], [t('builtWith'), 'Tauri 2 · React']].map(([k, v]) => (
                <div key={k} className="rounded-2xl bg-[color-mix(in_srgb,var(--card)_65%,transparent)] px-3 py-2"><dt className="text-xs opacity-70">{k}</dt><dd className="font-bold truncate">{v}</dd></div>))}</dl>
          </div></section>
      </div></>)}</Modal>
  );
}
