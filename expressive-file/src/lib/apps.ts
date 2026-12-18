/* Programs installed on this PC (VS Code, Zed, WinRAR ...), the programs Windows lists per file type, and the user's own "Open with" programs.
   They are looked up when the app starts and every time the window gets focus, so a program that was uninstalled disappears from the
   menus by itself. Real program icons are shown; an icon is used only after it has been checked to load, so a menu never shows a broken image. */
import { create } from 'zustand';
import { api, convertFileSrc, IS_TAURI } from './api';
import { getSettings } from '../store/settings';
import type { AppInfo, Handler, ShellInfo, ShellVerb } from './types';

interface AppsState { known: AppInfo[]; exists: Record<string, boolean>; icons: Record<string, string>; handlers: Record<string, Handler[]>; verbs: ShellVerb[]; shells: ShellInfo[]; defaultShell: string }
export const useApps = create<AppsState>(() => ({ known: [], exists: {}, icons: {}, handlers: {}, verbs: [], shells: [], defaultShell: '' }));

const key = (p: string) => p.toLowerCase();
const NOTEPAD = 'C:\\Windows\\notepad.exe';
const EXPLORER = 'C:\\Windows\\explorer.exe';
const POWERSHELL = 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe';
/** Windows Terminal's icon (dark window with a prompt). The app's own exe lives in a protected folder, so its icon cannot be read from there. */
const TERMINAL_SVG = "<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'><rect x='1.5' y='4' width='29' height='24' rx='3.5' fill='#2c2c2e'/><path d='M1.5 7.5A3.5 3.5 0 0 1 5 4h22a3.5 3.5 0 0 1 3.5 3.5V10h-29z' fill='#767678'/><path d='M8.5 14.5l5 4-5 4' fill='none' stroke='#fff' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'/><path d='M16 23h8' stroke='#fff' stroke-width='2.4' stroke-linecap='round'/></svg>";
const TERMINAL_ICON = 'data:image/svg+xml;utf8,' + encodeURIComponent(TERMINAL_SVG);
export { NOTEPAD, EXPLORER, POWERSHELL, TERMINAL_ICON };

const canLoad = (url: string) => new Promise<boolean>((res) => { const i = new Image(); i.onload = () => res(true); i.onerror = () => res(false); i.src = url; });
const asked = new Set<string>();
/** fetches the icons of these programs once; only icons that really load are kept */
async function ensureIcons(paths: string[]) {
  const want = [...new Set(paths)].filter((p) => !useApps.getState().icons[key(p)] && !asked.has(key(p)));
  want.forEach((p) => asked.add(key(p)));
  const got = await Promise.all(want.map(async (p) => {
    try { const url = convertFileSrc(await api.getThumbnail(p, 32, 'icon')); return (await canLoad(url)) ? ([key(p), url] as const) : null; } catch { return null; }
  }));
  const add: Record<string, string> = {}; for (const g of got) if (g) add[g[0]] = g[1];
  if (Object.keys(add).length) useApps.setState((s) => ({ icons: { ...s.icons, ...add } }));
}

let busy = false, again = false;
export async function refreshApps() {
  if (!IS_TAURI) return;
  if (busy) { again = true; return; }
  busy = true;
  try {
    const S = getSettings();
    // the user's programs, plus absolute program paths used by custom menu entries
    const custom = [...new Set([...S.openApps.map((a) => a.exe), ...S.customMenu.map((c) => c.program).filter((p) => /^[A-Za-z]:[\\/]/.test(p))])];
    const out = await api.detectApps(custom);
    const exists: Record<string, boolean> = {}; custom.forEach((p, i) => { exists[key(p)] = !!out.exists[i]; });
    // handlers that were looked up earlier may have been uninstalled since: forget the ones whose program is gone (looked up again on demand)
    useApps.setState({ known: out.known, exists, handlers: {} }); asked.clear();
    await ensureIcons([NOTEPAD, EXPLORER, POWERSHELL, ...out.known.map((a) => a.exe), ...custom.filter((p) => exists[key(p)])]);
  } catch { /* detection is optional */ } finally { busy = false; if (again) { again = false; void refreshApps(); } }
}

const pending = new Set<string>();
/** the programs Windows lists for an extension (looked up in the background, cached until the next refresh) */
export function loadHandlers(ext: string) {
  const x = ext.toLowerCase(); if (!IS_TAURI || !x || pending.has(x) || useApps.getState().handlers[x]) return;
  pending.add(x);
  void api.openWithHandlers(x).then(async (h) => { useApps.setState((s) => ({ handlers: { ...s.handlers, [x]: h } })); await ensureIcons(h.map((i) => i.exe)); }).catch(() => {}).finally(() => pending.delete(x));
}

export const appIcon = (exe: string | undefined): string | undefined => (exe ? useApps.getState().icons[key(exe)] : undefined);
export const knownApp = (id: string): AppInfo | undefined => useApps.getState().known.find((a) => a.id === id);
/** does a user-added program still exist? (unknown yet counts as yes, so entries do not flicker at startup) */
export const appExists = (exe: string) => useApps.getState().exists[key(exe)] !== false;

/** the entries other programs added to Explorer's context menu (Settings > Context menu lists them with a switch each) */
let verbsAt = 0;
export async function refreshVerbs(force = false) {
  if (!force && Date.now() - verbsAt < 30000 && useApps.getState().verbs.length) return; verbsAt = Date.now();
  try { const verbs = await api.shellVerbs(); useApps.setState({ verbs }); await ensureIcons(verbs.map((v) => v.exe)); } catch { /* optional */ }
}
/** the shells and terminals installed here (asking PowerShell 7 for its version takes a moment, so this is cached for a minute) */
let shellsAt = 0;
export async function refreshShells(force = false) {
  if (!force && Date.now() - shellsAt < 60000 && useApps.getState().shells.length) return; shellsAt = Date.now();
  try { const [shells, defaultShell] = await Promise.all([api.listShells(), api.defaultShell().catch(() => '')]); useApps.setState({ shells, defaultShell }); await ensureIcons(shells.map((s) => s.icon || s.exe)); } catch { /* optional */ }
}
/** the shell the terminal entry opens: the user's choice, or this PC's default terminal when left on Default */
export function chosenShell(): ShellInfo | undefined {
  const { shells, defaultShell } = useApps.getState(); const id = getSettings().shellId;
  return (id !== 'auto' ? shells.find((s) => s.id === id) : undefined) ?? shells.find((s) => s.id === defaultShell) ?? shells.find((s) => s.id === 'cmd') ?? shells[0];
}
