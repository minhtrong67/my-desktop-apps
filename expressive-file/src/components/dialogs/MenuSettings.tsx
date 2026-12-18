import { useEffect, useMemo, useState } from 'react';
import { AppWindow, FolderOpen, Plus, RotateCcw, Terminal, Trash2 } from '../../lib/icons';
import { useSettings } from '../../store/settings';
import { useT } from '../../lib/i18n';
import { api } from '../../lib/api';
import { MENU_DEFS, menuOn } from '../../lib/menuCatalog';
import { appExists, appIcon, refreshApps, refreshShells, refreshVerbs, TERMINAL_ICON, useApps } from '../../lib/apps';
import { Select } from '../ui/Select';
import { SectionCard, SettingRow, Switch } from '../ui/Controls';
import { Button } from '../ui/Buttons';

const row = 'flex items-center gap-3 rounded-2xl bg-surface px-4 py-2.5';
const fileName = (p: string) => (p.split(/[\\/]/).pop() ?? p);
const baseName = (p: string) => fileName(p).replace(/\.[^.]+$/, '');
function Ico({ exe, wt }: { exe?: string; wt?: boolean }) {
  const u = wt ? TERMINAL_ICON : appIcon(exe);
  return u ? <img src={u} alt="" draggable={false} className="size-6 flex-none object-contain" /> : <AppWindow className="size-6 flex-none text-on-surface-variant" />;
}

/** which shell "Open in PowerShell" uses: a list of the shells and terminals installed on this PC */
function ShellChoice() {
  const t = useT(); const S = useSettings(); const shells = useApps((a) => a.shells); const def = useApps((a) => a.defaultShell); useApps((a) => a.icons);
  useEffect(() => { void refreshShells(); }, []);
  const label = (s: { name: string; version: string; kind: string }) => `${s.name}${s.version ? ' ' + s.version : ''}${s.kind === 'windows-powershell' ? ' · ' + t('shell.old') : s.kind === 'powershell' ? ' · ' + t('shell.new') : ''}`;
  const value = S.shellId === 'auto' || shells.some((s) => s.id === S.shellId) ? S.shellId : 'auto';
  return (
    <SectionCard title={t('menu.shell')} reset={['shellId']}>
      <SettingRow icon={Terminal} title={t('menu.shell.title')} desc={t('menu.shell.desc')}>
        <Select ariaLabel={t('menu.shell.title')} value={value} onChange={(v) => S.set({ shellId: v })} width={300}
          options={[{ value: 'auto', label: `${t('menu.shell.auto')}${shells.find((s) => s.id === def) ? ' · ' + shells.find((s) => s.id === def)!.name : ''}` }, ...shells.map((s) => ({ value: s.id, label: label(s) }))]} />
      </SettingRow>
    </SectionCard>
  );
}

/** the entries installed programs added to Explorer's menu: one switch each, applied at once */
function InstalledMenus() {
  const t = useT(); const S = useSettings(); const verbs = useApps((a) => a.verbs); useApps((a) => a.icons);
  useEffect(() => { void refreshVerbs(true); }, []);
  const groups = [['file', t('menu.file')], ['folder', t('menu.folder')], ['bg', t('menu.bg')], ['any', t('menu.scope.any')]] as const;
  return (
    <SectionCard title={t('menu.installed')} reset={['verbsOn']}>
      <p className="px-1 text-xs text-on-surface-variant">{t('menu.installed.hint')}</p>
      {verbs.length === 0 && <div className="rounded-2xl bg-surface px-5 py-3.5 text-on-surface-variant" data-setting>{t('menu.installed.none')}</div>}
      {groups.map(([g, title]) => {
        const list = verbs.filter((v) => v.scope === g); if (!list.length) return null;
        return (
          <div key={g} className="space-y-1">
            <div className="px-1 pt-2 text-xs font-medium text-on-surface-variant">{title}</div>
            {list.map((v) => (
              <label key={v.id} data-setting className={row}>
                <Ico exe={v.exe} />
                <span className="min-w-0 flex-1"><span className="block truncate">{v.label}</span><span className="block truncate text-xs text-on-surface-variant">{fileName(v.exe)}</span></span>
                <Switch label={v.label} checked={!!S.verbsOn[v.id]} onChange={(on) => S.set({ verbsOn: { ...S.verbsOn, [v.id]: on } })} />
              </label>
            ))}
          </div>
        );
      })}
    </SectionCard>
  );
}

/** programs of the "Open with" submenu: detected ones with a switch, and an "Add a program" button that opens the file picker (no typing) */
function OpenWithApps() {
  const t = useT(); const S = useSettings(); const known = useApps((a) => a.known).filter((a) => a.role === 'editor' || a.role === 'file-editor');
  useApps((a) => a.icons); useApps((a) => a.exists);
  const add = async () => {
    const e = await api.pickExe().catch(() => null); if (!e) return;
    if (S.openApps.some((a) => a.exe.toLowerCase() === e.toLowerCase())) return;
    S.set({ openApps: [...S.openApps, { id: 'a' + Date.now().toString(36), name: baseName(e), exe: e }] }); void refreshApps();
  };
  return (
    <SectionCard title={t('menu.apps')} reset={['openApps', 'appsHidden']}>
      <p className="px-1 text-xs text-on-surface-variant">{t('menu.apps.hint')}</p>
      {known.length === 0 && S.openApps.length === 0 && <div className="rounded-2xl bg-surface px-5 py-3.5 text-on-surface-variant" data-setting>{t('menu.apps.none')}</div>}
      {known.map((a) => (
        <label key={a.id} data-setting className={row}>
          <Ico exe={a.exe} />
          <span className="min-w-0 flex-1"><span className="block truncate">{a.name}</span><span className="block truncate text-xs text-on-surface-variant">{fileName(a.exe)}</span></span>
          <Switch label={a.name} checked={!S.appsHidden.includes(a.id)} onChange={(v) => S.set({ appsHidden: v ? S.appsHidden.filter((x) => x !== a.id) : [...S.appsHidden, a.id] })} />
        </label>
      ))}
      {S.openApps.map((a) => (
        <div key={a.id} data-setting className={row}>
          <Ico exe={a.exe} />
          <span className="min-w-0 flex-1"><span className="block truncate">{a.name}</span><span className="block truncate text-xs text-on-surface-variant">{appExists(a.exe) ? fileName(a.exe) : t('menu.apps.gone')}</span></span>
          <button type="button" className="ibtn sm ripple" aria-label={t('cmd.delete')} onClick={() => S.set({ openApps: S.openApps.filter((x) => x.id !== a.id) })}><Trash2 /></button>
        </div>
      ))}
      <div className="flex justify-end pt-1"><Button tone="tonal" small icon={FolderOpen} label={t('menu.apps.add')} onClick={() => void add()} /></div>
    </SectionCard>
  );
}

type ArgMode = 'item' | 'folder' | 'none' | 'custom';
const ARGS: Record<Exclude<ArgMode, 'custom'>, string> = { item: '{path}', folder: '{dir}', none: '' };
const BROWSE = '__browse__';

/** your own commands: pick a program from the list (or browse for one), say what it should open, name it. No paths to type. */
function CustomCommands() {
  const t = useT(); const S = useSettings(); const known = useApps((a) => a.known).filter((a) => a.role !== 'system'); const shells = useApps((a) => a.shells);
  useApps((a) => a.icons);
  const [f, setF] = useState({ program: '', label: '', scope: 'any' as 'file' | 'folder' | 'any' | 'bg', mode: 'item' as ArgMode, args: '{path}' });
  const [open, setOpen] = useState(false);
  const programs = useMemo(() => {
    const seen = new Set<string>(); const out: { exe: string; name: string }[] = [];
    const push = (exe: string, name: string) => { const k = exe.toLowerCase(); if (!seen.has(k)) { seen.add(k); out.push({ exe, name }); } };
    known.forEach((a) => push(a.exe, a.name)); S.openApps.forEach((a) => push(a.exe, a.name)); shells.filter((s) => s.id !== 'wt').forEach((s) => push(s.exe, s.name));
    return out;
  }, [known, S.openApps, shells]);
  const chosen = programs.find((p) => p.exe.toLowerCase() === f.program.toLowerCase());
  const pickProgram = async (v: string) => {
    let exe = v, name = programs.find((p) => p.exe === v)?.name ?? '';
    if (v === BROWSE) { const e = await api.pickExe().catch(() => null); if (!e) return; exe = e; name = baseName(e); }
    setF((o) => ({ ...o, program: exe, label: o.label && o.label !== `${t('menu.openWith')} ${o.program ? baseName(o.program) : ''}`.trim() ? o.label : name }));
  };
  const add = () => {
    if (!f.program || !f.label.trim()) return;
    S.set({ customMenu: [...S.customMenu, { id: 'c' + Date.now().toString(36), label: f.label.trim(), program: f.program, args: f.mode === 'custom' ? f.args : ARGS[f.mode], scope: f.scope }] });
    setF({ program: '', label: '', scope: f.scope, mode: 'item', args: '{path}' }); setOpen(false);
  };
  const modeLabel = (m: ArgMode) => t('menu.pass.' + m);
  return (
    <SectionCard title={t('menu.custom')} reset={['customMenu']}>
      {S.customMenu.length === 0 && !open && <div className="rounded-2xl bg-surface px-5 py-3.5 text-on-surface-variant" data-setting>{t('menu.none')}</div>}
      {S.customMenu.map((c) => (
        <div key={c.id} data-setting className={row}>
          <Ico exe={c.program} />
          <div className="min-w-0 flex-1"><div className="truncate">{c.label}</div><div className="truncate text-xs text-on-surface-variant">{baseName(c.program)} · {t('menu.scope.' + c.scope)}{c.args ? ' · ' + c.args : ''}</div></div>
          <button type="button" className="ibtn sm ripple" aria-label={t('cmd.delete')} onClick={() => S.set({ customMenu: S.customMenu.filter((x) => x.id !== c.id) })}><Trash2 /></button>
        </div>
      ))}
      {open ? (
        <div className="grid gap-3 rounded-2xl bg-surface p-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <div className="mb-1 text-xs text-on-surface-variant">{t('menu.program')}</div>
            <Select ariaLabel={t('menu.program')} value={chosen ? chosen.exe : f.program ? f.program : ''} onChange={(v) => void pickProgram(v)} width={460}
              options={[...(f.program && !chosen ? [{ value: f.program, label: baseName(f.program) }] : []), ...(f.program ? [] : [{ value: '', label: t('menu.program.pick') }]), ...programs.map((p) => ({ value: p.exe, label: p.name })), { value: BROWSE, label: t('menu.apps.browse') + '…' }]} />
          </div>
          <label className="block"><div className="mb-1 text-xs text-on-surface-variant">{t('menu.label')}</div>
            <input className="field" value={f.label} placeholder={chosen?.name ?? ''} onChange={(e) => setF({ ...f, label: e.target.value })} aria-label={t('menu.label')} /></label>
          <div><div className="mb-1 text-xs text-on-surface-variant">{t('menu.scope')}</div>
            <Select ariaLabel={t('menu.scope')} value={f.scope} onChange={(v) => setF({ ...f, scope: v })} width={230} options={(['any', 'file', 'folder', 'bg'] as const).map((v) => ({ value: v, label: t('menu.scope.' + v) }))} /></div>
          <div className="sm:col-span-2"><div className="mb-1 text-xs text-on-surface-variant">{t('menu.pass')}</div>
            <Select ariaLabel={t('menu.pass')} value={f.mode} onChange={(v) => setF({ ...f, mode: v })} width={460} options={(['item', 'folder', 'none', 'custom'] as const).map((m) => ({ value: m, label: modeLabel(m) }))} />
            {f.mode === 'custom' && <><input className="field mt-2 font-mono" spellCheck={false} value={f.args} onChange={(e) => setF({ ...f, args: e.target.value })} aria-label={t('menu.args')} /><p className="mt-1 text-xs text-on-surface-variant">{t('menu.hint')}</p></>}
          </div>
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button tone="text" small label={t('common.cancel')} onClick={() => setOpen(false)} />
            <Button tone="filled" small icon={Plus} label={t('menu.add')} disabled={!f.program || !f.label.trim()} onClick={add} />
          </div>
        </div>
      ) : (
        <div className="flex justify-end pt-1"><Button tone="tonal" small icon={Plus} label={t('menu.add')} onClick={() => setOpen(true)} /></div>
      )}
    </SectionCard>
  );
}

export function MenuPrefs() {
  const t = useT(); const S = useSettings();
  const groups = [['file', t('menu.file')], ['folder', t('menu.folder')], ['bg', t('menu.bg')]] as const;
  return (
    <>
      <SectionCard title={t('menu.native')} reset={['nativeMenu']}>
        <SettingRow icon={AppWindow} title={t('menu.native.title')} desc={t('menu.native.desc')}>
          <Switch label={t('menu.native.title')} checked={S.nativeMenu} onChange={(v) => S.set({ nativeMenu: v })} />
        </SettingRow>
      </SectionCard>
      <div className={S.nativeMenu ? 'pointer-events-none opacity-45 select-none' : ''} aria-disabled={S.nativeMenu}>
        {S.nativeMenu && <p className="mb-3 px-1 text-xs text-on-surface-variant">{t('menu.native.off')}</p>}
        {groups.map(([g, title]) => (
          <SectionCard key={g} title={title} reset={['menu']}>
            <div className="grid gap-1 sm:grid-cols-2">
              {MENU_DEFS.filter((d) => d.group === g).map((d) => (
                <label key={d.id} data-setting className="flex items-center justify-between gap-3 rounded-2xl bg-surface px-4 py-2.5">
                  <span className="truncate">{t(d.key)}</span>
                  <Switch label={t(d.key)} checked={menuOn(d.id)} onChange={(v) => S.set({ menu: { ...S.menu, [d.id]: v } })} />
                </label>
              ))}
            </div>
          </SectionCard>
        ))}
        <ShellChoice />
        <InstalledMenus />
        <OpenWithApps />
        <CustomCommands />
        <div data-setting className="flex justify-end"><Button tone="text" small icon={RotateCcw} label={t('menu.reset')} onClick={() => S.set({ menu: {}, customMenu: [], verbsOn: {}, openApps: [], appsHidden: [], shellId: 'auto' })} /></div>
      </div>
    </>
  );
}
