import { ScrollArea } from '../ui/ScrollTop';
import { useEffect, useMemo, useState } from 'react';
import { Terminal, FileText as FileIconSvg, ExternalLink, Dock, Search as SearchIcon, FolderOpen, Clock, ArrowLeftRight, AppWindow, Pin, HardDrive, Plus, Check, Columns2, Eye, EyeOff, FileText, FolderTree, Globe, ImageIcon, Info, Languages, LayoutGrid, Maximize2, Monitor, Moon, Palette, Pipette, RotateCcw, Ruler, Save, Settings as Gear, Sparkles, Sun, Trash2, Type, History, Keyboard, TextCursorInput, Rows3, Rows4, ListChecks, Check as CheckIcon, PanelRight, AppWindowMac  } from '../../lib/icons';
import { useSettings, resolveLang } from '../../store/settings';
import { useUI, toast } from '../../store/ui';
import { useT } from '../../lib/i18n';
import { fontStack, PALETTE, validHex, LIGHT_SWATCH, AUTO_SEED, DEFAULT_SEED, EFFECTS, type SwatchDef, type WindowEffect } from '../../lib/theme';
import { NumberField } from '../ui/NumberField';
import { LOGOS as ABOUT_LOGOS } from '../../lib/aboutLogos.generated';
import { MENU_DEFS, menuOn } from '../../lib/menuCatalog';
import { fmtDate, formatPattern } from '../../lib/format';

const DATE_PRESETS = ['dd/MM/yyyy', 'MM/dd/yyyy', 'yyyy-MM-dd', 'dd.MM.yyyy', 'd MMM yyyy', 'dd-MM-yyyy'];
import { useExplorer } from '../../store/explorer';
import { Modal } from '../ui/Modal';
import { Select } from '../ui/Select';
import { Segmented, SectionCard, SettingRow, Switch } from '../ui/Controls';
import { Button } from '../ui/Buttons';
import { closeModal } from '../../store/ui';
import { api } from '../../lib/api';
import { ShortcutsList } from './ShortcutsDialog';
import { appExists, appIcon, ensureIcons, refreshApps, useApps } from '../../lib/apps';
import { confirmDialog, errText } from '../../store/explorer';
import { fmtSize } from '../../lib/format';
import logo from '../../assets/logo.svg';
import { toggleDual, TAGS } from '../../lib/menus';
import { APP_VERSION } from '../../lib/constants';

type PanelId = 'appearance' | 'general' | 'files' | 'menu' | 'shortcuts' | 'about';

/** One tile of the background-effect picker: a miniature window drawn on a colourful wallpaper, so the difference is visible at a glance. */
function EffectPicker() {
  const t = useT(); const effect = useSettings((x) => x.effect); const set = useSettings((x) => x.set);
  const names: Record<WindowEffect, string> = { mica: 'Mica', acrylic: 'Acrylic', acrylicAlt: 'Acrylic Alt', solid: 'Solid' };
  return (
    <div className="rounded-md border border-outline-variant bg-surface p-3">
      <p className="mb-3 px-1 text-xs text-on-surface-variant">{t('settings.d.effect')}</p>
      <div className="grid grid-cols-2 gap-3 max-[640px]:grid-cols-1" role="radiogroup" aria-label={t('settings.effect')}>
        {EFFECTS.map((id) => {
          const on = effect === id;
          return (
            <button key={id} type="button" role="radio" aria-checked={on} onClick={() => set({ effect: id })}
              className={`group flex h-full flex-col justify-start rounded-lg border p-2 text-left transition-colors duration-100 ${on ? 'border-primary bg-primary/8 ring-1 ring-primary' : 'border-outline-variant bg-surface-container-low hover:bg-on-surface/5'}`}>
              <div className="fxp w-full flex-none" data-e={id} aria-hidden>
                <i className="fxp-blob fxp-b1" /><i className="fxp-blob fxp-b2" />
                <div className="fxp-win"><div className="fxp-bar" /><div className="fxp-body"><b className="fxp-tick" /><span><s /><s /><s /></span></div></div>
                {on && <span className="fxp-check"><Check className="size-3.5" strokeWidth={3} /></span>}
              </div>
              <div className="mt-2.5 flex items-center gap-2 px-1"><span className="font-semibold">{names[id]}</span>{id === 'mica' && <span className="rounded-full bg-primary/15 px-2 py-0.5 text-xs text-primary">{t('common.default')}</span>}</div>
              <div className="px-1 pb-1 text-xs leading-4 text-on-surface-variant">{t('settings.d.effect.' + id)}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function useFontOptions(current: string) {
  const t = useT(); const [list, setList] = useState<string[]>([]);
  useEffect(() => { let off = false; void cached('fonts', api.listFonts).then((f) => { if (!off) setList(f); }).catch(() => {}); return () => { off = true; }; }, []);
  const names = list.includes(current) || current === 'system' ? list : [current, ...list]; // a font that was uninstalled stays visible until another is picked
  return [{ value: 'system', label: t('settings.fontSystem') }, ...names.map((n) => ({ value: n, label: n }))];
}
function Appearance() {
  const t = useT(); const S = useSettings(); const fontOptions = useFontOptions(S.font);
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
        <div className="rounded-md border border-outline-variant bg-surface p-4">
          <p className="mb-3 text-xs text-on-surface-variant">{t('settings.d.color')}</p>
          <div className="grid grid-cols-2 gap-3 max-[640px]:grid-cols-1">
            <button type="button" role="radio" aria-checked={auto} title={t('settings.d.auto')} onClick={() => pick(AUTO_SEED)}
              className={`flex h-11 items-center gap-2.5 rounded-md border px-3.5 transition-colors duration-100 ${auto ? 'border-primary bg-primary/12 text-primary' : 'border-outline-variant hover:bg-on-surface/5'}`}>
              <Sparkles className="size-5" strokeWidth={1.75} /><span className="flex-1 text-left">{t('settings.auto')}</span>{auto && <Check className="size-4" strokeWidth={2.5} />}
            </button>
            <div className={`flex h-11 items-center gap-2.5 rounded-md border pr-2 pl-3 transition-colors duration-100 ${custom ? 'border-primary bg-primary/12' : 'border-outline-variant'}`}>
              <label className="relative grid size-6 flex-none cursor-pointer place-items-center rounded-full border border-on-surface/25" style={{ background: validHex(hex) ? hex : DEFAULT_SEED }} title={t('settings.custom')}>
                <Pipette className="size-3.5 text-white mix-blend-difference" strokeWidth={1.75} />
                <input type="color" className="absolute inset-0 size-full cursor-pointer opacity-0" value={validHex(hex) ? hex : DEFAULT_SEED} onChange={(e) => pick(e.target.value)} aria-label={t('settings.custom')} />
              </label>
              <span className="flex-1 text-left">{t('settings.custom')}</span>
              <input className="h-8 w-[5.75rem] rounded bg-on-surface/6 px-2 text-center font-mono text-[0.8125rem] outline-none focus:bg-on-surface/10" value={hex} maxLength={7} spellCheck={false} aria-label="HEX" onChange={(e) => { setHex(e.target.value); if (validHex(e.target.value)) S.set({ seed: e.target.value }); }} />
            </div>
          </div>
          <div className="mt-3 grid grid-cols-11 gap-2 max-[760px]:grid-cols-6" role="radiogroup" aria-label={t('settings.color')}>
            {PALETTE.map((p: SwatchDef) => {
              const on = !auto && p.hex.toLowerCase() === S.seed.toLowerCase(); const name = lang === 'vi' ? p.vi : p.en;
              return <button key={p.hex} type="button" role="radio" aria-checked={on} aria-label={t('settings.swatch', { name, hex: p.hex })} title={`${name} (${p.hex})`} onClick={() => pick(p.hex)} className={`swatch !h-9 !w-full ${on ? 'on' : ''}`} style={{ background: p.hex }}>
                {on && <Check className="size-4" strokeWidth={2.5} style={{ color: LIGHT_SWATCH.has(p.hex.toLowerCase()) ? '#222' : '#fff' }} />}</button>;
            })}
          </div>
        </div>
      </SectionCard>
      <SectionCard title={t('settings.effect')} reset={["effect"]}>
        <EffectPicker />
      </SectionCard>
      <SectionCard title={t('settings.iconStyle')} reset={["colorIcons", "winIcons"]}>
        <SettingRow icon={FileIconSvg} title={t('settings.winIcons')} desc={t('settings.d.winIcons')}>
          <Switch label={t('settings.winIcons')} checked={S.winIcons} onChange={(v) => S.set({ winIcons: v })} />
        </SettingRow>
        <SettingRow icon={Palette} title={t('settings.colorIcons')} desc={t('settings.d.colorIcons')}>
          <Switch label={t('settings.colorIcons')} checked={S.colorIcons} onChange={(v) => S.set({ colorIcons: v })} />
        </SettingRow>
      </SectionCard>
      <SectionCard title={t('settings.font')} reset={["font", "uiFont", "listFont"]}>
        <SettingRow icon={Type} title={t('settings.font')} desc={t('settings.d.font')}>
          <Select ariaLabel={t('settings.font')} value={S.font} onChange={(v) => S.set({ font: v })} width={220}
            options={fontOptions} />
        </SettingRow>
        <div className="rounded-md border border-outline-variant bg-surface px-4 py-3 text-lg" style={{ fontFamily: fontStack(S.font) }} aria-hidden>Aa Bb Cc 0123456789 · Tiếng Việt có dấu</div>
        <SettingRow icon={Ruler} title={t('settings.uiFont')} desc={t('settings.d.uiFont')}>
          <NumberField label={t('settings.uiFont')} value={S.uiFont} min={11} max={20} onChange={(v) => S.set({ uiFont: v })} />
        </SettingRow>
        <SettingRow icon={TextCursorInput} title={t('settings.listFont')} desc={t('settings.d.listFont')}>
          <NumberField label={t('settings.listFont')} value={S.listFont} min={11} max={22} onChange={(v) => S.set({ listFont: v })} />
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
  const row = (icon: typeof Eye, key: string, k: 'showHidden' | 'showExt' | 'showChecks' | 'confirmDelete' | 'showNav' | 'showDetails' | 'autoExpandTree' | 'thumbnails' | 'rememberLayouts' | 'folderSizes' | 'appViewer' | 'dockEnabled') => (
    <SettingRow icon={icon} title={t('settings.' + key)} desc={t('settings.d.' + key)}><Switch label={t('settings.' + key)} checked={S[k]} onChange={(v) => S.set({ [k]: v })} /></SettingRow>
  );
  return (
    <>
      <SectionCard title={t('settings.files')} reset={["view", "showHidden", "showExt", "showChecks", "thumbnails", "folderSizes", "rememberLayouts", "appViewer", "dockEnabled"]}>
        <SettingRow icon={LayoutGrid} title={t('settings.defaultView')} desc={t('settings.d.view')}>
          <Select ariaLabel={t('settings.defaultView')} value={S.view} onChange={(v) => S.set({ view: v })} width={190} options={[{ value: 'details', label: t('view.details') }, { value: 'large', label: t('view.large') }, { value: 'grid', label: t('view.medium') }, { value: 'small', label: t('view.small') }]} />
        </SettingRow>
        {row(EyeOff, 'showHidden', 'showHidden')}{row(FileText, 'showExt', 'showExt')}{row(ListChecks, 'showChecks', 'showChecks')}
        {row(ImageIcon, 'thumbnails', 'thumbnails')}{row(HardDrive, 'folderSizes', 'folderSizes')}{row(Rows3, 'rememberLayouts', 'rememberLayouts')}{row(ImageIcon, 'appViewer', 'appViewer')}{row(Dock, 'dockEnabled', 'dockEnabled')}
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

/** Windows opens folders and drives with Fluent File instead of Explorer (per user, no admin rights); can be undone here at any time */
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

function OpenWithApps() {
  const t = useT(); const S = useSettings(); const known = useApps((a) => a.known).filter((a) => a.role === 'editor' || a.role === 'file-editor');
  useApps((a) => a.icons); useApps((a) => a.exists);
  const pick = async () => {
    const p = await api.pickExe().catch(() => null); if (!p) return;
    S.set({ openApps: [...S.openApps, { id: 'a' + Date.now().toString(36), name: (p.split(/[\\/]/).pop() ?? '').replace(/\.[^.]+$/, ''), exe: p }] }); void refreshApps();
  };
  const icon = (p: string) => { const u = appIcon(p); return u ? <img src={u} alt="" draggable={false} className="size-5 flex-none object-contain" /> : <AppWindow className="size-5 flex-none" strokeWidth={1.6} />; };
  return (
    <SectionCard title={t('menu.apps')} reset={['openApps', 'appsHidden']}>
      <p className="text-xs text-on-surface-variant">{t('menu.apps.hint')}</p>
      {known.length === 0 && S.openApps.length === 0 && <div className="rounded-md border border-outline-variant bg-surface px-4 py-3 text-on-surface-variant">{t('menu.apps.none')}</div>}
      {known.map((a) => (
        <label key={a.id} className="flex items-center gap-3 rounded-md border border-outline-variant bg-surface px-4 py-2.5">
          {icon(a.exe)}
          <span className="min-w-0 flex-1 truncate">{a.name}</span>
          <Switch label={a.name} checked={!S.appsHidden.includes(a.id)} onChange={(v) => S.set({ appsHidden: v ? S.appsHidden.filter((x) => x !== a.id) : [...S.appsHidden, a.id] })} />
        </label>
      ))}
      {S.openApps.map((a) => {
        const gone = !appExists(a.exe);
        return (
          <div key={a.id} className="flex items-center gap-3 rounded-md border border-outline-variant bg-surface px-4 py-2.5">
            {icon(a.exe)}
            <input className="field !h-8 min-w-0 flex-1" aria-label={t('menu.label')} value={a.name} onChange={(e) => S.set({ openApps: S.openApps.map((x) => (x.id === a.id ? { ...x, name: e.target.value } : x)) })} />
            {gone && <span className="flex-none text-xs text-on-surface-variant">{t('menu.apps.gone')}</span>}
            <button type="button" className="ibtn sm ripple" aria-label={t('cmd.delete')} onClick={() => S.set({ openApps: S.openApps.filter((x) => x.id !== a.id) })}><Trash2 strokeWidth={1.75} /></button>
          </div>
        );
      })}
      <div className="flex justify-end"><Button tone="tonal" small icon={Plus} label={t('menu.addProgram')} onClick={() => void pick()} /></div>
    </SectionCard>
  );
}

/** Entries that installed programs added to the Windows right-click menu. Turning one on shows it in this app's menu too. */
function ShellEntries() {
  const t = useT(); const S = useSettings(); useApps((a) => a.icons);
  const [list, setList] = useState<Awaited<ReturnType<typeof api.shellVerbs>> | null>(null);
  useEffect(() => {
    let off = false;
    void cached('verbs', api.shellVerbs).then(async (l) => { await ensureIcons(l.map((v) => v.exe)); if (!off) setList(l); }).catch(() => { if (!off) setList([]); });
    return () => { off = true; };
  }, []);
  const toggle = (v: NonNullable<typeof list>[number], on: boolean) => { S.set({ shellEntries: on ? [...S.shellEntries, v] : S.shellEntries.filter((e) => e.id !== v.id) }); void refreshApps(); };
  const groups = [['file', t('menu.file')], ['folder', t('menu.folder')], ['bg', t('menu.bg')]] as const;
  return (
    <SectionCard title={t('menu.shell')} reset={['shellEntries']}>
      <p className="text-xs text-on-surface-variant">{t('menu.shell.hint')}</p>
      {list === null && <div className="skeleton h-12 rounded-md" />}
      {list && list.length === 0 && <div className="rounded-md border border-outline-variant bg-surface px-4 py-3 text-on-surface-variant">{t('menu.shell.none')}</div>}
      {list && groups.map(([g, title]) => { const items = list.filter((v) => v.scope === g); return items.length === 0 ? null : (
        <div key={g} className="space-y-1.5"><div className="px-1 pt-1 text-xs font-semibold text-on-surface-variant">{title}</div>
          {items.map((v) => { const u = appIcon(v.exe); return (
            <label key={v.id} className="flex items-center gap-3 rounded-md border border-outline-variant bg-surface px-4 py-2.5">
              {u ? <img src={u} alt="" draggable={false} className="size-5 flex-none object-contain" /> : <AppWindow className="size-5 flex-none" strokeWidth={1.6} />}
              <span className="min-w-0 flex-1 truncate">{v.label}</span>
              <Switch label={v.label} checked={S.shellEntries.some((e) => e.id === v.id)} onChange={(on) => toggle(v, on)} />
            </label>); })}
        </div>); })}
    </SectionCard>
  );
}

/** which command line "Open in PowerShell" starts: only the ones installed on this PC are offered */
function ShellChoice() {
  const t = useT(); const S = useSettings();
  const [shells, setShells] = useState<{ id: string; label: string }[]>([]);
  useEffect(() => { let off = false; void cached('shells', api.detectShells).then((l) => { if (!off) setShells(l); }).catch(() => {}); return () => { off = true; }; }, []);
  const [nativeOk, setNativeOk] = useState<boolean | null>(null);
  useEffect(() => { void api.nativeMenuAvailable().then(setNativeOk); }, []);
  const cur = S.shellApp === 'auto' || shells.length === 0 || shells.some((x) => x.id === S.shellApp) ? S.shellApp : 'auto'; // a command line that is gone shows as Automatic
  return (
    <SectionCard title={t('settings.shell')} reset={['shellApp', 'nativeMenu']}>
      <SettingRow icon={Terminal} title={t('settings.shell')} desc={t('settings.d.shell')}>
        <Select ariaLabel={t('settings.shell')} value={cur} width={260} onChange={(v) => S.set({ shellApp: v as typeof S.shellApp })}
          options={[{ value: 'auto', label: t('shell.auto') }, ...shells.map((x) => ({ value: x.id, label: x.label }))]} />
      </SettingRow>
      <SettingRow icon={AppWindow} title={t('settings.nativeMenu')} desc={nativeOk === false ? t('settings.d.nativeMenuOff') : t('settings.d.nativeMenu')}>
        <Switch label={t('settings.nativeMenu')} checked={S.nativeMenu && nativeOk !== false} onChange={(v) => { if (nativeOk) S.set({ nativeMenu: v }); }} />
      </SettingRow>
    </SectionCard>
  );
}

function MenuPrefs() {
  const t = useT(); const S = useSettings(); useApps((a) => a.icons);
  const addCmd = async () => {
    const p = await api.pickExe().catch(() => null); if (!p) return;
    S.set({ customMenu: [...S.customMenu, { id: 'c' + Date.now().toString(36), label: (p.split(/[\\/]/).pop() ?? '').replace(/\.[^.]+$/, ''), program: p, args: '{path}', scope: 'any' }] }); void refreshApps();
  };
  const patch = (id: string, d: Partial<(typeof S.customMenu)[number]>) => S.set({ customMenu: S.customMenu.map((c) => (c.id === id ? { ...c, ...d } : c)) });
  const groups = [['file', t('menu.file')], ['folder', t('menu.folder')], ['bg', t('menu.bg')]] as const;
  return (
    <>
      <ShellChoice />
      {groups.map(([g, title]) => (
        <SectionCard key={g} title={title} reset={['menu']}>
          <div className="grid gap-1 sm:grid-cols-2">
            {MENU_DEFS.filter((d) => d.group === g).map((d) => (
              <label key={d.id} className="flex items-center justify-between gap-3 rounded-md border border-outline-variant bg-surface px-4 py-2.5">
                <span className="truncate">{t(d.key)}</span>
                <Switch label={t(d.key)} checked={menuOn(d.id)} onChange={(v) => S.set({ menu: { ...S.menu, [d.id]: v } })} />
              </label>
            ))}
          </div>
        </SectionCard>
      ))}
      <ShellEntries />
      <OpenWithApps />
      <SectionCard title={t('menu.custom')} reset={['customMenu']}>
        {S.customMenu.length === 0 && <div className="rounded-md border border-outline-variant bg-surface px-4 py-3 text-on-surface-variant">{t('menu.none')}</div>}
        {S.customMenu.map((c) => { const u = appIcon(c.program); return (
          <div key={c.id} className="rounded-md border border-outline-variant bg-surface px-4 py-2.5">
            <div className="flex items-center gap-3">
              {u ? <img src={u} alt="" draggable={false} className="size-5 flex-none object-contain" /> : <AppWindow className="size-5 flex-none" strokeWidth={1.6} />}
              <input className="field !h-8 min-w-0 flex-1" aria-label={t('menu.label')} value={c.label} onChange={(e) => patch(c.id, { label: e.target.value })} />
              <Select ariaLabel="scope" value={c.scope} onChange={(v) => patch(c.id, { scope: v as typeof c.scope })} width={170} options={(['any', 'file', 'folder', 'bg'] as const).map((v) => ({ value: v, label: t('menu.scope.' + v) }))} />
              <button type="button" className="ibtn sm ripple" aria-label={t('cmd.delete')} onClick={() => S.set({ customMenu: S.customMenu.filter((x) => x.id !== c.id) })}><Trash2 strokeWidth={1.75} /></button>
            </div>
            <details className="mt-1.5 text-xs text-on-surface-variant"><summary className="cursor-pointer select-none">{t('menu.advanced')}</summary>
              <div className="mt-2 space-y-1.5"><div className="truncate">{c.program}</div><input className="field !h-8 w-full font-mono" spellCheck={false} aria-label={t('menu.args')} value={c.args} onChange={(e) => patch(c.id, { args: e.target.value })} /><div>{t('menu.hint')}</div></div>
            </details>
          </div>); })}
        <div className="flex justify-end gap-2">
          <Button tone="tonal" small icon={RotateCcw} label={t('menu.reset')} onClick={() => S.set({ menu: {}, customMenu: [], shellEntries: [] })} />
          <Button tone="tonal" small icon={Plus} label={t('menu.addProgram')} onClick={() => void addCmd()} />
        </div>
      </SectionCard>
    </>
  );
}

const GITHUB = 'https://github.com/minhtrong67';
/** a small brand logo from the bundled Simple Icons paths (GitHub follows the text colour) */
function Logo({ id, size = 18 }: { id: string; size?: number }) {
  const l = ABOUT_LOGOS[id]; if (!l) return null;
  return <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden className="flex-none"><path d={l[2]} fill={id === 'siGithub' ? 'currentColor' : '#' + l[1]} /></svg>;
}
function About() {
  const t = useT();
  const open = (url: string) => void api.openItem(url).catch(() => {});
  const row = (label: string, node: React.ReactNode) => <div className="flex min-h-[3.25rem] items-center justify-between gap-6 px-4 py-2"><dt className="text-on-surface-variant">{label}</dt><dd className="flex min-w-0 flex-wrap items-center justify-end gap-2 text-right">{node}</dd></div>;
  const chip = 'inline-flex items-center gap-2 rounded-full border border-outline-variant bg-surface-container-low px-3 py-1';
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-5">
        <img src={logo} alt="" width={72} height={72} draggable={false} className="size-[72px] flex-none" />
        <div className="min-w-0">
          <h3 className="text-2xl leading-8 font-semibold">Fluent File</h3>
          <p className="text-on-surface-variant">{t('about.desc')}</p>
          <div className="mt-2 flex flex-wrap gap-2 text-xs"><span className="rounded-full bg-primary/15 px-2.5 py-0.5 text-primary">v{APP_VERSION}</span><span className="rounded-full bg-[#2EA043]/15 px-2.5 py-0.5 text-[#2EA043]">{t('about.openSource')}</span></div>
        </div>
      </div>
      <dl className="card divide-y divide-outline-variant overflow-hidden">
        {row(t('about.author'), <button type="button" onClick={() => open(GITHUB)} className={`${chip} transition-colors duration-100 hover:bg-on-surface/8`}><Logo id="siGithub" /><span>minhtrong67</span><ExternalLink className="size-3.5 text-on-surface-variant" /></button>)}
        {row(t('about.aiTitle'), <span className={chip}><Logo id="siClaude" /><span>Claude Sonnet 5.5</span></span>)}
        {row(t('about.platform'), <span>Windows 10 / 11</span>)}
      </dl>
    </div>
  );
}

/** slow lookups (installed fonts, command lines, Windows menu entries) run once per session, not every time a panel opens */
const lookups = new Map<string, Promise<unknown>>();
function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  let p = lookups.get(key) as Promise<T> | undefined;
  if (!p) { p = load().catch((e) => { lookups.delete(key); throw e; }); lookups.set(key, p); }
  return p;
}

/* Settings search: every option with its panel. The text comes from the same strings the panels use, so it follows the language. */
const SEARCH_KEYS: [PanelId, string[]][] = [
  ['appearance', ['settings.theme', 'settings.color', 'settings.effect', 'settings.font', 'settings.uiFont', 'settings.listFont', 'settings.density', 'settings.colorIcons', 'settings.winIcons']],
  ['general', ['settings.language', 'settings.windowOnStart', 'settings.restoreTabs', 'settings.startTab', 'settings.tray', 'settings.shortcut', 'settings.background', 'settings.quick', 'settings.quickRestore']],
  ['files', ['settings.appViewer', 'settings.dockEnabled', 'settings.autoExpandTree', 'settings.autoFitCols', 'settings.clearCacheBtn', 'settings.dateFmt', 'settings.timeFmt', 'settings.seconds', 'settings.defaultView', 'settings.dual', 'settings.folderSizes', 'settings.rememberLayouts', 'settings.showChecks', 'settings.showDetails', 'settings.showExt', 'settings.showHidden', 'settings.showNav', 'settings.tags', 'settings.thumbnails', 'settings.columns', 'settings.layout']],
  ['menu', ['menu.apps', 'menu.shell', 'menu.native', 'menu.custom']]
];
const plain = (x: string) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').toLowerCase();
interface Hit { panel: PanelId; title: string; desc: string }
function useHits(q: string): Hit[] {
  const t = useT();
  return useMemo(() => {
    const n = plain(q.trim()); if (!n) return [];
    const all: Hit[] = [];
    for (const [panel, keys] of SEARCH_KEYS) for (const k of keys) { const title = t(k); const dk = k.replace(/^(settings|menu)\./, '$1.d.'); const d = t(dk); all.push({ panel, title, desc: d === dk ? '' : d }); }
    for (const d of MENU_DEFS) all.push({ panel: 'menu', title: t(d.key), desc: t('menu.' + d.group) });
    return all.filter((h) => plain(h.title + ' ' + h.desc).includes(n));
  }, [q, t]);
}

export function SettingsDialog() {
  const t = useT(); const open = useUI((s) => !!s.modals.settings); const panel = useUI((s) => s.settingsPanel) as PanelId;
  const setPanel = (p: PanelId) => useUI.setState({ settingsPanel: p });
  const [q, setQ] = useState(''); const hits = useHits(q);
  const jump = (h: Hit) => { setQ(''); setPanel(h.panel); window.setTimeout(() => { const el = Array.from(document.querySelectorAll<HTMLElement>('[data-title]')).find((e) => e.dataset.title === h.title); if (el) { el.scrollIntoView({ block: 'center' }); el.classList.add('row-flash'); window.setTimeout(() => el.classList.remove('row-flash'), 1400); } }, 120); };
  const items: { id: PanelId; icon: typeof Gear; label: string; sub: string }[] = [
    { id: 'appearance', icon: Palette, label: t('settings.appearance'), sub: t('settings.sub.appearance') },
    { id: 'general', icon: TextCursorInput, label: t('settings.general'), sub: t('settings.sub.general') },
    { id: 'files', icon: FolderTree, label: t('settings.files'), sub: t('settings.sub.files') },
    { id: 'menu', icon: Rows4, label: t('settings.menu'), sub: t('settings.sub.menu') },
    { id: 'shortcuts', icon: Keyboard, label: t('kb.title'), sub: t('kb.desc') },
    { id: 'about', icon: Info, label: t('settings.about'), sub: t('settings.sub.about') }
  ];
  const cur = items.find((i) => i.id === panel) || items[0];
  return (
    <Modal open={open} onClose={() => closeModal('settings')} bare width={920} tall labelledBy="settings-title">
      <div className="flex h-full max-sm:flex-col">
        <nav className="flex w-60 flex-none flex-col gap-0.5 border-r border-outline-variant bg-surface-container-low p-2 max-sm:w-auto max-sm:flex-row max-sm:overflow-x-auto max-sm:border-r-0 max-sm:border-b" aria-label={t('settings.title')}>
          <div className="mb-2 flex items-center gap-3 px-3 py-3 max-sm:hidden"><Gear className="size-5 text-primary" strokeWidth={1.75} /><span id="settings-title" className="text-base font-semibold">{t('settings.title')}</span></div>
          {items.map((i) => (
            <button key={i.id} type="button" onClick={() => setPanel(i.id)} aria-current={panel === i.id} className={`relative flex h-10 items-center gap-3 rounded-md px-3 text-left transition-colors duration-100 max-sm:flex-none ${panel === i.id ? 'bg-on-surface/6' : 'hover:bg-on-surface/5'}`}>
              {panel === i.id && <span aria-hidden className="absolute top-1/2 left-0 h-4 w-[3px] -translate-y-1/2 rounded-full bg-primary" />}
              <i.icon className={`size-[1.125rem] ${panel === i.id ? 'text-primary' : ''}`} strokeWidth={1.6} />{i.label}
            </button>
          ))}
        </nav>
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <header className="flex flex-none items-center gap-3 px-6 pt-5 pb-3">
            <div className="min-w-0 flex-1"><h2 className="truncate text-xl font-semibold">{cur.label}</h2><p className="truncate text-on-surface-variant">{cur.sub}</p></div>
            <label className="relative w-60 flex-none max-md:hidden"><SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-on-surface-variant" /><input type="text" className="field !h-9 w-full !pl-9" placeholder={t('settings.search')} aria-label={t('settings.search')} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape' && q) { e.stopPropagation(); setQ(''); } }} /></label>
            <Button tone="filled" icon={CheckIcon} label={t('common.done')} onClick={() => closeModal('settings')} data-autofocus />
          </header>
          <ScrollArea key={panel} root="flex-1" btn="bottom-3 left-1/2 -ml-[1.125rem]" className="anim-slide !overflow-x-hidden px-5 pt-1 pb-6">
            {q.trim() ? (
              <div className="space-y-1.5">{hits.length === 0 ? <p className="px-2 py-6 text-center text-on-surface-variant">{t('settings.noResults')}</p> : hits.map((h, i) => (
                <button key={i} type="button" onClick={() => jump(h)} className="flex w-full items-center justify-between gap-4 rounded-md border border-outline-variant bg-surface px-4 py-3 text-left transition-colors duration-100 hover:bg-on-surface/5"><span className="min-w-0"><span className="block truncate">{h.title}</span>{h.desc && <span className="block truncate text-xs text-on-surface-variant">{h.desc}</span>}</span><span className="flex-none rounded-full bg-primary/12 px-2.5 py-0.5 text-xs text-primary">{items.find((x) => x.id === h.panel)?.label}</span></button>))}</div>
            ) : <>{panel === 'appearance' && <Appearance />}{panel === 'general' && <General />}{panel === 'files' && <Files />}{panel === 'menu' && <MenuPrefs />}{panel === 'shortcuts' && <ShortcutsList />}{panel === 'about' && <About />}</>}
          </ScrollArea>
        </div>
      </div>
    </Modal>
  );
}
