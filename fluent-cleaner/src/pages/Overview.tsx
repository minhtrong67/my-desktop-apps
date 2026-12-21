import { useEffect, useState } from "react";
import { usePageActive } from "../lib/page";
import { api, errText, pickFolder, type Drive, type ScanSummary } from "../lib/api";
import { useApp } from "../lib/app";
import { useT } from "../lib/settings";
import { fmtDate, fmtSize, pct } from "../lib/format";
import { Bar, Empty, PageHead, Ring, Section, Tile , Loading } from "../components/ui";
import { Broom, Clock, Disk, FolderOpen, Play, Recycle, Search } from "../components/icons";

export default function Overview() {
  const t = useT();
  const { startScan, scanning, go, openScan, toast } = useApp();
  const [drives, setDrives] = useState<Drive[] | null>(null);
  const [recent, setRecent] = useState<ScanSummary[]>([]);
  const [bin, setBin] = useState<{ size: number; items: number } | null>(null);

  const active = usePageActive();
  useEffect(() => {
    if (!active) return;
    api.drives().then(setDrives).catch((e) => toast("error", errText(e)));
    api.historyList().then((l) => setRecent(l.slice(0, 4))).catch(() => {});
    api.systemInfo().then((s) => setBin({ size: s.recycle_size, items: s.recycle_items })).catch(() => {});
  }, [toast]);

  const chooseFolder = async () => {
    const p = await pickFolder(t("Choose a folder to scan"));
    if (p) startScan(p);
  };
  const open = async (id: number) => {
    try {
      openScan(await api.historyOpen(id));
    } catch (e) {
      toast("error", errText(e));
    }
  };

  const main = drives?.find((d) => d.path.toLowerCase().startsWith("c:")) ?? drives?.[0];
  const mainUsed = main ? main.total - main.free : 0;
  const mainPct = main ? pct(mainUsed, main.total) : 0;

  return (
    <div className="scroll">
      <div className="wrap">
        <PageHead title={t("Overview")} sub={t("See what uses your space.")}>
          <button className="btn" onClick={chooseFolder} disabled={!!scanning}>
            <FolderOpen /> {t("Scan a folder")}
          </button>
        </PageHead>

        {main && (
          <div className="hero fade-in">
            <div className="row" style={{ gap: 22, flexWrap: "wrap" }}>
              <Ring value={mainPct} size={92} stroke={9} color="currentColor">
                <b style={{ fontSize: "1.35em" }}>{mainPct.toFixed(0)}%</b>
              </Ring>
              <div className="grow" style={{ minWidth: 220 }}>
                <div className="muted">{t("Main drive")} · {main.path.replace(/\\$/, "")}</div>
                <div style={{ font: "600 1.9em/1.25 'Segoe UI Variable Display','Segoe UI',sans-serif" }} className="num">
                  {t("{size} free", { size: fmtSize(main.free) })}
                </div>
                <div className="muted num">{t("{used} used of {total}", { used: fmtSize(mainUsed), total: fmtSize(main.total) })}</div>
              </div>
              <div className="row-wrap">
                <button className="btn btn-light" disabled={!!scanning} onClick={() => startScan(main.path)}>
                  <Play /> {t("Analyze")}
                </button>
                <button className="btn btn-light" onClick={() => go("cleanup")}>
                  <Broom /> {t("Clean up")}
                </button>
              </div>
            </div>
          </div>
        )}

        <Section title={t("Drives")}>
          {drives === null ? <Loading /> : drives.length === 0 ? (
            <Empty icon={<Disk />} title={t("No drives found")} />
          ) : (
            <div className="grid grid-3">
              {drives.map((d) => {
                const p = pct(d.total - d.free, d.total);
                const color = p > 90 ? "var(--danger)" : p > 75 ? "#ca5010" : undefined;
                return (
                  <div key={d.path} className="card pad stack" style={{ gap: 12 }}>
                    <div className="row" style={{ gap: 12 }}>
                      <Tile icon={<Disk />} />
                      <div className="grow">
                        <b className="ell" style={{ display: "block" }}>{d.label ? `${d.label} (${d.path.replace(/\\$/, "")})` : d.path}</b>
                        <div className="faint">{d.kind} · {d.fs}</div>
                      </div>
                      <button className="btn btn-sm" disabled={!!scanning} onClick={() => startScan(d.path)}>
                        {t("Analyze")}
                      </button>
                    </div>
                    <Bar value={p} color={color} />
                    <div className="row muted num">
                      <span className="grow">{t("{size} free", { size: fmtSize(d.free) })}</span>
                      <span>{fmtSize(d.total)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Section>

        <Section title={t("Quick actions")}>
          <div className="grid grid-3">
            <button className="action" onClick={() => go("cleanup")}>
              <Tile icon={<Broom />} color="#10893e" />
              <div>
                <b>{t("Clean up")}</b>
                <div className="muted">{t("Junk, caches, duplicates")}</div>
              </div>
            </button>
            <button className="action" onClick={() => go("search")}>
              <Tile icon={<Search />} color="#8764b8" />
              <div>
                <b>{t("Find files")}</b>
                <div className="muted">{t("Instant local search")}</div>
              </div>
            </button>
            <button className="action" onClick={() => api.tool("recycle").catch((e) => toast("error", errText(e)))}>
              <Tile icon={<Recycle />} color="#ca5010" />
              <div>
                <b>{t("Recycle Bin")}</b>
                <div className="muted num">{bin ? t("{n} items · {size}", { n: bin.items, size: fmtSize(bin.size) }) : t("Open")}</div>
              </div>
            </button>
          </div>
        </Section>

        <Section
          title={t("Recent scans")}
          action={
            recent.length > 0 && (
              <button className="btn btn-sm btn-ghost" onClick={() => go("history")}>
                {t("View all")}
              </button>
            )
          }
        >
          {recent.length === 0 ? (
            <div className="card pad row muted">
              <Clock className="ico" /> {t("No scans yet. Analyze a drive to start.")}
            </div>
          ) : (
            <div className="card">
              {recent.map((s) => (
                <div key={s.id} className="set-row" onDoubleClick={() => s.id != null && open(s.id)}>
                  <Tile icon={<Disk />} size="sm" soft />
                  <div className="t">
                    <div className="ell sel">{s.root}</div>
                    <div className="d">{fmtDate(s.started, true)}</div>
                  </div>
                  <b className="num">{fmtSize(s.total_size)}</b>
                  <button className="btn btn-sm" onClick={() => s.id != null && open(s.id)}>
                    {t("Open")}
                  </button>
                </div>
              ))}
            </div>
          )}
        </Section>
      </div>
    </div>
  );
}
