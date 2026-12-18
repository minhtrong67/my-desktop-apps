import { useCallback, useEffect, useMemo, useState } from "react";
import { api, errText, type CompareResult, type ScanSummary, type TrendPoint } from "../lib/api";
import { useApp } from "../lib/app";
import { fmtDate, fmtDuration, fmtNum, fmtSize } from "../lib/format";
import { Empty, PageHead, Seg, Spinner, StatusBadge, useConfirm } from "../components/ui";
import { Sparkline } from "../components/charts";
import { Clock, Trash } from "../components/icons";

export default function History() {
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
    api.historyList().then(setList).catch((e) => toast("error", errText(e)));
    api.trends().then(setTrends).catch(() => {});
  }, [toast]);
  useEffect(load, [load]);

  const roots = useMemo(() => [...new Set(trends.map((t) => t.root))], [trends]);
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

  const toggle = (id: number) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id].slice(-2)));

  const compare = async () => {
    if (picked.length !== 2) return;
    setBusy(true);
    try {
      const [a, b] = picked.map((id) => list!.find((s) => s.id === id)!).sort((x, y) => x.started - y.started);
      setCmp(await api.compare(a.id!, b.id!));
    } catch (e) {
      toast("error", errText(e));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (ids: number[]) => {
    const ok = await ask({
      title: "Remove scan records?",
      confirm: "Remove",
      danger: true,
      body: <p>{ids.length} record(s) will be removed from history. Your files are not touched.</p>,
    });
    if (!ok) return;
    try {
      await api.historyDelete(ids);
      setPicked((p) => p.filter((x) => !ids.includes(x)));
      setCmp(null);
      load();
    } catch (e) {
      toast("error", errText(e));
    }
  };

  const series = trends.filter((t) => t.root === root);

  if (cmp) return <Compare r={cmp} onBack={() => setCmp(null)} />;

  return (
    <div className="page">
      <PageHead title="Scan history" sub="Reopen, compare and track your scans.">
        <Seg
          value={tab}
          options={[
            { value: "scans", label: "Scans" },
            { value: "trends", label: "Trends" },
          ]}
          onChange={setTab}
        />
        {tab === "scans" && (
          <>
            <button className="btn btn-accent" disabled={picked.length !== 2 || busy} onClick={compare}>
              Compare selected
            </button>
            <button className="btn" disabled={picked.length === 0} onClick={() => remove(picked)}>
              <Trash /> Remove
            </button>
          </>
        )}
      </PageHead>

      {list === null ? (
        <Spinner />
      ) : list.length === 0 ? (
        <Empty icon={<Clock />} title="No scans yet" text="Completed scans appear here automatically." />
      ) : tab === "scans" ? (
        <>
          <p className="muted">Select two scans of the same location to compare them.</p>
          <div className="card">
            <table className="t">
              <thead>
                <tr>
                  <th className="fit" />
                  <th>Location</th>
                  <th className="fit r">Size</th>
                  <th className="fit r">Files</th>
                  <th className="fit">Date</th>
                  <th className="fit">Status</th>
                  <th className="fit" />
                </tr>
              </thead>
              <tbody>
                {list.map((s) => (
                  <tr key={s.id} className={picked.includes(s.id!) ? "sel-row" : ""} onDoubleClick={() => open(s.id!)}>
                    <td className="fit">
                      <input type="checkbox" className="check" checked={picked.includes(s.id!)} onChange={() => toggle(s.id!)} />
                    </td>
                    <td>
                      <div className="cell sel">
                        <span>{s.root}</span>
                      </div>
                    </td>
                    <td className="fit r num">{fmtSize(s.total_size)}</td>
                    <td className="fit r num muted">{fmtNum(s.files)}</td>
                    <td className="fit muted">
                      {fmtDate(s.started, true)} · {fmtDuration(s.duration_ms)}
                    </td>
                    <td className="fit">{s.errors > 0 ? <StatusBadge kind="warn">{fmtNum(s.errors)} skipped</StatusBadge> : <StatusBadge kind="ok">Complete</StatusBadge>}</td>
                    <td className="fit">
                      <button className="btn btn-sm" onClick={() => open(s.id!)}>
                        Open
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <div className="card card-pad stack">
          <div className="row">
            <h2 className="grow">Storage over time</h2>
            <select className="input" value={root} onChange={(e) => setRoot(e.target.value)}>
              {roots.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </div>
          {series.length < 2 ? (
            <p className="muted">Scan this location at least twice to see a trend.</p>
          ) : (
            <>
              <div>
                <div className="muted">Scanned size</div>
                <Sparkline points={series.map((t) => ({ x: t.started, y: t.total_size }))} label={(p) => `${fmtDate(p.x)} · ${fmtSize(p.y)}`} />
              </div>
              {series[series.length - 1].drive_total > 0 && (
                <div>
                  <div className="muted">Free space on the drive</div>
                  <Sparkline points={series.map((t) => ({ x: t.started, y: t.drive_free }))} label={(p) => `${fmtDate(p.x)} · ${fmtSize(p.y)} free`} />
                </div>
              )}
              <TrendSummary series={series} />
            </>
          )}
        </div>
      )}
      {dialog}
    </div>
  );
}

function TrendSummary({ series }: { series: TrendPoint[] }) {
  const first = series[0];
  const last = series[series.length - 1];
  const delta = last.total_size - first.total_size;
  const days = Math.max(1, (last.started - first.started) / 86400);
  return (
    <div className="row-wrap" style={{ gap: 28 }}>
      <div className="stat">
        <span className="muted">Change</span>
        <b className="num" style={{ color: delta > 0 ? "var(--warn)" : "var(--ok)" }}>
          {delta >= 0 ? "+" : "−"}
          {fmtSize(Math.abs(delta))}
        </b>
      </div>
      <div className="stat">
        <span className="muted">Per day</span>
        <b className="num">
          {delta >= 0 ? "+" : "−"}
          {fmtSize(Math.abs(delta) / days)}
        </b>
      </div>
      <div className="stat">
        <span className="muted">Scans</span>
        <b className="num">{series.length}</b>
      </div>
    </div>
  );
}

function Compare({ r, onBack }: { r: CompareResult; onBack: () => void }) {
  const delta = r.b.total_size - r.a.total_size;
  const tone = (s: string) => (s === "added" || s === "grown" ? "warn" : s === "removed" || s === "shrunk" ? "ok" : undefined);
  const [tab, setTab] = useState<"folders" | "files">("folders");
  const rows = tab === "folders" ? r.folders : r.files;

  return (
    <div className="page">
      <PageHead title="Compare scans" sub={r.a.root}>
        <button className="btn" onClick={onBack}>
          Back
        </button>
      </PageHead>
      <div className="card card-pad row-wrap" style={{ gap: 32 }}>
        <div className="stat">
          <span className="muted">Earlier · {fmtDate(r.a.started)}</span>
          <b className="num">{fmtSize(r.a.total_size)}</b>
        </div>
        <div className="stat">
          <span className="muted">Later · {fmtDate(r.b.started)}</span>
          <b className="num">{fmtSize(r.b.total_size)}</b>
        </div>
        <div className="stat">
          <span className="muted">Change</span>
          <b className="num" style={{ color: delta > 0 ? "var(--warn)" : "var(--ok)" }}>
            {delta >= 0 ? "+" : "−"}
            {fmtSize(Math.abs(delta))}
          </b>
        </div>
        <div className="stat">
          <span className="muted">Folders</span>
          <span>
            <b className="num">{r.added_folders}</b> added · <b className="num">{r.removed_folders}</b> removed · <b className="num">{r.changed_folders}</b> changed
          </span>
        </div>
      </div>
      <div className="row">
        <Seg
          value={tab}
          options={[
            { value: "folders", label: "Folders" },
            { value: "files", label: "Largest files" },
          ]}
          onChange={setTab}
        />
        <span className="faint">{tab === "folders" ? "Folders of 1 MB or more" : "Based on each scan's largest-file list"}</span>
      </div>
      <div className="card">
        <table className="t">
          <thead>
            <tr>
              <th>Path</th>
              <th className="fit">Change</th>
              <th className="fit r">Before</th>
              <th className="fit r">After</th>
              <th className="fit r">Difference</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((d) => {
              const diff = d.after - d.before;
              return (
                <tr key={d.path}>
                  <td>
                    <div className="cell sel" title={d.path}>
                      <span>{d.path}</span>
                    </div>
                  </td>
                  <td className="fit">
                    <StatusBadge kind={tone(d.status)}>{d.status}</StatusBadge>
                  </td>
                  <td className="fit r num muted">{d.before ? fmtSize(d.before) : "—"}</td>
                  <td className="fit r num muted">{d.after ? fmtSize(d.after) : "—"}</td>
                  <td className="fit r num" style={{ color: diff > 0 ? "var(--warn)" : "var(--ok)" }}>
                    {diff >= 0 ? "+" : "−"}
                    {fmtSize(Math.abs(diff))}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {rows.length === 0 && <Empty title="No differences" />}
      </div>
    </div>
  );
}
