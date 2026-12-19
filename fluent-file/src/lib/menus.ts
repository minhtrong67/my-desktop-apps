import { shellLabel } from './shell';
import { addToDock } from '../store/dock';
import { useShellVerbs } from '../store/shellVerbs';
import {
  AppWindow, ArrowDownUp, CheckSquare, ClipboardCopy, ClipboardPaste, Columns2, Copy, Eye, FileArchive, FilePlus, Filter, FolderInput, FolderOpen,
  FolderPlus, FolderSearch, Image as ImageIcon, Info, LayoutGrid, List, Pencil, Pin, PinOff, Plus, RefreshCw, Scissors, SquareArrowOutUpRight,
  Tag, Terminal, Trash2, Undo2, Code2, ListChecks, FolderOutput, Home, Monitor, History, XCircle, Dock as DockIcon, MoreHorizontal } from './icons';
import { dialog, toast, showMenu, type MenuItem } from '../store/ui';
import { fmtSize } from './format';
import { Palette as PaletteIcon, Settings, HardDrive, Wrench, Shuffle, ChevronUp, ChevronDown } from './icons';
import type { Drive, Entry, Kind, PaneId, TagId } from './types';
import { ALL_COLS, getSettings } from '../store/settings';
import { t } from './i18n';
import { api } from './api';
import { baseName, extOf, HOME, isVirtual, parentOf, RECYCLE, samePath, stripExt } from './paths';
import { layoutOf } from './view';
import { isArchive, isPreviewable, openKind } from './fileTypes';
import { openModal } from '../store/ui';
import { appExists, appIcon, EXPLORER, knownApp, loadHandlers, NOTEPAD, POWERSHELL, useApps } from './apps';
import { useExplorer, randomRename, activeTab, selectedEntries, selectAll, invertSelection, clearSelection, setLayout, setKind, copyToClipboard, copyPaths, copyText, pasteClipboard, deleteSelection, renameSelection, undoLast, newItem, newTab, navigate, jumpHistory, refresh, openNewWindow, openSelection, openWith, revealItem, showProperties, showDriveProperties, isPinned, unpinQuick, togglePin, toggleTag, clearTags, setWallpaper, extractArchive, compressSelection, copyToOtherPane, extractArchives, restoreSelection, purgeSelection, emptyRecycle, previewEntry, ensureSecondPane } from '../store/explorer';
import { pk } from './paths';
import { menuOn, runCustomEntry } from './menuCatalog';
import { BUILTIN_STYLES } from './randomRename';
import { moveQuick, quickItems } from './quick';

const ex = () => useExplorer.getState();
export const tagLabel = (id: TagId) => getSettings().tagNames[id]?.trim() || t(TAGS.find((x) => x.id === id)!.key);
export const TAGS: { id: TagId; color: string; key: string }[] = [
  { id: 'star', color: '#FFB900', key: 'tag.star' }, { id: 'red', color: '#D13438', key: 'tag.red' }, { id: 'orange', color: '#F7630C', key: 'tag.orange' },
  { id: 'green', color: '#107C10', key: 'tag.green' }, { id: 'blue', color: '#0078D4', key: 'tag.blue' }, { id: 'purple', color: '#8764B8', key: 'tag.purple' }
];
const flag = (k: 'showNav' | 'showDetails' | 'showChecks' | 'showExt' | 'showHidden', v: boolean) => getSettings().set({ [k]: v });
const layout = (id: PaneId) => layoutOf(getSettings(), ex().panes[id].path);
const tabTitle = (p: string | null) => (p === HOME ? t('place.home') : p === RECYCLE ? t('place.recycle') : p === null || p === '' ? t('place.thispc') : baseName(p));

export function newMenuItems(id: PaneId): MenuItem[] {
  return [
    { label: t('new.folder'), icon: FolderPlus, kbd: 'Ctrl+Shift+N', run: () => newItem(id, 'folder') },
    { label: t('new.text'), icon: FilePlus, run: () => newItem(id, 'text') },
    { sep: true },
    { label: t('new.markdown'), icon: FilePlus, run: () => newItem(id, 'markdown') },
    { label: t('new.json'), icon: FilePlus, run: () => newItem(id, 'json') },
    { label: t('new.html'), icon: FilePlus, run: () => newItem(id, 'html') },
    { label: t('new.csv'), icon: FilePlus, run: () => newItem(id, 'csv') }
  ];
}
function groupMenuItems(id: PaneId): MenuItem[] {
  const L = layout(id);
  return (['none', 'name', 'type', 'modified', 'size'] as const).map((g) => ({ label: t('group.' + g), check: L.groupBy === g, run: () => setLayout(ex().panes[id].path, { groupBy: g }) }));
}
export function sortMenuItems(id: PaneId): MenuItem[] {
  const L = layout(id); const p = ex().panes[id].path;
  return [
    ...(['name', 'modified', 'created', 'type', 'size'] as const).map((k) => ({ label: t('sort.' + k), check: L.sortKey === k, run: () => setLayout(p, { sortKey: k }) })),
    { sep: true },
    { label: t('sort.asc'), check: L.sortDir === 'asc', run: () => setLayout(p, { sortDir: 'asc' as const }) },
    { label: t('sort.desc'), check: L.sortDir === 'desc', run: () => setLayout(p, { sortDir: 'desc' as const }) },
    { sep: true },
    { label: t('cmd.groupBy'), icon: List, items: groupMenuItems(id) }
  ];
}
export function columnMenuItems(): MenuItem[] {
  const s = getSettings();
  return ALL_COLS.map((c) => ({ label: t('col.' + c), check: s.cols.includes(c), run: () => s.set({ cols: s.cols.includes(c) ? s.cols.filter((x) => x !== c) : [...s.cols, c] }) }));
}
export function filterMenuItems(id: PaneId): MenuItem[] {
  const cur = ex().panes[id].kind;
  const base = (['all', 'folders', 'docs', 'images', 'video', 'audio', 'archives', 'code', 'tagged'] as Kind[]).map((k) => ({ label: t('filter.' + k), check: cur === k, run: () => setKind(id, k) }));
  const tags = TAGS.map((tg) => ({ label: tagLabel(tg.id), swatch: tg.color, check: cur === `tag-${tg.id}`, run: () => setKind(id, `tag-${tg.id}` as Kind) }));
  return [...base, { sep: true } as MenuItem, ...tags];
}
export function viewMenuItems(id: PaneId, withShow = true): MenuItem[] {
  const L = layout(id); const p = ex().panes[id].path; const s = getSettings();
  const items: MenuItem[] = [
    { label: t('view.details'), icon: List, check: L.view === 'details', kbd: 'Ctrl+1', run: () => setLayout(p, { view: 'details' }) },
    { label: t('view.large'), icon: LayoutGrid, check: L.view === 'large', run: () => setLayout(p, { view: 'large' }) },
    { label: t('view.medium'), icon: LayoutGrid, check: L.view === 'grid', kbd: 'Ctrl+2', run: () => setLayout(p, { view: 'grid' }) },
    { label: t('view.small'), icon: LayoutGrid, check: L.view === 'small', run: () => setLayout(p, { view: 'small' }) }
  ];
  if (withShow) items.push({ sep: true }, { label: t('cmd.columns'), icon: Columns2, items: columnMenuItems() },
    { label: t('cmd.show'), icon: Eye, items: [
      { label: t('view.nav'), check: s.showNav, run: () => flag('showNav', !s.showNav) },
      { label: t('view.detailsPane'), check: s.showDetails, kbd: 'Alt+P', run: () => flag('showDetails', !s.showDetails) },
      { label: t('view.checks'), check: s.showChecks, run: () => flag('showChecks', !s.showChecks) },
      { label: t('view.ext'), check: s.showExt, run: () => flag('showExt', !s.showExt) },
      { label: t('view.hidden'), check: s.showHidden, run: () => flag('showHidden', !s.showHidden) },
      { label: t('view.dual'), check: s.dualPane, kbd: 'F9', run: () => toggleDual() }
    ] });
  return items;
}
export async function toggleDual() {
  const s = getSettings(); const on = !s.dualPane;
  s.set({ dualPane: on });
  if (on) { await ensureSecondPane(); } else useExplorer.setState({ activePane: 'a' });
}
/** Windows system tools plus a couple of app utilities (More menu, command palette). */
export function systemToolsMenu(): MenuItem[] {
  const tool = (kind: string) => () => { void api.runSystem(kind).catch((e) => toast(String(e), 'error')); };
  return [
    { label: t('sys.control'), icon: Settings, run: tool('control') },
    { label: t('sys.settings'), icon: Settings, run: tool('settings') },
    { label: t('sys.taskmgr'), icon: Monitor, run: tool('taskmgr') },
    { label: t('sys.devmgmt'), icon: HardDrive, run: tool('devmgmt') },
    { label: t('sys.diskmgmt'), icon: HardDrive, run: tool('diskmgmt') },
    { label: t('sys.services'), icon: Wrench, run: tool('services') },
    { label: t('sys.eventvwr'), icon: History, run: tool('eventvwr') },
    { label: t('sys.sysinfo'), icon: Info, run: tool('sysinfo') },
    { label: t('sys.envvars'), icon: Terminal, run: tool('envvars') },
    { label: t('sys.network'), icon: Monitor, run: tool('network') },
    { label: t('sys.programs'), icon: AppWindow, run: tool('programs') },
    { label: t('sys.regedit'), icon: Code2, run: tool('regedit') },
    { sep: true },
    { label: t('sys.cleanTemp'), icon: Trash2, run: () => { void cleanTempFiles(); } },
    { label: t('sys.cleanmgr'), icon: Trash2, run: tool('cleanmgr') },
    { label: t('sys.reload'), icon: RefreshCw, kbd: 'Ctrl+Shift+R', run: () => location.reload() }
  ];
}
async function cleanTempFiles() {
  const r = await dialog({ kind: 'confirm', title: t('sys.cleanTemp'), message: t('sys.cleanAsk'), icon: Trash2, tone: 'warning', buttons: [{ id: 'cancel', label: t('common.cancel'), tone: 'tonal' }, { id: 'ok', label: t('sys.cleanGo'), tone: 'primary' }] });
  if (r.id !== 'ok') return;
  try { const res = await api.cleanTemp(); toast(t('sys.cleanDone', { size: fmtSize(res.freed, true), n: res.files }), 'success'); } catch (e) { toast(String(e), 'error'); }
}

export function moreMenuItems(id: PaneId): MenuItem[] {
  return [
    { label: t('cmd.newWindow'), icon: Plus, kbd: 'Ctrl+N', run: () => openNewWindow(ex().panes[id].path) },
    { label: t('cmd.palette'), icon: FolderSearch, kbd: 'Ctrl+K', run: () => openModal('palette') },
    { sep: true },
    { label: t('cmd.advSearch'), icon: Filter, kbd: 'Ctrl+Shift+F', run: () => openModal('search') },
    { sep: true },
    { label: t('cmd.selectAll'), icon: CheckSquare, kbd: 'Ctrl+A', run: () => selectAll(id) },
    { label: t('cmd.selectNone'), icon: CheckSquare, run: () => clearSelection(id) },
    { label: t('cmd.invert'), icon: CheckSquare, run: () => invertSelection(id) },
    { sep: true }
  ];
}
function tagMenu(paths: string[]): MenuItem[] {
  const tags = getSettings().tags;
  return [
    ...TAGS.map((tg) => ({ label: tagLabel(tg.id), swatch: tg.color, check: paths.length > 0 && paths.every((p) => (tags[pk(p)] || []).includes(tg.id)), run: () => toggleTag(paths, tg.id) })),
    { sep: true },
    { label: t('tag.clear'), icon: XCircle, disabled: !paths.some((p) => (tags[pk(p)] || []).length), run: () => clearTags(paths) }
  ];
}
function toolItems(path: string): MenuItem[] {
  const T = ex().tools; const items: MenuItem[] = [];
  items.push({ label: shellLabel(), icon: Terminal, run: () => openWith('powershell', path) });
  if (T.code) items.push({ label: t('cmd.openCode'), icon: Code2, run: () => openWith('code', path) });
  return items;
}
/** Random rename styles: the ones the app provides. */
function randomMenu(id: PaneId): MenuItem[] {
  return BUILTIN_STYLES.map((b): MenuItem => ({ label: t(b.key), icon: Shuffle, run: () => void randomRename(id, b.pattern) }));
}

/** user-defined entries (Settings > Context menu) that apply to the given kind of target */
function customItems(scope: 'file' | 'folder' | 'bg', paths: string[]): MenuItem[] {
  const abs = (p: string) => /^[A-Za-z]:[\\/]/.test(p);
  // an entry whose program (given by full path) was uninstalled disappears from the menu
  const list = getSettings().customMenu.filter((c) => (c.scope === 'any' ? scope !== 'bg' : c.scope === scope) && (!abs(c.program) || appExists(c.program)));
  if (!list.length) return [];
  return [{ sep: true }, ...list.map((c): MenuItem => ({ label: c.label, icon: AppWindow, img: appIcon(c.program), run: () => { void runCustomEntry(c, paths).catch((e) => toast(String(e), 'error')); } }))];
}

const norm = (x: string) => x.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
/** Windows menu entries of installed programs (not hidden in Settings) for this kind of item; entries that repeat a label already in the menu are left out */
function shellItems(scope: 'file' | 'folder' | 'bg', paths: string[], taken: Set<string>): MenuItem[] {
  const hidden = getSettings().shellHidden;
  const list = useShellVerbs.getState().list.filter((v) => v.scope === scope && !hidden.includes(v.id) && !taken.has(norm(v.label)));
  return list.map((v): MenuItem => ({ label: v.label, icon: AppWindow, img: appIcon(v.exe), run: () => { for (const p of paths) void api.runShellVerb(v.command, p).catch((err) => toast(String(err), 'error')); } }));
}

/** starts a program once per path (editors open every file; a folder opens as a project) */
function launchApp(exe: string, paths: string[]) {
  for (const p of paths) void api.runCustom(exe, [p]).catch((e) => toast(String(e), 'error'));
}

/** "Open with" entries with real program icons: Notepad, installed editors (VS Code, Zed, Cursor, Android Studio ...) and the user's own programs.
    A program that is no longer installed is left out. */
function openWithItems(paths: string[], foldersOnly: boolean, entries: Entry[]): MenuItem[] {
  const S = getSettings(); const st = useApps.getState();
  const out: MenuItem[] = []; const seen = new Set<string>();
  const add = (name: string, exe: string, id?: string) => {
    if (seen.has(exe.toLowerCase()) || (id && S.appsHidden.includes(id))) return;
    seen.add(exe.toLowerCase()); out.push({ label: t('cmd.openWithApp', { name }), icon: AppWindow, img: appIcon(exe), run: () => launchApp(exe, paths) });
  };
  if (foldersOnly) {
    for (const a of st.known) if (a.role === 'editor') add(a.name, a.exe, a.id); // programs that open a folder as a project
  } else {
    // like Explorer: the programs that fit this kind of file, then the ones Windows has registered for the type
    const kinds = new Set(entries.map((e) => openKind(e))); const kind = kinds.size === 1 ? [...kinds][0] : 'other';
    const wants = kind === 'html' ? ['html', 'text'] : [kind];
    if (kind === 'text' || kind === 'html' || kind === 'other') out.push({ label: t('cmd.openNotepad'), icon: AppWindow, img: appIcon(NOTEPAD), run: () => paths.forEach((p) => void api.runCustom('notepad.exe', [p]).catch((e) => toast(String(e), 'error'))) }), seen.add(NOTEPAD.toLowerCase());
    for (const a of st.known) if (a.kinds.some((k) => wants.includes(k)) || (kind === 'other' && a.role === 'editor')) add(a.name, a.exe, a.id);
    const exts = new Set(entries.map((e) => extOf(e.name)));
    if (exts.size === 1) { const ext = [...exts][0]; for (const h of st.handlers[ext] ?? []) add(h.name, h.exe); void loadHandlers(ext); }
  }
  for (const a of S.openApps) if (appExists(a.exe)) add(a.name, a.exe); // the user's own programs (uninstalled ones are skipped)
  if (!foldersOnly && entries.length === 1) out.push({ sep: true }, { label: t('cmd.chooseApp'), icon: AppWindow, run: () => void api.chooseApp(paths[0]) });
  return out;
}


/** Context menu inside the Recycle Bin view: on items (restore / delete for good) or on empty space (select, view, sort, empty) */
function recycleMenu(id: PaneId, onItems: boolean): MenuItem[] {
  const items: MenuItem[] = [];
  if (onItems) items.push(
    { label: t('bin.restore'), icon: Undo2, kbd: 'Enter', run: () => restoreSelection(id) },
    { label: t('cmd.deletePerm'), icon: Trash2, danger: true, kbd: 'Del', run: () => purgeSelection(id) },
    { sep: true });
  items.push(
    { label: t('cmd.selectAll'), icon: CheckSquare, kbd: 'Ctrl+A', run: () => selectAll(id) },
    { label: t('cmd.invert'), icon: ListChecks, run: () => invertSelection(id) },
    { sep: true },
    { label: t('cmd.view'), icon: LayoutGrid, items: viewMenuItems(id, true) },
    { label: t('cmd.sortBy'), icon: ArrowDownUp, items: sortMenuItems(id) },
    { label: t('nav.refresh'), icon: RefreshCw, kbd: 'F5', run: () => refresh(id) },
    { sep: true },
    { label: t('bin.empty'), icon: Trash2, danger: true, run: () => emptyRecycle(id) });
  return items;
}
/** Context menu of the selection, grouped by what the user is doing:
    quick actions | open | archives | organise (paste, pin, tag, rename...) | copy path & extras | properties */
/** Opens the menu of the selection: the app's own, or (when switched on and available) File Explorer's classic menu for a single item. */
export function showItemMenu(id: PaneId, x: number, y: number) {
  const sel = selectedEntries(id);
  if (getSettings().nativeMenu && sel.length === 1 && ex().panes[id].path !== RECYCLE) {
    void api.nativeContextMenu(sel[0].path).catch(() => showMenu(itemMenuItems(id), x, y)); // not in this build / failed: the app's menu
    return;
  }
  showMenu(itemMenuItems(id), x, y);
}
function itemMenuItems(id: PaneId): MenuItem[] {
  if (ex().panes[id].path === RECYCLE) return recycleMenu(id, true);
  const sel = selectedEntries(id); const one: Entry | null = sel.length === 1 ? sel[0] : null; const T = ex().tools; const p = ex().panes[id];
  const dirs = sel.length > 0 && sel.every((e) => e.isDir); const g = dirs ? 'd' : 'f'; const on = (k: string) => menuOn(`${g}.${k}`);
  const paths = sel.map((e) => e.path);
  const archives = sel.filter((e) => isArchive(e));
  const rarImg = appIcon(knownApp('winrar')?.exe); // WinRAR's own icon for everything about archives, when WinRAR is installed
  // Like Windows 11: quick actions with names on top, a short list of what is used most, and "More options" for the rest
  const items: MenuItem[] = [{ row: [
    { label: t('cmd.cut') + ' | Ctrl+X', icon: Scissors, run: () => copyToClipboard(id, true) },
    { label: t('cmd.copy') + ' | Ctrl+C', icon: Copy, run: () => copyToClipboard(id, false) },
    { label: t('cmd.rename') + ' | F2', icon: Pencil, run: () => renameSelection(id) },
    { label: t('cmd.delete') + ' | Del', icon: Trash2, danger: true, run: () => deleteSelection(id, false) }
  ] }, { sep: true }];
  const more: MenuItem[] = [];

  // 1. open
  if (on('open')) items.push({ label: t('cmd.open'), icon: FolderOpen, kbd: 'Enter', run: () => openSelection(id) });
  if (one?.isDir) {
    if (on('newTab')) items.push({ label: t('cmd.openNewTab'), icon: Plus, run: () => newTab(id, one.path) });
    if (on('newWindow')) items.push({ label: t('cmd.openNewWindow'), icon: SquareArrowOutUpRight, run: () => openNewWindow(one.path) });
    if (on('powershell')) items.push({ label: shellLabel(), icon: Terminal, img: appIcon(POWERSHELL), kbd: 'Ctrl+Alt+T', run: () => openWith('powershell', one.path) });
  }
  // programs that can open the selection: listed one by one under More options ("Open with Zed", ...)
  const withApps = (dirs || sel.every((e) => !e.isDir)) && on('openWith') ? openWithItems(paths, dirs, sel) : [];
  if (one?.isDir && on('code') && T.code && !withApps.some((w) => /\bcode\b/i.test(w.label ?? ''))) withApps.unshift({ label: t('cmd.openCode'), icon: Code2, img: appIcon(knownApp('code')?.exe), run: () => openWith('code', one.path) });
  more.push(...withApps);
  if (one && !one.isDir && on('preview') && isPreviewable(one)) items.push({ label: t('cmd.preview'), icon: Eye, kbd: 'Space', run: () => previewEntry(one) });
  if (one && p.search) items.push({ label: t('cmd.openLocation'), icon: FolderOpen, run: () => navigate(id, parentOf(one.path) || '', { select: [one.path] }) });

  // 2. archives: extract (single or many) and compress
  items.push({ sep: true });
  if (archives.length && on('extract')) {
    if (archives.length === 1) items.push(
      { label: t('cmd.extractHere'), icon: FileArchive, img: rarImg, run: () => extractArchive(id, archives[0], false) },
      { label: t('cmd.extractTo', { name: stripExt(archives[0].name) }), icon: FolderOutput, img: rarImg, run: () => extractArchive(id, archives[0], true) });
    else items.push(
      { label: t('cmd.extractHereN', { n: archives.length }), icon: FileArchive, img: rarImg, run: () => extractArchives(id, archives, false) },
      { label: t('cmd.extractEach', { n: archives.length }), icon: FolderOutput, img: rarImg, run: () => extractArchives(id, archives, true) });
  }
  if (p.path && !p.search && on('compress')) {
    items.push({ label: t('cmd.zipTo'), icon: FileArchive, img: rarImg, run: () => compressSelection(id, 'zip') });
    if (T.winrar) items.push({ label: t('cmd.rarTo'), icon: FileArchive, img: rarImg, run: () => compressSelection(id, 'rar') });
  }

  // 3. organise
  items.push({ sep: true });
  if (one?.isDir && ex().clip && p.path && !p.search) items.push({ label: t('cmd.pasteInto'), icon: ClipboardPaste, run: () => pasteClipboard(id, one.path) });
  if (one?.isDir && on('pin')) items.push({ label: isPinned(one.path) ? t('cmd.unpin') : t('cmd.pin'), icon: isPinned(one.path) ? PinOff : Pin, run: () => togglePin(one.path) });
  if (getSettings().dockEnabled) items.push({ label: t('cmd.addDock'), icon: DockIcon, run: () => addToDock(paths) });
  if (dirs && on('customize')) items.push({ label: t('cmd.customizeFolder'), icon: PaletteIcon, run: () => openModal('folderStyle', { paths }) });
  if (on('tag')) items.push({ label: t('tag.title'), icon: Tag, items: tagMenu(paths) });
  if (on('random')) items.push({ label: t('cmd.randomRename'), icon: Shuffle, items: randomMenu(id) });
  if (getSettings().dualPane && on('otherPane')) more.push({ label: t('cmd.copyOther'), icon: FolderInput, run: () => copyToOtherPane(id, false) }, { label: t('cmd.moveOther'), icon: FolderOutput, run: () => copyToOtherPane(id, true) });

  // 4. extras
  if (one && !one.isDir && on('wallpaper') && ['jpg', 'jpeg', 'png', 'bmp'].includes(extOf(one.name))) more.push({ label: t('cmd.setWallpaper'), icon: ImageIcon, run: () => setWallpaper(one.path) });
  if (on('copyPath')) items.push({ label: t('cmd.copyPath'), icon: ClipboardCopy, kbd: 'Ctrl+Shift+C', run: () => copyPaths(id) });
  if (one && on('reveal')) items.push({ label: t('cmd.reveal'), icon: Monitor, img: appIcon(EXPLORER), run: () => revealItem(one.path) });
  const taken = new Set([...items, ...more].map((i) => norm(i.label ?? '')));
  more.push({ sep: true }, ...shellItems(dirs ? 'folder' : 'file', paths, taken), ...customItems(dirs ? 'folder' : 'file', paths));
  if (on('properties')) items.push({ label: t('cmd.properties'), icon: Info, kbd: 'Alt+Enter', run: () => showProperties(id) });
  const rest = tidyMenu(more);
  if (rest.length) items.push({ sep: true }, { label: t('menu.more'), icon: MoreHorizontal, items: rest });
  return tidyMenu(items);
}
export function backgroundMenuItems(id: PaneId): MenuItem[] {
  if (ex().panes[id].path === RECYCLE) return recycleMenu(id, false);
  const p = ex().panes[id]; const path = p.path as string; const on = (k: string) => menuOn('b.' + k); const T = ex().tools;
  if (isVirtual(path)) return [{ label: t('nav.refresh'), icon: RefreshCw, kbd: 'F5', run: () => refresh(id) }];
  const items: MenuItem[] = [];
  if (on('view')) items.push({ label: t('cmd.view'), icon: LayoutGrid, items: viewMenuItems(id, true) });
  if (on('sort')) items.push({ label: t('cmd.sortBy'), icon: ArrowDownUp, items: sortMenuItems(id) });
  if (on('refresh')) items.push({ label: t('nav.refresh'), icon: RefreshCw, kbd: 'F5', run: () => refresh(id) });
  items.push({ sep: true });
  if (on('new')) items.push({ label: t('cmd.new'), icon: Plus, items: newMenuItems(id) });
  if (on('paste')) items.push({ label: t('cmd.paste'), icon: ClipboardPaste, kbd: 'Ctrl+V', disabled: !ex().clip, run: () => pasteClipboard(id) });
  if (on('undo')) items.push({ label: t('cmd.undo'), icon: Undo2, kbd: 'Ctrl+Z', disabled: ex().undo.length === 0, run: undoLast });
  items.push({ sep: true });
  if (on('powershell')) items.push({ label: shellLabel(), icon: Terminal, img: appIcon(POWERSHELL), kbd: 'Ctrl+Alt+T', run: () => openWith('powershell', path) });
  if (on('code') && T.code) items.push({ label: t('cmd.openCode'), icon: Code2, img: appIcon(knownApp('code')?.exe), run: () => openWith('code', path) });
  if (on('openWith')) { const w = openWithItems([path], true, []); if (w.length) items.push({ label: t('cmd.openWith'), icon: AppWindow, items: w }); }
  if (on('newTab')) items.push({ label: t('cmd.openNewTab'), icon: Plus, run: () => newTab(id, path) });
  if (on('newWindow')) items.push({ label: t('cmd.openNewWindow'), icon: SquareArrowOutUpRight, run: () => openNewWindow(path) });
  if (on('pin')) items.push({ label: isPinned(path) ? t('cmd.unpin') : t('cmd.pin'), icon: isPinned(path) ? PinOff : Pin, run: () => togglePin(path) });
  if (on('customize') && parentOf(path) !== '') items.push({ label: t('cmd.customizeFolder'), icon: PaletteIcon, run: () => openModal('folderStyle', { paths: [path] }) });
  if (on('copyPath')) items.push({ label: t('cmd.copyPathBtn'), icon: ClipboardCopy, run: () => copyText(path) });
  items.push(...customItems('bg', [path]), ...shellItems('bg', [path], new Set(items.map((i) => norm(i.label ?? '')))));
  items.push({ sep: true });
  if (on('selectAll')) items.push({ label: t('cmd.selectAll'), icon: CheckSquare, kbd: 'Ctrl+A', run: () => selectAll(id) });
  if (on('properties')) items.push({ label: t('cmd.properties'), icon: Info, run: () => showProperties(id) });
  return tidyMenu(items);
}
/** drops leading / trailing / doubled separators left behind when entries are switched off */
function tidyMenu(items: MenuItem[]): MenuItem[] {
  const out: MenuItem[] = [];
  for (const it of items) { if (it.sep && (!out.length || out[out.length - 1].sep)) continue; out.push(it); }
  while (out.length && out[out.length - 1].sep) out.pop();
  return out;
}
export function sidebarMenuItems(id: PaneId, path: string, drive?: Drive): MenuItem[] {
  if (!path || path === HOME) return [{ label: t('cmd.open'), icon: path === HOME ? Home : Monitor, run: () => navigate(id, path || '') }];
  const defaultPlace = ex().places.find((p) => p.id !== 'home' && samePath(p.path, path));
  const inQuick = !defaultPlace && quickItems(ex().places, getSettings().pinned, getSettings().unpinned, getSettings().quickOrder).some((q) => samePath(q.path, path)); // in the sidebar's Quick access (app pin or Explorer's list)
  const quickKey = defaultPlace && !getSettings().unpinned.includes(defaultPlace.id) ? 'p:' + defaultPlace.id : inQuick ? 'd:' + pk(path) : null;
  const items: MenuItem[] = [
    { label: t('cmd.open'), icon: FolderOpen, run: () => navigate(id, path) },
    { label: t('cmd.openNewTab'), icon: Plus, run: () => newTab(id, path) },
    { label: t('cmd.openNewWindow'), icon: SquareArrowOutUpRight, run: () => openNewWindow(path) },
    ...toolItems(path), { sep: true },
    defaultPlace
      ? { label: t('cmd.unpin'), icon: PinOff, run: () => getSettings().set({ unpinned: [...getSettings().unpinned, defaultPlace.id] }) }
      : { label: inQuick ? t('cmd.unpin') : t('cmd.pin'), icon: inQuick ? PinOff : Pin, run: () => (inQuick ? unpinQuick(path) : togglePin(path)) },
    { label: t('cmd.copyPathBtn'), icon: ClipboardCopy, run: () => copyText(path) }
  ];
  if (quickKey) {
    const list = quickItems(ex().places, getSettings().pinned, getSettings().unpinned, getSettings().quickOrder); const at = list.findIndex((q) => q.key === quickKey);
    items.push({ sep: true }, { label: t('quick.moveUp'), icon: ChevronUp, disabled: at <= 0, run: () => moveQuick(list, quickKey, at - 1) }, { label: t('quick.moveDown'), icon: ChevronDown, disabled: at < 0 || at >= list.length - 1, run: () => moveQuick(list, quickKey, at + 1) });
  }
  if (!drive && parentOf(path) !== '') items.push({ label: t('cmd.customizeFolder'), icon: PaletteIcon, run: () => openModal('folderStyle', { paths: [path] }) });
  const d = drive || ex().drives.find((x) => samePath(x.path, path));
  if (d) items.push({ sep: true }, { label: t('cmd.properties'), icon: Info, run: () => showDriveProperties(d) });
  return items;
}
export function historyItems(id: PaneId, kind: 'back' | 'fwd'): MenuItem[] {
  const tb = activeTab(ex().panes[id]);
  return (kind === 'back' ? tb.back : tb.fwd).map((p, i) => ({ label: p === HOME || p === '' || p === RECYCLE ? tabTitle(p) : p, icon: History, run: () => jumpHistory(id, kind, i) })).reverse().slice(0, 15);
}
