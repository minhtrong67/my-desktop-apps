import { useCallback, useEffect, useState, type ReactNode } from "react";
import { api, errText, type ChangeRow, type StartupEntry, type SysInfo } from "../lib/api";
import { useApp } from "../lib/app";
import { useT } from "../lib/settings";
import { fmtDate, fmtSize, pct } from "../lib/format";
import { Badge, Bar, DataList, Empty, PageHead, Spinner, Switch, Tabs, Tile, useConfirm, type Col } from "../components/ui";
import { AppIcon } from "../components/visual";
import { Bolt, Clock, Cpu, Disk, Recycle, Rocket, Undo } from "../components/icons";

type Tab = "startup" | "tools" | "system" | "changes";

function ToolCard({ icon, color, title, text, children }: { icon: ReactNode; color: string; title: string; text: string; children: ReactNode }) {
  return (
    <div className="card pad stack" style={{ gap: 10 }}>
      <div className="row" style={{ gap: 12 }}>
        <Tile icon={icon} color={color} />
        <div className="grow">
          <b>{title}</b>
          <div className="faint ell">{text}</div>
        </div>
      </div>
      <div className="row-wrap">{children}</div>
    </div>
  );
}

function Info({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="stack" style={{ gap: 0 }}>
      <span className="faint">{label}</span>
      <span className="sel">{value || "—"}</span>
    </div>
  );
}

export default function Optimize() {
  const t = useT();
  const { toast } = useApp();
  const [tab, setTab] = useState<Tab>("startup");
  const [info, setInfo] = useState<SysInfo | null>(null);
  const [startup, setStartup] = useState<StartupEntry[] | null>(null);
  const [changes, setChanges] = useState<ChangeRow[]>([]);
  const [ask, dialog] = useConfirm();

  const loadChanges = useCallback(() => api.changes().then(setChanges).catch(() => {}), []);
  const loadStartup = useCallback(
    () =>
      api.startup().then(setStartup).catch((e) => {
        setStartup([]);
        toast("error", errText(e));
      }),
    [toast],
  );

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
      toast("ok", t("Restored"));
    } catch (e) {
      toast("error", errText(e));
    }
  };

  const emptyBin = async () => {
    if (!info) return;
    const ok = await ask({
      title: t("Empty the Recycle Bin?"),
      confirm: t("Empty"),
      danger: true,
      body: <p className="muted">{t("{n} items · {size}", { n: info.recycle_items, size: fmtSize(info.recycle_size) })}</p>,
    });
    if (!ok) return;
    try {
      await api.emptyRecycle();
      setInfo({ ...info, recycle_items: 0, recycle_size: 0 });
      toast("ok", t("Recycle Bin emptied"));
    } catch (e) {
      toast("error", errText(e));
    }
  };

  const startCols: Col<StartupEntry>[] = [
    {
      key: "n",
      label: t("App"),
      width: "minmax(200px,1fr)",
      render: (s) => (
        <>
          <AppIcon name={s.name} src={s.icon} />
          <div style={{ minWidth: 0 }} title={s.command}>
            <div className="ell">{s.name}</div>
            <div className="ell faint">{s.command}</div>
          </div>
        </>
      ),
    },
    { key: "sc", label: t("For"), width: "110px", render: (s) => <Badge>{s.scope === "user" ? t("You") : t("All users")}</Badge> },
    { key: "on", label: t("Run at sign-in"), width: "120px", right: true, render: (s) => <Switch on={s.enabled} onChange={(v) => setEnabled(s, v)} label={s.name} /> },
  ];

  const changeCols: Col<ChangeRow>[] = [
    {
      key: "n",
      label: t("Change"),
      width: "minmax(200px,1fr)",
      render: (c) => (
        <div style={{ minWidth: 0 }}>
          <div className="ell">{c.label}</div>
          <div className="ell faint">
            {c.before} → {c.after}
          </div>
        </div>
      ),
    },
    { key: "d", label: t("When"), width: "160px", render: (c) => <span className="muted">{fmtDate(c.ts, true)}</span> },
    {
      key: "a",
      width: "110px",
      right: true,
      render: (c) =>
        c.reverted ? (
          <Badge>{t("Restored")}</Badge>
        ) : (
          <button className="btn btn-sm" onClick={() => revert(c)}>
            <Undo /> {t("Restore")}
          </button>
        ),
    },
  ];

  return (
    <div className="wrap-fill">
      <PageHead title={t("Optimize")} sub={t("Safe Windows tools. Nothing protected is touched.")}>
        <Tabs
          value={tab}
          options={[
            { value: "startup", label: t("Startup") },
            { value: "tools", label: t("Tools") },
            { value: "system", label: t("System") },
            { value: "changes", label: t("Changes") },
          ]}
          onChange={setTab}
        />
      </PageHead>

      {tab === "startup" && (
        <>
          <div className="row-wrap">
            <span className="muted grow">{t("Turn off apps you don't need at sign-in.")}</span>
            <button className="btn" onClick={() => tool("startup_apps")}>
              {t("Windows settings")}
            </button>
          </div>
          {startup === null ? (
            <Empty icon={<Spinner big />} title={t("Loading…")} />
          ) : (
            <DataList cols={startCols} rows={startup} rowKey={(s) => s.id} rowHeight={52} empty={<Empty icon={<Rocket />} title={t("No startup apps")} />} />
          )}
        </>
      )}

      {tab === "tools" && (
        <div className="scroll" style={{ margin: "0 -4px", padding: "0 4px" }}>
          <div className="grid grid-3">
            <ToolCard icon={<Recycle />} color="#ca5010" title={t("Recycle Bin")} text={info ? t("{n} items · {size}", { n: info.recycle_items, size: fmtSize(info.recycle_size) }) : "…"}>
              <button className="btn" onClick={() => tool("recycle")}>
                {t("Open")}
              </button>
              <button className="btn" disabled={!info || info.recycle_items === 0} onClick={emptyBin}>
                {t("Empty")}
              </button>
            </ToolCard>
            <ToolCard icon={<Disk />} color="#0078d4" title={t("Windows storage")} text={t("Overview and recommendations")}>
              <button className="btn" onClick={() => tool("storage")}>
                {t("Storage")}
              </button>
              <button className="btn" onClick={() => tool("storage_sense")}>
                {t("Storage Sense")}
              </button>
            </ToolCard>
            <ToolCard icon={<Bolt />} color="#8764b8" title={t("Disk tools")} text={t("Cleanup and drive optimizing")}>
              <button className="btn" onClick={() => tool("cleanmgr")}>
                {t("Disk Cleanup")}
              </button>
              <button className="btn" onClick={() => tool("defrag")}>
                {t("Optimize drives")}
              </button>
            </ToolCard>
            <ToolCard icon={<Cpu />} color="#10893e" title={t("Task Manager")} text={t("Processes and performance")}>
              <button className="btn" onClick={() => tool("taskmgr")}>
                {t("Open")}
              </button>
            </ToolCard>
          </div>
        </div>
      )}

      {tab === "system" &&
        (!info ? (
          <Empty icon={<Spinner big />} title={t("Loading…")} />
        ) : (
          <div className="stack">
            <div className="card pad" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 16 }}>
              <Info label="Windows" value={`${info.os} ${info.version}`} />
              <Info label={t("Build")} value={info.build} />
              <Info label={t("Architecture")} value={info.arch} />
              <Info label={t("Computer")} value={info.computer} />
              <Info label={t("Processor")} value={`${info.cpu} (${info.cores})`} />
              <Info label={t("Memory")} value={`${fmtSize(info.ram_used)} / ${fmtSize(info.ram_total)}`} />
            </div>
            <div className="card pad stack" style={{ gap: 12 }}>
              {info.drives.map((d) => (
                <div key={d.path} className="row" style={{ gap: 14 }}>
                  <span style={{ width: 120 }}>
                    {d.path.replace(/\\$/, "")} <span className="faint">{d.kind}</span>
                  </span>
                  <div className="grow">
                    <Bar value={pct(d.total - d.free, d.total)} />
                  </div>
                  <span className="num muted" style={{ width: 180, textAlign: "right" }}>
                    {t("{size} free", { size: fmtSize(d.free) })} / {fmtSize(d.total)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ))}

      {tab === "changes" && <DataList cols={changeCols} rows={changes} rowKey={(c) => String(c.id)} rowHeight={52} empty={<Empty icon={<Clock />} title={t("No changes yet")} />} />}
      {dialog}
    </div>
  );
}
