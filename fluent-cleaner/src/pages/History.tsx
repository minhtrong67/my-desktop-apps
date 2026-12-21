import { useCallback, useEffect, useMemo, useState } from "react";
import { usePageActive } from "../lib/page";
import { api, errText, type CompareResult, type Diff, type ScanSummary, type TrendPoint } from "../lib/api";
import { useApp } from "../lib/app";
import { useT } from "../lib/settings";
import { fmtDate, fmtDuration, fmtNum, fmtSize } from "../lib/format";
import { Badge, Checkbox, DataList, Empty, PageHead, Select, SkeletonList, Stat, Tabs, useConfirm, type Col } from "../components/ui";
import { Sparkline } from "../components/charts";
import { FileTile } from "../components/visual";
import { Clock, Trash } from "../components/icons";

const sign = (n: number) => (n >= 0 ? "+" : "−") + fmtSize(Math.abs(n));
const tone = (n: number) => (n > 0 ? "var(--warn)" : "var(--ok)");

export default function History() {
  const t = useT();
  const { openScan, toast } = useApp();
  const [list, setList] = useState<ScanSummary[] | null>(null);
  const [trends, setTrends] = useState<TrendPoint[]>([]);
  const [picked, setPicked] = useState<number[]>([]);
  const [cmp, setCmp] = useState<CompareResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<"scans" | "trends">("scans");
  const [root, setRoot] = useState("");
  const [ask, dialog] = useConfirm();

  const load = useCallback(() => {
    api.historyList().then(setList).catch((e) => {
      setList([]);
      toast("error", errText(e));
    });
    api.trends().then(setTrends).catch(() => {});
  }, [toast]);
  const active = usePageActive();
  useEffect(() => {
    if (active) load();
  }, [load, active]);

  const roots = useMemo(() => [...new Set(trends.map((x) => x.root))], [trends]);
  useEffect(() => {
    if (!root && roots.length) setRoot(roots[0]);
  }, [roots, root]);

  const open = async (id: number) => {
    try {
      openScan(await api.historyOpen(id));
    } catch (e) {
      toast("error", errText(e));
    }
  };
  const toggle = (id: number) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id].slice(-2)));

  const compare = async () => {
    if (picked.length !== 2 || !list) return;
    setBusy(true);
    try {
      const [a, b] = picked.map((id) => list.find((s) => s.id === id)!).sort((x, y) => x.started - y.started);
      setCmp(await api.compare(a.id!, b.id!));
    } catch (e) {
      toast("error", errText(e));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (ids: number[]) => {
    const ok = await ask({
      title: t("Remove scan records?"),
      confirm: t("Remove"),
      danger: true,
      body: <p className="muted">{t("Your files are not touched.")}</p>,
    });
    if (!ok) return;
    try {
      await api.historyDelete(ids);
      setPicked((p) => p.filter((x) => !ids.includes(x)));
      load();
    } catch (e) {
      toast("error", errText(e));
    }
  };

  if (cmp) return <Compare r={cmp} onBack={() => setCmp(null)} />;

  const cols: Col<ScanSummary>[] = [
    { key: "cb", width: "28px", render: (s) => <Checkbox checked={picked.includes(s.id!)} onChange={() => toggle(s.id!)} /> },
    {
      key: "root",
      label: t("Location"),
      width: "minmax(200px,1fr)",
      render: (s) => (
        <>
          <FileTile dir />
          <div style={{ minWidth: 0 }}>
            <div className="ell sel">{s.root}</div>
            <div className="faint">
              {fmtDate(s.started, true)} · {fmtDuration(s.duration_ms)}
            </div>
          </div>
        </>
      ),
    },
    { key: "size", label: t("Size"), width: "90px", right: true, render: (s) => <b className="num">{fmtSize(s.total_size)}</b> },
    { key: "files", label: t("Files"), width: "90px", right: true, render: (s) => <span className="num muted">{fmtNum(s.files)}</span> },
    {
      key: "st",
      width: "110px",
      render: (s) => (s.errors > 0 ? <Badge kind="warn">{t("{n} skipped", { n: fmtNum(s.errors) })}</Badge> : <Badge kind="ok">{t("Complete")}</Badge>),
    },
    {
      key: "a",
      width: "70px",
      right: true,
      render: (s) => (
        <button className="btn btn-sm" onClick={() => open(s.id!)}>
          {t("Open")}
        </button>
      ),
    },
  ];

  const series = trends.filter((x) => x.root === root);

  return (
    <div className="wrap-fill">
      <PageHead title={t("History")} sub={t("Reopen, compare and track your scans.")}>
        <Tabs
          value={tab}
          options={[
            { value: "scans", label: t("Scans") },
            { value: "trends", label: t("Trends") },
          ]}
          onChange={setTab}
        />
      </PageHead>

      {list === null ? (
        <SkeletonList rows={6} />
      ) : list.length === 0 ? (
        <Empty icon={<Clock />} title={t("No scans yet")} text={t("Finished scans show up here.")} />
      ) : tab === "scans" ? (
        <>
          <span className="muted">{t("Pick two scans of the same place to compare.")}</span>
          <DataList cols={cols} rows={list} rowKey={(s) => String(s.id)} rowHeight={56} selected={(s) => picked.includes(s.id!)} onRowDoubleClick={(s) => open(s.id!)} />
          {picked.length > 0 && (
            <div className="actionbar fade-in">
              <span className="grow muted">{t("{n} selected", { n: picked.length })}</span>
              <button className="btn" onClick={() => remove(picked)}>
                <Trash /> {t("Remove")}
              </button>
              <button className="btn btn-primary" disabled={picked.length !== 2 || busy} onClick={compare}>
                {t("Compare")}
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="scroll">
          <div className="card pad stack">
            <div className="row">
              <h2 className="grow">{t("Storage over time")}</h2>
              <Select width={240} value={root} options={roots.map((r) => ({ value: r, label: r }))} onChange={setRoot} />
            </div>
            {series.length < 2 ? (
              <p className="muted">{t("Scan this place twice or more to see a trend.")}</p>
            ) : (
              <>
                <div>
                  <div className="muted">{t("Scanned size")}</div>
                  <Sparkline points={series.map((x) => ({ x: x.started, y: x.total_size }))} label={(p) => `${fmtDate(p.x)} · ${fmtSize(p.y)}`} />
                </div>
                {series[series.length - 1].drive_total > 0 && (
                  <div>
                    <div className="muted">{t("Free space")}</div>
                    <Sparkline points={series.map((x) => ({ x: x.started, y: x.drive_free }))} label={(p) => `${fmtDate(p.x)} · ${fmtSize(p.y)}`} />
                  </div>
                )}
                <TrendSummary series={series} />
              </>
            )}
          </div>
        </div>
      )}
      {dialog}
    </div>
  );
}

function TrendSummary({ series }: { series: TrendPoint[] }) {
  const t = useT();
  const first = series[0];
  const last = series[series.length - 1];
  const delta = last.total_size - first.total_size;
  const days = Math.max(1, (last.started - first.started) / 86400);
  return (
    <div className="stats">
      <Stat label={t("Change")} value={<span style={{ color: tone(delta) }}>{sign(delta)}</span>} />
      <Stat label={t("Per day")} value={sign(delta / days)} />
      <Stat label={t("Scans")} value={series.length} />
    </div>
  );
}

function Compare({ r, onBack }: { r: CompareResult; onBack: () => void }) {
  const t = useT();
  const delta = r.b.total_size - r.a.total_size;
  const [tab, setTab] = useState<"folders" | "files">("folders");
  const rows = tab === "folders" ? r.folders : r.files;
  const kind = (s: string) => (s === "added" || s === "grown" ? "warn" : s === "removed" || s === "shrunk" ? "ok" : undefined);

  const cols: Col<Diff>[] = [
    {
      key: "p",
      label: t("Path"),
      width: "minmax(200px,1fr)",
      render: (d) => (
        <>
          <FileTile dir={tab === "folders"} ext={d.path.split(".").pop()} />
          <span className="ell sel" title={d.path}>{d.path}</span>
        </>
      ),
    },
    { key: "s", width: "90px", render: (d) => <Badge kind={kind(d.status)}>{t(d.status)}</Badge> },
    { key: "b", label: t("Before"), width: "90px", right: true, render: (d) => <span className="num muted">{d.before ? fmtSize(d.before) : "—"}</span> },
    { key: "a", label: t("After"), width: "90px", right: true, render: (d) => <span className="num muted">{d.after ? fmtSize(d.after) : "—"}</span> },
    { key: "d", label: t("Difference"), width: "100px", right: true, render: (d) => <b className="num" style={{ color: tone(d.after - d.before) }}>{sign(d.after - d.before)}</b> },
  ];

  return (
    <div className="wrap-fill">
      <PageHead title={t("Compare scans")} sub={r.a.root}>
        <button className="btn" onClick={onBack}>
          {t("Back")}
        </button>
      </PageHead>
      <div className="card pad stats">
        <Stat label={`${t("Earlier")} · ${fmtDate(r.a.started)}`} value={fmtSize(r.a.total_size)} />
        <Stat label={`${t("Later")} · ${fmtDate(r.b.started)}`} value={fmtSize(r.b.total_size)} />
        <Stat label={t("Change")} value={<span style={{ color: tone(delta) }}>{sign(delta)}</span>} />
        <Stat label={t("Folders")} value={`+${r.added_folders} / −${r.removed_folders} / ${r.changed_folders}`} sub={t("added / removed / changed")} />
      </div>
      <Tabs
        value={tab}
        options={[
          { value: "folders", label: t("Folders") },
          { value: "files", label: t("Largest files") },
        ]}
        onChange={setTab}
      />
      <DataList cols={cols} rows={rows} rowKey={(d) => d.path} rowHeight={42} virtual empty={<Empty title={t("No differences")} />} />
    </div>
  );
}
