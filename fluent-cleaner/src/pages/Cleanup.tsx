import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import {
  api,
  errText,
  pickFolders,
  type CleanupGroup,
  type DupGroup,
  type EmptyDir,
  type ExecItem,
  type FileRec,
  type JournalRow,
} from "../lib/api";
import { useApp, useTaskProgress } from "../lib/app";
import { baseName, fmtDate, fmtNum, fmtSize, parentDir } from "../lib/format";
import { useSettings } from "../lib/settings";
import { Empty, PageHead, Progress, Seg, Spinner, StatusBadge, useConfirm } from "../components/ui";
import { Broom, Check, Folder, Plus, Stop, Trash } from "../components/icons";
import { RowActions } from "../components/file-actions";

type Tab = "smart" | "dups" | "large" | "empty" | "journal";

const TABS: { value: Tab; label: string }[] = [
  { value: "smart", label: "Smart cleanup" },
  { value: "dups", label: "Duplicates" },
  { value: "large", label: "Large files" },
  { value: "empty", label: "Empty folders" },
  { value: "journal", label: "Journal" },
];

/** Shared run-the-cleanup logic: confirm, execute, report. */
function useCleaner(onDone: () => void) {
  const { toast } = useApp();
  const { settings } = useSettings();
  const [ask, dialog] = useConfirm();
  const [running, setRunning] = useState(false);
  const prog = useTaskProgress("exec", running);

  const run = async (items: ExecItem[]) => {
    if (!items.length) return;
    const total = items.reduce((s, i) => s + i.size, 0);
    const perm = settings.deleteMode === "permanent";
    const ok = await ask({
      title: perm ? "Delete permanently?" : "Move to Recycle Bin?",
      confirm: perm ? "Delete" : "Clean up",
      danger: perm,
      body: (
        <>
          <p>
            {fmtNum(items.length)} item(s) · about {fmtSize(total)}
          </p>
          <p className="muted">{perm ? "Permanent deletion cannot be undone." : "Items go to the Recycle Bin. Empty it to free the space."}</p>
        </>
      ),
    });
    if (!ok) return;
    setRunning(true);
    try {
      const r = await api.exec(items, settings.deleteMode);
      toast(r.failed.length ? "info" : "ok", `${fmtSize(r.freed)} ${perm ? "freed" : "moved to the Recycle Bin"}${r.failed.length ? ` · ${r.failed.length} in use or blocked` : ""}`);
      onDone();
    } catch (e) {
      toast("error", errText(e));
    } finally {
      setRunning(false);
    }
  };
  return { run, running, prog, dialog };
}

export default function Cleanup() {
  const [tab, setTab] = useState<Tab>("smart");
  const { settings } = useSettings();
  return (
    <div className="page">
      <PageHead title="Cleanup" sub="Review what was found. Nothing is removed until you confirm.">
        <StatusBadge kind={settings.deleteMode === "trash" ? "ok" : "warn"}>
          {settings.deleteMode === "trash" ? "Recycle Bin first" : "Permanent delete"}
        </StatusBadge>
      </PageHead>
      <Seg value={tab} options={TABS} onChange={setTab} />
      {tab === "smart" && <Smart />}
      {tab === "dups" && <Dups />}
      {tab === "large" && <Large />}
      {tab === "empty" && <Empty_ />}
      {tab === "journal" && <Journal />}
    </div>
  );
}

// ---------- smart cleanup ----------

function Smart() {
  const { toast } = useApp();
  const { settings } = useSettings();
  const [groups, setGroups] = useState<CleanupGroup[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [open, setOpen] = useState<string | null>(null);

  const scan = useCallback(async () => {
    setBusy(true);
    try {
      const g = await api.cleanupScan(settings.downloadDays);
      setGroups(g);
      // Safe groups start selected; downloads need an explicit choice.
      setSel(new Set(g.filter((x) => x.risk === "safe").flatMap((x) => x.items.filter((i) => i.selectable).map((i) => i.id))));
    } catch (e) {
      toast("error", errText(e));
    } finally {
      setBusy(false);
    }
  }, [settings.downloadDays, toast]);

  const cleaner = useCleaner(() => {
    scan();
  });

  const chosen = useMemo(() => (groups ?? []).flatMap((g) => g.items).filter((i) => sel.has(i.id)), [groups, sel]);
  const chosenSize = chosen.reduce((s, i) => s + i.size, 0);

  const toggleGroup = (g: CleanupGroup, on: boolean) => {
    const n = new Set(sel);
    g.items.filter((i) => i.selectable).forEach((i) => (on ? n.add(i.id) : n.delete(i.id)));
    setSel(n);
  };

  if (groups === null) {
    return (
      <div className="card card-pad stack" style={{ maxWidth: 560 }}>
        <div className="row">
          <Broom className="ico" style={{ width: 28, height: 28, color: "var(--accent)" }} />
          <div className="grow">
            <b>Find files you can remove</b>
            <div className="muted">Checks temp files, caches, update leftovers, browsers and downloads.</div>
          </div>
        </div>
        {busy ? (
          <>
            <Progress />
            <div className="row">
              <span className="muted grow">Looking…</span>
              <button className="btn btn-sm" onClick={() => api.cancel("cleanup")}>
                <Stop /> Stop
              </button>
            </div>
          </>
        ) : (
          <div>
            <button className="btn btn-accent" onClick={scan}>
              Scan now
            </button>
          </div>
        )}
      </div>
    );
  }

  const total = groups.reduce((s, g) => s + g.total, 0);
  return (
    <>
      <div className="row-wrap">
        <div className="stat">
          <span className="muted">Can be reclaimed</span>
          <b className="num">{fmtSize(total)}</b>
        </div>
        <div className="grow" />
        <button className="btn" onClick={scan} disabled={busy}>
          {busy ? "Scanning…" : "Rescan"}
        </button>
      </div>
      <div className="stack">
        {groups.map((g) => {
          const sel_ = g.items.filter((i) => i.selectable && sel.has(i.id));
          const all = g.items.filter((i) => i.selectable).length;
          const expanded = open === g.key;
          return (
            <div key={g.key} className="card">
              <div className="row card-pad" style={{ paddingBottom: expanded ? 8 : 16 }}>
                <input
                  type="checkbox"
                  className="check"
                  disabled={all === 0}
                  checked={all > 0 && sel_.length === all}
                  ref={(el) => {
                    if (el) el.indeterminate = sel_.length > 0 && sel_.length < all;
                  }}
                  onChange={(e) => toggleGroup(g, e.target.checked)}
                />
                <div className="grow" onClick={() => setOpen(expanded ? null : g.key)} style={{ cursor: "default" }}>
                  <div className="row">
                    <b>{g.title}</b>
                    {g.risk === "review" && <StatusBadge kind="warn">Review</StatusBadge>}
                  </div>
                  <div className="muted">{g.description}</div>
                </div>
                <b className="num">{fmtSize(g.total)}</b>
                <button className="btn btn-sm" onClick={() => setOpen(expanded ? null : g.key)}>
                  {expanded ? "Hide" : `Details (${g.items.length})`}
                </button>
              </div>
              {expanded && (
                <div style={{ borderTop: "1px solid var(--stroke)", maxHeight: 340, overflow: "auto" }}>
                  {g.items.length === 0 && <div className="muted card-pad">Nothing found.</div>}
                  <table className="t">
                    <tbody>
                      {g.items.map((i) => (
                        <tr key={i.id}>
                          <td className="fit">
                            <input
                              type="checkbox"
                              className="check"
                              disabled={!i.selectable}
                              checked={sel.has(i.id)}
                              onChange={(e) => {
                                const n = new Set(sel);
                                e.target.checked ? n.add(i.id) : n.delete(i.id);
                                setSel(n);
                              }}
                            />
                          </td>
                          <td>
                            <div className="cell" title={i.path}>
                              <span>{i.label}</span>
                              {i.note && <span className="faint">{i.note}</span>}
                            </div>
                          </td>
                          <td className="fit r num">{fmtSize(i.size)}</td>
                          <td className="fit">
                            <RowActions path={i.path} canOpen={false} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div className="sticky-bar">
        <span className="grow">
          <b className="num">{fmtSize(chosenSize)}</b> <span className="muted">selected · {chosen.length} items</span>
        </span>
        {cleaner.running && <span className="muted ellipsis" style={{ maxWidth: 260 }}>{cleaner.prog?.path ?? "Working…"}</span>}
        <button
          className="btn btn-accent"
          disabled={chosen.length === 0 || cleaner.running}
          onClick={() => cleaner.run(chosen.map((i) => ({ path: i.path, kind: i.kind, size: i.size })))}
        >
          <Trash /> Clean selected
        </button>
      </div>
      {cleaner.dialog}
    </>
  );
}

// ---------- shared folder picker ----------

function useRoots() {
  const [roots, setRoots] = useState<string[]>([]);
  useEffect(() => {
    api.defaultRoots().then(setRoots).catch(() => {});
  }, []);
  const add = async () => {
    const p = await pickFolders("Add folders to check");
    if (p.length) setRoots((r) => [...new Set([...r, ...p])]);
  };
  const ui = (
    <div className="row-wrap">
      {roots.map((r) => (
        <span key={r} className="badge" style={{ height: 26, gap: 6 }}>
          <span className="ellipsis" style={{ maxWidth: 220 }} title={r}>
            {r}
          </span>
          <button className="btn btn-ghost" style={{ height: 18, minWidth: 0, padding: "0 4px" }} onClick={() => setRoots(roots.filter((x) => x !== r))}>
            ×
          </button>
        </span>
      ))}
      <button className="btn btn-sm" onClick={add}>
        <Plus /> Add folder
      </button>
    </div>
  );
  return { roots, ui };
}

// ---------- duplicates ----------

function Dups() {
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
      // Pre-select everything except the oldest file of each group.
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
  const chosenSize = chosen.reduce((s, p) => s + (sizes.get(p) ?? 0), 0);
  const wasted = groups?.reduce((s, g) => s + g.wasted, 0) ?? 0;

  const phase = prog?.phase === "hash" ? `Comparing ${fmtNum(prog.done)} of ${fmtNum(prog.total)}` : `Reading folders · ${fmtNum(prog?.seen ?? 0)} files`;

  return (
    <>
      <div className="card card-pad stack">
        <div className="muted">Finds identical files by content. Keep at least one copy of each.</div>
        {ui}
        <div className="row-wrap">
          <label className="row">
            <span className="muted">Ignore files smaller than</span>
            <input className="input" type="number" min={0} step={0.5} style={{ width: 70 }} value={minMb} onChange={(e) => setMinMb(Math.max(0, +e.target.value))} />
            <span className="muted">MB</span>
          </label>
          <div className="grow" />
          {busy ? (
            <button className="btn" onClick={() => api.cancel("dups")}>
              <Stop /> Stop
            </button>
          ) : (
            <button className="btn btn-accent" disabled={roots.length === 0} onClick={find}>
              Find duplicates
            </button>
          )}
        </div>
        {busy && (
          <>
            <Progress value={prog?.phase === "hash" && prog.total ? (prog.done / prog.total) * 100 : null} />
            <div className="faint">{phase}</div>
          </>
        )}
      </div>

      {groups && (
        <>
          {groups.length === 0 ? (
            <Empty icon={<Check />} title="No duplicates found" />
          ) : (
            <>
              <div className="row-wrap">
                <div className="stat">
                  <span className="muted">Wasted space</span>
                  <b className="num">{fmtSize(wasted)}</b>
                </div>
                <span className="muted">{fmtNum(groups.length)} groups</span>
              </div>
              <div className="stack">
                {groups.slice(0, 200).map((g, i) => {
                  const allSel = g.files.every((f) => sel.has(f.path));
                  return (
                    <div key={i} className="card">
                      <div className="row" style={{ padding: "10px 14px", borderBottom: "1px solid var(--stroke)" }}>
                        <b>{baseName(g.files[0].path)}</b>
                        <span className="muted grow">
                          {g.files.length} copies · {fmtSize(g.size)} each
                        </span>
                        {allSel && <StatusBadge kind="danger">All copies selected</StatusBadge>}
                      </div>
                      <table className="t">
                        <tbody>
                          {g.files.map((f) => (
                            <tr key={f.path}>
                              <td className="fit">
                                <input
                                  type="checkbox"
                                  className="check"
                                  checked={sel.has(f.path)}
                                  onChange={(e) => {
                                    const n = new Set(sel);
                                    e.target.checked ? n.add(f.path) : n.delete(f.path);
                                    setSel(n);
                                  }}
                                />
                              </td>
                              <td>
                                <div className="cell" title={f.path}>
                                  <span>{parentDir(f.path)}</span>
                                </div>
                              </td>
                              <td className="fit muted">{fmtDate(f.mtime)}</td>
                              <td className="fit">
                                <RowActions path={f.path} />
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  );
                })}
              </div>
              <div className="sticky-bar">
                <span className="grow">
                  <b className="num">{fmtSize(chosenSize)}</b> <span className="muted">selected · {chosen.length} files</span>
                </span>
                <button
                  className="btn btn-accent"
                  disabled={chosen.length === 0 || cleaner.running}
                  onClick={() => cleaner.run(chosen.map((p) => ({ path: p, kind: "path", size: sizes.get(p) ?? 0 })))}
                >
                  <Trash /> Remove selected
                </button>
              </div>
            </>
          )}
        </>
      )}
      {cleaner.dialog}
    </>
  );
}

// ---------- large files ----------

function Large() {
  const { toast } = useApp();
  const { roots, ui } = useRoots();
  const [minMb, setMinMb] = useState(500);
  const [busy, setBusy] = useState(false);
  const [files, setFiles] = useState<FileRec[] | null>(null);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const prog = useTaskProgress("large", busy);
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

  return (
    <>
      <div className="card card-pad stack">
        <div className="muted">Lists the biggest files in the folders below. Remove only what you know you don't need.</div>
        {ui}
        <div className="row-wrap">
          <label className="row">
            <span className="muted">Larger than</span>
            <input className="input" type="number" min={1} style={{ width: 80 }} value={minMb} onChange={(e) => setMinMb(Math.max(1, +e.target.value))} />
            <span className="muted">MB</span>
          </label>
          <div className="grow" />
          {busy ? (
            <button className="btn" onClick={() => api.cancel("large")}>
              <Stop /> Stop
            </button>
          ) : (
            <button className="btn btn-accent" disabled={roots.length === 0} onClick={find}>
              Find large files
            </button>
          )}
        </div>
        {busy && (
          <>
            <Progress />
            <div className="faint">{fmtNum(prog?.seen ?? 0)} files checked</div>
          </>
        )}
      </div>
      {files &&
        (files.length === 0 ? (
          <Empty icon={<Check />} title="No large files found" />
        ) : (
          <>
            <div className="card">
              <table className="t">
                <tbody>
                  {files.map((f) => (
                    <tr key={f.path} className={sel.has(f.path) ? "sel-row" : ""}>
                      <td className="fit">
                        <input
                          type="checkbox"
                          className="check"
                          checked={sel.has(f.path)}
                          onChange={(e) => {
                            const n = new Set(sel);
                            e.target.checked ? n.add(f.path) : n.delete(f.path);
                            setSel(n);
                          }}
                        />
                      </td>
                      <td>
                        <div className="cell" title={f.path}>
                          <span>{baseName(f.path)}</span>
                          <span className="faint">{parentDir(f.path)}</span>
                        </div>
                      </td>
                      <td className="fit r num">{fmtSize(f.size)}</td>
                      <td className="fit muted">{fmtDate(f.mtime)}</td>
                      <td className="fit">
                        <RowActions path={f.path} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="sticky-bar">
              <span className="grow">
                <b className="num">{fmtSize(chosen.reduce((s, f) => s + f.size, 0))}</b> <span className="muted">selected · {chosen.length} files</span>
              </span>
              <button
                className="btn btn-accent"
                disabled={chosen.length === 0 || cleaner.running}
                onClick={() => cleaner.run(chosen.map((f) => ({ path: f.path, kind: "path", size: f.size })))}
              >
                <Trash /> Remove selected
              </button>
            </div>
          </>
        ))}
      {cleaner.dialog}
    </>
  );
}

// ---------- empty folders ----------

function Empty_() {
  const { toast } = useApp();
  const { roots, ui } = useRoots();
  const [busy, setBusy] = useState(false);
  const [dirs, setDirs] = useState<EmptyDir[] | null>(null);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const prog = useTaskProgress("empty", busy);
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

  return (
    <>
      <div className="card card-pad stack">
        <div className="muted">Finds folders that hold no files, including folders that only contain other empty folders.</div>
        {ui}
        <div className="row-wrap">
          <div className="grow" />
          {busy ? (
            <button className="btn" onClick={() => api.cancel("empty")}>
              <Stop /> Stop
            </button>
          ) : (
            <button className="btn btn-accent" disabled={roots.length === 0} onClick={find}>
              Find empty folders
            </button>
          )}
        </div>
        {busy && (
          <>
            <Progress />
            <div className="faint">{fmtNum(prog?.seen ?? 0)} folders checked</div>
          </>
        )}
      </div>
      {dirs &&
        (dirs.length === 0 ? (
          <Empty icon={<Check />} title="No empty folders" />
        ) : (
          <>
            <div className="card">
              <table className="t">
                <tbody>
                  {dirs.map((d) => (
                    <tr key={d.path}>
                      <td className="fit">
                        <input
                          type="checkbox"
                          className="check"
                          checked={sel.has(d.path)}
                          onChange={(e) => {
                            const n = new Set(sel);
                            e.target.checked ? n.add(d.path) : n.delete(d.path);
                            setSel(n);
                          }}
                        />
                      </td>
                      <td>
                        <div className="cell" title={d.path}>
                          <Folder className="ico folder" />
                          <span>{d.path}</span>
                        </div>
                      </td>
                      <td className="fit muted">{fmtDate(d.mtime)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="sticky-bar">
              <span className="grow">
                <b className="num">{chosen.length}</b> <span className="muted">folders selected</span>
              </span>
              <button
                className="btn btn-accent"
                disabled={chosen.length === 0 || cleaner.running}
                onClick={() => cleaner.run(chosen.map((d) => ({ path: d.path, kind: "path", size: 0 })))}
              >
                <Trash /> Remove selected
              </button>
            </div>
          </>
        ))}
      {cleaner.dialog}
    </>
  );
}

// ---------- journal ----------

function Journal() {
  const { toast } = useApp();
  const [rows, setRows] = useState<JournalRow[] | null>(null);
  const [open, setOpen] = useState<number | null>(null);
  const [ask, dialog] = useConfirm();

  const load = useCallback(() => api.journal().then(setRows).catch((e) => toast("error", errText(e))), [toast]);
  useEffect(() => {
    load();
  }, [load]);

  const clear = async () => {
    if (!(await ask({ title: "Clear the journal?", confirm: "Clear", danger: true, body: <p>This removes the history of cleanups. Your files are not touched.</p> }))) return;
    await api.journalClear().catch((e) => toast("error", errText(e)));
    load();
  };

  if (!rows) return <Spinner />;
  if (rows.length === 0) return <Empty icon={<Broom />} title="No cleanups yet" text="Each cleanup is recorded here." />;
  return (
    <>
      <div className="row">
        <div className="grow" />
        <button className="btn" onClick={clear}>
          Clear journal
        </button>
      </div>
      <div className="card">
        <table className="t">
          <thead>
            <tr>
              <th>Date</th>
              <th className="fit">Method</th>
              <th className="fit r">Items</th>
              <th className="fit r">Freed</th>
              <th className="fit r">Failed</th>
              <th className="fit" />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              let details: { path: string; size: number; ok: boolean }[] = [];
              try {
                details = JSON.parse(r.details);
              } catch {
                /* ignore */
              }
              return (
                <Fragment key={r.id}>
                  <tr>
                    <td>{fmtDate(r.ts, true)}</td>
                    <td className="fit">
                      <StatusBadge kind={r.mode === "trash" ? "ok" : "warn"}>{r.mode === "trash" ? "Recycle Bin" : "Permanent"}</StatusBadge>
                    </td>
                    <td className="fit r num">{fmtNum(r.items)}</td>
                    <td className="fit r num">{fmtSize(r.bytes)}</td>
                    <td className="fit r num">{r.failed || ""}</td>
                    <td className="fit">
                      <button className="btn btn-sm" onClick={() => setOpen(open === r.id ? null : r.id)}>
                        {open === r.id ? "Hide" : "Details"}
                      </button>
                    </td>
                  </tr>
                  {open === r.id && (
                    <tr>
                      <td colSpan={6} style={{ maxWidth: "none", background: "var(--layer-2)" }}>
                        <div style={{ maxHeight: 220, overflow: "auto" }} className="sel">
                          {details.map((d, i) => (
                            <div key={i} className="row" style={{ height: 26 }}>
                              <span className="grow ellipsis" title={d.path}>
                                {d.path}
                              </span>
                              <span className="num muted">{fmtSize(d.size)}</span>
                              {!d.ok && <StatusBadge kind="danger">Failed</StatusBadge>}
                            </div>
                          ))}
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
      {dialog}
    </>
  );
}
