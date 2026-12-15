import { useEffect, useState } from 'react';
import { addToDock } from '../store/dock';
import { Effect, EffectState } from '@tauri-apps/api/window';
import { loadHandlers, refreshApps } from '../lib/apps';
import { extOf } from '../lib/paths';
import { api, appWindow, IS_TAURI, listen, onFileDrop } from '../lib/api';
import { applyTheme, AUTO_SEED, onSystemSchemeChange, setSystemAccent, type WindowEffect } from '../lib/theme';
import { flushSettings, useSettings } from '../store/settings';
import { t } from '../lib/i18n';
import { type FileOpEvent, newTab, onFileOp, pruneMissing, refresh, runPaste, toggleTreeRefresh, useExplorer, openNewWindow } from '../store/explorer';
import { useUI, toast } from '../store/ui';
import { isVirtual } from '../lib/paths';
import { isNativeDragActive } from '../lib/nativeDrag';
import { restoreWindow, snapshotWindow } from '../lib/windowState';
import type { PaneId } from '../lib/types';

let fxSeq = 0; let fxChain: Promise<void> = Promise.resolve();
/** how each window material is asked from Windows 11 (system backdrop) and, when that is not available, the older Tauri effect.
 *  Frosted / Clear use the system blur-behind (acrylic) so the window itself looks like frosted glass; Solid asks for no backdrop at all. */
const BACKDROP: Record<WindowEffect, { kind: string; legacy: Effect | null }> = {
  frosted: { kind: 'acrylic', legacy: Effect.Acrylic },
  solid: { kind: 'none', legacy: null }
};
let legacyOn = false;

/** Theme (Material You), language, window material, window title/size, watcher events, native file drops and tray. */
export function useAppEffects() {
  const theme = useSettings((s) => s.theme); const seed = useSettings((s) => s.seed); const font = useSettings((s) => s.font); const systemFont = useSettings((s) => s.systemFont); const effect = useSettings((s) => s.effect); const variant = useSettings((s) => s.variant);
  const uiFont = useSettings((s) => s.uiFont); const density = useSettings((s) => s.density); const lang = useSettings((s) => s.lang);

  // "Dynamic" colour (Material You): follow the Windows accent colour (re-read when the window regains focus)
  const [accentTick, setAccentTick] = useState(0);
  useEffect(() => {
    if (seed !== AUTO_SEED) return;
    const read = () => api.getAccentColor().then((c) => { setSystemAccent(c); setAccentTick((n) => n + 1); }).catch(() => {});
    void read(); window.addEventListener('focus', read);
    // the user can change the colour in Windows Settings while the app stays open: look again every few seconds while it is visible
    const poll = window.setInterval(() => { if (document.visibilityState === 'visible') read(); }, 4000);
    return () => { window.removeEventListener('focus', read); window.clearInterval(poll); };
  }, [seed]);

  useEffect(() => {
    const apply = () => { const dark = applyTheme({ theme, seed, font, systemFont, effect, uiFont, density, variant }); if (appWindow) void appWindow.setTheme(theme === 'system' ? null : dark ? 'dark' : 'light').catch(() => {}); };
    apply(); return onSystemSchemeChange(() => { if (theme === 'system') apply(); });
  }, [theme, seed, variant, font, systemFont, effect, uiFont, density, accentTick]);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  // programs for the "Open with" / TortoiseSVN menu entries: look again at start, when the window gets focus (a program may have been
  // installed or removed) and when the user's list changes
  const openApps = useSettings((s) => s.openApps); const customMenu = useSettings((s) => s.customMenu);
  useEffect(() => { void refreshApps(); }, [openApps, customMenu]);
  useEffect(() => {
    let last = 0;
    const f = () => { if (Date.now() - last < 3000) return; last = Date.now(); void refreshApps(); void pruneMissing(); void api.toolsAvailable().then((tools) => useExplorer.setState({ tools })).catch(() => {}); };
    window.addEventListener('focus', f); return () => window.removeEventListener('focus', f);
  }, []);

  // programs Windows lists for the selected file's type are looked up as soon as it is selected, so "Open with" is complete at the first right-click
  useEffect(() => useExplorer.subscribe((st, prev) => {
    const p = st.panes[st.activePane]; if (p.selected.size !== 1 || p.selected === prev.panes[prev.activePane]?.selected) return;
    const sel = p.entries.find((e) => p.selected.has(e.path)); if (sel && !sel.isDir) loadHandlers(extOf(sel.name));
  }), []);

  // Material behind the window. Frosted / Clear: Windows blurs what is behind the window (system backdrop; older builds get the legacy Tauri
  // acrylic) and the page adds frosted-glass layers on top. Solid: no backdrop, opaque Material surfaces. Without any system support the
  // window stays opaque (data-fx = none) and the in-page glass layers still blur the tonal background.
  useEffect(() => {
    const root = document.documentElement; const win = appWindow;
    if (!win) { root.dataset.fx = 'none'; return; }
    const run = () => {
      const dark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
      const seq = ++fxSeq; const def = BACKDROP[effect];
      fxChain = fxChain.then(async () => {
        if (seq !== fxSeq) return;
        let ok = false;
        try {
          try { if (legacyOn) { await win.clearEffects(); legacyOn = false; } await api.setBackdrop(def.kind, dark); ok = true; }
          catch { await win.clearEffects(); legacyOn = false; if (def.legacy) { await win.setEffects({ effects: [def.legacy], state: EffectState.Active }); legacyOn = true; ok = true; } }
        } catch { /* no support */ }
        if (seq === fxSeq) root.dataset.fx = ok || effect === 'solid' ? effect : 'none';
      });
    };
    run(); // the system backdrop follows light / dark, so look again when Windows switches
    return onSystemSchemeChange(() => { if (theme === 'system') run(); });
  }, [theme, effect]);

  // window title follows the active folder
  const path = useExplorer((s) => s.panes[s.activePane].path);
  useEffect(() => {
    const name = path && !isVirtual(path) ? path.split(/[\\/]/).filter(Boolean).pop() || path : '';
    const title = name ? `${name} – Expressive File` : 'Expressive File';
    document.title = title; if (appWindow) void appWindow.setTitle(title).catch(() => {});
  }, [path]);

  // remember / maximise the window (size, position, monitor); only the main window writes the saved state
  const mode = useSettings((s) => s.windowMode);
  useEffect(() => {
    const win = appWindow;
    if (!win) return;
    const isMain = win.label === 'main';
    let timer = 0; const offs: (() => void)[] = []; let off = false;
    const save = () => {
      if (!isMain || useSettings.getState().windowMode !== 'remember') return;
      void snapshotWindow(win, useSettings.getState().winState).then((st) => { if (st) { useSettings.getState().set({ winState: st }); flushSettings(); } });
    };
    const later = () => { window.clearTimeout(timer); timer = window.setTimeout(save, 150); };
    void (async () => {
      const s = useSettings.getState();
      try { await restoreWindow(win, s.windowMode === 'remember' || s.windowMode === 'maximized' ? s.winState : null, s.windowMode === 'maximized', isMain); } catch { /* ignore */ }
      await Promise.race([fxChain, new Promise((r) => window.setTimeout(r, 800))]); // show the window once its material is in place (no flash of the wrong one)
      await win.show().catch(() => {});
      if (off) return;
      for (const reg of [win.onResized(later), win.onMoved(later)]) void reg.then((u) => { if (off) u(); else offs.push(u); });
    })();
    window.addEventListener('beforeunload', save);
    return () => { off = true; window.clearTimeout(timer); window.removeEventListener('beforeunload', save); offs.forEach((u) => u()); };
  }, []);
  useEffect(() => { // switching the option while running takes effect immediately
    if (!appWindow) return;
    if (mode === 'maximized') void appWindow.maximize().catch(() => {});
  }, [mode]);

  // backend events
  useEffect(() => {
    const offs: (() => void)[] = [];
    void listen<FileOpEvent>('fileop', onFileOp).then((u) => offs.push(u));
    void listen<string | null>('open-path', (path) => { if (path) newTab(useExplorer.getState().activePane, path); }).then((u) => offs.push(u));
    void listen<{ id: PaneId; path: string }>('fs-changed', (p) => { void refresh(p.id); toggleTreeRefresh(p.path); }).then((u) => offs.push(u));
    void listen('tray-new-window', () => { void openNewWindow(useExplorer.getState().panes.a.path); }).then((u) => offs.push(u));
    return () => offs.forEach((u) => u());
  }, []);
  // re-read the folder when the window regains focus (covers changes the watcher cannot see)
  useEffect(() => {
    const f = () => { void refresh('a'); if (useSettings.getState().dualPane) void refresh('b'); };
    window.addEventListener('focus', f); return () => window.removeEventListener('focus', f);
  }, []);

  // files dropped from Explorer onto the window → copy into the folder under the cursor
  useEffect(() => {
    let un: (() => void) | undefined; let hover: HTMLElement | null = null;
    const mark = (el: HTMLElement | null) => { if (hover !== el) { hover?.classList.remove('drop-target'); hover = el; hover?.classList.add('drop-target'); } };
    void onFileDrop((e) => {
      if (isNativeDragActive()) { useUI.setState({ extDrop: { active: false } }); mark(null); return; } // our own drag-out coming back over the window
      if (e.type === 'enter' || e.type === 'over') { useUI.setState({ extDrop: { active: true } }); const el = e.x !== undefined ? (document.elementFromPoint(e.x, e.y as number) as HTMLElement | null) : null; mark(el?.closest<HTMLElement>('[data-drop-path]:not([data-drop-path=""])') ?? el?.closest<HTMLElement>('[data-dock-drop]') ?? null); }
      else if (e.type === 'leave') { useUI.setState({ extDrop: { active: false } }); mark(null); }
      else if (e.type === 'drop') {
        useUI.setState({ extDrop: { active: false } });
        const el = e.x !== undefined ? (document.elementFromPoint(e.x, e.y as number) as HTMLElement | null) : null;
        if (el?.closest('[data-dock-drop]') && e.paths?.length) { mark(null); addToDock(e.paths); return; } // dropped on the Drop Dock: set aside, nothing is copied
        const target = el?.closest<HTMLElement>('[data-drop-path]:not([data-drop-path=""])')?.dataset.dropPath || useExplorer.getState().panes[useExplorer.getState().activePane].path;
        mark(null);
        if (target && !isVirtual(target) && e.paths?.length) void runPaste(e.paths, target, false); else toast(t('msg.noTarget'), 'warning');
      }
    }).then((u) => { un = u; });
    return () => { un?.(); mark(null); };
  }, []);

  // tray + global shortcut
  const tray = useSettings((s) => s.trayEnabled); const sc = useSettings((s) => s.globalShortcut);
  useEffect(() => { if (IS_TAURI) void api.setTray(tray, [t('tray.open'), t('tray.newWindow'), t('tray.quit')]).catch(() => {}); }, [tray, lang]);
  useEffect(() => { if (IS_TAURI) void api.setGlobalShortcut(sc).catch(() => { toast(t('err.shortcut'), 'warning'); useSettings.getState().set({ globalShortcut: false }); }); }, [sc]);
}
