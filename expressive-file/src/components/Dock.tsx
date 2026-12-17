import { useMemo } from 'react';
import { Check, Copy, DockBottom, FolderInput, Trash2, X } from '../lib/icons';
import { useT } from '../lib/i18n';
import { api } from '../lib/api';
import { DOCK_MAX, useDock, removeFromDock, clearDock, toggleDock, pruneDock, type DockItem } from '../store/dock';
import { navigate, runPaste, useExplorer } from '../store/explorer';
import { showMenu, toast, useUI } from '../store/ui';
import { useSettings } from '../store/settings';
import { beginDrag } from '../lib/dnd';
import { dragOut, prepareDragOut } from '../lib/nativeDrag';
import { isVirtual, parentOf } from '../lib/paths';
import { FileIcon } from './FileIcon';

/** The Drop Dock (Ctrl+Shift+D): drop files or folders on it to set them aside, browse to the right place, then drag them out into a folder
 *  (move; hold Ctrl to copy) or use Move all here / Copy all here. Dragging out of the window hands the file to another app. */
export function Dock() {
  const t = useT(); const open = useDock((s) => s.open); const items = useDock((s) => s.items); const enabled = useSettings((s) => s.dockEnabled);
  const dragging = useUI((s) => !!s.dragging); const ext = useUI((s) => s.extDrop.active);
  const id = useExplorer((s) => s.activePane); const here = useExplorer((s) => s.panes[s.activePane].path);
  const real = !!here && !isVirtual(here);
  const drag = (ev: React.PointerEvent, it: DockItem) => {
    if (ev.button !== 0 || (ev.target as HTMLElement).closest('button')) return;
    beginDrag(ev, [it.path], (target, copy) => { void runPaste([it.path], target, !copy).then(() => { if (!copy) void pruneDock([it.path]); }); }, (out) => { void dragOut(out); }, (started) => prepareDragOut(started));
  };
  const all = async (mv: boolean) => { if (!real) return; const paths = items.map((i) => i.path).filter((p) => parentOf(p) !== here); if (!paths.length) { toast(t('dock.nothing'), 'info', 1800); return; } await runPaste(paths, here!, mv); if (mv) await pruneDock(paths); };
  const menu = (ev: React.MouseEvent, it: DockItem) => {
    ev.preventDefault();
    showMenu([
      { label: t('cmd.open'), icon: FolderInput, run: () => { if (it.isDir) void navigate(id, it.path); else void api.openItem(it.path).catch(() => {}); } },
      { label: t('dock.reveal'), icon: Copy, run: () => void api.revealItem(it.path).catch(() => {}) },
      { sep: true }, { label: t('dock.remove'), icon: X, run: () => removeFromDock(it.path) }
    ], ev.clientX, ev.clientY);
  };
  const sub = useMemo(() => (p: string) => parentOf(p) ?? '', []);
  if (!enabled) return null;
  // closed, but something is being dragged: a drop zone slides up over the bottom of the window (nothing underneath moves)
  if (!open && (dragging || ext)) return (
    <section data-dock-drop data-glass aria-label={t('dock.title')} className="glass fixed bottom-14 left-1/2 z-[400] flex h-24 w-[min(34rem,72vw)] -translate-x-1/2 items-center justify-center gap-3 rounded-[28px] border-2 border-dashed !border-primary bg-surface-container-high text-on-surface shadow-[var(--shadow-3)] anim-pop">
      <span className="shape-cookie grid size-12 place-items-center bg-primary-container text-on-primary-container"><DockBottom solid className="size-6" /></span>
      <span className="text-base font-medium">{items.length >= DOCK_MAX ? t('dock.full') : t('dock.peek')}</span>
    </section>
  );
  return (
    <section aria-label={t('dock.title')} aria-hidden={!open} data-dock-drop
      className="glass flex-none overflow-hidden rounded-[28px] bg-surface transition-[height,opacity,margin] duration-[var(--dur-spatial)] ease-[var(--spring-spatial)]"
      style={{ height: open ? '9.25rem' : 0, opacity: open ? 1 : 0, marginTop: open ? 0 : '-0.5rem', visibility: open ? 'visible' : 'hidden' }}>
      <div className="flex h-full flex-col gap-1 px-4 pt-2 pb-3">
        <div className="flex h-10 flex-none items-center gap-2">
          <DockBottom solid className="size-6 text-primary" /><h3 className="text-base font-medium">{t('dock.title')}</h3>
          <span className="rounded-full bg-secondary-container px-2.5 py-0.5 text-xs font-medium text-on-secondary-container">{items.length}/{DOCK_MAX}</span>
          <span className="flex-1" />
          <button type="button" disabled={!real || !items.length} onClick={() => void all(true)} className="btn btn-sm"><FolderInput />{t('dock.moveAll')}</button>
          <button type="button" disabled={!real || !items.length} onClick={() => void all(false)} className="btn btn-sm"><Copy />{t('dock.copyAll')}</button>
          <button type="button" disabled={!items.length} onClick={clearDock} className="btn btn-sm btn-text"><Trash2 />{t('dock.clear')}</button>
          <button type="button" aria-label={t('common.close')} onClick={() => toggleDock(false)} className="ibtn sm ripple"><X /></button>
        </div>
        {items.length === 0 ? (
          <div className="grid min-h-0 flex-1 place-items-center rounded-2xl border-2 border-dashed border-outline-variant text-sm text-on-surface-variant"><span className="flex items-center gap-2"><Check className="size-5 opacity-0" />{t('dock.empty')}</span></div>
        ) : (
          <div className="flex min-h-0 flex-1 items-center gap-2 overflow-x-auto overflow-y-hidden pb-1">
            {items.map((it) => (
              <div key={it.path} title={it.path} onPointerDown={(ev) => drag(ev, it)} onContextMenu={(ev) => menu(ev, it)} onDoubleClick={() => { if (it.isDir) void navigate(id, it.path); else void api.openItem(it.path).catch(() => {}); }}
                className="group/d ripple relative flex h-14 w-52 flex-none items-center gap-3 rounded-2xl bg-surface-container-highest pr-9 pl-3 transition-[border-radius] duration-200 hover:rounded-[20px] active:cursor-grabbing">
                <FileIcon entry={{ name: it.name, isDir: it.isDir, path: it.path }} size={28} />
                <span className="min-w-0"><span className="block truncate text-sm font-medium">{it.name}</span><span className="block truncate text-xs text-on-surface-variant">{sub(it.path)}</span></span>
                <button type="button" aria-label={t('dock.remove')} onClick={() => removeFromDock(it.path)} className="ibtn sm absolute top-1/2 right-1 -translate-y-1/2 opacity-0 transition-opacity group-hover/d:opacity-100 focus-visible:opacity-100"><X /></button>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
