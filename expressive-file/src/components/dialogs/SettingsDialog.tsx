import { ScrollArea } from '../ui/ScrollTop';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { FolderOpen, Clock, ArrowLeftRight, AppWindow, Pin, HardDrive, Check, Columns2, Eye, EyeOff, FileText, FolderTree, Globe, ImageIcon, Info, Languages, LayoutGrid, Maximize2, Monitor, Moon, Palette, Pipette, RotateCcw, Ruler, Save, Settings as Gear, Sparkles, Sun, Trash2, Type, History, Keyboard, TextCursorInput, Rows3, Rows4, ListChecks, Check as CheckIcon, PanelRight, AppWindowMac, Command, DockBottom, ExternalLink, Search, X } from '../../lib/icons';
import { BRANDS } from '../../lib/brandLogos.generated';
import { useSettings, resolveLang } from '../../store/settings';
import { useUI, toast, openModal } from '../../store/ui';
import { useT } from '../../lib/i18n';
import { MATERIAL_FONTS, PALETTE, VARIANTS, validHex, LIGHT_SWATCH, AUTO_SEED, DEFAULT_SEED, type SwatchDef } from '../../lib/theme';
import { Slider } from '../ui/Slider';
import { MenuPrefs } from './MenuSettings';
import { ShortcutList } from './ShortcutsDialog';
import { fmtDate, formatPattern } from '../../lib/format';

const DATE_PRESETS = ['dd/MM/yyyy', 'MM/dd/yyyy', 'yyyy-MM-dd', 'dd.MM.yyyy', 'd MMM yyyy', 'dd-MM-yyyy'];
import { useExplorer } from '../../store/explorer';
import { Modal } from '../ui/Modal';
import { Select } from '../ui/Select';
import { Segmented, SectionCard, SettingRow, Switch } from '../ui/Controls';
import { Button } from '../ui/Buttons';
import { closeModal } from '../../store/ui';
import { api } from '../../lib/api';
import { confirmDialog, errText } from '../../store/explorer';
import { fmtSize } from '../../lib/format';
import logo from '../../assets/logo.svg';
import { toggleDual, TAGS } from '../../lib/menus';
import { APP_VERSION } from '../../lib/constants';

type PanelId = 'appearance' | 'general' | 'files' | 'menu' | 'shortcuts' | 'about';

function Appearance() {
  const t = useT(); const S = useSettings();
  const auto = S.seed === AUTO_SEED;
  const [hex, setHex] = useState(auto ? DEFAULT_SEED : S.seed);
  const pick = (h: string) => { setHex(h); S.set({ seed: h }); };
  const lang = S.lang;
  const custom = !auto && !PALETTE.some((p) => p.hex.toLowerCase() === S.seed.toLowerCase());
  return (
    <>
      <SectionCard title={t('settings.theme')} reset={["theme"]}>
        <SettingRow icon={Sun} title={t('settings.theme')} desc={t('settings.d.theme')}>
          <Segmented ariaLabel={t('settings.theme')} value={S.theme} onChange={(v) => S.set({ theme: v })} options={[{ value: 'light', label: t('settings.light'), icon: Sun }, { value: 'dark', label: t('settings.dark'), icon: Moon }, { value: 'system', label: t('settings.system'), icon: Monitor }]} />
        </SettingRow>
      </SectionCard>
      <SectionCard title={t('settings.color')} reset={["seed"]}>
        <div className="rounded-2xl bg-surface p-4">
          <p className="mb-3 text-xs text-on-surface-variant">{t('settings.d.color')}</p>
          <div className="grid grid-cols-2 gap-3 max-[640px]:grid-cols-1">
            <button type="button" role="radio" aria-checked={auto} title={t('settings.d.auto')} onClick={() => pick(AUTO_SEED)}
              className={`flex h-12 items-center gap-2.5 rounded-full px-4 transition-colors duration-150 ${auto ? 'bg-secondary-container text-on-secondary-container' : 'bg-surface-container-highest hover:bg-on-surface/8'}`}>
              <Sparkles className="size-5" strokeWidth={1.75} /><span className="flex-1 text-left">{t('settings.auto')}</span>{auto && <Check className="size-4" strokeWidth={2.5} />}
            </button>
            <div className={`flex h-12 items-center gap-2.5 rounded-full pr-2.5 pl-3.5 transition-colors duration-150 ${custom ? 'bg-secondary-container text-on-secondary-container' : 'bg-surface-container-highest'}`}>
              <label className="relative grid size-6 flex-none cursor-pointer place-items-center rounded-full border border-on-surface/25" style={{ background: validHex(hex) ? hex : DEFAULT_SEED }} title={t('settings.custom')}>
                <Pipette className="size-3.5 text-white mix-blend-difference" strokeWidth={1.75} />
                <input type="color" className="absolute inset-0 size-full cursor-pointer opacity-0" value={validHex(hex) ? hex : DEFAULT_SEED} onChange={(e) => pick(e.target.value)} aria-label={t('settings.custom')} />
              </label>
              <span className="flex-1 text-left">{t('settings.custom')}</span>
              <input className="h-8 w-[5.75rem] rounded-full bg-on-surface/8 px-2 text-center font-mono text-[0.8125rem] outline-none focus:bg-on-surface/10" value={hex} maxLength={7} spellCheck={false} aria-label="HEX" onChange={(e) => { setHex(e.target.value); if (validHex(e.target.value)) S.set({ seed: e.target.value }); }} />
            </div>
          </div>
          <div className="mt-4 grid grid-cols-8 gap-2 max-[760px]:grid-cols-4" role="radiogroup" aria-label={t('settings.color')}>
            {PALETTE.map((p: SwatchDef) => {
              const on = !auto && p.hex.toLowerCase() === S.seed.toLowerCase(); const name = lang === 'vi' ? p.vi : p.en;
              return <button key={p.hex} type="button" role="radio" aria-checked={on} aria-label={t('settings.swatch', { name, hex: p.hex })} title={`${name} (${p.hex})`} onClick={() => pick(p.hex)} className={`swatch !h-10 !w-full !rounded-2xl ${on ? 'on' : ''}`} style={{ background: p.hex }}>
                {on && <Check className="size-4" strokeWidth={2.5} style={{ color: LIGHT_SWATCH.has(p.hex.toLowerCase()) ? '#222' : '#fff' }} />}</button>;
            })}
          </div>
        </div>
      </SectionCard>
      <SectionCard title={t('settings.variant')} reset={["variant"]}>
        <SettingRow icon={Palette} title={t('settings.variant')} desc={t('settings.d.variant')}>
          <Select ariaLabel={t('settings.variant')} value={S.variant} onChange={(v) => S.set({ variant: v })} width={220} options={VARIANTS.map((v) => ({ value: v, label: t('variant.' + v) }))} />
        </SettingRow>
      </SectionCard>
      <SectionCard title={t('settings.effect')} reset={["effect"]}>
        <SettingRow icon={Sparkles} title={t('settings.glass')} desc={t('settings.d.glass')}>
          <Switch label={t('settings.glass')} checked={S.effect === 'frosted'} onChange={(v) => S.set({ effect: v ? 'frosted' : 'solid' })} />
        </SettingRow>
      </SectionCard>
      <SectionCard title={t('settings.icons')} reset={["colorIcons"]}>
        <SettingRow icon={Palette} title={t('settings.colorIcons')} desc={t('settings.d.colorIcons')}>
          <Switch label={t('settings.colorIcons')} checked={S.colorIcons} onChange={(v) => S.set({ colorIcons: v })} />
        </SettingRow>
      </SectionCard>
      <SectionCard title={t('settings.font')} reset={["font", "systemFont", "uiFont", "listFont"]}>
        <SettingRow icon={Languages} title={t('settings.systemFont')} desc={t('settings.d.systemFont')}>
          <Switch label={t('settings.systemFont')} checked={S.systemFont} onChange={(v) => S.set({ systemFont: v })} />
        </SettingRow>
        <SettingRow icon={Type} title={t('settings.font')} desc={S.systemFont ? t('settings.d.fontOff') : t('settings.d.font')}>
          <Select ariaLabel={t('settings.font')} value={S.font} onChange={(v) => S.set({ font: v })} width={220} disabled={S.systemFont}
            options={MATERIAL_FONTS.map((f, i) => ({ value: f.id, label: i === 0 ? f.label + ' (M3E)' : f.label, style: { fontFamily: f.stack } }))} />
        </SettingRow>
        <SettingRow icon={Ruler} title={t('settings.uiFont')} desc={t('settings.d.uiFont')}>
          <Slider label={t('settings.uiFont')} value={S.uiFont} min={11} max={20} step={0.5} format={(v) => v + ' px'} onChange={(v) => S.set({ uiFont: v })} />
        </SettingRow>
        <SettingRow icon={TextCursorInput} title={t('settings.listFont')} desc={t('settings.d.listFont')}>
          <Slider label={t('settings.listFont')} value={S.listFont} min={11} max={22} step={0.5} format={(v) => v + ' px'} onChange={(v) => S.set({ listFont: v })} />
        </SettingRow>
        <SettingRow icon={Rows3} title={t('settings.density')} desc={t('settings.d.density')}>
          <Segmented ariaLabel={t('settings.density')} value={S.density} onChange={(v) => S.set({ density: v })} options={[{ value: 'comfortable', label: t('settings.comfortable'), icon: Rows3 }, { value: 'compact', label: t('settings.compact'), icon: Rows4 }]} />
        </SettingRow>
      </SectionCard>
    </>
  );
}

function General() {
  const t = useT(); const S = useSettings();
  // an MSIX / Store install writes to a private registry, so "default file manager" cannot work there: the option is hidden
  const [packaged, setPackaged] = useState(true);
  useEffect(() => { void api.isPackaged().then(setPackaged); }, []);
  return (
    <>
      <SectionCard title={t('settings.language')} reset={["langMode", "lang"]}>
        <SettingRow icon={Languages} title={t('settings.language')} desc={t('settings.d.language')} stack>
          <Segmented ariaLabel={t('settings.language')} value={S.langMode} onChange={(v) => S.set({ langMode: v, lang: resolveLang(v) })} options={[{ value: 'system', label: t('settings.langSystem'), icon: Monitor }, { value: 'en', label: t('settings.langEn'), icon: Globe }, { value: 'vi', label: t('settings.langVi'), icon: Globe }]} />
        </SettingRow>
      </SectionCard>
      <SectionCard title={t('settings.quick')} reset={["unpinned", "quickOrder"]}>
        <SettingRow icon={Pin} title={t('settings.quick')} desc={t('settings.d.quick')}>
          <Button tone="tonal" small icon={RotateCcw} label={t('settings.quickRestore')} disabled={S.unpinned.length === 0 && S.quickOrder.length === 0} onClick={() => S.set({ unpinned: [], quickOrder: [] })} />
        </SettingRow>
      </SectionCard>
      <SectionCard title={t('kb.title')}>
        <SettingRow icon={Command} title={t('kb.title')} desc={t('kb.desc')}><Button tone="tonal" small icon={Command} label={t('kb.view')} onClick={() => openModal('shortcuts')} /></SettingRow>
      </SectionCard>
      {!packaged && (
        <SectionCard title={t('fm.title')}>
          <DefaultFmRow />
        </SectionCard>
      )}
      <SectionCard title={t('settings.startTab')} reset={["startTab", "startPath"]}>
        <StartTab />
      </SectionCard>
      <SectionCard title={t('settings.windowOnStart')} reset={["windowMode"]}>
        <SettingRow icon={AppWindow} title={t('settings.windowOnStart')} desc={t('settings.d.windowStart')} stack>
          <div className="grid gap-2 sm:grid-cols-2" role="radiogroup">
            {([['remember', Save, t('settings.winRemember'), t('settings.d.winRemember')], ['maximized', Maximize2, t('settings.winMax'), t('settings.d.winMax')]] as const).map(([v, I, title, desc]) => (
              <button key={v} type="button" role="radio" aria-checked={S.windowMode === v} onClick={() => S.set({ windowMode: v })}
                className={`flex items-start gap-3 rounded-md border p-3 text-left transition-colors duration-100 hover:bg-on-surface/5 ${S.windowMode === v ? 'border-primary bg-primary/10' : 'border-outline-variant bg-surface-container-low'}`}>
                <I className="mt-0.5 size-5 flex-none" strokeWidth={1.6} /><span><span className="block">{title}</span><span className="block text-xs opacity-80">{desc}</span></span>
              </button>
            ))}
          </div>
        </SettingRow>
      </SectionCard>
      <SectionCard title={t('settings.background')} reset={["globalShortcut", "restoreTabs", "trayEnabled"]}>
        <SettingRow icon={AppWindowMac} title={t('settings.tray')} desc={t('settings.d.tray')}><Switch label={t('settings.tray')} checked={S.trayEnabled} onChange={(v) => S.set({ trayEnabled: v })} /></SettingRow>
        <SettingRow icon={Keyboard} title={t('settings.shortcut')} desc={t('settings.d.shortcut')}><Switch label={t('settings.shortcut')} checked={S.globalShortcut} onChange={(v) => S.set({ globalShortcut: v })} /></SettingRow>
        <SettingRow icon={History} title={t('settings.restoreTabs')} desc={t('settings.d.restoreTabs')}><Switch label={t('settings.restoreTabs')} checked={S.restoreTabs} onChange={(v) => S.set({ restoreTabs: v })} /></SettingRow>
      </SectionCard>
    </>
  );
}

function Files() {
  const t = useT(); const S = useSettings();
  const clear = async () => { try { toast(t('msg.cacheCleared', { size: fmtSize(await api.clearThumbCache(), true) }), 'success'); } catch (e) { toast(errText(e), 'error'); } };
  const reset = async () => {
    const ok = await confirmDialog({ title: t('settings.resetBtn'), message: t('settings.resetConfirm'), confirmLabel: t('settings.resetBtn'), confirmIcon: RotateCcw, tone: 'warning', icon: RotateCcw });
    if (ok) { S.reset(); toast(t('msg.resetDone'), 'success'); }
  };
  const row = (icon: typeof Eye, key: string, k: 'showHidden' | 'showExt' | 'showChecks' | 'confirmDelete' | 'showNav' | 'showDetails' | 'autoExpandTree' | 'thumbnails' | 'rememberLayouts' | 'folderSizes') => (
    <SettingRow icon={icon} title={t('settings.' + key)} desc={t('settings.d.' + key)}><Switch label={t('settings.' + key)} checked={S[k]} onChange={(v) => S.set({ [k]: v })} /></SettingRow>
  );
  return (
    <>
      <SectionCard title={t('settings.extras')} reset={["mediaViewer", "dockEnabled"]}>
        <SettingRow icon={ImageIcon} title={t('settings.viewer')} desc={t('settings.d.viewer')}>
          <Switch label={t('settings.viewer')} checked={S.mediaViewer} onChange={(v) => S.set({ mediaViewer: v })} />
        </SettingRow>
        <SettingRow icon={DockBottom} title={t('settings.dock')} desc={t('settings.d.dock')}>
          <Switch label={t('settings.dock')} checked={S.dockEnabled} onChange={(v) => S.set({ dockEnabled: v })} />
        </SettingRow>
      </SectionCard>
      <SectionCard title={t('settings.files')} reset={["view", "showHidden", "showExt", "showChecks", "thumbnails", "folderSizes", "rememberLayouts"]}>
        <SettingRow icon={LayoutGrid} title={t('settings.defaultView')} desc={t('settings.d.view')}>
          <Select ariaLabel={t('settings.defaultView')} value={S.view} onChange={(v) => S.set({ view: v })} width={190} options={[{ value: 'details', label: t('view.details') }, { value: 'large', label: t('view.large') }, { value: 'grid', label: t('view.medium') }, { value: 'small', label: t('view.small') }]} />
        </SettingRow>
        {row(EyeOff, 'showHidden', 'showHidden')}{row(FileText, 'showExt', 'showExt')}{row(ListChecks, 'showChecks', 'showChecks')}
        {row(ImageIcon, 'thumbnails', 'thumbnails')}{row(HardDrive, 'folderSizes', 'folderSizes')}{row(Rows3, 'rememberLayouts', 'rememberLayouts')}
        <SettingRow icon={ImageIcon} title={t('settings.clearCache')} desc={t('settings.d.clearCache')}><Button tone="tonal" small icon={Trash2} label={t('settings.clearCacheBtn')} onClick={() => void clear()} /></SettingRow>
      </SectionCard>
      <SectionCard title={t('settings.datetime')} reset={["dateFmt", "dateCustom", "timeFmt", "showSeconds"]}>
        <SettingRow icon={Clock} title={t('settings.dateFmt')} desc={`${t('settings.d.dateFmt')} ${fmtDate(Date.now(), S.lang)}`} stack={S.dateFmt === 'custom'}>
          <Select ariaLabel={t('settings.dateFmt')} value={S.dateFmt} onChange={(v) => S.set({ dateFmt: v })} width={250}
            options={[{ value: 'auto', label: t('date.auto') }, ...DATE_PRESETS.map((p) => ({ value: p, label: p + '  ·  ' + formatPattern(Date.now(), p, S.lang) })), { value: 'custom', label: t('date.custom') }]} />
          {S.dateFmt === 'custom' && (
            <div className="flex w-full flex-col gap-1.5">
              <input className="field font-mono" value={S.dateCustom} spellCheck={false} aria-label={t('date.custom')} placeholder="dd/MM/yyyy HH:mm" onChange={(e) => S.set({ dateCustom: e.target.value })} />
              <p className="text-xs text-on-surface-variant">{t('date.hint')}</p>
            </div>
          )}
        </SettingRow>
        {S.dateFmt !== 'custom' && (<>
          <SettingRow icon={Clock} title={t('settings.timeFmt')} desc={t('settings.d.timeFmt')}>
            <Segmented ariaLabel={t('settings.timeFmt')} value={S.timeFmt} onChange={(v) => S.set({ timeFmt: v })} options={[{ value: 'auto', label: t('time.auto') }, { value: '12', label: t('time.12') }, { value: '24', label: t('time.24') }]} />
          </SettingRow>
          <SettingRow icon={Clock} title={t('settings.seconds')} desc={t('settings.d.seconds')}>
            <Switch label={t('settings.seconds')} checked={S.showSeconds} onChange={(v) => S.set({ showSeconds: v })} />
          </SettingRow>
        </>)}
      </SectionCard>
      <SectionCard title={t('settings.columns')} reset={["autoFitCols"]}>
        <SettingRow icon={ArrowLeftRight} title={t('settings.autoFitCols')} desc={t('settings.d.autoFitCols')}>
          <Switch label={t('settings.autoFitCols')} checked={S.autoFitCols} onChange={(v) => S.set({ autoFitCols: v })} />
        </SettingRow>
      </SectionCard>
      <SectionCard title={t('settings.layout')} reset={["showDetails", "showNav", "autoExpandTree", "sidebarW"]}>
        {row(PanelRight, 'showDetails', 'showDetails')}{row(FolderTree, 'showNav', 'showNav')}{row(FolderTree, 'autoExpandTree', 'autoExpandTree')}
        <SettingRow icon={Columns2} title={t('settings.dual')} desc={t('settings.d.dual')}><Switch label={t('settings.dual')} checked={S.dualPane} onChange={() => void toggleDual()} /></SettingRow>
      </SectionCard>
      <SectionCard title={t('settings.tags')} reset={["tagNames"]}>
        <div className="grid gap-2 px-4 py-3 sm:grid-cols-2">
          {TAGS.map((tg) => (
            <label key={tg.id} className="input-box !h-9 !w-auto gap-3 !px-3">
              <i className="tag-dot !size-4 flex-none" style={{ background: tg.color }} />
              <input className="h-full min-w-0 flex-1 bg-transparent outline-none" maxLength={24} placeholder={t(tg.key)} aria-label={t(tg.key)} value={S.tagNames[tg.id] || ''} onChange={(e) => S.set({ tagNames: { ...S.tagNames, [tg.id]: e.target.value } })} />
            </label>))}
        </div>
      </SectionCard>
      <SectionCard title={t('settings.maintenance')}>
        <SettingRow icon={RotateCcw} title={t('settings.resetBtn')} desc={t('settings.d.reset')}><Button tone="danger" small icon={RotateCcw} label={t('settings.resetBtn')} onClick={() => void reset()} /></SettingRow>
      </SectionCard>
    </>
  );
}

/** Windows opens folders and drives with Expressive File instead of Explorer (per user, no admin rights); can be undone here at any time */
function DefaultFmRow() {
  const t = useT(); const [on, setOn] = useState<boolean | null>(null); const [busy, setBusy] = useState(false);
  useEffect(() => { void api.defaultFmStatus().then(setOn).catch(() => setOn(false)); }, []);
  const apply = async (enable: boolean) => {
    if (enable) {
      const ok = await confirmDialog({ title: t('fm.setTitle'), message: t('fm.setAsk'), confirmLabel: t('fm.set'), tone: 'info', icon: FolderOpen, confirmIcon: Check });
      if (!ok) return;
    }
    setBusy(true);
    try { await api.defaultFmSet(enable); setOn(await api.defaultFmStatus()); toast(t(enable ? 'fm.isSet' : 'fm.isRestored'), 'success'); }
    catch (e) { toast(errText(e), 'error'); } finally { setBusy(false); }
  };
  return (
    <SettingRow icon={FolderOpen} title={t('fm.title')} desc={on ? t('fm.on') : t('fm.off')}>
      <div className="flex flex-wrap items-center gap-2">
        <Button tone="filled" small icon={Check} label={t('fm.set')} disabled={busy || on === null || on} onClick={() => void apply(true)} />
        <Button tone="tonal" small icon={RotateCcw} label={t('fm.restore')} disabled={busy || on === null || !on} onClick={() => void apply(false)} />
      </div>
    </SettingRow>
  );
}

const START_TABS = ['home', 'desktop', 'documents', 'downloads', 'pictures', 'music', 'videos', 'thispc'] as const;
function StartTab() {
  const t = useT(); const S = useSettings();
  const cur = useExplorer((e) => e.panes[e.activePane].path);
  return (
    <SettingRow icon={AppWindow} title={t('settings.startTab')} desc={t('settings.d.startTab')} stack={S.startTab === 'custom'}>
      <div className="flex flex-wrap items-center gap-2">
        <Select ariaLabel={t('settings.startTab')} value={S.startTab} onChange={(v) => S.set({ startTab: v })} width={220}
          options={[...START_TABS.map((v) => ({ value: v, label: t('place.' + v) })), { value: 'custom', label: t('start.custom') }]} />
        {S.startTab === 'custom' && <>
          <input className="field !w-72" value={S.startPath} placeholder={t('start.path')} spellCheck={false} aria-label={t('start.path')} onChange={(e) => S.set({ startPath: e.target.value })} />
          <Button tone="tonal" small label={t('start.useCurrent')} disabled={!cur || cur === '@home'} onClick={() => cur && S.set({ startPath: cur })} />
        </>}
      </div>
    </SettingRow>
  );
}

const GITHUB = 'https://github.com/minhtrong67';
/** brand logo from Simple Icons; near-black brands follow the text colour so they stay visible in dark mode */
function Brand({ name, size = 24 }: { name: string; size?: number }) {
  const b = BRANDS[name]; const c = b[1].toLowerCase(); const dark = c === '#000000' || c === '#181717' || c === '#191919';
  return <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden fill={dark ? 'currentColor' : b[1]} className="flex-none"><path d={b[0]} /></svg>;
}
function About() {
  const t = useT();
  const open = (url: string) => { void api.openItem(url).catch(() => {}); };
  const chip = 'rounded-full bg-on-primary-container/12 px-3 py-1 text-xs font-medium';
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-5 rounded-[28px] bg-primary-container p-6 text-on-primary-container">
        <img src={logo} alt="" width={88} height={88} draggable={false} className="size-[88px] flex-none" />
        <div className="min-w-0 flex-1">
          <h3 className="text-3xl leading-9 font-medium">Expressive File</h3>
          <p className="mt-1 text-sm opacity-80">{t('about.desc')}</p>
          <div className="mt-3 flex flex-wrap gap-2"><span className={chip}>{t('about.version')} {APP_VERSION}</span><span className={chip}>{t('about.openSource')}</span><span className={chip}>Windows 10 / 11</span></div>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <section className="rounded-3xl bg-surface p-5">
          <h4 className="mb-3 text-xs font-medium tracking-wide text-primary">{t('about.author')}</h4>
          <div className="flex items-center gap-3">
            <span className="grid size-12 flex-none place-items-center rounded-full bg-secondary-container text-on-secondary-container"><Brand name="github" size={26} /></span>
            <div className="min-w-0 flex-1"><div className="truncate text-base font-medium">minhtrong67</div><div className="text-xs text-on-surface-variant">{t('about.authorRole')}</div></div>
          </div>
          <button type="button" onClick={() => open(GITHUB)} className="btn btn-sm btn-filled mt-4 w-full"><Brand name="github" size={18} />minhtrong67<ExternalLink /></button>
        </section>
        <section className="rounded-3xl bg-surface p-5">
          <h4 className="mb-3 text-xs font-medium tracking-wide text-primary">{t('about.aiTitle')}</h4>
          <div className="flex items-center gap-3">
            <span className="grid size-12 flex-none place-items-center rounded-2xl bg-secondary-container"><Brand name="claude" size={28} /></span>
            <div className="min-w-0 flex-1"><div className="truncate text-base font-medium">Claude Sonnet 5.5</div><div className="flex items-center gap-1.5 text-xs text-on-surface-variant"><Brand name="anthropic" size={13} />Anthropic</div></div>
          </div>
          <p className="mt-4 text-xs leading-5 text-on-surface-variant">{t('about.aiNote')}</p>
        </section>
      </div>
    </div>
  );
}

const norm = (x: string) => x.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd');

export function SettingsDialog() {
  const t = useT(); const open = useUI((s) => !!s.modals.settings); const panel = useUI((s) => s.settingsPanel) as PanelId; const vi = useSettings((s) => s.lang) === 'vi';
  const setPanel = (p: PanelId) => useUI.setState({ settingsPanel: p });
  const [q, setQ] = useState(''); const [none, setNone] = useState(false); const box = useRef<HTMLDivElement>(null);
  const items: { id: PanelId; icon: typeof Gear; label: string; sub: string }[] = [
    { id: 'appearance', icon: Palette, label: t('settings.appearance'), sub: t('settings.sub.appearance') },
    { id: 'general', icon: TextCursorInput, label: t('settings.general'), sub: t('settings.sub.general') },
    { id: 'files', icon: FolderTree, label: t('settings.files'), sub: t('settings.sub.files') },
    { id: 'menu', icon: Rows4, label: t('settings.menu'), sub: t('settings.sub.menu') },
    { id: 'shortcuts', icon: Keyboard, label: t('settings.shortcuts'), sub: t('settings.sub.shortcuts') },
    { id: 'about', icon: Info, label: t('settings.about'), sub: t('settings.sub.about') }
  ];
  const cur = items.find((i) => i.id === panel) || items[0];
  const query = q.trim();
  const render = (id: PanelId) => (id === 'appearance' ? <Appearance /> : id === 'general' ? <General /> : id === 'files' ? <Files /> : id === 'menu' ? <MenuPrefs /> : id === 'shortcuts' ? <ShortcutList vi={vi} cols={false} /> : <About />);
  useEffect(() => { if (!open) setQ(''); }, [open]);

  // Search: every page is shown at once and the rows (and cards) that do not match are hidden, so a search finds a setting wherever it lives.
  useLayoutEffect(() => {
    const el = box.current; if (!el || !query) { setNone(false); return; }
    const needle = norm(query); let raf = 0;
    const apply = () => {
      for (const r of el.querySelectorAll<HTMLElement>('[data-setting]')) r.hidden = false;
      const secs = [...el.querySelectorAll<HTMLElement>('[data-sec]')];
      for (const sec of secs) {
        const title = norm(sec.querySelector('h3')?.textContent ?? ''); const all = title.includes(needle);
        let hit = 0; for (const r of sec.querySelectorAll<HTMLElement>('[data-setting]')) { const ok = all || norm(r.textContent ?? '').includes(needle); r.hidden = !ok; if (ok) hit++; }
        sec.hidden = hit === 0 && !all;
      }
      for (const r of el.querySelectorAll<HTMLElement>('[data-setting]')) if (!r.closest('[data-sec]')) r.hidden = !norm(r.textContent ?? '').includes(needle);
      let any = false;
      for (const pn of el.querySelectorAll<HTMLElement>('[data-panel]')) { const vis = !!pn.querySelector('[data-sec]:not([hidden]), [data-setting]:not([hidden])'); pn.hidden = !vis; any ||= vis; }
      setNone(!any);
    };
    apply();
    const mo = new MutationObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(apply); });
    mo.observe(el, { childList: true, subtree: true });
    return () => { mo.disconnect(); cancelAnimationFrame(raf); };
  }, [query, vi]);

  return (
    <Modal open={open} onClose={() => closeModal('settings')} bare width={920} tall labelledBy="settings-title">
      <div className="flex h-full max-sm:flex-col">
        <nav className="flex w-60 flex-none flex-col gap-0.5 border-r border-outline-variant bg-surface-container-low p-2 max-sm:w-auto max-sm:flex-row max-sm:overflow-x-auto max-sm:border-r-0 max-sm:border-b" aria-label={t('settings.title')}>
          <div className="mb-2 flex items-center gap-3 px-3 py-3 max-sm:hidden"><Gear className="size-6 text-primary" /><span id="settings-title" className="text-xl font-medium">{t('settings.title')}</span></div>
          {items.map((i) => (
            <button key={i.id} type="button" onClick={() => { setQ(''); setPanel(i.id); }} aria-current={!query && panel === i.id} className={`relative flex h-12 items-center gap-3 rounded-full px-4 text-left transition-[background-color,border-radius] duration-200 max-sm:flex-none ${!query && panel === i.id ? 'bg-secondary-container font-medium text-on-secondary-container' : 'hover:bg-on-surface/8'}`}>
              <i.icon solid={!query && panel === i.id} className="size-6" />{i.label}
            </button>
          ))}
        </nav>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <header className="flex flex-none items-center gap-3 px-6 pt-5 pb-3">
            <div className="min-w-0 flex-1"><h2 className="truncate text-xl font-semibold">{query ? t('settings.results') : cur.label}</h2><p className="truncate text-on-surface-variant">{query ? `“${query}”` : cur.sub}</p></div>
            <label className="input-box !w-56 !rounded-full max-md:!w-40"><Search className="size-5 flex-none text-on-surface-variant" />
              <input className="h-full min-w-0 flex-1 bg-transparent px-2 outline-none" value={q} placeholder={t('settings.search')} aria-label={t('settings.search')} spellCheck={false}
                onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape' && q) { e.stopPropagation(); e.preventDefault(); setQ(''); } }} />
              {q && <button type="button" aria-label={t('common.clear')} className="ibtn sm ripple" onClick={() => setQ('')}><X /></button>}
            </label>
            <Button tone="filled" icon={CheckIcon} label={t('common.done')} onClick={() => closeModal('settings')} data-autofocus />
          </header>
          <ScrollArea key={query ? 'search' : panel} root="flex-1" btn="bottom-3 left-1/2 -ml-[1.125rem]" className="!overflow-x-hidden px-5 pt-1 pb-6">
            {query ? (
              <div ref={box} className="min-w-0">
                {items.filter((i) => i.id !== 'about').map((i) => (<section key={i.id} data-panel><h3 className="mt-2 mb-3 flex items-center gap-2 px-1 text-lg font-medium"><i.icon className="size-5 text-primary" />{i.label}</h3>{render(i.id)}</section>))}
                {none && <div className="grid place-items-center gap-2 py-16 text-on-surface-variant"><Search className="size-10 opacity-50" />{t('settings.noResults')}</div>}
              </div>
            ) : (
              <div key={panel} className="anim-slide min-w-0">{render(panel)}</div>
            )}
          </ScrollArea>
        </div>
      </div>
    </Modal>
  );
}
