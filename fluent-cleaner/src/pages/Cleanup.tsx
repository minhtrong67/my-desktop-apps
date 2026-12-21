import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, errText, pickFolders, type CleanupGroup, type DupGroup, type EmptyDir, type ExecItem, type FileRec, type JournalRow } from "../lib/api";
import { useApp, useTaskProgress } from "../lib/app";
import { baseName, fmtDate, fmtNum, fmtSize, PALETTE, parentDir } from "../lib/format";
import { useSettings, useT } from "../lib/settings";
import { Badge, Checkbox, DataList, Empty, KeepAlive, NumberBox, PageHead, ProgressInfo, ScanCard, Stat, Tabs, Tile, useConfirm, useTaskEta, type Col , SkeletonList } from "../components/ui";
import { FileTile } from "../components/visual";
import { Broom, Check, ChevronDown, Download, Eraser, Globe, Layers, Plus, Recycle, Stop, Trash } from "../components/icons";
import { usePageActive } from "../lib/page";
import { RowActions, useGuard } from "../components/file-actions";

type Tab = "smart" | "dups" | "large" | "empty" | "journal";

/** Confirm, run and report a cleanup. */
function useCleaner(onDone: () => void) {
  const t = useT();
  const { toast } = useApp();
  const { settings } = useSettings();
  const [ask, dialog] = useConfirm();
  const safe = useGuard();
  const [running, setRunning] = useState(false);
  const prog = useTaskProgress("exec", running);
  const eta = useTaskEta(running, prog && prog.total ? prog.done / prog.total : null);

  const run = async (items: ExecItem[]) => {
    if (!items.length) return;
    if (!(await safe(items.map((i) => i.path)))) return;
    const total = items.reduce((s, i) => s + i.size, 0);
    const perm = settings.deleteMode === "permanent";
    const ok = await ask({
      title: perm ? t("Delete permanently?") : t("Move to Recycle Bin?"),
      confirm: perm ? t("Delete") : t("Clean up"),
      danger: perm,
      body: (
        <>
          <p>{t("{n} items · {size}", { n: fmtNum(items.length), size: fmtSize(total) })}</p>
          <p className="muted">{perm ? t("This cannot be undone.") : t("Empty the Recycle Bin to free the space.")}</p>
        </>
      ),
    });
    if (!ok) return;
    setRunning(true);
    try {
      const r = await api.exec(items, settings.deleteMode);
      toast(r.failed.length ? "info" : "ok", `${fmtSize(r.freed)}${r.failed.length ? ` · ${t("{n} failed", { n: r.failed.length })}` : ""}`);
      onDone();
    } catch (e) {
      toast("error", errText(e));
    } finally {
      setRunning(false);
    }
  };
  return { run, running, prog, eta, dialog };
}

export default function Cleanup() {
  const t = useT();
  const { settings } = useSettings();
  const [tab, setTab] = useState<Tab>("smart");
  return (
    <div className="wrap-fill">
      <PageHead title={t("Cleanup")} sub={t("Nothing is removed until you confirm.")}>
        <Badge kind={settings.deleteMode === "trash" ? "ok" : "warn"}>{settings.deleteMode === "trash" ? t("Recycle Bin") : t("Permanent")}</Badge>
      </PageHead>
      <Tabs
        value={tab}
        onChange={setTab}
        options={[
          { value: "smart", label: t("Smart") },
          { value: "dups", label: t("Duplicates") },
          { value: "large", label: t("Large files") },
          { value: "empty", label: t("Empty folders") },
          { value: "journal", label: t("Journal") },
        ]}
      />
      <KeepAlive active={tab} views={{ smart: () => <Smart />, dups: () => <Dups />, large: () => <Large />, empty: () => <EmptyDirs />, journal: () => <Journal /> }} />
    </div>
  );
}

function ActionBar({ size, count, unit, busy, label, onClick, eta }: { size?: number; count: number; unit: string; busy: boolean; label: string; onClick: () => void; eta?: { elapsed: number; percent: number | null; left: number | null } }) {
  if (count === 0 && !busy) return null;
  return (
    <div className="actionbar fade-in">
      {busy && eta ? (
        <div className="grow">
          <ProgressInfo eta={eta} />
        </div>
      ) : (
        <span className="grow">
          {size != null && <b className="num">{fmtSize(size)}</b>} <span className="muted">· {fmtNum(count)} {unit}</span>
        </span>
      )}
      <button className="btn btn-primary" disabled={busy} onClick={onClick}>
        <Trash /> {label}
      </button>
    </div>
  );
}

function groupIcon(key: string): ReactNode {
  if (/temp|log|dump|report/i.test(key)) return <Eraser />;
  if (/browser/i.test(key)) return <Globe />;
  if (/download/i.test(key)) return <Download />;
  if (/recycle/i.test(key)) return <Recycle />;
  if (/cache/i.test(key)) return <Layers />;
  return <Broom />;
}

// ---------- smart ----------

// One scan at a time, shared by every visit to the tab, so leaving and coming back never starts a second one.
let smartScan: { days: number; promise: Promise<CleanupGroup[]> } | null = null;


function Smart() {
  const t = useT();
  const { toast } = useApp();
  const { settings } = useSettings();
  const [groups, setGroups] = useState<CleanupGroup[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<string | null>(null);

  const prog = useTaskProgress("cleanup", busy);
  const eta = useTaskEta(busy, prog ? prog.n / 5 : 0);

  const scan = useCallback(async () => {
    setBusy(true);
    try {
      if (!smartScan || smartScan.days !== settings.downloadDays) {
        const promise = api.cleanupScan(settings.downloadDays);
        smartScan = { days: settings.downloadDays, promise };
        promise.then(() => (smartScan = null), () => (smartScan = null));
      }
      const g = await smartScan.promise;
      setGroups(g);
      setSel(new Set(g.filter((x) => x.risk === "safe").flatMap((x) => x.items.filter((i) => i.selectable).map((i) => i.id))));
    } catch (e) {
      const m = errText(e);
      if (m !== "Cancelled") toast("error", m);
    } finally {
      setBusy(false);
    }
  }, [settings.downloadDays, toast]);

  useEffect(() => {
    scan();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cleaner = useCleaner(() => {
    scan();
  });
  const chosen = useMemo(() => (groups ?? []).flatMap((g) => g.items).filter((i) => sel.has(i.id)), [groups, sel]);

  const toggleGroup = (g: CleanupGroup, on: boolean) => {
    const n = new Set(sel);
    g.items.filter((i) => i.selectable).forEach((i) => (on ? n.add(i.id) : n.delete(i.id)));
    setSel(n);
  };

  if (!groups) {
    return <ScanCard title={t("Looking for junk…")} text={t("Temp files, caches, browsers and downloads.")} eta={eta} onStop={() => api.cancel("cleanup")} />;
  }

  const total = groups.reduce((s, g) => s + g.total, 0);
  return (
    <>
      <div className="row-wrap">
        <Stat label={t("Can be freed")} value={fmtSize(total)} />
        <div className="grow" />
        <button className="btn" onClick={scan} disabled={busy}>
          {busy ? t("Scanning…") : t("Scan again")}
        </button>
      </div>
      <div className="scroll stack" style={{ gap: 10, margin: "0 -6px", padding: "0 6px 6px" }}>
        {groups.map((g, gi) => {
          const selectable = g.items.filter((i) => i.selectable);
          const n = selectable.filter((i) => sel.has(i.id)).length;
          const expanded = open === g.key;
          return (
            <div key={g.key} className="card">
              <div className="set-row" style={{ cursor: "default" }} onClick={() => setOpen(expanded ? null : g.key)}>
                <Checkbox checked={selectable.length > 0 && n === selectable.length} mixed={n > 0 && n < selectable.length} disabled={selectable.length === 0} onChange={(v) => toggleGroup(g, v)} />
                <Tile icon={groupIcon(g.key)} color={PALETTE[gi % PALETTE.length]} size="sm" />
                <div className="t">
                  <div className="row">
                    <b>{g.title}</b>
                    {g.risk === "review" && <Badge kind="warn">{t("Review")}</Badge>}
                  </div>
                  <div className="d ell">{g.description}</div>
                </div>
                <b className="num">{fmtSize(g.total)}</b>
                <ChevronDown style={{ width: 14, height: 14, transform: expanded ? "rotate(180deg)" : undefined, transition: "transform .15s" }} />
              </div>
              {expanded && (
                <div style={{ borderTop: "1px solid var(--stroke)", maxHeight: 320, overflow: "auto", background: "var(--hover)" }}>
                  {g.items.length === 0 && <div className="muted pad">{t("Nothing found.")}</div>}
                  {g.items.map((i) => (
                    <div key={i.id} className="set-row" style={{ minHeight: 44, paddingTop: 6, paddingBottom: 6 }}>
                      <Checkbox
                        checked={sel.has(i.id)}
                        disabled={!i.selectable}
                        onChange={(v) => {
                          const s = new Set(sel);
                          v ? s.add(i.id) : s.delete(i.id);
                          setSel(s);
                        }}
                      />
                      <div className="t" title={i.path}>
                        <div className="ell">{i.label}</div>
                        {i.note && <div className="d ell">{i.note}</div>}
                      </div>
                      <span className="num">{fmtSize(i.size)}</span>
                      <RowActions path={i.path} canOpen={false} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <ActionBar
        size={chosen.reduce((s, i) => s + i.size, 0)}
        count={chosen.length}
        unit={t("items")}
        busy={cleaner.running}
        eta={cleaner.eta}
        label={t("Clean")}
        onClick={() => cleaner.run(chosen.map((i) => ({ path: i.path, kind: i.kind, size: i.size })))}
      />
      {cleaner.dialog}
    </>
  );
}

// ---------- folders picker ----------

function useRoots() {
  const t = useT();
  const [roots, setRoots] = useState<string[]>([]);
  useEffect(() => {
    api.defaultRoots().then(setRoots).catch(() => {});
  }, []);
  const add = async () => {
    const p = await pickFolders(t("Add folders to check"));
    if (p.length) setRoots((r) => [...new Set([...r, ...p])]);
  };
  const ui = (
    <div className="row-wrap" style={{ gap: 6 }}>
      {roots.map((r) => (
        <span key={r} className="badge" style={{ height: 26, gap: 6, paddingRight: 4 }}>
          <span className="ell" style={{ maxWidth: 220 }} title={r}>{r}</span>
          <button className="btn btn-ghost btn-icon btn-sm" style={{ width: 18, height: 18 }} onClick={() => setRoots(roots.filter((x) => x !== r))}>
            ×
          </button>
        </span>
      ))}
      <button className="btn btn-sm" onClick={add}>
        <Plus /> {t("Add folder")}
      </button>
    </div>
  );
  return { roots, ui };
}

function Panel({ roots, children, busy, action, stop, eta, hint }: { roots: ReactNode; children?: ReactNode; busy: boolean; action: ReactNode; stop: () => void; eta: { elapsed: number; percent: number | null; left: number | null }; hint?: string }) {
  const t = useT();
  return (
    <div className="card pad stack" style={{ gap: 10 }}>
      {roots}
      <div className="row-wrap">
        {children}
        <div className="grow" />
        {busy ? (
          <button className="btn" onClick={stop}>
            <Stop /> {t("Stop")}
          </button>
        ) : (
          action
        )}
      </div>
      {busy && <ProgressInfo eta={eta} hint={hint} />}
    </div>
  );
}

/** Items seen in the last scan of these folders, used to estimate progress. Null when unknown. */
function useExpected(roots: string[], field: "files" | "dirs") {
  const [n, setN] = useState<number | null>(null);
  useEffect(() => {
    const key = (p: string) => p.replace(/[\\/]+$/, "").toLowerCase();
    api
      .historyList()
      .then((h) => {
        let sum = 0;
        for (const r of roots) {
          const m = h.find((x) => x.complete && key(x.root) === key(r));
          if (!m) return setN(null);
          sum += m[field];
        }
        setN(sum || null);
      })
      .catch(() => setN(null));
  }, [roots, field]);
  return n;
}

// ---------- duplicates ----------

function Dups() {
  const t = useT();
  const { toast } = useApp();
  const { roots, ui } = useRoots();
  const [minMb, setMinMb] = useState(1);
  const [busy, setBusy] = useState(false);
  const [groups, setGroups] = useState<DupGroup[] | null>(null);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const prog = useTaskProgress("dups", busy);

  const find = async () => {
    setBusy(true);
    try {
      const g = await api.dups(roots, Math.round(minMb * 1024 * 1024));
      setGroups(g);
      const n = new Set<string>();
      g.forEach((x) => [...x.files].sort((a, b) => a.mtime - b.mtime).slice(1).forEach((f) => n.add(f.path)));
      setSel(n);
    } catch (e) {
      const m = errText(e);
      if (m !== "Cancelled") toast("error", m);
    } finally {
      setBusy(false);
    }
  };
  const cleaner = useCleaner(() => setGroups(null));

  const sizes = new Map<string, number>();
  groups?.forEach((g) => g.files.forEach((f) => sizes.set(f.path, g.size)));
  const chosen = [...sel].filter((p) => sizes.has(p));
  const wasted = groups?.reduce((s, g) => s + g.wasted, 0) ?? 0;
  const hashing = prog?.phase === "hash" && prog.total > 0;
  const etaWalk = useTaskEta(busy && !hashing, null);
  const etaHash = useTaskEta(busy && hashing, hashing ? prog!.done / prog!.total : null);
  const hint = prog?.phase === "hash" ? t("Comparing {a} of {b}", { a: fmtNum(prog.done), b: fmtNum(prog.total) }) : t("Reading folders · {n} files", { n: fmtNum(prog?.seen ?? 0) });

  return (
    <>
      <Panel
        roots={ui}
        busy={busy}
        stop={() => api.cancel("dups")}
        eta={hashing ? etaHash : etaWalk}
        hint={hint}
        action={
          <button className="btn btn-primary" disabled={roots.length === 0} onClick={find}>
            {t("Find duplicates")}
          </button>
        }
      >
        <span className="muted">{t("Ignore files under")}</span>
        <NumberBox value={minMb} min={0} step={0.5} width={44} onChange={setMinMb} />
        <span className="muted">MB</span>
      </Panel>

      {groups &&
        (groups.length === 0 ? (
          <Empty icon={<Check />} title={t("No duplicates found")} />
        ) : (
          <>
            <div className="row-wrap">
              <Stat label={t("Wasted space")} value={fmtSize(wasted)} />
              <span className="muted">{t("{n} groups", { n: fmtNum(groups.length) })}</span>
            </div>
            <div className="scroll stack" style={{ gap: 10, margin: "0 -6px", padding: "0 6px 6px" }}>
              {groups.slice(0, 200).map((g, i) => {
                const allSel = g.files.every((f) => sel.has(f.path));
                return (
                  <div key={i} className="card">
                    <div className="set-row" style={{ minHeight: 44 }}>
                      <FileTile ext={g.files[0].path.split(".").pop()} />
                      <div className="t">
                        <b className="ell" style={{ display: "block" }}>{baseName(g.files[0].path)}</b>
                        <div className="d">{t("{n} copies · {size} each", { n: g.files.length, size: fmtSize(g.size) })}</div>
                      </div>
                      {allSel && <Badge kind="danger">{t("All copies selected")}</Badge>}
                    </div>
                    {g.files.map((f) => (
                      <div key={f.path} className="set-row" style={{ minHeight: 40, paddingTop: 4, paddingBottom: 4 }}>
                        <Checkbox
                          checked={sel.has(f.path)}
                          onChange={(v) => {
                            const n = new Set(sel);
                            v ? n.add(f.path) : n.delete(f.path);
                            setSel(n);
                          }}
                        />
                        <span className="t ell sel" title={f.path}>{parentDir(f.path)}</span>
                        <span className="muted">{fmtDate(f.mtime)}</span>
                        <RowActions path={f.path} />
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
            <ActionBar
              size={chosen.reduce((s, p) => s + (sizes.get(p) ?? 0), 0)}
              count={chosen.length}
              unit={t("files")}
              busy={cleaner.running}
        eta={cleaner.eta}
              label={t("Remove")}
              onClick={() => cleaner.run(chosen.map((p) => ({ path: p, kind: "path" as const, size: sizes.get(p) ?? 0 })))}
            />
          </>
        ))}
      {cleaner.dialog}
    </>
  );
}

// ---------- large files ----------

function Large() {
  const t = useT();
  const { toast } = useApp();
  const { roots, ui } = useRoots();
  const [minMb, setMinMb] = useState(500);
  const [busy, setBusy] = useState(false);
  const [files, setFiles] = useState<FileRec[] | null>(null);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const prog = useTaskProgress("large", busy);
  const expected = useExpected(roots, "files");
  const eta = useTaskEta(busy, expected && prog ? prog.seen / expected : null);
  const cleaner = useCleaner(() => setFiles((f) => f && f.filter((x) => !sel.has(x.path))));

  const find = async () => {
    setBusy(true);
    try {
      setFiles(await api.largeFiles(roots, Math.round(minMb * 1024 * 1024)));
      setSel(new Set());
    } catch (e) {
      const m = errText(e);
      if (m !== "Cancelled") toast("error", m);
    } finally {
      setBusy(false);
    }
  };
  const chosen = (files ?? []).filter((f) => sel.has(f.path));
  const flip = (p: string) => {
    const n = new Set(sel);
    n.has(p) ? n.delete(p) : n.add(p);
    setSel(n);
  };

  const cols: Col<FileRec>[] = [
    { key: "cb", width: "28px", render: (f) => <Checkbox checked={sel.has(f.path)} onChange={() => flip(f.path)} /> },
    {
      key: "n",
      label: t("Name"),
      width: "minmax(180px,1fr)",
      render: (f) => (
        <>
          <FileTile ext={f.ext} />
          <div style={{ minWidth: 0 }} title={f.path}>
            <div className="ell">{baseName(f.path)}</div>
            <div className="ell faint">{parentDir(f.path)}</div>
          </div>
        </>
      ),
    },
    { key: "s", label: t("Size"), width: "90px", right: true, render: (f) => <b className="num">{fmtSize(f.size)}</b> },
    { key: "d", label: t("Modified"), width: "110px", render: (f) => <span className="muted">{fmtDate(f.mtime)}</span> },
    { key: "a", width: "100px", right: true, render: (f) => <RowActions path={f.path} /> },
  ];

  return (
    <>
      <Panel
        roots={ui}
        busy={busy}
        stop={() => api.cancel("large")}
        eta={eta}
        hint={t("{n} files checked", { n: fmtNum(prog?.seen ?? 0) })}
        action={
          <button className="btn btn-primary" disabled={roots.length === 0} onClick={find}>
            {t("Find large files")}
          </button>
        }
      >
        <span className="muted">{t("Larger than")}</span>
        <NumberBox value={minMb} min={1} step={100} width={52} onChange={(v) => setMinMb(Math.round(v))} />
        <span className="muted">MB</span>
      </Panel>
      {files &&
        (files.length === 0 ? (
          <Empty icon={<Check />} title={t("No large files found")} />
        ) : (
          <>
            <DataList cols={cols} rows={files} rowKey={(f) => f.path} rowHeight={52} virtual selected={(f) => sel.has(f.path)} />
            <ActionBar
              size={chosen.reduce((s, f) => s + f.size, 0)}
              count={chosen.length}
              unit={t("files")}
              busy={cleaner.running}
        eta={cleaner.eta}
              label={t("Remove")}
              onClick={() => cleaner.run(chosen.map((f) => ({ path: f.path, kind: "path" as const, size: f.size })))}
            />
          </>
        ))}
      {cleaner.dialog}
    </>
  );
}

// ---------- empty folders ----------

function EmptyDirs() {
  const t = useT();
  const { toast } = useApp();
  const { roots, ui } = useRoots();
  const [busy, setBusy] = useState(false);
  const [dirs, setDirs] = useState<EmptyDir[] | null>(null);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const prog = useTaskProgress("empty", busy);
  const expected = useExpected(roots, "dirs");
  const eta = useTaskEta(busy, expected && prog ? prog.seen / expected : null);
  const cleaner = useCleaner(() => setDirs((d) => d && d.filter((x) => !sel.has(x.path))));

  const find = async () => {
    setBusy(true);
    try {
      const d = await api.emptyDirs(roots);
      setDirs(d);
      setSel(new Set(d.map((x) => x.path)));
    } catch (e) {
      const m = errText(e);
      if (m !== "Cancelled") toast("error", m);
    } finally {
      setBusy(false);
    }
  };
  const chosen = (dirs ?? []).filter((d) => sel.has(d.path));
  const flip = (p: string) => {
    const n = new Set(sel);
    n.has(p) ? n.delete(p) : n.add(p);
    setSel(n);
  };

  const cols: Col<EmptyDir>[] = [
    { key: "cb", width: "28px", render: (d) => <Checkbox checked={sel.has(d.path)} onChange={() => flip(d.path)} /> },
    {
      key: "p",
      label: t("Folder"),
      width: "minmax(180px,1fr)",
      render: (d) => (
        <>
          <FileTile dir />
          <span className="ell sel" title={d.path}>{d.path}</span>
        </>
      ),
    },
    { key: "d", label: t("Modified"), width: "110px", render: (d) => <span className="muted">{fmtDate(d.mtime)}</span> },
  ];

  return (
    <>
      <Panel
        roots={ui}
        busy={busy}
        stop={() => api.cancel("empty")}
        eta={eta}
        hint={t("{n} folders checked", { n: fmtNum(prog?.seen ?? 0) })}
        action={
          <button className="btn btn-primary" disabled={roots.length === 0} onClick={find}>
            {t("Find empty folders")}
          </button>
        }
      />
      {dirs &&
        (dirs.length === 0 ? (
          <Empty icon={<Check />} title={t("No empty folders")} />
        ) : (
          <>
            <DataList cols={cols} rows={dirs} rowKey={(d) => d.path} rowHeight={44} virtual selected={(d) => sel.has(d.path)} />
            <ActionBar
              count={chosen.length}
              unit={t("folders")}
              busy={cleaner.running}
        eta={cleaner.eta}
              label={t("Remove")}
              onClick={() => cleaner.run(chosen.map((d) => ({ path: d.path, kind: "path" as const, size: 0 })))}
            />
          </>
        ))}
      {cleaner.dialog}
    </>
  );
}

// ---------- journal ----------

function Journal() {
  const t = useT();
  const { toast } = useApp();
  const [rows, setRows] = useState<JournalRow[] | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [ask, dialog] = useConfirm();

  const load = useCallback(() => api.journal().then(setRows).catch((e) => {
    setRows([]);
    toast("error", errText(e));
  }), [toast]);
  const active = usePageActive();
  useEffect(() => {
    if (active) load();
  }, [load, active]);

  const clear = async () => {
    if (!(await ask({ title: t("Clear the journal?"), confirm: t("Clear"), danger: true, body: <p className="muted">{t("Your files are not touched.")}</p> }))) return;
    await api.journalClear().catch((e) => toast("error", errText(e)));
    load();
  };

  const cols: Col<JournalRow>[] = [
    { key: "d", label: t("Date"), width: "minmax(160px,1fr)", render: (r) => fmtDate(r.ts, true) },
    { key: "m", label: t("Method"), width: "120px", render: (r) => <Badge kind={r.mode === "trash" ? "ok" : "warn"}>{r.mode === "trash" ? t("Recycle Bin") : t("Permanent")}</Badge> },
    { key: "i", label: t("Items"), width: "70px", right: true, render: (r) => <span className="num">{fmtNum(r.items)}</span> },
    { key: "b", label: t("Freed"), width: "90px", right: true, render: (r) => <b className="num">{fmtSize(r.bytes)}</b> },
    { key: "f", label: t("Failed"), width: "70px", right: true, render: (r) => <span className="num muted">{r.failed || ""}</span> },
    {
      key: "a",
      width: "80px",
      right: true,
      render: (r) => (
        <button className="btn btn-sm" onClick={() => setOpen(open === r.id ? null : r.id)}>
          {open === r.id ? t("Hide") : t("Details")}
        </button>
      ),
    },
  ];

  if (!rows) return <SkeletonList rows={8} />;
  return (
    <>
      {rows.length > 0 && (
        <div className="row">
          <div className="grow" />
          <button className="btn" onClick={clear}>
            {t("Clear journal")}
          </button>
        </div>
      )}
      <DataList
        cols={cols}
        rows={rows}
        rowKey={(r) => String(r.id)}
        rowHeight={46}
        selected={(r) => open === r.id}
        empty={<Empty icon={<Broom />} title={t("No cleanups yet")} />}
        expanded={(r) => {
          if (open !== r.id) return null;
          let details: { path: string; size: number; ok: boolean }[] = [];
          try {
            details = JSON.parse(r.details);
          } catch {
            /* ignore */
          }
          return (
            <div style={{ maxHeight: 220, overflow: "auto" }} className="sel">
              {details.map((d, i) => (
                <div key={i} className="row" style={{ height: 26 }}>
                  <span className="grow ell" title={d.path}>{d.path}</span>
                  <span className="num muted">{fmtSize(d.size)}</span>
                  {!d.ok && <Badge kind="danger">{t("Failed")}</Badge>}
                </div>
              ))}
            </div>
          );
        }}
      />
      {dialog}
    </>
  );
}
