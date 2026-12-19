import type { FolderDesign } from '../lib/folderDesign';
import { create } from 'zustand';
import type { GroupBy, SortKey, TagId, ViewMode } from '../lib/types';
import type { ShellApp } from '../lib/shell';
import { AUTO_SEED, DEFAULT_SEED, type WindowEffect, EFFECTS } from '../lib/theme';

export interface Layout { view?: ViewMode; sortKey?: SortKey; sortDir?: 'asc' | 'desc'; groupBy?: GroupBy }
export type ColId = 'modified' | 'created' | 'accessed' | 'type' | 'size' | 'ext' | 'attrs' | 'tags' | 'dims' | 'path';
/** every column the list can show, in the default order */
export const ALL_COLS: ColId[] = ['modified', 'created', 'accessed', 'type', 'size', 'ext', 'attrs', 'tags', 'dims', 'path'];
export interface SavedSearch { name: string; q: string; regex: boolean; kind: string; min?: string; max?: string; minU?: string; maxU?: string; after?: string; before?: string }
/** last normal window rect: w/h = inner size in logical px; x/y/pw/ph = outer position and size in physical px (used to find the right monitor) */
export interface WinState { w: number; h: number; maximized: boolean; x?: number; y?: number; pw?: number; ph?: number }

export interface Settings {
  theme: 'light' | 'dark' | 'system';
  seed: string;
  font: string;
  /** material behind the window: Mica (default), Mica Alt, Acrylic or Smoke */
  effect: WindowEffect;
  /** how drive capacity is drawn on This PC and Home */
  driveStyle: 'bar' | 'line' | 'ring' | 'gauge' | 'blocks' | 'tile';
  /** app icon set: solid / outline (Fluent) or thin outline (Lucide); colourful sidebar icons */
  colorIcons: boolean;
  /** file and folder icons: off = Fluent icons of the app, on = the icons Windows shows in Explorer */
  winIcons: boolean;
  /** open pictures and videos in the app's own viewer (off, the default: the Windows default app) */
  appViewer: boolean;
  /** the Dock: a temporary shelf for files */
  dockEnabled: boolean;
  /** default Quick access folders the user removed (ids) */
  unpinned: string[];
  /** date / time display: 'auto' (system) or a pattern such as dd/MM/yyyy; 'custom' uses dateCustom (a full pattern incl. time) */
  dateFmt: string;
  dateCustom: string;
  timeFmt: 'auto' | '12' | '24';
  showSeconds: boolean;
  /** keep every column fitted to its content automatically */
  autoFitCols: boolean;
  /** sidebar width in px (drag its right edge to resize) */
  sidebarW: number;
  /** Quick access order: "p:<place id>" / "d:<folder>" keys */
  quickOrder: string[];
  /** UI font size in px (scales the whole interface) and file-list text size in px */
  uiFont: number;
  listFont: number;
  startTab: string;
  startPath: string;
  folderSizes: boolean;
  /** context menu entries the user switched on / off (id -> visible); missing = the entry's default */
  menu: Record<string, boolean>;
  /** the user's own random-rename styles (the built-in ones live in lib/randomRename.ts) */
  /** programs the user added to the "Open with" menu */
  openApps: { id: string; name: string; exe: string }[];
  /** detected programs the user switched off in the "Open with" menu */
  appsHidden: string[];
  /** entries of installed programs (from the Windows menu) the user turned on, kept with their command so the menu needs no lookup */
  /** show File Explorer's own context menu for a single file or folder (needs a build with the native-menu feature) */
  nativeMenu: boolean;
  /** command line started by "Open in PowerShell" */
  shellApp: ShellApp;
  shellHidden: string[];
  customMenu: { id: string; label: string; program: string; args: string; scope: 'file' | 'folder' | 'any' | 'bg' }[];
  density: 'comfortable' | 'compact';
  /** the language in use; with langMode 'system' it follows the Windows display language */
  lang: 'en' | 'vi';
  langMode: 'system' | 'en' | 'vi';
  view: ViewMode;
  sortKey: SortKey;
  sortDir: 'asc' | 'desc';
  groupBy: GroupBy;
  showHidden: boolean;
  showExt: boolean;
  showChecks: boolean;
  showNav: boolean;
  showDetails: boolean;
  autoExpandTree: boolean;
  confirmDelete: boolean;
  thumbnails: boolean;
  rememberLayouts: boolean;
  restoreTabs: boolean;
  trayEnabled: boolean;
  globalShortcut: boolean;
  dualPane: boolean;
  windowMode: 'remember' | 'maximized';
  winState: WinState | null;
  cols: ColId[];
  /** order of the columns after Name (drag a column header to change it); hidden columns keep their place */
  colOrder: ColId[];
  colW: Record<ColId, number>;
  pinned: string[];
  recent: { path: string; t: number }[];
  frequent: Record<string, number>;
  tags: Record<string, TagId[]>;
  tagNames: Partial<Record<TagId, string>>;
  folderStyles: Record<string, FolderDesign>;
  searchHistory: string[];
  savedSearches: SavedSearch[];
  layouts: Record<string, Layout>;
  session: { a: { paths: string[]; active: number } | null };
}

/** the Windows display language, reduced to a language the app has */
function systemLang(): 'en' | 'vi' {
  return typeof navigator !== 'undefined' && (navigator.language || 'en').toLowerCase().startsWith('vi') ? 'vi' : 'en';
}
export const resolveLang = (mode: 'system' | 'en' | 'vi'): 'en' | 'vi' => (mode === 'system' ? systemLang() : mode);

export const DEFAULTS: Settings = {
  theme: 'system', seed: AUTO_SEED, font: 'system', effect: 'mica', driveStyle: 'bar', colorIcons: true, winIcons: false, appViewer: false, shellHidden: [], shellApp: 'auto', nativeMenu: false, dockEnabled: true, unpinned: [], dateFmt: 'auto', dateCustom: 'dd/MM/yyyy HH:mm', timeFmt: 'auto', showSeconds: false, autoFitCols: false, sidebarW: 240, quickOrder: [], uiFont: 14, listFont: 14, startTab: 'home', startPath: '', folderSizes: true, menu: {}, customMenu: [], openApps: [], appsHidden: [], density: 'comfortable',
  lang: systemLang(), langMode: 'system',
  view: 'details', sortKey: 'name', sortDir: 'asc', groupBy: 'none',
  showHidden: false, showExt: true, showChecks: false, showNav: true, showDetails: false, autoExpandTree: false,
  confirmDelete: true, thumbnails: true, rememberLayouts: true, restoreTabs: false,
  trayEnabled: false, globalShortcut: false, dualPane: false,
  windowMode: 'remember', winState: null,
  cols: ['modified', 'type', 'size'], colOrder: ALL_COLS, colW: { modified: 170, created: 170, accessed: 170, type: 160, size: 100, ext: 90, attrs: 90, tags: 130, dims: 120, path: 280 },
  pinned: [], recent: [], frequent: {}, tags: {}, tagNames: {}, folderStyles: {}, searchHistory: [], savedSearches: [], layouts: {}, session: { a: null }
};

const KEY = 'fluent-file.settings.v1';
function load(): Settings {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null') || {};
    const s = { ...DEFAULTS, ...raw } as Settings;
    s.colW = { ...DEFAULTS.colW, ...(raw.colW || {}) };
    if (!Array.isArray(s.cols)) s.cols = DEFAULTS.cols.slice();
    if (raw.uiFont === undefined && raw.fontSize) s.uiFont = ({ sm: 13, md: 14, lg: 15.5 } as Record<string, number>)[raw.fontSize as string] ?? 14;
    s.uiFont = Math.max(11, Math.min(20, Number(s.uiFont) || 14)); s.listFont = Math.max(11, Math.min(22, Number(s.listFont) || 14));
    s.menu = { ...(raw.menu || {}) };
    { const old: Record<string, WindowEffect> = { micaAlt: 'acrylicAlt', smoke: 'solid' }; if (old[s.effect as string]) s.effect = old[s.effect as string]; } // renamed / replaced effects
    if (!EFFECTS.includes(s.effect)) s.effect = 'mica';
    { const old: Record<string, string> = { arial: 'Arial', tahoma: 'Tahoma', calibri: 'Calibri', verdana: 'Verdana', georgia: 'Georgia', trebuchet: 'Trebuchet MS', bahnschrift: 'Bahnschrift' }; if (old[s.font]) s.font = old[s.font]; if (typeof s.font !== 'string' || !s.font || s.font === 'inter' || s.font === 'roboto' || s.font.length > 80) s.font = 'system'; } // fonts are installed fonts now
    if (!['bar', 'line', 'ring', 'gauge', 'blocks', 'tile'].includes(s.driveStyle)) s.driveStyle = 'bar';
    // the accent used to default to Windows blue (#0078D4); Automatic (follow Windows) is the default now
    if (!raw.seed || String(raw.seed).toLowerCase() === DEFAULT_SEED.toLowerCase()) s.seed = AUTO_SEED;
    { const all = ALL_COLS; const o = Array.isArray(s.colOrder) ? s.colOrder.filter((c: ColId, i: number, a: ColId[]) => all.includes(c) && a.indexOf(c) === i) : []; s.colOrder = [...o, ...all.filter((c) => !o.includes(c))]; }
    s.colW = { ...DEFAULTS.colW, ...(s.colW || {}) }; // widths of columns that were added later
    if (!Array.isArray(s.customMenu)) s.customMenu = [];
    if (!Array.isArray(s.openApps)) s.openApps = [];
    if (!Array.isArray(s.appsHidden)) s.appsHidden = [];
    if (!Array.isArray(s.shellHidden)) s.shellHidden = [];
    delete (s as { shellEntries?: unknown }).shellEntries; // replaced: every entry is listed unless it is hidden
    if (!['auto', 'pwsh', 'winps', 'terminal', 'cmd'].includes(s.shellApp)) s.shellApp = 'auto';
    delete (s as { randomStyles?: unknown }).randomStyles; // custom random rename styles were removed
    if (!Array.isArray(s.unpinned)) s.unpinned = [];
    if (!Array.isArray(s.quickOrder)) s.quickOrder = [];
    if (!['auto', '12', '24'].includes(s.timeFmt)) s.timeFmt = 'auto';
    // before the System option existed the stored language was an explicit choice
    if (!['system', 'en', 'vi'].includes(raw.langMode)) s.langMode = raw.lang === 'en' || raw.lang === 'vi' ? raw.lang : 'system';
    s.lang = resolveLang(s.langMode);
    s.sidebarW = Math.max(180, Math.min(420, Number(s.sidebarW) || 240));
    delete (s as { iconStyle?: string }).iconStyle; // icons are always Fluent outline now
    return s;
  } catch { return { ...DEFAULTS }; }
}

interface Store extends Settings {
  set: (patch: Partial<Settings>) => void;
  reset: () => void;
}
let timer = 0;
export const useSettings = create<Store>((set, get) => ({
  ...load(),
  set: (patch) => set(patch),
  reset: () => {
    const k = get();
    set({ ...DEFAULTS, lang: systemLang(), langMode: 'system', pinned: k.pinned, recent: k.recent, frequent: k.frequent, tags: k.tags, tagNames: k.tagNames, folderStyles: k.folderStyles, savedSearches: k.savedSearches, winState: k.winState });
  }
}));
function persist() {
  const { set: _s, reset: _r, ...data } = useSettings.getState();
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* quota */ }
}
/** write now (used when the window closes, so the last size / position is never lost) */
export function flushSettings() { window.clearTimeout(timer); persist(); }
// debounce persistence so rapid changes (column resize, window resize) do not hammer localStorage
useSettings.subscribe(() => {
  window.clearTimeout(timer);
  timer = window.setTimeout(persist, 150);
});
export const getSettings = () => useSettings.getState();
// "System" language follows the display language even while the app is open
if (typeof window !== 'undefined') window.addEventListener('languagechange', () => { const s = useSettings.getState(); if (s.langMode === 'system' && s.lang !== systemLang()) s.set({ lang: systemLang() }); });
