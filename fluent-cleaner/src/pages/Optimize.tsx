import { useCallback, useEffect, useState, type ReactNode } from "react";
import { api, errText, type ChangeRow, type StartupEntry, type SysInfo } from "../lib/api";
import { useApp } from "../lib/app";
import { fmtDate, fmtSize, pct } from "../lib/format";
import { Bar, PageHead, Spinner, StatusBadge, Switch, useConfirm } from "../components/ui";
import { Recycle, Shield, Undo } from "../components/icons";

function Info({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="stack" style={{ gap: 0 }}>
      <span className="muted">{label}</span>
      <span className="sel">{value || "—"}</span>
    </div>
  );
}

export default function Optimize() {
  const { toast } = useApp();
  const [info, setInfo] = useState<SysInfo | null>(null);
  const [startup, setStartup] = useState<StartupEntry[] | null>(null);
  const [changes, setChanges] = useState<ChangeRow[]>([]);
  const [ask, dialog] = useConfirm();

  const loadChanges = useCallback(() => api.changes().then(setChanges).catch(() => {}), []);
  const loadStartup = useCallback(() => api.startup().then(setStartup).catch((e) => toast("error", errText(e))), [toast]);

  useEffect(() => {
    api.systemInfo().then(setInfo).catch((e) => toast("error", errText(e)));
    loadStartup();
    loadChanges();
  }, [toast, loadStartup, loadChanges]);

  const tool = (name: string) => api.tool(name).catch((e) => toast("error", errText(e)));

  const setEnabled = async (s: StartupEntry, enabled: boolean) => {
    try {
      await api.startupSet(s.id, s.name, enabled);
      setStartup((l) => l && l.map((x) => (x.id === s.id ? { ...x, enabled } : x)));
      loadChanges();
    } catch (e) {
      toast("error", errText(e));
    }
  };

  const revert = async (c: ChangeRow) => {
    try {
      await api.revert(c.id);
      loadChanges();
      loadStartup();
      toast("ok", "Restored");
    } catch (e) {
      toast("error", errText(e));
    }
  };

  const emptyBin = async () => {
    if (!info) return;
    const ok = await ask({
      title: "Empty the Recycle Bin?",
      confirm: "Empty",
      danger: true,
      body: (
        <p>
          {info.recycle_items} item(s) · {fmtSize(info.recycle_size)} will be deleted for good.
        </p>
      ),
    });
    if (!ok) return;
    try {
      await api.emptyRecycle();
      setInfo({ ...info, recycle_items: 0, recycle_size: 0 });
      toast("ok", "Recycle Bin emptied");
    } catch (e) {
      toast("error", errText(e));
    }
  };

  return (
    <div className="page">
      <PageHead title="Optimize" sub="Safe Windows tools. Protected services and security settings are never changed." />

      <section className="stack">
        <h2>Storage</h2>
        <div className="grid-auto">
          <div className="card card-pad stack">
            <div className="row">
              <Recycle className="ico" style={{ width: 22, height: 22, color: "var(--accent)" }} />
              <b className="grow">Recycle Bin</b>
            </div>
            <div className="muted num">{info ? `${info.recycle_items} items · ${fmtSize(info.recycle_size)}` : "Checking…"}</div>
            <div className="row-wrap">
              <button className="btn" onClick={() => tool("recycle")}>
                Open
              </button>
              <button className="btn" disabled={!info || info.recycle_items === 0} onClick={emptyBin}>
                Empty
              </button>
            </div>
          </div>
          <div className="card card-pad stack">
            <b>Windows storage</b>
            <div className="muted">Built-in storage overview and cleanup recommendations.</div>
            <div className="row-wrap">
              <button className="btn" onClick={() => tool("storage")}>
                Storage settings
              </button>
              <button className="btn" onClick={() => tool("storage_sense")}>
                Storage Sense
              </button>
            </div>
          </div>
          <div className="card card-pad stack">
            <b>Disk tools</b>
            <div className="muted">Classic Windows cleanup and drive optimization.</div>
            <div className="row-wrap">
              <button className="btn" onClick={() => tool("cleanmgr")}>
                Disk Cleanup
              </button>
              <button className="btn" onClick={() => tool("defrag")}>
                Optimize drives
              </button>
            </div>
          </div>
        </div>
      </section>

      <section className="stack">
        <div className="row">
          <h2 className="grow">Startup apps</h2>
          <button className="btn btn-sm" onClick={() => tool("startup_apps")}>
            Windows settings
          </button>
        </div>
        <p className="muted">Turn off apps you don't need at sign-in. The original setting is saved, so you can restore it below.</p>
        {startup === null ? (
          <Spinner />
        ) : startup.length === 0 ? (
          <div className="muted">No startup entries found.</div>
        ) : (
          <div className="card">
            <table className="t">
              <tbody>
                {startup.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <div className="cell" title={s.command}>
                        <span>{s.name}</span>
                        <span className="faint">{s.command}</span>
                      </div>
                    </td>
                    <td className="fit">
                      <StatusBadge>{s.scope === "user" ? "You" : "All users"}</StatusBadge>
                    </td>
                    <td className="fit faint">{s.location}</td>
                    <td className="fit">
                      <Switch on={s.enabled} onChange={(v) => setEnabled(s, v)} label={`Start ${s.name} at sign-in`} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {changes.length > 0 && (
        <section className="stack">
          <h2>Change history</h2>
          <div className="card">
            <table className="t">
              <tbody>
                {changes.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <div className="cell">
                        <span>{c.label}</span>
                        <span className="faint">
                          {c.before} → {c.after}
                        </span>
                      </div>
                    </td>
                    <td className="fit muted">{fmtDate(c.ts, true)}</td>
                    <td className="fit">
                      {c.reverted ? (
                        <StatusBadge>Restored</StatusBadge>
                      ) : (
                        <button className="btn btn-sm" onClick={() => revert(c)}>
                          <Undo /> Restore
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="stack">
        <h2>System</h2>
        {!info ? (
          <Spinner />
        ) : (
          <div className="card card-pad stack">
            <div className="grid-auto" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))" }}>
              <Info label="Windows" value={`${info.os} ${info.version}`} />
              <Info label="Build" value={info.build} />
              <Info label="Architecture" value={info.arch} />
              <Info label="Computer" value={info.computer} />
              <Info label="Processor" value={`${info.cpu} (${info.cores} threads)`} />
              <Info label="Memory" value={`${fmtSize(info.ram_used)} of ${fmtSize(info.ram_total)} used`} />
            </div>
            <div className="stack" style={{ gap: 8 }}>
              {info.drives.map((d) => (
                <div key={d.path} className="row">
                  <span style={{ width: 160 }}>
                    {d.path.replace(/\\$/, "")} <span className="faint">{d.kind}</span>
                  </span>
                  <div className="grow">
                    <Bar value={pct(d.total - d.free, d.total)} />
                  </div>
                  <span className="num muted" style={{ width: 190, textAlign: "right" }}>
                    {fmtSize(d.free)} free of {fmtSize(d.total)}
                  </span>
                </div>
              ))}
            </div>
            <div className="row muted">
              <Shield className="ico" />
              <span>Task Manager and other Windows tools open in their own windows.</span>
              <button className="btn btn-sm" onClick={() => tool("taskmgr")}>
                Task Manager
              </button>
            </div>
          </div>
        )}
      </section>
      {dialog}
    </div>
  );
}
