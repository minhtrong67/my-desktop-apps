import { useEffect, useState } from 'react';
import { CropSquare, FilterNone, Menu, Minimize, X } from '../lib/icons';
import { appWindow, IS_TAURI } from '../lib/api';
import { useExplorer } from '../store/explorer';
import { useSettings } from '../store/settings';
import { useT } from '../lib/i18n';
import { isVirtual } from '../lib/paths';
import { Tooltip } from './ui/Tooltip';
import logo from '../assets/logo.svg';

/** Custom title bar: menu toggle, app icon + title, drag region and round Material window buttons (close turns error-red on hover). */
export function TitleBar() {
  const t = useT();
  const nav = useSettings((s) => s.showNav);
  const path = useExplorer((s) => s.panes[s.activePane].path);
  const [max, setMax] = useState(false);
  useEffect(() => {
    if (!appWindow) return;
    let un: (() => void) | undefined; let live = true;
    const upd = () => { void appWindow!.isMaximized().then((m) => live && setMax(m)).catch(() => {}); };
    upd(); void appWindow.onResized(upd).then((f) => { if (live) un = f; else f(); }).catch(() => {});
    return () => { live = false; un?.(); };
  }, []);
  const name = path && !isVirtual(path) ? path.split(/[\\/]/).filter(Boolean).pop() || path : '';
  const wb = 'ripple grid size-9 place-items-center rounded-full text-on-surface-variant transition-[border-radius,background-color,color] duration-200 hover:text-on-surface active:rounded-xl';
  return (
    <div className="flex h-12 flex-none items-center select-none" data-tauri-drag-region>
      <Tooltip label={t('view.nav')} kbd="Ctrl+B"><button type="button" aria-label={t('view.nav')} aria-pressed={nav} onClick={() => useSettings.getState().set({ showNav: !nav })} className={`ibtn ripple ml-2 ${nav ? 'on' : ''}`}><Menu /></button></Tooltip>
      <img src={logo} alt="" className="pointer-events-none ml-2 size-7" draggable={false} />
      <span className="pointer-events-none ml-2.5 min-w-0 truncate text-sm font-medium">{name ? <>{name}<span className="text-on-surface-variant"> – </span></> : null}<span className={name ? 'text-on-surface-variant' : ''}>Expressive File</span></span>
      <div className="min-w-8 flex-1 self-stretch" data-tauri-drag-region />
      {IS_TAURI && (
        <div className="mr-2 flex items-center gap-1" role="group" aria-label="Window controls">
          <button type="button" aria-label="Minimize" className={wb} onClick={() => void appWindow?.minimize()}><Minimize className="size-5" /></button>
          <button type="button" aria-label={max ? 'Restore' : 'Maximize'} className={wb} onClick={() => void appWindow?.toggleMaximize()}>{max ? <FilterNone className="size-[1.125rem]" /> : <CropSquare className="size-5" />}</button>
          <button type="button" aria-label="Close" className={`${wb} hover:!bg-error hover:!text-on-error`} onClick={() => void appWindow?.close()}><X className="size-5" /></button>
        </div>
      )}
    </div>
  );
}
