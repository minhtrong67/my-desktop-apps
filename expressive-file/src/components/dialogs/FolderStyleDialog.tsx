import { memo, useEffect, useMemo, useState } from 'react';
import { Ban, Check, Palette, Pipette, RotateCcw, Search } from '../../lib/icons';
import { closeModal, useUI } from '../../store/ui';
import { useSettings } from '../../store/settings';
import { pk, baseName } from '../../lib/paths';
import { PALETTE, validHex } from '../../lib/theme';
import { type FolderDesign } from '../../lib/folderDesign';
import { loadSymbols, type IconSet } from '../../lib/iconLibs';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Buttons';
import { FolderIcon } from '../FolderIcon';

const STEP = 96;
/** grey placeholders with the size of the real icon cells, so nothing moves when the symbol set finishes loading */
const Skeleton = ({ n }: { n: number }) => <>{Array.from({ length: n }, (_, i) => <span key={i} className="h-11 rounded-xl bg-on-surface/6" />)}</>;

/** Material Symbols grid, paginated while scrolling. */
const SymbolGrid = memo(function SymbolGrid({ q, current, onPick }: { q: string; current?: string; onPick: (name: string) => void }) {
  const [set, setSet] = useState<IconSet | null>(null);
  const [limit, setLimit] = useState(STEP);
  useEffect(() => { let off = false; void loadSymbols().then((s) => !off && setSet(s)); return () => { off = true; }; }, []);
  useEffect(() => setLimit(STEP), [q]);
  const matches = useMemo(() => { if (!set) return []; const s = q.trim().toLowerCase(); return s ? set.names.filter((_, i) => set.search[i].includes(s)) : set.names; }, [set, q]);
  return (
    <div className="grid h-[14rem] grid-cols-8 content-start gap-1.5 overflow-x-hidden overflow-y-auto pr-1 [contain:content]" onScroll={(e) => { const el = e.currentTarget; if (el.scrollTop + el.clientHeight > el.scrollHeight - 240) setLimit((l) => Math.min(l + STEP, matches.length)); }}>
      {!set && <Skeleton n={40} />}
      {set && matches.length === 0 && <div className="col-span-full py-8 text-center text-on-surface-variant">—</div>}
      {matches.slice(0, limit).map((n) => { const v = set!.get(n); if (!v) return null; return (
        <button key={n} type="button" title={set!.label(n)} onClick={() => onPick(n)} className={`ripple grid h-11 place-items-center rounded-xl ${current === 'sym:' + n ? 'bg-secondary-container text-on-secondary-container' : 'hover:bg-on-surface/8'}`}>
          <svg viewBox={`0 ${v.o} ${v.w} ${v.h}`} width="24" height="24" fill="currentColor"><path d={v.path} /></svg>
        </button>
      ); })}
    </div>
  );
});

/** Per-folder look: a colour and a Material Symbol on the folder. Edits are a draft until Save. */
export function FolderStyleDialog() {
  const lang = useSettings((s) => s.lang);
  const L = (en: string, vi: string) => (lang === 'vi' ? vi : en);
  const p = useUI((s) => s.modals.folderStyle) as { paths: string[] } | undefined;
  const styles = useSettings((s) => s.folderStyles);
  const paths = p?.paths ?? [];
  const [draft, setDraft] = useState<FolderDesign>({});
  const [initFor, setInitFor] = useState<unknown>(null);
  const [q, setQ] = useState('');
  const [hex, setHex] = useState('');
  if (p && initFor !== p) { // dialog just opened: start from the design of the first selected folder
    const init: FolderDesign = (paths.length ? styles[pk(paths[0])] : undefined) ?? {};
    setInitFor(p); setDraft({ color: init.color, icon: init.icon, vec: init.vec }); setQ(''); setHex(init.color ?? '');
  }
  const apply = (patch: Partial<FolderDesign>) => setDraft((d) => { const o: Record<string, unknown> = { ...d }; for (const [k, v] of Object.entries(patch)) { if (v === undefined) delete o[k]; else o[k] = v; } return o as FolderDesign; });
  const save = () => {
    const next = { ...useSettings.getState().folderStyles };
    const clean: FolderDesign = {}; if (draft.color) clean.color = draft.color; if (draft.vec) { clean.icon = draft.icon; clean.vec = draft.vec; }
    for (const path of paths) { const k = pk(path); if (Object.keys(clean).length === 0) delete next[k]; else next[k] = { ...clean }; }
    useSettings.getState().set({ folderStyles: next });
    closeModal('folderStyle');
  };
  const pickSymbol = async (nm: string) => { const v = (await loadSymbols()).get(nm); if (v) apply({ icon: 'sym:' + nm, vec: { p: v.path, w: v.w, h: v.h, o: v.o } }); };
  const pickColor = (c: string) => { setHex(c); apply({ color: c }); };
  const name = paths.length === 1 ? baseName(paths[0]) : L(`${paths.length} folders`, `${paths.length} thư mục`);

  return (
    <Modal open={!!p} onClose={() => closeModal('folderStyle')} title={L('Customize folder', 'Tùy chỉnh thư mục')} icon={Palette} width={760}
      footer={<><Button tone="tonal" icon={RotateCcw} label={L('Reset to default', 'Đặt lại mặc định')} onClick={() => { setDraft({}); setHex(''); }} /><span className="flex-1" /><Button tone="tonal" label={L('Cancel', 'Hủy')} onClick={() => closeModal('folderStyle')} /><Button tone="filled" icon={Check} label={L('Save', 'Lưu')} onClick={save} data-autofocus /></>}>
      <div className="grid gap-6 overflow-x-hidden px-6 pb-2 md:grid-cols-[12rem_minmax(0,1fr)]">
        <aside className="flex flex-col items-center gap-3">
          <div className="grid size-44 place-items-center rounded-[28px] bg-surface"><FolderIcon size={120} design={draft} /></div>
          <div className="max-w-full truncate text-center text-base font-medium" title={name}>{name}</div>
        </aside>
        <section className="min-w-0">
          <div className="mb-2 text-xs font-medium tracking-wide text-primary">{L('Colour', 'Màu')}</div>
          <div className="grid grid-cols-9 gap-2">
            <button type="button" title={L('Default (Material You)', 'Mặc định (Material You)')} onClick={() => { setHex(''); apply({ color: undefined }); }} className={`swatch !h-9 !w-full !rounded-xl bg-primary ${!draft.color ? 'on' : ''}`}>{!draft.color && <Check className="size-4 text-on-primary" />}</button>
            {PALETTE.map((c) => { const on = draft.color?.toLowerCase() === c.hex.toLowerCase(); return <button key={c.hex} type="button" title={lang === 'vi' ? c.vi : c.en} onClick={() => pickColor(c.hex)} className={`swatch !h-9 !w-full !rounded-xl ${on ? 'on' : ''}`} style={{ background: c.hex }}>{on && <Check className="size-4 text-white" />}</button>; })}
            <label className="swatch relative !h-9 !w-full cursor-pointer !rounded-xl bg-surface-container-highest" title={L('Custom colour', 'Màu tùy chọn')}><Pipette className="size-4" /><input type="color" className="absolute inset-0 size-full cursor-pointer opacity-0" value={validHex(hex) ? hex : '#6750A4'} onChange={(e) => pickColor(e.target.value)} /></label>
          </div>
          <div className="mt-5 mb-2 flex items-center gap-2">
            <span className="text-xs font-medium tracking-wide text-primary">{L('Icon', 'Biểu tượng')}</span><span className="flex-1" />
            <Button tone="text" small icon={Ban} label={L('Remove icon', 'Bỏ biểu tượng')} disabled={!draft.vec} onClick={() => apply({ icon: undefined, vec: undefined })} />
          </div>
          <label className="input-box mb-2 !rounded-full"><Search className="size-5 text-on-surface-variant" /><input className="h-full min-w-0 flex-1 bg-transparent px-2 outline-none" placeholder={L('Search Material Symbols', 'Tìm trong Material Symbols')} value={q} onChange={(e) => setQ(e.target.value)} /></label>
          <SymbolGrid q={q} current={draft.icon} onPick={(n) => void pickSymbol(n)} />
        </section>
      </div>
    </Modal>
  );
}
