import { createSignal, For, onSettled, Show } from "solid-js";
import { CircleCheck, ExternalLink, FileText, OctagonAlert, Play, RefreshCw, Save, ShieldCheck, TriangleAlert, Download, Stethoscope, Clock, Circle } from "lucide";
import { api, fmt, grade, health, NA, periodTs, type Battery, type DiagRow } from "../api";
import { battery, flash, report, setError, setReport } from "../store";
import { t } from "../i18n";
import { Button, Card, CardTitle, Chip, Empty, InfoBar, PageHeader } from "../components/Controls";
import { Icon } from "../components/Icon";
import { Ring } from "../components/Visuals";
import { LineChart } from "../components/LineChart";
import { save } from "@tauri-apps/plugin-dialog";

type Level = "ok" | "warn" | "bad";
interface Check { title: string; level: Level; text: string }
interface Result { ts: number; health: number | null; condition: string; checks: Check[]; recs: string[] }

function analyse(b: Battery): Result {
  const h = health(b), c: Check[] = [];
  const add = (title: string, level: Level, text: string) => c.push({ title: t(title), level, text });
  if (!b.present) add("c1", "bad", t("f_noBat")); else add("c1", "ok", t("f_det"));
  add("c2", b.percent != null ? "ok" : "bad", b.percent != null ? t("f_live") : t("f_noLive"));
  add("c3", b.designCapacity && b.fullChargeCapacity ? "ok" : "warn", b.designCapacity && b.fullChargeCapacity ? t("f_cap") : t("f_noCap"));
  if (b.designCapacity && b.fullChargeCapacity && b.fullChargeCapacity > b.designCapacity * 1.05) add("c4", "warn", t("f_inc"));
  else if (b.fullChargeCapacity && b.remainingCapacity && b.remainingCapacity > b.fullChargeCapacity * 1.05) add("c4", "warn", t("f_over"));
  else add("c4", "ok", t("f_ok"));
  add("c5", h == null ? "warn" : h < 70 ? "bad" : h < 80 ? "warn" : "ok", h == null ? t("healthUnknown") : `${t("f_deg")} ${fmt.pct(h)} (${t(grade(h).key)}).`);
  add("c6", b.cycleCount != null ? "ok" : "warn", b.cycleCount != null ? `${t("f_cyc")} ${b.cycleCount}` : t("f_noCyc"));
  add("c7", report() ? "ok" : "warn", report() ? t("f_rep") : t("f_noRep"));
  const recs = ["r1", "r2", "r3"]; if (h != null && h < 70) recs.unshift("r4"); recs.push("r5");
  return { ts: Math.floor(Date.now() / 1000), health: h, condition: grade(h).key, checks: c, recs: recs.map(t) };
}

async function pdfLines(b: Battery, r: Result): Promise<string[]> {
  let s; try { s = await api.sysInfo(); } catch { /* optional */ }
  const snaps = await api.snapshots(0), sess = await api.sessions(0, 5000);
  const avg = (k: string) => { const x = sess.filter((y) => y.kind === k && y.duration); return x.length ? fmt.secs(x.reduce((a, y) => a + y.duration!, 0) / x.length) : NA; };
  return ["# Fluent Battery - Battery Health Report", `Generated: ${fmt.time(r.ts)}`, "",
    "# Device", `Manufacturer: ${s?.manufacturer ?? NA}`, `Model: ${s?.model ?? NA}`, `Windows: ${s?.os ?? NA} (build ${s?.build ?? NA}, ${s?.arch ?? NA})`, "",
    "# Battery", `Manufacturer: ${b.manufacturer ?? NA}`, `Model: ${b.name ?? NA}`, `Chemistry: ${b.chemistry ?? NA}`, `Cycle count: ${b.cycleCount ?? NA}`,
    `Design capacity: ${fmt.mwh(b.designCapacity)}`, `Full charge capacity: ${fmt.mwh(b.fullChargeCapacity)}`, `Current charge: ${fmt.mwh(b.remainingCapacity)}`, `Voltage: ${fmt.mv(b.voltage)}`, "",
    "# Assessment", `Health: ${fmt.pct(r.health)} (${r.condition})`, `Capacity degradation: ${r.health == null ? NA : fmt.pct(100 - r.health)}`, "",
    "# History statistics", `Snapshots recorded: ${snaps.length}`, `Sessions recorded: ${sess.length}`, `Average charging session: ${avg("charging")}`, `Average discharging session: ${avg("discharging")}`, "",
    "# Diagnostic findings", ...r.checks.map((x) => `[${x.level.toUpperCase()}] ${x.title}: ${x.text}`), "", "# Recommendations", ...r.recs.map((x) => `- ${x}`)];
}

export default function Diagnostics() {
  const [res, setRes] = createSignal<Result>();
  const [shown, setShown] = createSignal(0);
  const [running, setRunning] = createSignal(false);
  const [busy, setBusy] = createSignal(false);
  const [prev, setPrev] = createSignal<DiagRow[]>([]);
  const loadPrev = () => api.diagnostics(5).then(setPrev).catch(() => {});
  onSettled(() => { loadPrev(); });

  const run = async () => {
    const b = battery(); if (!b || running()) return;
    const r = analyse(b); setRes(r); setShown(0); setRunning(true);
    for (let i = 1; i <= r.checks.length; i++) { await new Promise((ok) => setTimeout(ok, 280)); setShown(i); }
    setRunning(false);
    try { await api.saveDiagnostic(r.health, r.condition, JSON.stringify(r)); loadPrev(); } catch (e) { setError(String(e)); }
  };
  const done = () => res() != null && !running();
  const exportJson = async () => {
    const path = await save({ defaultPath: "battery-diagnostics.json", filters: [{ name: "JSON", extensions: ["json"] }] });
    if (path) { await api.writeText(path, JSON.stringify(res(), null, 2)); flash(t("exported")); }
  };
  const exportPdf = async () => {
    const path = await save({ defaultPath: "battery-report.pdf", filters: [{ name: "PDF", extensions: ["pdf"] }] });
    if (path) { try { await api.exportPdf(path, await pdfLines(battery()!, res()!)); flash(t("exported")); } catch (e) { setError(String(e)); } }
  };
  const gen = async () => { setBusy(true); try { setReport(await api.report(true)); } catch (e) { setError(`${t("reportFailed")}: ${e}`); } setBusy(false); };
  const copy = async () => {
    const path = await save({ defaultPath: "battery-report.html", filters: [{ name: "HTML", extensions: ["html"] }] });
    if (path) { try { await api.saveReportCopy(path); flash(t("copied")); } catch (e) { setError(String(e)); } }
  };
  const lvl = (l: Level) => (l === "ok" ? CircleCheck : l === "warn" ? TriangleAlert : OctagonAlert);
  const col = (l: Level) => `var(--${l === "ok" ? "ok" : l === "warn" ? "warn" : "bad"})`;
  const cap = () => (report()?.capacityHistory ?? []).filter((r) => r.full).map((r) => ({ x: periodTs(r.period), y: r.full! }));

  return (
    <div class="page">
      <PageHeader title={t("diagnostics")} sub={t("diagnosticsSub")}>
        <Show when={done()}><Button icon={Download} onClick={exportJson}>{t("exportJson")}</Button><Button icon={FileText} onClick={exportPdf}>{t("exportPdf")}</Button></Show>
        <Button kind="accent" icon={Play} busy={running()} onClick={run}>{running() ? t("running") : t("runDiag")}</Button>
      </PageHeader>
      <div class="stagger">
        <Show when={res()} fallback={<Card><Empty icon={Stethoscope} title={t("runDiag")} sub={t("diagnosticsSub")} /></Card>}>
          <div class="grid g-hero">
            <Card>
              <CardTitle icon={ShieldCheck}>{t("findings")}</CardTitle>
              <For each={res()!.checks.slice(0, shown())}>{(c) =>
                <div class="step"><Icon n={lvl(c.level)} size={20} /><div style={{ flex: 1 }}><div class="t">{c.title}</div><div class="d">{c.text}</div></div><Chip kind={c.level}>{c.level === "ok" ? "OK" : c.level === "warn" ? "!" : "✕"}</Chip></div>}
              </For>
              <Show when={running()}><div class="step"><Icon n={Circle} size={20} class="spin" /><div class="d">{t("running")}</div></div></Show>
            </Card>
            <Show when={done()}>
              <Card>
                <CardTitle icon={ShieldCheck}>{t("overall")}</CardTitle>
                <div style={{ display: "flex", gap: "18px", "align-items": "center", "flex-wrap": "wrap" }}>
                  <Ring value={res()!.health} color={grade(res()!.health).color} size={120} sub={t(res()!.condition)} />
                  <div class="sm">{t("checkedAt")}<br />{fmt.time(res()!.ts)}</div>
                </div>
                <div class="shead">{t("recommendations")}</div>
                <For each={res()!.recs}>{(r) => <div class="step"><Icon n={CircleCheck} size={16} class="ico" /><div class="muted">{r}</div></div>}</For>
              </Card>
            </Show>
          </div>
        </Show>

        <Card>
          <CardTitle icon={FileText}>{t("winReport")}</CardTitle>
          <div class="muted" style={{ "margin-bottom": "12px" }}>{t("reportSub")}</div>
          <div class="actions" style={{ "margin-bottom": "14px" }}>
            <Button kind={report() ? undefined : "accent"} icon={RefreshCw} busy={busy()} onClick={gen}>{report() ? t("regen") : t("genReport")}</Button>
            <Show when={report()}><Button icon={ExternalLink} onClick={() => api.openReport().catch((e) => setError(String(e)))}>{t("openReport")}</Button><Button icon={Save} onClick={copy}>{t("saveCopy")}</Button>
              <span class="sm">{t("reportGenerated")}: {fmt.time(report()!.generatedAt)}</span></Show>
          </div>
          <Show when={busy()}><div class="skel" style={{ height: "120px" }} /></Show>
          <Show when={report() && !busy()} fallback={<Show when={!busy()}><Empty icon={FileText} title={t("reportEmpty")} sub={t("reportEmptySub")} /></Show>}>
            <div class="grid g-2">
              <div><div class="shead" style={{ "margin-top": "0" }}>{t("installed")}</div>
                <For each={report()!.batteries}>{(r) => <div class="kv"><span>{r[0]}</span><span>{r[1]}</span></div>}</For></div>
              <div><div class="shead" style={{ "margin-top": "0" }}>{t("winCapHistory")}</div>
                <LineChart data={cap()} unit="mWh" color="var(--warn)" empty={t("reportEmptySub")} height={190} format={(v) => `${(v / 1000).toFixed(1)}k`} />
                <For each={report()!.capacityHistory.slice(-4)}>{(r) => <div class="kv"><span>{r.period}</span><span>{fmt.mwh(r.full)} / {fmt.mwh(r.design)}</span></div>}</For></div>
            </div>
            <Show when={report()!.recentUsage.length}>
              <div class="shead">{t("recentUsage")}</div>
              <div style={{ "overflow-x": "auto" }}><table class="tbl"><tbody><For each={report()!.recentUsage.slice(0, 12)}>{(r) => <tr><For each={r}>{(c) => <td>{c}</td>}</For></tr>}</For></tbody></table></div>
            </Show>
          </Show>
        </Card>
        <Show when={prev().length}>
          <div style={{ height: "12px" }} />
          <Card><CardTitle icon={Clock}>{t("prev")}</CardTitle>
            <For each={prev()}>{(d) => <div class="kv"><span>{fmt.time(d.timestamp)}</span><span>{fmt.pct(d.health)} · {t(d.condition)}</span></div>}</For></Card>
        </Show>
      </div>
    </div>
  );
}
