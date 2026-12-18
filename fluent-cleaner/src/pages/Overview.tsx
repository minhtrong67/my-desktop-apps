import { useEffect, useState } from "react";
import { api, errText, pickFolder, type Drive, type ScanSummary } from "../lib/api";
import { useApp } from "../lib/app";
import { fmtDate, fmtSize, pct } from "../lib/format";
import { Bar, Empty, PageHead } from "../components/ui";
import { Broom, Disk, FolderOpen, Search, Play, Recycle } from "../components/icons";

export default function Overview() {
  const { startScan, scanning, go, openScan, toast } = useApp();
  const [drives, setDrives] = useState<Drive[] | null>(null);
  const [recent, setRecent] = useState<ScanSummary[]>([]);
  const [bin, setBin] = useState<{ size: number; items: number } | null>(null);

  useEffect(() => {
    api.drives().then(setDrives).catch((e) => toast("error", errText(e)));
    api.historyList().then((l) => setRecent(l.slice(0, 4))).catch(() => {});
    // The Recycle Bin query can be slow, so it loads after the first paint.
    api.systemInfo().then((s) => setBin({ size: s.recycle_size, items: s.recycle_items })).catch(() => {});
  }, [toast]);

  const chooseFolder = async () => {
    const p = await pickFolder("Choose a folder to scan");
    if (p) startScan(p);
  };

  const open = async (id: number) => {
    try {
      openScan(await api.historyOpen(id));
    } catch (e) {
      toast("error", errText(e));
    }
  };

  return (
    <div className="page">
      <PageHead title="Overview" sub="See what uses your space, then clean up safely.">
        <button className="btn" onClick={chooseFolder} disabled={!!scanning}>
          <FolderOpen /> Scan a folder
        </button>
      </PageHead>

      <section className="stack">
        <h2>Drives</h2>
        {drives === null ? (
          <div className="muted">Loading drives…</div>
        ) : drives.length === 0 ? (
          <Empty icon={<Disk />} title="No drives found" />
        ) : (
          <div className="grid-auto">
            {drives.map((d) => {
              const used = d.total - d.free;
              const p = pct(used, d.total);
              return (
                <div key={d.path} className="card card-pad stack">
                  <div className="row">
                    <Disk className="ico" style={{ width: 28, height: 28 }} />
                    <div className="grow">
                      <b>{d.label ? `${d.label} (${d.path.replace(/\\$/, "")})` : d.path}</b>
                      <div className="faint">
                        {d.kind} · {d.fs}
                      </div>
                    </div>
                  </div>
                  <Bar value={p} color={p > 90 ? "var(--danger)" : undefined} />
                  <div className="row">
                    <span className="muted grow num">
                      {fmtSize(d.free)} free of {fmtSize(d.total)}
                    </span>
                    <span className="num">{p.toFixed(0)}%</span>
                  </div>
                  <button className="btn" disabled={!!scanning} onClick={() => startScan(d.path)}>
                    <Play /> Analyze
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="stack">
        <h2>Quick actions</h2>
        <div className="grid-auto">
          <button className="card card-pad row" style={{ textAlign: "left", cursor: "default" }} onClick={() => go("cleanup")}>
            <Broom className="ico" style={{ width: 24, height: 24, color: "var(--accent)" }} />
            <div>
              <b>Clean up</b>
              <div className="muted">Temp files, caches, duplicates</div>
            </div>
          </button>
          <button className="card card-pad row" style={{ textAlign: "left", cursor: "default" }} onClick={() => go("search")}>
            <Search className="ico" style={{ width: 24, height: 24, color: "var(--accent)" }} />
            <div>
              <b>Find files</b>
              <div className="muted">Instant search with Fluent Index</div>
            </div>
          </button>
          <button className="card card-pad row" style={{ textAlign: "left", cursor: "default" }} onClick={() => api.tool("recycle").catch((e) => toast("error", errText(e)))}>
            <Recycle className="ico" style={{ width: 24, height: 24, color: "var(--accent)" }} />
            <div>
              <b>Recycle Bin</b>
              <div className="muted">{bin ? `${bin.items} items · ${fmtSize(bin.size)}` : "Open"}</div>
            </div>
          </button>
        </div>
      </section>

      <section className="stack">
        <div className="row">
          <h2 className="grow">Recent scans</h2>
          {recent.length > 0 && (
            <button className="btn btn-sm" onClick={() => go("history")}>
              View all
            </button>
          )}
        </div>
        {recent.length === 0 ? (
          <div className="muted">No scans yet. Analyze a drive to start.</div>
        ) : (
          <div className="card">
            <table className="t">
              <tbody>
                {recent.map((s) => (
                  <tr key={s.id} onDoubleClick={() => s.id != null && open(s.id)}>
                    <td className="ellipsis sel">{s.root}</td>
                    <td className="fit num">{fmtSize(s.total_size)}</td>
                    <td className="fit faint">{fmtDate(s.started, true)}</td>
                    <td className="fit">
                      <button className="btn btn-sm" onClick={() => s.id != null && open(s.id)}>
                        Open
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
