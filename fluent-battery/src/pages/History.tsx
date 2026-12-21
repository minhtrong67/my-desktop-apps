import { createMemo, createSignal, For, onSettled, Show } from "solid-js";
import { ArrowDown, Clock, Database, Download, FileText, Layers, Zap } from "lucide";
import { api, fmt, periodTs, type Session, type Snapshot } from "../api";
import { flash, report, setError } from "../store";
import { t } from "../i18n";
import { Button, Card, CardTitle, Empty, PageHeader, Segmented } from "../components/Controls";
import { Icon } from "../components/Icon";
import { LineChart } from "../components/LineChart";
import { save } from "@tauri-apps/plugin-dialog";

export const sinceOf = (d: number) => {
  if (d < 0) return 0; const n = new Date();
  if (d === 0) return Math.floor(new Date(n.getFullYear(), n.getMonth(), n.getDate()).getTime() / 1000);
  return Math.floor(Date.now() / 1000) - d * 86400;
};
const day = (s: string, end: boolean) => Math.floor(new Date(s + (end ? "T23:59:59" : "T00:00:00")).getTime() / 1000);

export default function History() {
  const [sel, setSel] = createSignal<string>("7");
  const [from, setFrom] = createSignal(""); const [to, setTo] = createSignal("");
  const [snaps, setSnaps] = createSignal<Snapshot[]>([]); const [sess, setSess] = createSignal<Session[]>([]);
  const range = (): [number, number | undefined] => sel() === "custom" ? [from() ? day(from(), false) : 0, to() ? day(to(), true) : undefined] : [sinceOf(+sel()), undefined];
  const load = async () => {
    try {
      const [since, until] = range();
      setSnaps(await api.snapshots(since, until));
      setSess((await api.sessions(since, 500)).filter((s) => until == null || s.start <= until));
    } catch (e) { setError(String(e)); }
  };
  onSettled(() => { load(); });
  const pick = (v: string) => { setSel(v); if (v !== "custom") load(); };
  const exp = async (f: "csv" | "json") => {
    const path = await save({ defaultPath: `battery-history.${f}`, filters: [{ name: f.toUpperCase(), extensions: [f] }] });
    if (path) { const [a, b] = range(); await api.exportHistory(path, f, a, b); flash(t("exported")); }
  };
  const levels = createMemo(() => snaps().filter((s) => s.percent != null));
  const bands = createMemo(() => {
    const out: { from: number; to: number }[] = []; let start: number | null = null; let last = 0;
    for (const s of snaps()) {
      if (s.status === "charging") { if (start == null) start = s.timestamp; last = s.timestamp; }
      else if (start != null) { out.push({ from: start, to: s.timestamp }); start = null; }
    }
    if (start != null) out.push({ from: start, to: last });
    return out;
  });
  const avg = (k: string) => { const s = sess().filter((x) => x.kind === k && x.duration); return s.length ? s.reduce((a, x) => a + x.duration!, 0) / s.length : null; };
  const stat = (k: string, v: string) => <div><div class="k">{k}</div><div class="v">{v}</div></div>;
  const win = () => (report()?.capacityHistory ?? []).filter((r) => r.full).map((r) => ({ x: periodTs(r.period), y: r.full! }));
  const winDesign = () => report()?.capacityHistory.find((r) => r.design)?.design ?? undefined;
  const ys = createMemo(() => levels().map((s) => s.percent!));
  return (
    <div class="page">
      <PageHeader title={t("history")} sub={t("historySub")}>
        <Button icon={Download} onClick={() => exp("csv")}>{t("exportCsv")}</Button><Button icon={FileText} onClick={() => exp("json")}>{t("exportJson")}</Button>
      </PageHeader>
      <div style={{ display: "flex", gap: "12px", "flex-wrap": "wrap", "align-items": "center", "margin-bottom": "12px" }}>
        <Segmented value={sel()} set={pick} options={[{ value: "0", label: t("today") }, { value: "7", label: t("d7") }, { value: "30", label: t("d30") }, { value: "90", label: t("d90") }, { value: "-1", label: t("all") }, { value: "custom", label: t("custom") }]} />
        <Show when={sel() === "custom"}>
          <span class="k">{t("from")}</span><input class="date" type="date" value={from()} onInput={(e) => setFrom(e.currentTarget.value)} />
          <span class="k">{t("to")}</span><input class="date" type="date" value={to()} onInput={(e) => setTo(e.currentTarget.value)} />
          <Button kind="accent" onClick={load}>{t("apply")}</Button>
        </Show>
      </div>
      <div class="stagger">
        <Card class="" >
          <div class="grid g-4" style={{ "margin-bottom": "0" }}>
            {stat(t("records"), snaps().length.toLocaleString())}{stat(t("sessionCount"), sess().length.toLocaleString())}
            {stat(t("avgCharge"), fmt.secs(avg("charging")))}{stat(t("avgDischarge"), fmt.secs(avg("discharging")))}
          </div>
        </Card>
        <div style={{ height: "12px" }} />
        <Card>
          <CardTitle icon={Clock}>{t("levelHistory")}</CardTitle>
          <div class="sm" style={{ "margin-top": "-8px", "margin-bottom": "8px" }}>{t("levelHistorySub")}{ys().length ? ` · ${t("min")} ${Math.min(...ys())}% · ${t("max")} ${Math.max(...ys())}% · ${t("avg")} ${Math.round(ys().reduce((a, b) => a + b, 0) / ys().length)}%` : ""}</div>
          <LineChart data={levels().map((s) => ({ x: s.timestamp, y: s.percent! }))} min={0} max={100} unit="%" bands={bands()} empty={t("collecting")} format={(v) => `${Math.round(v)}%`} />
        </Card>
        <div style={{ height: "12px" }} />
        <div class="grid g-2">
          <Card>
            <CardTitle icon={Database}>{t("capHistory")}</CardTitle>
            <LineChart data={snaps().filter((s) => s.fullChargeCapacity).map((s) => ({ x: s.timestamp, y: s.fullChargeCapacity! }))} refLine={snaps().find((s) => s.designCapacity)?.designCapacity ?? undefined} unit="mWh" color="var(--ok)" empty={t("collecting")} height={200} format={(v) => `${(v / 1000).toFixed(1)}k`} />
          </Card>
          <Card>
            <CardTitle icon={Layers}>{t("winCapHistory")}</CardTitle>
            <LineChart data={win()} refLine={winDesign()} unit="mWh" color="var(--warn)" empty={t("reportEmptySub")} height={200} format={(v) => `${(v / 1000).toFixed(1)}k`} />
          </Card>
        </div>
        <div style={{ height: "12px" }} />
        <Card>
          <CardTitle icon={Zap}>{t("sessions")}</CardTitle>
          <For each={sess()} fallback={<Empty icon={Clock} title={t("noData")} sub={t("noDataSub")} />}>
            {(s) => (
              <div class="step"><div class="tile"><div class="ico" style={{ width: "32px", height: "32px" }}><Icon n={s.kind === "charging" ? Zap : ArrowDown} size={16} /></div></div>
                <div style={{ flex: 1 }}><div class="t">{s.kind === "charging" ? t("charging") : t("discharging")}</div><div class="d">{fmt.time(s.start)}{s.end ? ` → ${new Date(s.end * 1000).toLocaleTimeString()}` : ""}</div></div>
                <div class="sm" style={{ "text-align": "right" }}>{s.startPercent ?? "—"}% → {s.endPercent ?? "…"}%<br />{s.duration != null ? fmt.secs(s.duration) : "…"}</div></div>
            )}
          </For>
        </Card>
      </div>
    </div>
  );
}
