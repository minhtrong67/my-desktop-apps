import { createSignal, For, onSettled, Show } from "solid-js";
import { Activity, ArrowDown, BatteryCharging, Gauge, HeartPulse, Plug, RefreshCcw, Zap, Battery as BatteryIcon, Clock } from "lucide";
import { api, fmt, grade, health, NA, type Session } from "../api";
import { battery } from "../store";
import { t } from "../i18n";
import { Card, CardTitle, Chip, Empty, PageHeader } from "../components/Controls";
import { Icon } from "../components/Icon";
import { BatteryGlyph, Ring } from "../components/Visuals";
import { tween } from "../components/tween";
import { CapacityBars } from "./Health";

export default function Dashboard() {
  const [sessions, setSessions] = createSignal<Session[]>([]);
  onSettled(() => { api.sessions(0, 6).then(setSessions).catch(() => {}); });
  const b = () => battery()!;
  const h = () => health(battery());
  const pct = tween(() => b()?.percent);
  const h2 = tween(() => h());
  const charging = () => b().status === "charging";
  const line = () => {
    const s = b().status;
    if (s === "charging") return b().fullMinutes != null ? `${fmt.dur(b().fullMinutes)} ${t("untilFull")}` : t("charging");
    if (s === "discharging") return b().remainingMinutes != null ? `${fmt.dur(b().remainingMinutes)} ${t("remaining")}` : t("calculating");
    return s === "full" ? t("fullNote") : t("pluggedNote");
  };
  const metric = (icon: any, k: string, v: string, sub?: string) => (
    <Card hover><div class="tile"><div class="ico"><Icon n={icon} size={20} /></div><div><div class="k">{k}</div><div class="v">{v}</div><Show when={sub}><div class="sm">{sub}</div></Show></div></div></Card>
  );
  return (
    <div class="page">
      <PageHeader title={t("dashboard")} sub={t("dashboardSub")} />
      <Show when={battery()} fallback={<div class="skel" style={{ height: "260px" }} />}>
        <Show when={b().present} fallback={<Card><Empty icon={BatteryIcon} title={t("noBattery")} sub={t("noBatterySub")} /></Card>}>
          <div class="stagger">
            <div class="grid g-hero">
              <Card class="hero">
                <div style={{ display: "flex", gap: "28px", "align-items": "center", "flex-wrap": "wrap" }}>
                  <div style={{ flex: "1 1 220px", "min-width": "200px" }}><BatteryGlyph level={b().percent} charging={charging()} /></div>
                  <div style={{ flex: "1 1 180px" }}>
                    <div class="big">{Math.round(pct())}<span style={{ "font-size": "28px", color: "var(--text2)" }}>%</span></div>
                    <div style={{ margin: "10px 0 6px" }}>
                      <Chip kind={charging() || b().status === "full" ? "ok" : (b().percent ?? 100) <= (10) ? "bad" : "neutral"} icon={charging() ? Zap : b().status === "discharging" ? ArrowDown : Plug}>{t(b().status)}</Chip>
                    </div>
                    <div class="muted" style={{ display: "flex", gap: "6px", "align-items": "center" }}><Icon n={Clock} size={15} />{line()}</div>
                  </div>
                </div>
              </Card>
              <Card hover>
                <CardTitle icon={HeartPulse}>{t("health")}</CardTitle>
                <Show when={h() != null} fallback={<div class="muted">{t("healthUnknownSub")}</div>}>
                  <div style={{ display: "flex", gap: "20px", "align-items": "center", "flex-wrap": "wrap" }}>
                    <Ring value={h2()} color={grade(h()).color} size={128} label={t("health")} />
                    <div style={{ flex: 1, "min-width": "130px" }}>
                      <Chip kind={grade(h()).cls}>{t(grade(h()).key)}</Chip>
                      <div class="muted" style={{ "margin-top": "8px" }}>{fmt.pct(h())} {t("retained")}</div>
                      <div class="sm">{fmt.pct(h() == null ? null : 100 - h()!)} {t("wear")}</div>
                    </div>
                  </div>
                </Show>
              </Card>
            </div>
            <div class="grid g-4">
              {metric(Plug, t("source"), b().acOnline == null ? NA : b().acOnline ? t("ac") : t("bat"))}
              {metric(Gauge, t("voltage"), fmt.volt(b().voltage), fmt.mv(b().voltage))}
              {metric(Activity, t("powerRate"), b().rate == null ? NA : fmt.watt(b().rate), b().rate == null ? undefined : b().rate! >= 0 ? t("charging2") : t("drawing"))}
              {metric(RefreshCcw, t("cycles"), b().cycleCount?.toLocaleString() ?? NA, b().cycleCount == null ? t("notReported") : undefined)}
            </div>
            <div class="grid g-hero">
              <Card><CardTitle icon={BatteryCharging}>{t("capacity")}</CardTitle><CapacityBars /></Card>
              <Card>
                <CardTitle icon={Clock}>{t("recent")}</CardTitle>
                <For each={sessions()} fallback={<Empty icon={Clock} title={t("noData")} sub={t("noDataSub")} />}>
                  {(s) => (
                    <div class="step"><div class="tile"><div class="ico" style={{ width: "32px", height: "32px" }}><Icon n={s.kind === "charging" ? Zap : ArrowDown} size={16} /></div></div>
                      <div style={{ flex: 1 }}><div class="t">{s.kind === "charging" ? t("charging") : t("discharging")} · {s.startPercent ?? "—"}% → {s.endPercent ?? "…"}%</div><div class="d">{fmt.time(s.start)}</div></div>
                      <div class="sm">{s.duration != null ? fmt.secs(s.duration) : "…"}</div></div>
                  )}
                </For>
              </Card>
            </div>
          </div>
        </Show>
      </Show>
    </div>
  );
}
