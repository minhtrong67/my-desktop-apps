import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import {
  api,
  errText,
  pickFolder,
  pickSave,
  type Coverage,
  type Crumb,
  type DirRow,
  type Drive,
  type ExtRow,
  type FileRec,
  type Row,
  type Viz,
} from "../lib/api";
import { useApp } from "../lib/app";
import { baseName, fmtDate, fmtDuration, fmtNum, fmtSize, kebab, parentDir, pct } from "../lib/format";
import { Bar, Empty, Menu, PageHead, Progress, Seg, Spinner, StatusBadge } from "../components/ui";
import { Sunburst, Treemap } from "../components/charts";
import { Chevron, ChevronDown, File, Folder, FolderOpen, PieIcon, Play, Stop } from "../components/icons";
import { RowActions, useDeleter } from "../components/file-actions";

type View = "sunburst" | "treemap" | "table" | "tree" | "types" | "large" | "coverage";

const VIEWS: { value: View; label: string }[] = [
  { value: "sunburst", label: "Sunburst" },
  { value: "treemap", label: "Treemap" },
  { value: "table", label: "Table" },
  { value: "tree", label: "Tree" },
  { value: "types", label: "Extensions" },
  { value: "large", label: "Largest" },
  { value: "coverage", label: "Coverage" },
];

export default function Analyzer() {
  const { scan, scanning, progress, startScan, toast } = useApp();
  const [view, setView] = useState<View>("sunburst");
  const [folder, setFolder] = useState(0);
  const [crumbs, setCrumbs] = useState<Crumb[]>([]);
  const [drives, setDrives] = useState<Drive[]>([]);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    api.drives().then(setDrives).catch(() => {});
  }, []);

  useEffect(() => {
    setFolder(0);
    setRefresh(0);
  }, [scan?.handle]);

  useEffect(() => {
    if (!scan) {
      setCrumbs([]);
      return;
    }
    api.crumbs(scan.handle, folder).then(setCrumbs).catch((e) => toast("error", errText(e)));
  }, [scan, folder, toast]);

  const choose = async () => {
    const p = await pickFolder("Choose a folder to scan");
    if (p) startScan(p);
  };

  const exportAs = async (format: "csv" | "json" | "markdown", ext: string) => {
    if (!scan) return;
    const path = await pickSave(`${kebab(scan.summary.root)}-report.${ext}`, format.toUpperCase(), ext);
    if (!path) return;
    try {
      await api.exportReport(scan.handle, format, path);
      toast("ok", "Report saved");
    } catch (e) {
      toast("error", errText(e));
    }
  };

  if (scanning) {
    return (
      <div className="page">
        <PageHead title="Scanning…" sub={scanning} />
        <div className="card card-pad stack" style={{ maxWidth: 640 }}>
          <Progress />
          <div className="row-wrap" style={{ gap: 24 }}>
            <div className="stat">
              <span className="muted">Files</span>
              <b className="num">{fmtNum(progress?.files ?? 0)}</b>
            </div>
            <div className="stat">
              <span className="muted">Folders</span>
              <b className="num">{fmtNum(progress?.dirs ?? 0)}</b>
            </div>
            <div className="stat">
              <span className="muted">Size</span>
              <b className="num">{fmtSize(progress?.bytes ?? 0)}</b>
            </div>
          </div>
          <div className="faint ellipsis sel">{progress?.path ?? ""}</div>
          <div>
            <button className="btn" onClick={() => api.cancel("scan")}>
              <Stop /> Stop
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!scan) {
    return (
      <div className="page">
        <PageHead title="Disk analyzer" sub="Scan a drive or folder to see what takes space." />
        <Empty icon={<PieIcon />} title="Nothing scanned yet" text="Pick a drive or a folder. Scans are saved to history.">
          <div className="row-wrap" style={{ justifyContent: "center" }}>
            {drives.map((d) => (
              <button key={d.path} className="btn" onClick={() => startScan(d.path)}>
                <Play /> {d.path.replace(/\\$/, "")}
              </button>
            ))}
            <button className="btn" onClick={choose}>
              <FolderOpen /> Choose folder
            </button>
          </div>
        </Empty>
      </div>
    );
  }

  const s = scan.summary;
  const usedPct = pct(s.total_size, s.drive_total);

  return (
    <div className="page page-fill">
      <PageHead title="Disk analyzer" sub={s.root}>
        <button className="btn" onClick={choose}>
          <FolderOpen /> New scan
        </button>
        <button className="btn" onClick={() => startScan(s.root)}>
          <Play /> Rescan
        </button>
        <Menu label="Export">
          {(close) => (
            <>
              <button onClick={() => (close(), exportAs("csv", "csv"))}>CSV</button>
              <button onClick={() => (close(), exportAs("json", "json"))}>JSON</button>
              <button onClick={() => (close(), exportAs("markdown", "md"))}>Markdown</button>
            </>
          )}
        </Menu>
      </PageHead>

      <div className="card card-pad row-wrap" style={{ gap: 28 }}>
        <div className="stat">
          <span className="muted">Total</span>
          <b className="num">{fmtSize(s.total_size)}</b>
        </div>
        <div className="stat">
          <span className="muted">Files</span>
          <b className="num">{fmtNum(s.files)}</b>
        </div>
        <div className="stat">
          <span className="muted">Folders</span>
          <b className="num">{fmtNum(s.dirs)}</b>
        </div>
        <div className="stat">
          <span className="muted">Scanned</span>
          <b style={{ fontSize: "1.1em" }}>{fmtDate(s.started, true)}</b>
          <span className="faint">{fmtDuration(s.duration_ms)}</span>
        </div>
        {s.drive_total > 0 && (
          <div className="grow" style={{ minWidth: 160 }}>
            <div className="muted">Share of drive</div>
            <Bar value={usedPct} />
            <div className="faint num">
              {usedPct.toFixed(1)}% of {fmtSize(s.drive_total)}
            </div>
          </div>
        )}
        {s.errors > 0 && (
          <button className="btn btn-sm" onClick={() => setView("coverage")}>
            <StatusBadge kind="warn">{fmtNum(s.errors)} skipped</StatusBadge>
          </button>
        )}
      </div>

      <div className="row-wrap">
        <Seg value={view} options={VIEWS} onChange={setView} />
        <div className="grow" />
        {(view === "sunburst" || view === "treemap" || view === "table") && (
          <div className="crumbs">
            {crumbs.map((c, i) => (
              <span key={c.id} className="row" style={{ gap: 0 }}>
                {i > 0 && <Chevron />}
                <button onClick={() => setFolder(c.id)} disabled={i === crumbs.length - 1} style={{ fontWeight: i === crumbs.length - 1 ? 600 : 400 }}>
                  {i === 0 ? c.name.replace(/\\$/, "") : c.name}
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="card" style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", padding: view === "treemap" || view === "sunburst" ? 8 : 0 }}>
        {view === "sunburst" && <VizView key={`s${folder}`} handle={scan.handle} folder={folder} mode="sunburst" setFolder={setFolder} crumbs={crumbs} />}
        {view === "treemap" && <VizView key={`t${folder}`} handle={scan.handle} folder={folder} mode="treemap" setFolder={setFolder} crumbs={crumbs} />}
        {view === "table" && <TableView handle={scan.handle} folder={folder} setFolder={setFolder} refresh={refresh} onChanged={() => setRefresh((n) => n + 1)} />}
        {view === "tree" && <TreeView handle={scan.handle} total={s.total_size} />}
        {view === "types" && <TypesView handle={scan.handle} total={s.total_size} />}
        {view === "large" && <LargeView handle={scan.handle} onChanged={() => setRefresh((n) => n + 1)} refresh={refresh} />}
        {view === "coverage" && <CoverageView handle={scan.handle} />}
      </div>
    </div>
  );
}

// ---------- sunburst / treemap ----------

function VizView({
  handle,
  folder,
  mode,
  setFolder,
  crumbs,
}: {
  handle: number;
  folder: number;
  mode: "sunburst" | "treemap";
  setFolder: (id: number) => void;
  crumbs: Crumb[];
}) {
  const [data, setData] = useState<Viz | null>(null);
  const { toast } = useApp();

  useEffect(() => {
    let live = true;
    api
      .viz(handle, folder, mode === "sunburst" ? 4 : 1)
      .then((v) => live && setData(v))
      .catch((e) => toast("error", errText(e)));
    return () => {
      live = false;
    };
  }, [handle, folder, mode, toast]);

  if (!data) return <Spinner />;
  if (data.size === 0) return <Empty title="This folder is empty" />;
  const up = () => crumbs.length > 1 && setFolder(crumbs[crumbs.length - 2].id);
  return mode === "sunburst" ? (
    <Sunburst data={data} onOpen={setFolder} onUp={up} canGoUp={crumbs.length > 1} />
  ) : (
    <Treemap data={data} onOpen={setFolder} />
  );
}

// ---------- table ----------

type SortKey = "name" | "size" | "mtime" | "files" | "ext";

function TableView({
  handle,
  folder,
  setFolder,
  refresh,
  onChanged,
}: {
  handle: number;
  folder: number;
  setFolder: (id: number) => void;
  refresh: number;
  onChanged: () => void;
}) {
  const [rows, setRows] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [sort, setSort] = useState<SortKey>("size");
  const [desc, setDesc] = useState(true);
  const [filter, setFilter] = useState("");
  const [q, setQ] = useState("");
  const { toast } = useApp();
  const del = useDeleter();

  useEffect(() => {
    const t = setTimeout(() => setQ(filter), 200);
    return () => clearTimeout(t);
  }, [filter]);

  useEffect(() => {
    let live = true;
    setLoading(true);
    api
      .list(handle, folder, sort, desc, q)
      .then((r) => {
        if (!live) return;
        setRows(r.rows);
        setTotal(r.total);
      })
      .catch((e) => toast("error", errText(e)))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [handle, folder, sort, desc, q, refresh, toast]);

  const head = (key: SortKey, label: string, cls = "") => (
    <th
      className={`sortable ${cls}`}
      onClick={() => {
        if (sort === key) setDesc(!desc);
        else {
          setSort(key);
          setDesc(key !== "name" && key !== "ext");
        }
      }}
    >
      {label} {sort === key ? (desc ? "↓" : "↑") : ""}
    </th>
  );

  const maxSize = rows.reduce((m, r) => Math.max(m, r.size), 1);

  return (
    <>
      <div className="row" style={{ padding: 10, borderBottom: "1px solid var(--stroke)" }}>
        <input className="input" style={{ width: 260 }} placeholder="Filter this folder" value={filter} onChange={(e) => setFilter(e.target.value)} />
        <span className="faint">{loading ? "Loading…" : `${fmtNum(total)} items${total > rows.length ? ` (showing ${fmtNum(rows.length)})` : ""}`}</span>
      </div>
      <div className="table-wrap">
        <table className="t">
          <thead>
            <tr>
              {head("name", "Name")}
              {head("size", "Size", "fit r")}
              <th className="fit" style={{ width: 120 }}>
                Share
              </th>
              {head("files", "Files", "fit r")}
              {head("mtime", "Modified", "fit")}
              <th className="fit" />
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.path} onDoubleClick={() => r.is_dir && r.id != null && setFolder(r.id)}>
                <td>
                  <div className="cell">
                    {r.is_dir ? <Folder className="ico folder" /> : <File className="ico" />}
                    {r.is_dir && r.id != null ? (
                      <button className="btn btn-ghost btn-sm" style={{ padding: "0 4px", height: 22, minWidth: 0 }} onClick={() => setFolder(r.id!)}>
                        <span className="ellipsis">{r.name}</span>
                      </button>
                    ) : (
                      <span>{r.name}</span>
                    )}
                  </div>
                </td>
                <td className="fit r num">{fmtSize(r.size)}</td>
                <td className="fit">
                  <div style={{ width: 100 }}>
                    <Bar value={pct(r.size, maxSize)} />
                  </div>
                </td>
                <td className="fit r num muted">{r.is_dir ? fmtNum(r.files) : ""}</td>
                <td className="fit muted">{fmtDate(r.mtime)}</td>
                <td className="fit">
                  <RowActions
                    path={r.path}
                    canOpen={!r.is_dir}
                    onDelete={async () => {
                      if (await del.remove([{ path: r.path, size: r.size, kind: "path" }])) onChanged();
                    }}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!loading && rows.length === 0 && <Empty title="No items" />}
      </div>
      {del.dialog}
    </>
  );
}

// ---------- tree ----------

function TreeNode({ handle, node, total, depth }: { handle: number; node: DirRow; total: number; depth: number }) {
  const [open, setOpen] = useState(false);
  const [kids, setKids] = useState<DirRow[] | null>(null);

  const toggle = () => {
    if (!open && kids === null) api.dirs(handle, node.id).then(setKids).catch(() => setKids([]));
    setOpen(!open);
  };
  const has = node.dirs > 0;

  return (
    <>
      <div className="row" style={{ height: 32, paddingLeft: 10 + depth * 18, paddingRight: 12 }} onDoubleClick={toggle}>
        <button className="btn btn-ghost btn-icon" style={{ width: 22, height: 22, visibility: has ? "visible" : "hidden" }} onClick={toggle}>
          {open ? <ChevronDown style={{ width: 12 }} /> : <Chevron style={{ width: 12 }} />}
        </button>
        <Folder className="ico folder" />
        <span className="grow ellipsis">{node.name}</span>
        <div style={{ width: 90 }}>
          <Bar value={pct(node.size, total)} />
        </div>
        <span className="num" style={{ width: 80, textAlign: "right" }}>
          {fmtSize(node.size)}
        </span>
        <span className="num muted" style={{ width: 90, textAlign: "right" }}>
          {pct(node.size, total).toFixed(1)}%
        </span>
      </div>
      {open && kids === null && (
        <div style={{ paddingLeft: 40 + depth * 18 }}>
          <Spinner />
        </div>
      )}
      {open && kids?.filter((k) => k.size > 0).map((k) => <TreeNode key={k.id} handle={handle} node={k} total={total} depth={depth + 1} />)}
    </>
  );
}

function TreeView({ handle, total }: { handle: number; total: number }) {
  const [roots, setRoots] = useState<DirRow[] | null>(null);
  useEffect(() => {
    api.dirs(handle, 0).then(setRoots).catch(() => setRoots([]));
  }, [handle]);
  if (!roots) return <Spinner />;
  return (
    <div className="table-wrap" style={{ padding: "6px 0" }}>
      {roots.filter((r) => r.size > 0).map((r) => (
        <TreeNode key={r.id} handle={handle} node={r} total={total} depth={0} />
      ))}
      {roots.length === 0 && <Empty title="No folders" />}
    </div>
  );
}

// ---------- extensions ----------

function TypesView({ handle, total }: { handle: number; total: number }) {
  const [rows, setRows] = useState<ExtRow[]>([]);
  const [by, setBy] = useState<"category" | "ext">("category");
  const [pick, setPick] = useState<string | null>(null);
  const [files, setFiles] = useState<FileRec[] | null>(null);
  const ops = useDeleter();

  useEffect(() => {
    api.exts(handle).then(setRows).catch(() => {});
  }, [handle]);

  useEffect(() => {
    setFiles(null);
    if (pick !== null && by === "ext") api.extFiles(handle, pick).then(setFiles).catch(() => setFiles([]));
  }, [handle, pick, by]);

  const grouped = useMemo(() => {
    if (by === "ext") return rows.map((r) => ({ key: r.ext, label: r.ext ? `.${r.ext}` : "(no extension)", sub: r.category, count: r.count, size: r.size }));
    const m = new Map<string, { count: number; size: number }>();
    for (const r of rows) {
      const g = m.get(r.category) ?? { count: 0, size: 0 };
      g.count += r.count;
      g.size += r.size;
      m.set(r.category, g);
    }
    return [...m.entries()].map(([k, v]) => ({ key: k, label: k, sub: "", ...v })).sort((a, b) => b.size - a.size);
  }, [rows, by]);

  return (
    <>
      <div className="row" style={{ padding: 10, borderBottom: "1px solid var(--stroke)" }}>
        <Seg
          value={by}
          options={[
            { value: "category", label: "Categories" },
            { value: "ext", label: "Extensions" },
          ]}
          onChange={(v) => {
            setBy(v);
            setPick(null);
          }}
        />
      </div>
      <div className="table-wrap">
        <table className="t">
          <thead>
            <tr>
              <th>Type</th>
              <th className="fit r">Files</th>
              <th className="fit r">Size</th>
              <th className="fit" style={{ width: 140 }}>
                Share
              </th>
            </tr>
          </thead>
          <tbody>
            {grouped.map((g) => (
              <Fragment key={g.key}>
                <tr onClick={() => by === "ext" && setPick(pick === g.key ? null : g.key)} className={pick === g.key ? "sel-row" : ""}>
                  <td>
                    <div className="cell">
                      <span>{g.label}</span>
                      {g.sub && <span className="faint">{g.sub}</span>}
                    </div>
                  </td>
                  <td className="fit r num">{fmtNum(g.count)}</td>
                  <td className="fit r num">{fmtSize(g.size)}</td>
                  <td className="fit">
                    <div style={{ width: 120 }}>
                      <Bar value={pct(g.size, total)} />
                    </div>
                  </td>
                </tr>
                {pick === g.key && by === "ext" && (
                  <tr>
                    <td colSpan={4} style={{ padding: 0, maxWidth: "none" }}>
                      <div style={{ background: "var(--layer-2)", padding: "4px 12px" }}>
                        {files === null ? (
                          <Spinner />
                        ) : (
                          files.map((f) => (
                            <div key={f.path} className="row" style={{ height: 30 }}>
                              <span className="grow ellipsis sel" title={f.path}>
                                {f.path}
                              </span>
                              <span className="num">{fmtSize(f.size)}</span>
                              <RowActions
                                path={f.path}
                                onDelete={async () => {
                                  if (await ops.remove([{ path: f.path, size: f.size }])) setFiles(files.filter((x) => x.path !== f.path));
                                }}
                              />
                            </div>
                          ))
                        )}
                      </div>
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
      {ops.dialog}
    </>
  );
}

// ---------- largest files ----------

function LargeView({ handle, refresh, onChanged }: { handle: number; refresh: number; onChanged: () => void }) {
  const [files, setFiles] = useState<FileRec[] | null>(null);
  const del = useDeleter();
  const load = useCallback(() => api.large(handle, 500).then(setFiles).catch(() => setFiles([])), [handle]);
  useEffect(() => {
    load();
  }, [load, refresh]);
  if (!files) return <Spinner />;
  return (
    <>
      <div className="table-wrap">
        <table className="t">
          <thead>
            <tr>
              <th>File</th>
              <th className="fit r">Size</th>
              <th className="fit">Modified</th>
              <th className="fit" />
            </tr>
          </thead>
          <tbody>
            {files.map((f) => (
              <tr key={f.path}>
                <td>
                  <div className="cell" title={f.path}>
                    <File className="ico" />
                    <span>{baseName(f.path)}</span>
                    <span className="faint">{parentDir(f.path)}</span>
                  </div>
                </td>
                <td className="fit r num">{fmtSize(f.size)}</td>
                <td className="fit muted">{fmtDate(f.mtime)}</td>
                <td className="fit">
                  <RowActions
                    path={f.path}
                    onDelete={async () => {
                      if (await del.remove([{ path: f.path, size: f.size }])) {
                        setFiles(files.filter((x) => x.path !== f.path));
                        onChanged();
                      }
                    }}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {files.length === 0 && <Empty title="No files" />}
      </div>
      {del.dialog}
    </>
  );
}

// ---------- coverage ----------

function CoverageView({ handle }: { handle: number }) {
  const [c, setC] = useState<Coverage | null>(null);
  useEffect(() => {
    api.coverage(handle).then(setC).catch(() => {});
  }, [handle]);
  if (!c) return <Spinner />;
  return (
    <div className="table-wrap">
      <div className="row-wrap" style={{ padding: 14, gap: 20 }}>
        <StatusBadge kind={c.complete ? "ok" : "warn"}>{c.complete ? "Complete scan" : "Incomplete scan"}</StatusBadge>
        <span>
          <b className="num">{fmtNum(c.denied)}</b> <span className="muted">access denied</span>
        </span>
        <span>
          <b className="num">{fmtNum(c.errors)}</b> <span className="muted">other errors</span>
        </span>
        <span>
          <b className="num">{fmtNum(c.skipped_links)}</b> <span className="muted">links skipped</span>
        </span>
      </div>
      <p className="muted" style={{ padding: "0 14px 10px" }}>
        Skipped places are not counted in the totals. Run the app as administrator to read more folders.
      </p>
      {c.issues.length > 0 && (
        <table className="t">
          <thead>
            <tr>
              <th>Location</th>
              <th className="fit">Reason</th>
            </tr>
          </thead>
          <tbody>
            {c.issues.map((i, n) => (
              <tr key={n}>
                <td>
                  <div className="cell" title={i.message}>
                    <span className="sel">{i.path}</span>
                  </div>
                </td>
                <td className="fit">
                  <StatusBadge kind={i.kind === "denied" ? "warn" : "danger"}>{i.kind === "denied" ? "Access denied" : "Error"}</StatusBadge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
