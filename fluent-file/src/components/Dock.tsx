import { memo, useEffect } from 'react';
import { Dock as DockIcon, X } from '../lib/icons';
import { FileIcon } from './FileIcon';
import { Tooltip } from './ui/Tooltip';
import { useDock } from '../store/dock';
import { useUI, toast } from '../store/ui';
import { useExplorer, navigate, runPaste } from '../store/explorer';
import { beginDrag } from '../lib/dnd';
import { dragOut, prepareDragOut } from '../lib/nativeDrag';
import { api } from '../lib/api';
import { baseName, parentOf } from '../lib/paths';
import { useT } from '../lib/i18n';

/** one file on the shelf: drag it into a folder (move, Ctrl = copy) or out to another app; double-click shows it in its folder */
const Chip = memo(function Chip({ path }: { path: string }) {
  const remove = useDock((s) => s.remove); const t = useT();
  const name = baseName(path);
  const down = (e: React.PointerEvent) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('[data-chip-x]')) return;
    beginDrag(e, [path], (target, copy) => { void runPaste([path], target, !copy).then(() => { if (!copy) remove(path); }); }, (out) => { void dragOut(out); }, (started) => prepareDragOut(started));
  };
  const reveal = () => { const st = useExplorer.getState(); const dir = parentOf(path); if (dir) void navigate(st.activePane, dir); };
  return (
    <div role="listitem" onPointerDown={down} onDoubleClick={reveal} title={path}
      className="group/c relative flex h-11 max-w-[13rem] min-w-0 flex-none cursor-grab items-center gap-2 rounded-md border border-outline-variant bg-surface-container-low py-1 pr-7 pl-2 transition-colors duration-100 hover:bg-on-surface/5 active:cursor-grabbing">
      <FileIcon entry={{ name, isDir: !/\.[^\\/.]+$/.test(path), path }} size={24} />
      <span className="min-w-0 truncate text-sm">{name}</span>
      <Tooltip label={t('dock.remove')}>
        <button type="button" data-chip-x onClick={() => remove(path)} className="ibtn sm absolute top-1/2 right-1 !size-5 -translate-y-1/2 opacity-0 transition-opacity duration-100 group-hover/c:opacity-100 focus-visible:opacity-100"><X className="size-3.5" /></button>
      </Tooltip>
    </div>
  );
});

/** The Dock strip under the panes. It opens by itself while you drag something, so there is always a place to drop. */
export function Dock() {
  const t = useT();
  const items = useDock((s) => s.items); const open = useDock((s) => s.open); const clear = useDock((s) => s.clear);
  const dragging = useUI((s) => !!s.dragging); const ext = useUI((s) => s.extDrop.active);
  const show = open || dragging || ext;
  // forget files that no longer exist (moved or deleted elsewhere)
  useEffect(() => {
    if (!items.length) return; let off = false;
    void api.pathsExist(items).then((ok) => { if (off) return; const gone = items.filter((_, i) => ok[i] === false); if (gone.length) { gone.forEach((p) => useDock.getState().remove(p)); } }).catch(() => {});
    return () => { off = true; };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div aria-hidden={!show} className="grid flex-none transition-[grid-template-rows,opacity] duration-[250ms] ease-[var(--ease-decel)]" style={{ gridTemplateRows: show ? '1fr' : '0fr', opacity: show ? 1 : 0, visibility: show ? 'visible' : 'hidden' }}>
      <div className="min-h-0 overflow-hidden">
        <section data-dock-drop aria-label={t('dock.title')} className="dock-zone flex h-[4.25rem] items-center gap-3 rounded-lg border border-dashed border-outline px-3">
          <div className="flex flex-none items-center gap-2 text-on-surface-variant"><DockIcon className="size-5" /><span className="font-semibold text-on-surface">{t('dock.title')}</span>{items.length > 0 && <span className="rounded-full bg-primary/15 px-2 text-xs text-primary">{items.length}</span>}</div>
          {items.length === 0
            ? <div className="min-w-0 flex-1 truncate text-on-surface-variant">{t('dock.empty')}</div>
            : <div role="list" className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto py-1">{items.map((p) => <Chip key={p} path={p} />)}</div>}
          {items.length > 0 && <button type="button" className="btn flex-none" onClick={() => { clear(); toast(t('dock.cleared')); }}>{t('dock.clear')}</button>}
        </section>
      </div>
    </div>
  );
}
