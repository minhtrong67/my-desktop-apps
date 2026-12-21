import { useCallback, useEffect, useRef, useState } from "react";
import { api, errText, pickFolder, type Hit, type IndexRoot, type SearchQuery } from "../lib/api";
import { useApp, useTaskProgress } from "../lib/app";
import { useT } from "../lib/settings";
import { baseName, fmtDate, fmtNum, fmtSize, parentDir } from "../lib/format";
import { DataList, Empty, PageHead, ProgressInfo, SearchBox, Select, Seg, Switch, Tabs, Tile, useConfirm, useTaskEta, type Col , SkeletonList } from "../components/ui";
import { FileTile } from "../components/visual";
import { Disk, Plus, Refresh, Search, Stop, Trash } from "../components/icons";
import { usePageActive } from "../lib/page";
import { RowActions, useDeleter } from "../components/file-actions";

const KINDS: Record<string, string[]> = {
  images: ["jpg", "jpeg", "png", "gif", "bmp", "webp", "heic", "tiff", "svg", "psd", "raw"],
  video: ["mp4", "mkv", "avi", "mov", "wmv", "webm", "flv"],
  audio: ["mp3", "flac", "wav", "aac", "ogg", "m4a", "wma"],
  docs: ["pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "txt", "md", "csv", "rtf"],
  archives: ["zip", "rar", "7z", "tar", "gz", "iso"],
  code: ["js", "ts", "tsx", "jsx", "rs", "py", "java", "cs", "cpp", "c", "h", "go", "json", "html", "css"],
  apps: ["exe", "msi", "dll", "msix"],
};
const MB = 1024 ** 2;
const DAY = 86400;

export default function SearchPage() {
  const t = useT();
  const { toast } = useApp();
  const [roots, setRoots] = useState<IndexRoot[] | null>(null);
  const [building, setBuilding] = useState<number | null>(null);
  const prog = useTaskProgress("index", building !== null);
  const [ask, dialog] = useConfirm();
  const bRoot = roots?.find((r) => r.id === building);
  const eta = useTaskEta(building !== null, bRoot && bRoot.entries > 0 ? (prog?.count ?? 0) / bRoot.entries : null);
  const [tab, setTab] = useState<"search" | "places">("search");

  const [text, setText] = useState("");
  const [type, setType] = useState("all");
  const [kind, setKind] = useState<SearchQuery["kind"]>("");
  const [size, setSize] = useState("0");
  const [age, setAge] = useState("0");
  const [location, setLocation] = useState("");
  const [sort, setSort] = useState({ key: "name", desc: false });

  const [hits, setHits] = useState<Hit[]>([]);
  const [total, setTotal] = useState(0);
  const [capped, setCapped] = useState(false);
  const [busy, setBusy] = useState(false);
  const [limit, setLimit] = useState(300);
  const inputRef = useRef<HTMLInputElement>(null);
  const del = useDeleter();
  const seq = useRef(0);

  const loadRoots = useCallback(() => api.indexRoots().then(setRoots).catch((e) => {
    setRoots([]);
    toast("error", errText(e));
  }), [toast]);
  useEffect(() => {
    loadRoots();
  }, [loadRoots]);

  const hasIndex = !!roots?.some((r) => r.entries > 0);
  useEffect(() => {
    if (roots && !hasIndex) setTab("places");
  }, [roots, hasIndex]);
  const shown = usePageActive();
  useEffect(() => {
    if (tab === "search" && shown) inputRef.current?.focus();
  }, [tab, shown]);

  const run = useCallback(() => {
    const id = ++seq.current;
    setBusy(true);
    const q: SearchQuery = {
      text,
      ext: KINDS[type] ?? [],
      kind,
      min_size: +size ? +size * MB : null,
      max_size: null,
      after: +age ? Math.floor(Date.now() / 1000) - +age * DAY : null,
      before: null,
      location: location || null,
      sort: sort.key as SearchQuery["sort"],
      desc: sort.desc,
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
  }, [text, type, kind, size, age, location, sort, limit, toast]);

  useEffect(() => {
    if (!hasIndex || tab !== "search") return;
    const h = setTimeout(run, 160);
    return () => clearTimeout(h);
  }, [run, hasIndex, roots, tab]);

  const build = async (id: number) => {
    setBuilding(id);
    try {
      const n = await api.indexBuild(id);
      toast("ok", t("Indexed {n} items", { n: fmtNum(n) }));
      setTab("search");
    } catch (e) {
      const m = errText(e);
      if (m !== "Cancelled") toast("error", m);
    } finally {
      setBuilding(null);
      loadRoots();
    }
  };

  const add = async () => {
    const p = await pickFolder(t("Choose a folder or drive"));
    if (!p) return;
    try {
      const id = await api.indexAdd(p, false);
      await loadRoots();
      build(id);
    } catch (e) {
      toast("error", errText(e));
    }
  };

  const remove = async (r: IndexRoot) => {
    const ok = await ask({
      title: t("Remove this index?"),
      confirm: t("Remove"),
      danger: true,
      body: <p className="muted ell" style={{ maxWidth: 380 }}>{r.path}</p>,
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

  const onSort = (key: string) => setSort((s) => (s.key === key ? { key, desc: !s.desc } : { key, desc: key === "size" || key === "mtime" }));

  const cols: Col<Hit>[] = [
    {
      key: "n",
      label: t("Name"),
      width: "minmax(180px,1fr)",
      sort: "name",
      render: (h) => (
        <>
          <FileTile dir={h.is_dir} ext={h.ext} />
          <div style={{ minWidth: 0 }}>
            <div className="ell">{h.name || baseName(h.path)}</div>
            <div className="ell faint" title={h.path}>{parentDir(h.path)}</div>
          </div>
        </>
      ),
    },
    { key: "s", label: t("Size"), width: "90px", right: true, sort: "size", render: (h) => <span className="num">{h.is_dir ? "" : fmtSize(h.size)}</span> },
    { key: "m", label: t("Modified"), width: "110px", sort: "mtime", render: (h) => <span className="muted">{fmtDate(h.mtime)}</span> },
    {
      key: "a",
      width: "100px",
      right: true,
      render: (h) => (
        <RowActions
          path={h.path}
          onDelete={async () => {
            if (await del.remove([{ path: h.path, size: h.size }])) run();
          }}
        />
      ),
    },
  ];

  const placeCols = roots ?? [];

  return (
    <div className="wrap-fill">
      <PageHead title={t("File search")} sub={t("Instant search in your indexed places.")}>
        {hasIndex && (
          <Tabs
            value={tab}
            options={[
              { value: "search", label: t("Search") },
              { value: "places", label: t("Places") },
            ]}
            onChange={setTab}
          />
        )}
      </PageHead>

      {roots === null ? (
        <SkeletonList rows={8} />
      ) : tab === "places" ? (
        <>
          {roots.length === 0 ? (
            <Empty icon={<Search />} title={t("Build your first index")} text={t("File names are saved on this PC, so search is instant.")}>
              <button className="btn btn-primary" onClick={add}>
                <Plus /> {t("Add a drive or folder")}
              </button>
            </Empty>
          ) : (
            <>
              <div className="row">
                <span className="muted grow">{t("Live keeps an index up to date by itself.")}</span>
                <button className="btn" onClick={add} disabled={building !== null}>
                  <Plus /> {t("Add")}
                </button>
              </div>
              <div className="card">
                {placeCols.map((r) => (
                  <div key={r.id} className="set-row">
                    <Tile icon={<Disk />} size="sm" soft />
                    <div className="t">
                      <div className="ell sel" title={r.path}>{r.path}</div>
                      <div className="d num">{building === r.id ? t("{n} items…", { n: fmtNum(prog?.count ?? 0) }) : r.state === "ready" ? t("{n} items · {date}", { n: fmtNum(r.entries), date: fmtDate(r.updated) }) : t("Not built")}</div>
                    </div>
                    {building === r.id ? (
                      <button className="btn btn-sm" onClick={() => api.cancel(`index-${r.id}`)}>
                        <Stop /> {t("Stop")}
                      </button>
                    ) : (
                      <>
                        <span className="muted">{t("Live")}</span>
                        <Switch on={r.live} onChange={(v) => setLive(r, v)} label={t("Live")} />
                        <button className="btn btn-sm" disabled={building !== null} onClick={() => build(r.id)}>
                          <Refresh /> {r.state === "ready" ? t("Rebuild") : t("Build")}
                        </button>
                        <button className="btn btn-ghost btn-icon btn-sm" title={t("Remove")} disabled={building !== null} onClick={() => remove(r)}>
                          <Trash />
                        </button>
                      </>
                    )}
                  </div>
                ))}
              </div>
              {building !== null && (
                <div className="card pad">
                  <ProgressInfo eta={eta} hint={t("{n} items…", { n: fmtNum(prog?.count ?? 0) })} />
                </div>
              )}
            </>
          )}
        </>
      ) : (
        <>
          <div className="row-wrap">
            <SearchBox inputRef={inputRef} value={text} onChange={setText} placeholder={t("Search file and folder names")} width={320} icon={<Search />} />
            <Select
              width={130}
              value={type}
              onChange={setType}
              options={[
                { value: "all", label: t("Any type") },
                { value: "images", label: t("Images") },
                { value: "video", label: t("Video") },
                { value: "audio", label: t("Audio") },
                { value: "docs", label: t("Documents") },
                { value: "archives", label: t("Archives") },
                { value: "code", label: t("Code") },
                { value: "apps", label: t("Apps") },
              ]}
            />
            <Select
              width={130}
              value={size}
              onChange={setSize}
              options={[
                { value: "0", label: t("Any size") },
                { value: "1", label: "> 1 MB" },
                { value: "10", label: "> 10 MB" },
                { value: "100", label: "> 100 MB" },
                { value: "1024", label: "> 1 GB" },
              ]}
            />
            <Select
              width={140}
              value={age}
              onChange={setAge}
              options={[
                { value: "0", label: t("Any date") },
                { value: "1", label: t("Today") },
                { value: "7", label: t("Last 7 days") },
                { value: "30", label: t("Last 30 days") },
                { value: "365", label: t("Last year") },
              ]}
            />
            <Seg
              value={kind || "all"}
              options={[
                { value: "all", label: t("All") },
                { value: "file", label: t("Files") },
                { value: "dir", label: t("Folders") },
              ]}
              onChange={(v) => setKind(v === "all" ? "" : (v as SearchQuery["kind"]))}
            />
            {roots.length > 1 && (
              <Select width={180} value={location} onChange={setLocation} options={[{ value: "", label: t("Everywhere") }, ...roots.map((r) => ({ value: r.path, label: r.path }))]} />
            )}
          </div>
          <div className="row faint">
            {busy ? t("Searching…") : t("{n} results", { n: `${fmtNum(total)}${capped ? "+" : ""}` })}
          </div>
          <DataList
            cols={cols}
            rows={hits}
            rowKey={(h) => h.path}
            rowHeight={52}
            virtual
            sort={sort}
            onSort={onSort}
            onRowDoubleClick={(h) => api.openPath(h.path).catch((e) => toast("error", errText(e)))}
            empty={busy ? null : <Empty icon={<Search />} title={t("No matches")} text={t("Try fewer words or clear the filters.")} />}
          />
          {hits.length >= limit && total > hits.length && (
            <div className="row" style={{ justifyContent: "center" }}>
              <button className="btn" onClick={() => setLimit(limit + 300)}>
                {t("Show more")}
              </button>
            </div>
          )}
        </>
      )}
      {dialog}
      {del.dialog}
    </div>
  );
}
