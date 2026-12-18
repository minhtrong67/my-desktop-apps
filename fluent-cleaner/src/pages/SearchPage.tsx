import { useCallback, useEffect, useRef, useState } from "react";
import { api, errText, pickFolder, type Hit, type IndexRoot, type SearchQuery } from "../lib/api";
import { useApp, useTaskProgress } from "../lib/app";
import { baseName, fmtDate, fmtNum, fmtSize, parentDir } from "../lib/format";
import { Empty, PageHead, Progress, Spinner, StatusBadge, Switch, useConfirm } from "../components/ui";
import { File, Folder, FolderOpen, Plus, Refresh, Search, Stop, Trash } from "../components/icons";
import { RowActions, useDeleter } from "../components/file-actions";

const UNITS: Record<string, number> = { B: 1, KB: 1024, MB: 1024 ** 2, GB: 1024 ** 3 };
const toBytes = (v: string, u: string) => (v.trim() === "" || isNaN(+v) ? null : Math.round(+v * UNITS[u]));
const toTs = (d: string, end = false) => (d ? Math.floor(new Date(d + (end ? "T23:59:59" : "T00:00:00")).getTime() / 1000) : null);

export default function SearchPage() {
  const { toast } = useApp();
  const [roots, setRoots] = useState<IndexRoot[] | null>(null);
  const [building, setBuilding] = useState<number | null>(null);
  const prog = useTaskProgress("index", building !== null);
  const [ask, dialog] = useConfirm();

  const [text, setText] = useState("");
  const [ext, setExt] = useState("");
  const [kind, setKind] = useState<SearchQuery["kind"]>("");
  const [minV, setMinV] = useState("");
  const [minU, setMinU] = useState("MB");
  const [maxV, setMaxV] = useState("");
  const [maxU, setMaxU] = useState("MB");
  const [after, setAfter] = useState("");
  const [before, setBefore] = useState("");
  const [location, setLocation] = useState("");
  const [sort, setSort] = useState<SearchQuery["sort"]>("name");
  const [desc, setDesc] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  const [hits, setHits] = useState<Hit[]>([]);
  const [total, setTotal] = useState(0);
  const [capped, setCapped] = useState(false);
  const [busy, setBusy] = useState(false);
  const [limit, setLimit] = useState(200);
  const inputRef = useRef<HTMLInputElement>(null);
  const del = useDeleter();
  const seq = useRef(0);

  const loadRoots = useCallback(() => api.indexRoots().then(setRoots).catch((e) => toast("error", errText(e))), [toast]);
  useEffect(() => {
    loadRoots();
    inputRef.current?.focus();
  }, [loadRoots]);

  const hasIndex = !!roots?.some((r) => r.entries > 0);

  const run = useCallback(() => {
    const id = ++seq.current;
    setBusy(true);
    const q: SearchQuery = {
      text,
      ext: ext.split(/[,\s]+/).filter(Boolean),
      kind,
      min_size: toBytes(minV, minU),
      max_size: toBytes(maxV, maxU),
      after: toTs(after),
      before: toTs(before, true),
      location: location || null,
      sort,
      desc,
      limit,
      offset: 0,
    };
    api
      .search(q)
      .then((r) => {
        if (id !== seq.current) return;
        setHits(r.hits);
        setTotal(r.total);
        setCapped(r.capped);
      })
      .catch((e) => toast("error", errText(e)))
      .finally(() => id === seq.current && setBusy(false));
  }, [text, ext, kind, minV, minU, maxV, maxU, after, before, location, sort, desc, limit, toast]);

  // Debounced live search while typing.
  useEffect(() => {
    if (!hasIndex) return;
    const t = setTimeout(run, 160);
    return () => clearTimeout(t);
  }, [run, hasIndex, roots]);

  const add = async () => {
    const p = await pickFolder("Choose a folder or drive to index");
    if (!p) return;
    try {
      const id = await api.indexAdd(p, false);
      await loadRoots();
      build(id);
    } catch (e) {
      toast("error", errText(e));
    }
  };

  const build = async (id: number) => {
    setBuilding(id);
    try {
      const n = await api.indexBuild(id);
      toast("ok", `Indexed ${fmtNum(n)} items`);
    } catch (e) {
      const m = errText(e);
      if (m !== "Cancelled") toast("error", m);
    } finally {
      setBuilding(null);
      loadRoots();
    }
  };

  const remove = async (r: IndexRoot) => {
    const ok = await ask({
      title: "Remove this index?",
      confirm: "Remove",
      danger: true,
      body: <p>{r.path} will no longer be searchable. Your files are not touched.</p>,
    });
    if (!ok) return;
    try {
      await api.indexRemove(r.id);
      loadRoots();
    } catch (e) {
      toast("error", errText(e));
    }
  };

  const setLive = async (r: IndexRoot, on: boolean) => {
    try {
      await api.indexLive(r.id, on);
      loadRoots();
    } catch (e) {
      toast("error", errText(e));
    }
  };

  const th = (key: SearchQuery["sort"], label: string, cls = "") => (
    <th
      className={`sortable ${cls}`}
      onClick={() => {
        if (sort === key) setDesc(!desc);
        else {
          setSort(key);
          setDesc(key === "size" || key === "mtime");
        }
      }}
    >
      {label} {sort === key ? (desc ? "↓" : "↑") : ""}
    </th>
  );

  return (
    <div className="page page-fill">
      <PageHead title="File search" sub="Search names across your indexed folders. No scanning needed." />

      {roots === null ? (
        <Spinner />
      ) : roots.length === 0 ? (
        <Empty icon={<Search />} title="Build your first index" text="Fluent Index stores file names and details on this PC, so search is instant.">
          <button className="btn btn-accent" onClick={add}>
            <Plus /> Add a drive or folder
          </button>
        </Empty>
      ) : (
        <>
          <div className="card card-pad stack">
            <div className="row-wrap">
              <b className="grow">Indexed locations</b>
              <button className="btn btn-sm" onClick={add} disabled={building !== null}>
                <Plus /> Add
              </button>
            </div>
            {roots.map((r) => (
              <div key={r.id} className="row-wrap" style={{ gap: 12 }}>
                <FolderOpen className="ico" />
                <span className="grow ellipsis sel" title={r.path}>
                  {r.path}
                </span>
                {building === r.id ? (
                  <>
                    <span className="muted num">{fmtNum(prog?.count ?? 0)} items…</span>
                    <button className="btn btn-sm" onClick={() => api.cancel(`index-${r.id}`)}>
                      <Stop /> Stop
                    </button>
                  </>
                ) : (
                  <>
                    <StatusBadge kind={r.state === "ready" ? "ok" : undefined}>
                      {r.state === "ready" ? `${fmtNum(r.entries)} items · ${fmtDate(r.updated)}` : "Not built"}
                    </StatusBadge>
                    <label className="row" style={{ gap: 6 }} title="Keep this index up to date using Windows file notifications">
                      <span className="muted">Live</span>
                      <Switch on={r.live} onChange={(v) => setLive(r, v)} label="Live updates" />
                    </label>
                    <button className="btn btn-sm" disabled={building !== null} onClick={() => build(r.id)}>
                      <Refresh /> {r.state === "ready" ? "Rebuild" : "Build"}
                    </button>
                    <button className="btn btn-ghost btn-icon" title="Remove" disabled={building !== null} onClick={() => remove(r)}>
                      <Trash />
                    </button>
                  </>
                )}
              </div>
            ))}
            {building !== null && <Progress />}
          </div>

          {hasIndex && (
            <>
              <div className="row">
                <input ref={inputRef} className="input grow" placeholder="Search file and folder names" value={text} onChange={(e) => setText(e.target.value)} />
                <button className="btn" onClick={() => setShowFilters(!showFilters)}>
                  Filters
                </button>
              </div>
              {showFilters && (
                <div className="card card-pad row-wrap" style={{ gap: 14, alignItems: "flex-end" }}>
                  <label className="stack" style={{ gap: 4 }}>
                    <span className="muted">Extensions</span>
                    <input className="input" style={{ width: 150 }} placeholder="pdf, docx" value={ext} onChange={(e) => setExt(e.target.value)} />
                  </label>
                  <label className="stack" style={{ gap: 4 }}>
                    <span className="muted">Type</span>
                    <select className="input" value={kind} onChange={(e) => setKind(e.target.value as SearchQuery["kind"])}>
                      <option value="">All</option>
                      <option value="file">Files</option>
                      <option value="dir">Folders</option>
                    </select>
                  </label>
                  <div className="stack" style={{ gap: 4 }}>
                    <span className="muted">Min size</span>
                    <div className="row" style={{ gap: 4 }}>
                      <input className="input" style={{ width: 70 }} value={minV} onChange={(e) => setMinV(e.target.value)} />
                      <select className="input" value={minU} onChange={(e) => setMinU(e.target.value)}>
                        {Object.keys(UNITS).map((u) => (
                          <option key={u}>{u}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="stack" style={{ gap: 4 }}>
                    <span className="muted">Max size</span>
                    <div className="row" style={{ gap: 4 }}>
                      <input className="input" style={{ width: 70 }} value={maxV} onChange={(e) => setMaxV(e.target.value)} />
                      <select className="input" value={maxU} onChange={(e) => setMaxU(e.target.value)}>
                        {Object.keys(UNITS).map((u) => (
                          <option key={u}>{u}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <label className="stack" style={{ gap: 4 }}>
                    <span className="muted">Modified after</span>
                    <input className="input" type="date" value={after} onChange={(e) => setAfter(e.target.value)} />
                  </label>
                  <label className="stack" style={{ gap: 4 }}>
                    <span className="muted">Modified before</span>
                    <input className="input" type="date" value={before} onChange={(e) => setBefore(e.target.value)} />
                  </label>
                  <label className="stack grow" style={{ gap: 4, minWidth: 200 }}>
                    <span className="muted">Location</span>
                    <select className="input" value={location} onChange={(e) => setLocation(e.target.value)}>
                      <option value="">Everywhere</option>
                      {roots.map((r) => (
                        <option key={r.id} value={r.path}>
                          {r.path}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              )}

              <div className="card" style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}>
                <div className="row" style={{ padding: "8px 12px", borderBottom: "1px solid var(--stroke)" }}>
                  <span className="muted">
                    {busy ? "Searching…" : `${fmtNum(total)}${capped ? "+" : ""} results`}
                  </span>
                </div>
                <div className="table-wrap">
                  <table className="t">
                    <thead>
                      <tr>
                        {th("name", "Name")}
                        {th("path", "Folder")}
                        {th("size", "Size", "fit r")}
                        {th("mtime", "Modified", "fit")}
                        <th className="fit" />
                      </tr>
                    </thead>
                    <tbody>
                      {hits.map((h) => (
                        <tr key={h.path} onDoubleClick={() => api.openPath(h.path).catch((e) => toast("error", errText(e)))}>
                          <td>
                            <div className="cell">
                              {h.is_dir ? <Folder className="ico folder" /> : <File className="ico" />}
                              <span title={h.path}>{h.name || baseName(h.path)}</span>
                            </div>
                          </td>
                          <td>
                            <div className="cell muted" title={parentDir(h.path)}>
                              <span>{parentDir(h.path)}</span>
                            </div>
                          </td>
                          <td className="fit r num">{h.is_dir ? "" : fmtSize(h.size)}</td>
                          <td className="fit muted">{fmtDate(h.mtime)}</td>
                          <td className="fit">
                            <RowActions
                              path={h.path}
                              onDelete={async () => {
                                if (await del.remove([{ path: h.path, size: h.size }])) run();
                              }}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {!busy && hits.length === 0 && <Empty title="No matches" text="Try fewer words or clear the filters." />}
                  {hits.length >= limit && total > hits.length && (
                    <div style={{ padding: 12, textAlign: "center" }}>
                      <button className="btn" onClick={() => setLimit(limit + 300)}>
                        Show more
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </>
      )}
      {dialog}
      {del.dialog}
    </div>
  );
}
