import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import { useT } from "../lib/settings";
import { baseName, CAT_COLOR, catOf, fmtDate, fmtDuration, fmtNum, fmtSize, kebab, parentDir, pct } from "../lib/format";
import { Badge, Bar, DataList, Empty, Menu, MenuItem, PageHead, Progress, SearchBox, Seg, Spinner, Stat, Tabs, type Col , KeepAlive } from "../components/ui";
import { Pie, Treemap, vizColor } from "../components/charts";
import { FileTile } from "../components/visual";
import { Chevron, ChevronDown, Download, FolderOpen, PieIcon, Play, Refresh, Search, Stop } from "../components/icons";
import { RowActions, useDeleter } from "../components/file-actions";

type View = "pie" | "treemap" | "table" | "tree" | "types" | "large" | "coverage";


/** Expected size of a scan: the last scan of the same folder, else the used space of its drive. */
function useEta(scanning: string | null, bytes: number) {
  const start = useRef(0);
  const [expected, setExpected] = useState(0);
  const [now, setNow] = useState(0);

  useEffect(() => {
    if (!scanning) return;
    start.current = Date.now();
    setNow(Date.now());
    setExpected(0);
    let alive = true;
    (async () => {
      const root = scanning.replace(/[\\/]+$/, "").toLowerCase();
      const hist = await api.historyList().catch(() => []);
      const prev = hist.find((h) => h.complete && h.root.replace(/[\\/]+$/, "").toLowerCase() === root);
      if (prev && alive) return setExpected(prev.total_size);
      const drives = await api.drives().catch(() => []);
      const d = drives.find((x) => x.path.replace(/[\\/]+$/, "").toLowerCase() === root);
      if (d && alive) setExpected(d.total - d.free);
    })();
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [scanning]);

  const elapsed = start.current ? Math.max(0, (now - start.current) / 1000) : 0;
  const p = expected > 0 ? Math.min(0.99, bytes / expected) : 0;
  const left = p > 0.03 && elapsed > 3 ? (elapsed * (1 - p)) / p : null;
  return { elapsed, percent: expected > 0 ? p * 100 : null, left };
}

const fmtLeft = (s: number) => (s < 60 ? `${Math.max(5, Math.round(s / 5) * 5)} s` : s < 3600 ? `${Math.round(s / 60)} min` : `${(s / 3600).toFixed(1)} h`);

export default function Analyzer() {
  const t = useT();
  const { scan, scanning, progress, startScan, toast } = useApp();
  const [view, setView] = useState<View>("pie");
  const [folder, setFolder] = useState(0);
  const [crumbs, setCrumbs] = useState<Crumb[]>([]);
  const [drives, setDrives] = useState<Drive[]>([]);
  const [refresh, setRefresh] = useState(0);
  const eta = useEta(scanning, progress?.bytes ?? 0);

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
    const p = await pickFolder(t("Choose a folder to scan"));
    if (p) startScan(p);
  };

  const exportAs = async (format: "csv" | "json" | "markdown", ext: string) => {
    if (!scan) return;
    const path = await pickSave(`${kebab(scan.summary.root)}-report.${ext}`, format.toUpperCase(), ext);
    if (!path) return;
    try {
      await api.exportReport(scan.handle, format, path);
      toast("ok", t("Report saved"));
    } catch (e) {
      toast("error", errText(e));
    }
  };

  if (scanning) {
    return (
      <div className="wrap-fill">
        <div className="card pad stack fade-in" style={{ margin: "auto", width: "min(560px, 100%)", gap: 18, padding: 28 }}>
          <div className="row" style={{ gap: 14 }}>
            <Spinner big />
            <div className="grow" style={{ minWidth: 0 }}>
              <h2 style={{ fontSize: "1.3em" }}>{t("Scanning…")}</h2>
              <div className="muted ell">{scanning}</div>
            </div>
          </div>
          <div className="stack" style={{ gap: 6 }}>
            <Progress value={eta.percent} />
            <div className="row faint num">
              <span className="grow">{eta.percent != null ? t("{n}% done", { n: Math.round(eta.percent) }) : t("Elapsed") + " " + fmtDuration(eta.elapsed * 1000)}</span>
              <span>{eta.left != null ? t("About {t} left", { t: fmtLeft(eta.left) }) : t("Estimating…")}</span>
            </div>
          </div>
          <div className="stats">
            <Stat label={t("Files")} value={fmtNum(progress?.files ?? 0)} />
            <Stat label={t("Folders")} value={fmtNum(progress?.dirs ?? 0)} />
            <Stat label={t("Size")} value={fmtSize(progress?.bytes ?? 0)} />
          </div>
          <div className="faint ell sel" style={{ minHeight: 18 }}>{progress?.path ?? ""}</div>
          <div>
            <button className="btn" onClick={() => api.cancel("scan")}>
              <Stop /> {t("Stop")}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!scan) {
    return (
      <div className="wrap-fill">
        <PageHead title={t("Disk analyzer")} sub={t("Scan a drive or folder.")} />
        <Empty icon={<PieIcon />} title={t("Nothing scanned yet")} text={t("Pick a drive or folder to see what takes space.")}>
          <div className="row-wrap" style={{ justifyContent: "center", marginTop: 6 }}>
            {drives.map((d) => (
              <button key={d.path} className="btn btn-primary" onClick={() => startScan(d.path)}>
                <Play /> {d.path.replace(/\\$/, "")}
              </button>
            ))}
            <button className="btn" onClick={choose}>
              <FolderOpen /> {t("Choose folder")}
            </button>
          </div>
        </Empty>
      </div>
    );
  }

  const s = scan.summary;
  const VIEWS: { value: View; label: string }[] = [
    { value: "pie", label: t("Pie chart") },
    { value: "treemap", label: t("Treemap") },
    { value: "table", label: t("Folders") },
    { value: "tree", label: t("Tree") },
    { value: "types", label: t("File types") },
    { value: "large", label: t("Largest") },
    { value: "coverage", label: t("Coverage") },
  ];
  const chart = view === "pie" || view === "treemap";

  return (
    <div className="wrap-fill">
      <PageHead title={t("Disk analyzer")} sub={s.root}>
        <button className="btn" onClick={choose}>
          <FolderOpen /> {t("New scan")}
        </button>
        <button className="btn" onClick={() => startScan(s.root)}>
          <Refresh /> {t("Rescan")}
        </button>
        <Menu label={t("Export")} icon={<Download />}>
          {(close) => (
            <>
              <MenuItem onClick={() => (close(), exportAs("csv", "csv"))}>CSV</MenuItem>
              <MenuItem onClick={() => (close(), exportAs("json", "json"))}>JSON</MenuItem>
              <MenuItem onClick={() => (close(), exportAs("markdown", "md"))}>Markdown</MenuItem>
            </>
          )}
        </Menu>
      </PageHead>

      <div className="card pad">
        <div className="stats">
          <Stat label={t("Total")} value={fmtSize(s.total_size)} sub={s.drive_total > 0 ? t("{p}% of drive", { p: pct(s.total_size, s.drive_total).toFixed(1) }) : undefined} />
          <Stat label={t("Files")} value={fmtNum(s.files)} />
          <Stat label={t("Folders")} value={fmtNum(s.dirs)} />
          <Stat label={t("Scanned")} value={<span style={{ fontSize: "0.72em" }}>{fmtDate(s.started, true)}</span>} sub={fmtDuration(s.duration_ms)} />
          {s.errors > 0 && (
            <div className="stat">
              <span className="muted">{t("Skipped")}</span>
              <button className="btn btn-sm" style={{ alignSelf: "flex-start", marginTop: 4 }} onClick={() => setView("coverage")}>
                <Badge kind="warn">{fmtNum(s.errors)}</Badge>
              </button>
            </div>
          )}
        </div>
      </div>

      <div className="row-wrap" style={{ justifyContent: "space-between" }}>
        <Tabs value={view} options={VIEWS} onChange={setView} />
      </div>

      {(chart || view === "table") && (
        <div className="crumbs">
          {crumbs.map((c, i) => (
            <span key={c.id} className="row" style={{ gap: 0 }}>
              {i > 0 && <Chevron />}
              <button onClick={() => setFolder(c.id)} disabled={i === crumbs.length - 1}>
                {i === 0 ? c.name.replace(/\\$/, "") || c.name : c.name}
              </button>
            </span>
          ))}
        </div>
      )}

      <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", gap: 12 }}>
        <KeepAlive
          key={scan.handle}
          active={chart ? "chart" : view}
          views={{
            chart: () => <ChartView key={`${view}${scan.handle}${folder}`} handle={scan.handle} folder={folder} mode={view === "treemap" ? "treemap" : "pie"} setFolder={setFolder} crumbs={crumbs} />,
            table: () => <TableView handle={scan.handle} folder={folder} setFolder={setFolder} refresh={refresh} onChanged={() => setRefresh((n) => n + 1)} />,
            tree: () => <TreeView handle={scan.handle} total={s.total_size} />,
            types: () => <TypesView handle={scan.handle} total={s.total_size} />,
            large: () => <LargeView handle={scan.handle} onChanged={() => setRefresh((n) => n + 1)} refresh={refresh} />,
            coverage: () => <CoverageView handle={scan.handle} />,
          }}
        />
      </div>
    </div>
  );
}

// ---------- sunburst / treemap with a legend ----------

function ChartView({ handle, folder, mode, setFolder, crumbs }: { handle: number; folder: number; mode: "pie" | "treemap"; setFolder: (id: number) => void; crumbs: Crumb[] }) {
  const t = useT();
  const [data, setData] = useState<Viz | null>(null);
  const { toast } = useApp();

  useEffect(() => {
    let live = true;
    api
      .viz(handle, folder, 1)
      .then((v) => live && setData(v))
      .catch((e) => toast("error", errText(e)));
    return () => {
      live = false;
    };
  }, [handle, folder, mode, toast]);

  if (!data) return <div style={{ margin: "auto" }}><Spinner big /></div>;
  if (data.size === 0) return <Empty title={t("This folder is empty")} />;
  const up = () => crumbs.length > 1 && setFolder(crumbs[crumbs.length - 2].id);

  return (
    <div className="split fade-in">
      <div className="card" style={{ padding: 10, display: "flex", minHeight: 0 }}>
        {mode === "pie" ? <Pie data={data} onOpen={setFolder} onUp={up} canGoUp={crumbs.length > 1} /> : <Treemap data={data} onOpen={setFolder} />}
      </div>
      <div className="card" style={{ overflow: "auto", padding: "8px 4px" }}>
        <div className="row" style={{ padding: "6px 12px 8px" }}>
          <h3 className="grow">{t("Biggest items")}</h3>
          <span className="faint num">{fmtSize(data.size)}</span>
        </div>
        {data.children.map((c, i) => {
          const link = c.kind === 0;
          return (
            <div key={`${c.id}-${i}`} className={`legend-row ${link ? "link" : ""}`} style={link ? { cursor: "pointer" } : undefined} onClick={() => link && setFolder(c.id)}>
              <span className="dot" style={{ ["--c" as string]: vizColor(c, i) }} />
              <div className="grow" style={{ minWidth: 0 }}>
                <div className="ell">{c.kind === 1 ? t("Files in this folder") : c.kind === 2 ? t("{n} smaller folders", { n: c.name.split(" ")[0] }) : c.name}</div>
                <Bar value={pct(c.size, data.size)} color={vizColor(c, i)} />
              </div>
              <div style={{ textAlign: "right" }}>
                <div className="num">{fmtSize(c.size)}</div>
                <div className="faint num">{pct(c.size, data.size).toFixed(1)}%</div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------- folder table ----------

function TableView({ handle, folder, setFolder, refresh, onChanged }: { handle: number; folder: number; setFolder: (id: number) => void; refresh: number; onChanged: () => void }) {
  const t = useT();
  const { toast } = useApp();
  const del = useDeleter();
  const [rows, setRows] = useState<Row[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [sort, setSort] = useState({ key: "size", desc: true });
  const [filter, setFilter] = useState("");
  const [q, setQ] = useState("");

  useEffect(() => {
    const id = setTimeout(() => setQ(filter), 200);
    return () => clearTimeout(id);
  }, [filter]);

  useEffect(() => {
    let live = true;
    setLoading(true);
    api
      .list(handle, folder, sort.key, sort.desc, q)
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
  }, [handle, folder, sort, q, refresh, toast]);

  const maxSize = rows.reduce((m, r) => Math.max(m, r.size), 1);
  const onSort = (key: string) => setSort((s) => (s.key === key ? { key, desc: !s.desc } : { key, desc: key !== "name" }));

  const cols: Col<Row>[] = [
    {
      key: "name",
      label: t("Name"),
      width: "minmax(180px, 1fr)",
      sort: "name",
      render: (r) => (
        <>
          <FileTile dir={r.is_dir} ext={r.ext} />
          {r.is_dir && r.id != null ? (
            <button className="btn btn-ghost btn-sm ell" style={{ padding: "0 6px", minWidth: 0, justifyContent: "flex-start" }} onClick={() => setFolder(r.id!)}>
              <span className="ell">{r.name}</span>
            </button>
          ) : (
            <span className="ell" title={r.path}>{r.name}</span>
          )}
        </>
      ),
    },
    { key: "size", label: t("Size"), width: "90px", right: true, sort: "size", render: (r) => <span className="num">{fmtSize(r.size)}</span> },
    { key: "share", label: t("Share"), width: "110px", render: (r) => <div style={{ width: "100%" }}><Bar value={pct(r.size, maxSize)} color={r.is_dir ? undefined : CAT_COLOR[catOf(r.ext)]} /></div> },
    { key: "files", label: t("Files"), width: "80px", right: true, sort: "files", render: (r) => <span className="num muted">{r.is_dir ? fmtNum(r.files) : ""}</span> },
    { key: "mtime", label: t("Modified"), width: "110px", sort: "mtime", render: (r) => <span className="muted">{fmtDate(r.mtime)}</span> },
    {
      key: "act",
      width: "92px",
      render: (r) => (
        <RowActions
          path={r.path}
          canOpen={!r.is_dir}
          onDelete={async () => {
            if (await del.remove([{ path: r.path, size: r.size, kind: "path" }])) onChanged();
          }}
        />
      ),
    },
  ];

  return (
    <>
      <div className="row">
        <SearchBox icon={<Search />} width={280} placeholder={t("Filter this folder")} value={filter} onChange={setFilter} />
        <span className="faint">{loading ? t("Loading…") : t("{n} items", { n: fmtNum(total) })}</span>
      </div>
      <DataList cols={cols} rows={rows} rowKey={(r) => r.path} sort={sort} onSort={onSort} virtual rowHeight={46} onRowDoubleClick={(r) => r.is_dir && r.id != null && setFolder(r.id)} empty={<Empty title={t("No items")} />} />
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
      <div className="dl-row" style={{ gridTemplateColumns: "1fr 120px 80px 70px", ["--rh" as string]: "38px" }} onDoubleClick={toggle}>
        <div className="dl-cell" style={{ paddingLeft: depth * 20 }}>
          <button className="btn btn-ghost btn-icon btn-sm" style={{ visibility: has ? "visible" : "hidden" }} onClick={toggle}>
            {open ? <ChevronDown style={{ width: 11 }} /> : <Chevron style={{ width: 11 }} />}
          </button>
          <FileTile dir />
          <span className="ell">{node.name}</span>
        </div>
        <Bar value={pct(node.size, total)} />
        <span className="num dl-cell r">{fmtSize(node.size)}</span>
        <span className="num muted dl-cell r">{pct(node.size, total).toFixed(1)}%</span>
      </div>
      {open && kids === null && <div style={{ padding: `6px ${40 + depth * 20}px` }}><Spinner /></div>}
      {open && kids?.filter((k) => k.size > 0).map((k) => <TreeNode key={k.id} handle={handle} node={k} total={total} depth={depth + 1} />)}
    </>
  );
}

function TreeView({ handle, total }: { handle: number; total: number }) {
  const t = useT();
  const [roots, setRoots] = useState<DirRow[] | null>(null);
  useEffect(() => {
    api.dirs(handle, 0).then(setRoots).catch(() => setRoots([]));
  }, [handle]);
  if (!roots) return <div style={{ margin: "auto" }}><Spinner big /></div>;
  return (
    <div className="card dl fill">
      <div className="dl-body" style={{ padding: "4px 0" }}>
        {roots.filter((r) => r.size > 0).map((r) => <TreeNode key={r.id} handle={handle} node={r} total={total} depth={0} />)}
        {roots.length === 0 && <Empty title={t("No folders")} />}
      </div>
    </div>
  );
}

// ---------- file types ----------

function TypesView({ handle, total }: { handle: number; total: number }) {
  const t = useT();
  const [rows, setRows] = useState<ExtRow[]>([]);
  const [by, setBy] = useState<"category" | "ext">("category");
  const [pick, setPick] = useState<string | null>(null);
  const [files, setFiles] = useState<FileRec[] | null>(null);
  const del = useDeleter();

  useEffect(() => {
    api.exts(handle).then(setRows).catch(() => {});
  }, [handle]);

  useEffect(() => {
    setFiles(null);
    if (pick !== null && by === "ext") api.extFiles(handle, pick).then(setFiles).catch(() => setFiles([]));
  }, [handle, pick, by]);

  const grouped = useMemo(() => {
    if (by === "ext") return rows.map((r) => ({ key: r.ext, label: r.ext ? `.${r.ext}` : t("No extension"), sub: t(r.category), cat: catOf(r.ext), count: r.count, size: r.size }));
    const m = new Map<string, { count: number; size: number; cat: ReturnType<typeof catOf> }>();
    for (const r of rows) {
      const g = m.get(r.category) ?? { count: 0, size: 0, cat: catOf(r.ext) };
      g.count += r.count;
      g.size += r.size;
      m.set(r.category, g);
    }
    return [...m.entries()].map(([k, v]) => ({ key: k, label: t(k), sub: "", ...v })).sort((a, b) => b.size - a.size);
  }, [rows, by, t]);

  const cols: Col<(typeof grouped)[number]>[] = [
    {
      key: "type",
      label: t("Type"),
      width: "minmax(160px, 1fr)",
      render: (g) => (
        <>
          <FileTile ext={by === "ext" ? g.key : exampleExt(g.cat)} />
          <span className="ell">{g.label}</span>
          {g.sub && <span className="faint ell">{g.sub}</span>}
        </>
      ),
    },
    { key: "count", label: t("Files"), width: "90px", right: true, render: (g) => <span className="num muted">{fmtNum(g.count)}</span> },
    { key: "size", label: t("Size"), width: "90px", right: true, render: (g) => <span className="num">{fmtSize(g.size)}</span> },
    { key: "share", label: t("Share"), width: "140px", render: (g) => <div style={{ width: "100%" }}><Bar value={pct(g.size, total)} color={CAT_COLOR[g.cat]} /></div> },
  ];

  return (
    <>
      <div className="row">
        <Seg value={by} options={[{ value: "category", label: t("Categories") }, { value: "ext", label: t("Extensions") }]} onChange={(v) => { setBy(v); setPick(null); }} />
        {by === "ext" && <span className="faint">{t("Click a type to see its biggest files.")}</span>}
      </div>
      <div
        style={{ flex: 1, minHeight: 0, display: "flex" }}
        onClick={(e) => {
          if (by !== "ext") return;
          const row = (e.target as HTMLElement).closest(".dl-row");
          if (!row) return;
          const idx = Array.from(row.parentElement!.querySelectorAll(":scope > .dl-row")).indexOf(row);
          const g = grouped[idx];
          if (g) setPick(pick === g.key ? null : g.key);
        }}
      >
        <DataList
          cols={cols}
          rows={grouped}
          rowKey={(g) => g.key}
          selected={(g) => pick === g.key}
          expanded={(g) =>
            pick === g.key && by === "ext" ? (
              files === null ? (
                <Spinner />
              ) : (
                <div onClick={(e) => e.stopPropagation()}>
                  {files.map((f) => (
                    <div key={f.path} className="row" style={{ height: 32 }}>
                      <span className="grow ell sel" title={f.path}>{f.path}</span>
                      <span className="num">{fmtSize(f.size)}</span>
                      <RowActions path={f.path} onDelete={async () => { if (await del.remove([{ path: f.path, size: f.size }])) setFiles(files.filter((x) => x.path !== f.path)); }} />
                    </div>
                  ))}
                </div>
              )
            ) : null
          }
        />
      </div>
      {del.dialog}
    </>
  );
}

const EXAMPLE: Record<string, string> = { video: "mp4", audio: "mp3", image: "png", doc: "pdf", archive: "zip", code: "ts", app: "exe", data: "db" };
const exampleExt = (cat: string) => EXAMPLE[cat] ?? "";

// ---------- largest files ----------

function LargeView({ handle, refresh, onChanged }: { handle: number; refresh: number; onChanged: () => void }) {
  const t = useT();
  const [files, setFiles] = useState<FileRec[] | null>(null);
  const del = useDeleter();
  const load = useCallback(() => api.large(handle, 500).then(setFiles).catch(() => setFiles([])), [handle]);
  useEffect(() => {
    load();
  }, [load, refresh]);
  if (!files) return <div style={{ margin: "auto" }}><Spinner big /></div>;

  const cols: Col<FileRec>[] = [
    {
      key: "name",
      label: t("File"),
      width: "minmax(200px, 1fr)",
      render: (f) => (
        <>
          <FileTile ext={f.ext} />
          <div style={{ minWidth: 0 }} title={f.path}>
            <div className="ell">{baseName(f.path)}</div>
            <div className="faint ell" style={{ fontSize: "0.9em" }}>{parentDir(f.path)}</div>
          </div>
        </>
      ),
    },
    { key: "size", label: t("Size"), width: "90px", right: true, render: (f) => <span className="num">{fmtSize(f.size)}</span> },
    { key: "mtime", label: t("Modified"), width: "110px", render: (f) => <span className="muted">{fmtDate(f.mtime)}</span> },
    {
      key: "act",
      width: "92px",
      render: (f) => (
        <RowActions
          path={f.path}
          onDelete={async () => {
            if (await del.remove([{ path: f.path, size: f.size }])) {
              setFiles(files.filter((x) => x.path !== f.path));
              onChanged();
            }
          }}
        />
      ),
    },
  ];
  return (
    <>
      <DataList cols={cols} rows={files} rowKey={(f) => f.path} virtual rowHeight={52} empty={<Empty title={t("No files")} />} />
      {del.dialog}
    </>
  );
}

// ---------- coverage ----------

function CoverageView({ handle }: { handle: number }) {
  const t = useT();
  const [c, setC] = useState<Coverage | null>(null);
  useEffect(() => {
    api.coverage(handle).then(setC).catch(() => {});
  }, [handle]);
  if (!c) return <div style={{ margin: "auto" }}><Spinner big /></div>;
  const cols: Col<Coverage["issues"][number]>[] = [
    { key: "p", label: t("Location"), width: "minmax(200px, 1fr)", render: (i) => <span className="ell sel" title={i.message}>{i.path}</span> },
    { key: "k", label: t("Reason"), width: "130px", render: (i) => <Badge kind={i.kind === "denied" ? "warn" : "danger"}>{i.kind === "denied" ? t("Access denied") : t("Error")}</Badge> },
  ];
  return (
    <>
      <div className="card pad row-wrap" style={{ gap: 24 }}>
        <Badge kind={c.complete ? "ok" : "warn"}>{c.complete ? t("Complete scan") : t("Incomplete scan")}</Badge>
        <span><b className="num">{fmtNum(c.denied)}</b> <span className="muted">{t("access denied")}</span></span>
        <span><b className="num">{fmtNum(c.errors)}</b> <span className="muted">{t("other errors")}</span></span>
        <span><b className="num">{fmtNum(c.skipped_links)}</b> <span className="muted">{t("links skipped")}</span></span>
        <span className="faint grow" style={{ textAlign: "right" }}>{t("Run as administrator to read more folders.")}</span>
      </div>
      <DataList cols={cols} rows={c.issues} rowKey={(i) => i.path + i.kind} rowHeight={40} virtual empty={<Empty title={t("Nothing skipped")} />} />
    </>
  );
}

