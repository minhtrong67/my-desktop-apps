import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  Check, ExternalLink, FolderOpen, Info, Keyboard, Monitor, Moon, Palette, PanelLeftClose, PanelLeftOpen, RotateCcw, Save, Settings as Cog, Sliders, Sparkles, Sun, Scale, UserRound,
  type LucideIcon,
} from 'lucide-react'
import { settingsStore, THEME_COLORS, type FontSizeId, type Settings } from '../lib/settings'
import { effectiveSeed } from '../lib/theme'
import { accentStore } from '../lib/accent'
import { useT } from '../lib/i18n'
import { cn } from '../lib/cn'
import { isTauri, openFolder, pickFolder } from '../lib/tauri'
import { uiStore } from '../lib/ui'
import { toast } from './ui/Toast'
import { Button } from './ui/Button'
import { ColorField, inputCls, Segmented, Switch } from './ui/Controls'
import { Dialog } from './ui/Dialog'
import { ScrollTop } from './ui/ScrollTop'
import { Tooltip } from './ui/Tooltip'
import { ClaudeMark } from './ui/ClaudeMark'
import type { K } from '../lib/dict'

const AUTHOR = 'minhtrong67'
const AI_NAME = 'Claude Sonnet 5.5'
const VERSION = __APP_VERSION__

export type SettingsTab = 'appearance' | 'general' | 'save' | 'about'
const TABS: { id: SettingsTab; icon: LucideIcon; label: 'tabAppearance' | 'tabGeneral' | 'tabSave' | 'tabAbout' }[] = [
  { id: 'appearance', icon: Palette, label: 'tabAppearance' }, { id: 'general', icon: Sliders, label: 'tabGeneral' },
  { id: 'save', icon: Save, label: 'tabSave' }, { id: 'about', icon: Info, label: 'tabAbout' },
]

interface Props { open: boolean; tab: SettingsTab; onTab: (t: SettingsTab) => void; onClose: () => void; s: Settings; downloads: string; onReset: () => void; onShortcuts: () => void }

/** A titled group of settings rows separated by hairlines. */
function Group({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section>
      {title && <h3 className="mb-1.5 px-3 text-[0.78rem] font-semibold tracking-wide text-primary">{title}</h3>}
      <div className="divide-y divide-outline-variant/50 rounded-[24px] bg-surface-container px-4">{children}</div>
    </section>
  )
}

/** One setting: label (+ optional hint) with its control below. */
function Row({ label, hint, children }: { label?: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2.5 py-3.5">
      {label && <div><div className="text-[0.875rem] font-medium">{label}</div>{hint && <div className="mt-0.5 text-[0.75rem] text-on-surface-variant">{hint}</div>}</div>}
      {children}
    </div>
  )
}

/** Smoothly collapses its children (no layout jump). */
function Collapse({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <div className={cn('grid transition-[grid-template-rows,opacity] duration-300 ease-[var(--ease-emphasized)]', open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0')} aria-hidden={!open} inert={!open}>
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  )
}

export function SettingsDialog({ open, tab, onTab, onClose, s, downloads, onReset, onShortcuts }: Props) {
  const t = useT()
  const set = settingsStore.set
  const body = useRef<HTMLDivElement>(null)
  const accent = accentStore.use().hex
  const navOpen = uiStore.use().nav
  const [pathTxt, setPathTxt] = useState(s.saveDir)
  useEffect(() => setPathTxt(s.saveDir), [s.saveDir])
  useEffect(() => { body.current?.scrollTo({ top: 0 }) }, [tab])

  const commitPath = () => {
    const v = pathTxt.trim().replace(/^"(.*)"$/, '$1')
    if (v !== s.saveDir) set({ saveDir: v })
  }
  const chooseDir = async () => {
    if (!isTauri()) { toast.info(t('desktopOnly')); return }
    try { const d = await pickFolder(); if (d) set({ saveDir: d }) } catch { toast.error(t('saveFail')) }
  }
  const openDir = async () => {
    if (!isTauri()) { toast.info(t('desktopOnly')); return }
    try { await openFolder(s.saveDir || downloads) } catch { toast.error(t('saveFail')) }
  }
  const current = effectiveSeed(s, accent)
  const custom = !THEME_COLORS.some((c) => c.hex.toLowerCase() === s.seed.toLowerCase())

  const appearance = (
    <>
      <Group>
        <Row label={t('sTheme')}>
          <Segmented value={s.theme} onChange={(v) => set({ theme: v })} options={[{ value: 'system', label: t('system'), icon: Monitor }, { value: 'light', label: t('light'), icon: Sun }, { value: 'dark', label: t('dark'), icon: Moon }]} />
        </Row>
      </Group>
      <Group title={t('sColor')}>
        <div className="py-1.5">
          <Switch checked={s.autoColor} onChange={(v) => set({ autoColor: v })} label={t('autoColor')} hint={t('autoColorHint')} />
        </div>
        <Collapse open={s.autoColor}>
          <div className="flex items-center gap-3 py-3.5">
            <span className="h-9 w-9 shrink-0 rounded-full border border-outline-variant" style={{ background: current }} />
            <div className="min-w-0"><div className="text-[0.75rem] text-on-surface-variant">{t('currentColor')}</div><div className="font-mono text-[0.85rem]">{current.toUpperCase()}</div></div>
          </div>
        </Collapse>
        <Collapse open={!s.autoColor}>
          <div className="flex flex-col gap-4 py-3.5">
            <div className="grid grid-cols-6 gap-2 sm:grid-cols-9">
              {THEME_COLORS.map((c) => {
                const on = c.hex.toLowerCase() === s.seed.toLowerCase()
                return (
                  <Tooltip key={c.id} label={t(('c_' + c.id) as K)} side="top" className="flex justify-center">
                    <button type="button" aria-label={t(('c_' + c.id) as K)} aria-pressed={on} onClick={() => set({ seed: c.hex })}
                      className={cn('relative flex h-10 w-10 items-center justify-center transition-[border-radius,transform] duration-300 ease-[var(--ease-spring)] hover:scale-110', on ? 'rounded-2xl' : 'rounded-full')} style={{ background: c.hex }}>
                      {on && <Check size={19} strokeWidth={3} className="anim-pop text-white drop-shadow" />}
                    </button>
                  </Tooltip>
                )
              })}
            </div>
            <div className="flex items-center gap-3 rounded-2xl bg-surface-container-high p-3">
              <div className="flex-1"><ColorField label={t('customColor')} value={s.seed} onChange={(v) => set({ seed: v })} /></div>
              {custom && <Sparkles size={18} className="text-primary" />}
            </div>
          </div>
        </Collapse>
        <Row label={t('sVariant')}>
          <Segmented value={s.variant} onChange={(v) => set({ variant: v })} options={[{ value: 'tonal', label: t('vTonal') }, { value: 'vibrant', label: t('vVibrant') }]} />
        </Row>
        <Row label={t('sContrast')}>
          <Segmented value={s.contrast} onChange={(v) => set({ contrast: v })} options={[{ value: 0, label: t('cStd') }, { value: 0.5, label: t('cMed') }, { value: 1, label: t('cHigh') }]} />
        </Row>
      </Group>
      <Group>
        <div className="py-1.5"><Switch checked={s.glass} onChange={(v) => set({ glass: v })} label={t('glass')} hint={t('glassHint')} /></div>
      </Group>
    </>
  )

  const general = (
    <>
      <Group>
        <Row label={t('sLangT')}>
          <Segmented value={s.lang} onChange={(v) => set({ lang: v })} options={[{ value: 'auto', label: t('system') }, { value: 'en', label: t('langEn') }, { value: 'vi', label: t('langVi') }]} />
        </Row>
      </Group>
      <Group title={t('sTextSize')}>
        <Row>
          <Segmented<FontSizeId> value={s.fontSize} onChange={(v) => set({ fontSize: v })} options={[{ value: 'sm', label: t('fsSm') }, { value: 'md', label: t('fsMd') }, { value: 'lg', label: t('fsLg') }]} />
        </Row>
        <div className="py-1.5"><Switch checked={s.sysFont} onChange={(v) => set({ sysFont: v })} label={t('sysFont')} hint={t('sysFontHint')} /></div>
      </Group>
      <Group title={t('sWin')}>
        <Row hint={t(s.winMode === 'remember' ? 'winRememberD' : 'winMaxD')}>
          <Segmented value={s.winMode} onChange={(v) => set({ winMode: v })} options={[{ value: 'remember', label: t('winRemember') }, { value: 'maximized', label: t('winMax') }]} />
        </Row>
      </Group>
      <Group title={t('sOther')}>
        <div className="py-1.5"><Switch checked={s.reduceMotion} onChange={(v) => set({ reduceMotion: v })} label={t('reduceMotion')} hint={t('reduceMotionHint')} /></div>
        <div className="py-2"><Button variant="text" size="sm" icon={Keyboard} onClick={onShortcuts} className="-ml-2">{t('shortcuts')}</Button></div>
      </Group>
    </>
  )

  const save = (
    <>
      <Group title={t('sSave')}>
        <Row label={t('savePath')} hint={s.saveDir ? t('saveCustomHint') : t('saveDefaultHint')}>
          <div className="flex gap-2">
            <input className={inputCls} value={pathTxt} spellCheck={false} placeholder={downloads || t('saveDefault')} aria-label={t('savePath')}
              onChange={(e) => setPathTxt(e.target.value)} onBlur={commitPath} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); commitPath() } }} />
            <Button variant="filled" icon={FolderOpen} onClick={chooseDir} className="!px-4">{t('browse')}</Button>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="tonal" size="sm" icon={ExternalLink} onClick={openDir}>{t('openFolder')}</Button>
            {s.saveDir && <Button variant="text" size="sm" icon={RotateCcw} onClick={() => set({ saveDir: '' })}>{t('resetFolder')}</Button>}
          </div>
        </Row>
        <div className="py-1.5"><Switch checked={s.askSave} onChange={(v) => set({ askSave: v })} label={t('askSave')} /></div>
      </Group>
      <Group title={t('sCapture')}>
        <div className="py-1.5"><Switch checked={s.hotkey} onChange={(v) => set({ hotkey: v })} label={t('hotkey')} hint={t('hotkeyHint')} /></div>
        <Row label={t('delay')}>
          <Segmented value={s.captureDelay} onChange={(v) => set({ captureDelay: v })} options={[{ value: 0, label: t('noDelay') }, { value: 3, label: '3s' }, { value: 5, label: '5s' }]} />
        </Row>
      </Group>
    </>
  )

  const about = (
    <>
      <div className="flex flex-col items-center gap-1.5 pb-2 pt-3 text-center">
        <img src="./icon.svg" alt="" width={88} height={88} className="h-[88px] w-[88px]" />
        <h3 className="mt-2 text-[1.5rem] font-semibold tracking-tight">Material Screenshot</h3>
        <p className="text-[0.85rem] text-on-surface-variant">{t('tagline')}</p>
        <span className="mt-1 rounded-full bg-secondary-container px-3 py-1 text-[0.75rem] font-semibold text-on-secondary-container">{t('version')} {VERSION}</span>
      </div>
      <Group>
        <div className="flex items-center gap-3.5 py-3.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary-container"><UserRound size={19} /></span>
          <div className="min-w-0"><div className="text-[0.75rem] text-on-surface-variant">{t('author')}</div><div className="truncate text-[0.9rem] font-medium">{AUTHOR}</div></div>
        </div>
        <div className="flex items-center gap-3.5 py-3.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full" style={{ background: 'color-mix(in srgb, #D97757 18%, transparent)' }}><ClaudeMark size={24} /></span>
          <div className="min-w-0"><div className="text-[0.75rem] text-on-surface-variant">{t('builtWith')}</div><div className="truncate text-[0.9rem] font-medium">{AI_NAME}</div></div>
        </div>
        <div className="flex items-center gap-3.5 py-3.5">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-container text-on-primary-container"><Scale size={19} /></span>
          <div className="min-w-0"><div className="text-[0.75rem] text-on-surface-variant">{t('license')}</div><div className="truncate text-[0.9rem] font-medium">MIT</div></div>
        </div>
      </Group>
    </>
  )

  const content: Record<SettingsTab, ReactNode> = { appearance, general, save, about }
  const actions = tab === 'about'
    ? [{ label: t('close'), icon: Check, variant: 'filled' as const, onClick: onClose }]
    : [{ label: t('resetAll'), icon: RotateCcw, variant: 'dangerTonal' as const, onClick: onReset }, { label: t('done'), icon: Check, variant: 'filled' as const, onClick: onClose }]

  return (
    <Dialog open={open} onClose={onClose} title={t('settings')} icon={Cog} size="lg" tall bare closeLabel={t('close')} actions={actions}>
      <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
        <nav role="tablist" aria-orientation="vertical" aria-label={t('settings')}
          className={cn('flex shrink-0 gap-1 overflow-x-auto px-4 pb-3 sm:flex-col sm:overflow-hidden sm:pb-4 sm:pl-4 sm:pr-2 sm:transition-[width] sm:duration-[350ms] sm:ease-[var(--ease-spatial)]', navOpen ? 'sm:w-56' : 'sm:w-[76px]')}>
          <Tooltip label={t(navOpen ? 'collapseNav' : 'expandNav')} side="right" className="hidden sm:flex">
            <button type="button" aria-label={t(navOpen ? 'collapseNav' : 'expandNav')} aria-expanded={navOpen} onClick={() => uiStore.set({ nav: !navOpen })}
              className="sl press mb-1 flex h-12 w-12 items-center justify-center rounded-xl text-on-surface-variant">
              {navOpen ? <PanelLeftClose size={20} /> : <PanelLeftOpen size={20} />}
            </button>
          </Tooltip>
          {TABS.map(({ id, icon: I, label }) => {
            const on = tab === id
            const btn = (
              <button type="button" role="tab" aria-selected={on} aria-label={t(label)} onClick={() => onTab(id)}
                className={cn('sl press flex h-12 shrink-0 items-center gap-3 rounded-xl text-[0.875rem] font-medium', navOpen ? 'px-4 sm:w-full' : 'px-4 sm:w-12 sm:justify-center sm:px-0',
                  on ? 'bg-secondary-container text-on-secondary-container' : 'text-on-surface-variant')}>
                <I size={20} className="shrink-0" /><span className={cn('truncate', !navOpen && 'sm:hidden')}>{t(label)}</span>
              </button>
            )
            return navOpen ? <div key={id} className="contents">{btn}</div> : <Tooltip key={id} label={t(label)} side="right" className="flex">{btn}</Tooltip>
          })}
        </nav>
        <div className="relative flex min-h-0 flex-1 flex-col">
          <div ref={body} role="tabpanel" className="min-h-0 flex-1 overflow-y-auto px-4 pb-4 sm:pl-2 sm:pr-6">
            <div key={tab} className="anim-left flex flex-col gap-4">{content[tab]}</div>
          </div>
          <ScrollTop target={body} label={t('scrollTop')} />
        </div>
      </div>
    </Dialog>
  )
}
