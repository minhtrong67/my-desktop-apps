import { createSignal, For, Show } from "solid-js";
import { Eye, EyeOff, Factory, FlaskConical, Gauge, HeartPulse, Info, Layers, Tag, TrendingDown, Zap, RefreshCcw, Battery as BatteryIcon, Hash } from "lucide";
import { fmt, grade, health, NA } from "../api";
import { battery } from "../store";
import { t } from "../i18n";
import { Button, Card, CardTitle, Chip, Empty, InfoBar, PageHeader } from "../components/Controls";
import { Icon } from "../components/Icon";
import { Ring } from "../components/Visuals";
import { tween } from "../components/tween";

export function CapacityBars() {
  const b = () => battery()!;
  const d = () => b().designCapacity;
  const w = (v: number | null) => (d() && v ? Math.min(100, (v / d()!) * 100) : 0);
  const row = (label: string, v: number | null, color: string) => (
    <div style={{ "margin-bottom": "14px" }}>
      <div style={{ display: "flex", "justify-content": "space-between", "margin-bottom": "6px" }}><span class="muted">{label}</span><b>{fmt.mwh(v)}</b></div>
      <div class="bar"><i style={{ width: `${w(v)}%`, background: color }} /></div>
    </div>
  );
  return (
    <Show when={d()} fallback={<InfoBar warn>{t("healthUnknownSub")}</InfoBar>}>
      {row(t("designCap"), b().designCapacity, "var(--text3)")}
      {row(t("fullCap"), b().fullChargeCapacity, "var(--accent)")}
      {row(t("remainCap"), b().remainingCapacity, "var(--ok)")}
    </Show>
  );
}

export default function Health() {
  const [reveal, setReveal] = createSignal(false);
  const b = () => battery()!;
  const h = () => health(battery());
  const hv = tween(() => h());
  const lossMwh = () => (b().designCapacity && b().fullChargeCapacity ? Math.max(0, b().designCapacity! - b().fullChargeCapacity!) : null);
  const tile = (icon: any, k: string, v: string) => <Card hover><div class="tile"><div class="ico"><Icon n={icon} size={20} /></div><div style={{ "min-width": 0 }}><div class="k">{k}</div><div class="v" style={{ "font-size": "17px", "word-break": "break-word" }}>{v}</div></div></div></Card>;
  const explain = [["mDesign", Layers], ["mFull", BatteryIcon], ["mHealth", HeartPulse], ["mCurrent", Zap], ["mCycles", RefreshCcw], ["mVoltage", Gauge], ["mRate", TrendingDown]] as const;
  return (
    <div class="page">
      <PageHeader title={t("health")} sub={t("healthSub")} />
      <Show when={battery()} fallback={<div class="skel" style={{ height: "240px" }} />}>
        <Show when={b().present} fallback={<Card><Empty icon={BatteryIcon} title={t("noBattery")} sub={t("noBatterySub")} /></Card>}>
          <div class="stagger">
            <div class="grid g-hero">
              <Card>
                <div style={{ display: "flex", gap: "26px", "align-items": "center", "flex-wrap": "wrap" }}>
                  <Ring value={h() == null ? null : hv()} color={grade(h()).color} size={168} label={t("health")} sub={t(grade(h()).key)} />
                  <div style={{ flex: 1, "min-width": "220px" }}>
                    <Show when={h() != null} fallback={<InfoBar warn>{t("healthUnknownSub")}</InfoBar>}>
                      <Chip kind={grade(h()).cls}>{t(grade(h()).key)}</Chip>
                      <div class="v" style={{ margin: "8px 0 2px" }}>{fmt.pct(h())} {t("retained")}</div>
                      <div class="muted">{fmt.mwh(lossMwh())} · {fmt.pct(100 - h()!)} {t("wear")}</div>
                      <div class="k" style={{ "margin-top": "16px" }}>{t("scale")}</div>
                      <div class="scale"><i style={{ background: "var(--bad)" }} /><i style={{ background: "var(--warn)" }} /><i style={{ background: "var(--ok)", opacity: ".7" }} /><i style={{ background: "var(--ok)" }} /><b style={{ left: `calc(${Math.min(99, h()!)}% - 2px)` }} /></div>
                      <div class="sm" style={{ position: "relative", height: "16px" }}><span style={{ position: "absolute", left: 0 }}>0%</span><span style={{ position: "absolute", left: "70%", transform: "translateX(-50%)" }}>70</span><span style={{ position: "absolute", left: "80%", transform: "translateX(-50%)" }}>80</span><span style={{ position: "absolute", right: 0 }}>100%</span></div>
                    </Show>
                  </div>
                </div>
              </Card>
              <Card><CardTitle icon={BatteryIcon}>{t("capacity")}</CardTitle><div class="sm" style={{ "margin-top": "-8px", "margin-bottom": "12px" }}>{t("capacitySub")}</div><CapacityBars /></Card>
            </div>
            <div class="grid g-4">
              {tile(Layers, t("designCap"), fmt.mwh(b().designCapacity))}
              {tile(BatteryIcon, t("fullCap"), fmt.mwh(b().fullChargeCapacity))}
              {tile(TrendingDown, t("loss"), lossMwh() == null ? NA : `${fmt.mwh(lossMwh())}`)}
              {tile(RefreshCcw, t("cycles"), b().cycleCount?.toLocaleString() ?? t("notReported"))}
              {tile(FlaskConical, t("chemistry"), b().chemistry ?? NA)}
              {tile(Factory, t("manufacturer"), b().manufacturer ?? NA)}
              {tile(Tag, t("model"), b().name ?? NA)}
              <Card hover><div class="tile"><div class="ico"><Icon n={Hash} size={20} /></div><div style={{ flex: 1, "min-width": 0 }}><div class="k">{t("serial")}</div><div class="v" style={{ "font-size": "17px", "word-break": "break-all" }}>{b().serial ? (reveal() ? b().serial : "••••••••") : NA}</div></div>
                <Show when={b().serial}><button class="btn subtle" style={{ padding: "0 8px" }} title={reveal() ? t("hide") : t("show")} aria-label={reveal() ? t("hide") : t("show")} onClick={() => setReveal(!reveal())}><Icon n={reveal() ? EyeOff : Eye} size={16} /></button></Show></div></Card>
            </div>
            <Card>
              <CardTitle icon={Info}>{t("aboutMetrics")}</CardTitle>
              <For each={explain}>{(e) => <div class="step"><Icon n={e[1]} size={18} class="ico" /><div class="muted">{t(e[0])}</div></div>}</For>
            </Card>
          </div>
        </Show>
      </Show>
    </div>
  );
}
