import { useEffect, useMemo, useState } from "react";
import { api, errText, type FootItem, type InstalledApp, type Leftover } from "../lib/api";
import { useApp } from "../lib/app";
import { useT } from "../lib/settings";
import { fmtDate, fmtNum, fmtSize } from "../lib/format";
import { Badge, Checkbox, DataList, Empty, KeepAlive, PageHead, SearchBox, Seg, ScanCard, Spinner, Tabs, useConfirm, useTaskEta, type Col , SkeletonList } from "../components/ui";
import { AppIcon, FileTile } from "../components/visual";
import { Apps, Broom, Search, Trash } from "../components/icons";
import { RowActions, useDeleter } from "../components/file-actions";

type Tab = "installed" | "leftovers";

export default function AppsPage() {
  const t = useT();
  const [tab, setTab] = useState<Tab>("installed");
  return (
    <div className="wrap-fill">
      <PageHead title={t("Apps")} sub={t("Installed apps and what they leave behind.")}>
        <Tabs
          value={tab}
          options={[
            { value: "installed", label: t("Installed") },
            { value: "leftovers", label: t("Leftovers") },
          ]}
          onChange={setTab}
        />
      </PageHead>
      <KeepAlive active={tab} views={{ installed: () => <Installed />, leftovers: () => <Leftovers /> }} />
    </div>
  );
}

function Installed() {
  const t = useT();
  const { toast } = useApp();
  const [apps, setApps] = useState<InstalledApp[] | null>(null);
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"name" | "size">("name");
  const [open, setOpen] = useState<string | null>(null);
  const [foot, setFoot] = useState<FootItem[] | null>(null);
  const [ask, dialog] = useConfirm();
  const del = useDeleter();

  useEffect(() => {
    api.apps().then(setApps).catch((e) => {
      setApps([]);
      toast("error", errText(e));
    });
  }, [toast]);

  const list = useMemo(() => {
    const k = q.trim().toLowerCase();
    const f = (apps ?? []).filter((a) => !k || `${a.name} ${a.publisher}`.toLowerCase().includes(k));
    return sort === "size" ? [...f].sort((a, b) => b.size - a.size) : f;
  }, [apps, q, sort]);

  const toggle = async (a: InstalledApp) => {
    if (open === a.id) return setOpen(null);
    setOpen(a.id);
    setFoot(null);
    try {
      setFoot(await api.footprint(a.name, a.publisher, a.install_location));
    } catch (e) {
      setFoot([]);
      toast("error", errText(e));
    }
  };

  const uninstall = async (a: InstalledApp) => {
    const ok = await ask({
      title: t("Uninstall {name}?", { name: a.name }),
      confirm: t("Uninstall"),
      danger: true,
      body: <p className="muted">{t("Windows will start the app's own uninstaller.")}</p>,
    });
    if (!ok) return;
    try {
      await api.uninstall(a.id);
      toast("info", t("Uninstaller started"));
    } catch (e) {
      toast("error", errText(e));
    }
  };

  const cols: Col<InstalledApp>[] = [
    {
      key: "name",
      label: t("Name"),
      width: "minmax(220px,1fr)",
      render: (a) => (
        <>
          <AppIcon name={a.name} src={a.icon} />
          <div style={{ minWidth: 0 }} title={a.install_location}>
            <div className="ell">{a.name}</div>
            <div className="ell faint">{a.publisher || "—"}</div>
          </div>
        </>
      ),
    },
    { key: "ver", label: t("Version"), width: "110px", render: (a) => <span className="muted ell">{a.version || "—"}</span> },
    { key: "size", label: t("Size"), width: "90px", right: true, render: (a) => <span className="num">{a.size ? fmtSize(a.size) : "—"}</span> },
    {
      key: "act",
      width: "170px",
      right: true,
      render: (a) => (
        <div className="row" style={{ gap: 6 }}>
          <button className="btn btn-sm" onClick={() => toggle(a)}>
            {open === a.id ? t("Hide") : t("Data")}
          </button>
          <button className="btn btn-sm" disabled={!a.can_uninstall} onClick={() => uninstall(a)}>
            {t("Uninstall")}
          </button>
        </div>
      ),
    },
  ];

  if (!apps) return <SkeletonList rows={8} />;

  return (
    <>
      <div className="row-wrap">
        <SearchBox value={q} onChange={setQ} placeholder={t("Search apps")} width={280} icon={<Search />} />
        <Seg
          value={sort}
          options={[
            { value: "name", label: t("Name") },
            { value: "size", label: t("Size") },
          ]}
          onChange={setSort}
        />
        <span className="faint">{t("{n} apps", { n: fmtNum(list.length) })}</span>
      </div>
      <DataList
        cols={cols}
        rows={list}
        rowKey={(a) => a.id}
        rowHeight={52}
        selected={(a) => open === a.id}
        empty={<Empty icon={<Apps />} title={t("No apps found")} />}
        expanded={(a) =>
          open === a.id ? (
            foot === null ? (
              <Spinner />
            ) : foot.length === 0 ? (
              <span className="muted">{t("No related folders found.")}</span>
            ) : (
              <div className="stack" style={{ gap: 2 }}>
                {foot.map((f) => (
                  <div key={f.path} className="row" style={{ height: 32 }}>
                    <Badge>{f.kind}</Badge>
                    <span className="grow ell sel" title={f.path}>
                      {f.path}
                    </span>
                    <span className="num">{fmtSize(f.size)}</span>
                    <RowActions path={f.path} canOpen={false} onDelete={async () => {
                      if (await del.remove([{ path: f.path, size: f.size, kind: "path" }])) setFoot(foot.filter((x) => x.path !== f.path));
                    }} />
                  </div>
                ))}
              </div>
            )
          ) : null
        }
      />
      {dialog}
      {del.dialog}
    </>
  );
}

function Leftovers() {
  const t = useT();
  const { toast } = useApp();
  const [items, setItems] = useState<Leftover[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const del = useDeleter();
  const eta = useTaskEta(busy || !items, null);

  const find = async () => {
    setBusy(true);
    try {
      setItems(await api.leftovers());
      setSel(new Set());
    } catch (e) {
      toast("error", errText(e));
    } finally {
      setBusy(false);
    }
  };
  useEffect(() => {
    find();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const chosen = (items ?? []).filter((i) => sel.has(i.path));
  const all = !!items?.length && sel.size === items.length;
  const flip = (p: string) => {
    const n = new Set(sel);
    n.has(p) ? n.delete(p) : n.add(p);
    setSel(n);
  };

  const cols: Col<Leftover>[] = [
    {
      key: "cb",
      width: "28px",
      label: <Checkbox checked={all} mixed={sel.size > 0 && !all} onChange={(v) => setSel(v ? new Set(items!.map((i) => i.path)) : new Set())} />,
      render: (i) => <Checkbox checked={sel.has(i.path)} onChange={() => flip(i.path)} />,
    },
    {
      key: "p",
      label: t("Folder"),
      width: "minmax(200px,1fr)",
      render: (i) => (
        <>
          <FileTile dir />
          <span className="ell sel" title={i.path}>{i.path}</span>
        </>
      ),
    },
    { key: "w", label: t("Where"), width: "120px", render: (i) => <Badge kind={i.confidence === "high" ? "warn" : undefined}>{i.location}</Badge> },
    { key: "d", label: t("Last used"), width: "110px", render: (i) => <span className="muted">{fmtDate(i.modified)}</span> },
    { key: "s", label: t("Size"), width: "90px", right: true, render: (i) => <span className="num">{fmtSize(i.size)}</span> },
    { key: "a", width: "70px", right: true, render: (i) => <RowActions path={i.path} canOpen={false} /> },
  ];

  if (busy || !items) return <ScanCard title={t("Looking for leftovers…")} text={t("This can take a moment.")} eta={eta} />;

  return (
    <>
      <div className="row-wrap">
        <span className="muted grow">{t("Folders no installed app owns. Check each one first.")}</span>
        <button className="btn" onClick={find}>
          {t("Scan again")}
        </button>
      </div>
      <DataList
        cols={cols}
        rows={items}
        rowKey={(i) => i.path}
        selected={(i) => sel.has(i.path)}
        empty={<Empty icon={<Broom />} title={t("No leftovers found")} />}
      />
      {chosen.length > 0 && (
        <div className="actionbar fade-in">
          <span className="grow">
            <b className="num">{fmtSize(chosen.reduce((s, i) => s + i.size, 0))}</b> <span className="muted">· {t("{n} selected", { n: chosen.length })}</span>
          </span>
          <button
            className="btn btn-primary"
            onClick={async () => {
              if (await del.remove(chosen.map((i) => ({ path: i.path, size: i.size, kind: "path" as const })))) {
                setItems(items.filter((i) => !sel.has(i.path)));
                setSel(new Set());
              }
            }}
          >
            <Trash /> {t("Remove")}
          </button>
        </div>
      )}
      {del.dialog}
    </>
  );
}
