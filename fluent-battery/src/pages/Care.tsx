import { For } from "solid-js";
import { Bell, Leaf, Lock, ShieldCheck, Snowflake, Thermometer, Wrench, Zap, Battery as BatteryIcon } from "lucide";
import { fmt, grade, health } from "../api";
import { battery, getS, setS, sys } from "../store";
import { t } from "../i18n";
import { Card, CardTitle, Chip, InfoBar, NumberBox, PageHeader, SettingRow, Switch } from "../components/Controls";
import { Icon } from "../components/Icon";

const VENDORS: [string, string][] = [["micro-star", "MSI Center"], ["msi", "MSI Center"], ["asus", "MyASUS (Battery Health Charging)"], ["lenovo", "Lenovo Vantage (Conservation / Charge threshold)"], ["dell", "Dell Power Manager"], ["hp", "HP Support Assistant / BIOS battery care"], ["hewlett", "HP Support Assistant / BIOS battery care"], ["acer", "Acer Care Center"], ["samsung", "Samsung Settings"], ["microsoft", "Windows Settings › Power & battery"]];

export default function Care() {
  const b = () => battery();
  const h = () => health(b());
  const vendor = () => { const m = (sys()?.manufacturer ?? b()?.manufacturer ?? "").toLowerCase(); return VENDORS.find((v) => m.includes(v[0]))?.[1]; };
  const tips = [[Leaf, "tip1", "tip1d"], [Thermometer, "tip2", "tip2d"], [ShieldCheck, "tip3", "tip3d"], [Snowflake, "tip4", "tip4d"]] as const;
  return (
    <div class="page">
      <PageHeader title={t("care")} sub={t("careSub")} />
      <div class="stagger">
        <div class="grid g-3">
          <Card hover><div class="k">{t("status")}</div><div class="v">{b() ? t(b()!.status) : "—"}</div><div class="sm">{b()?.percent ?? "—"}%</div></Card>
          <Card hover><div class="k">{t("health")}</div><div class="v">{fmt.pct(h())}</div><Chip kind={grade(h()).cls}>{t(grade(h()).key)}</Chip></Card>
          <Card hover><div class="k">{t("cycles")}</div><div class="v">{b()?.cycleCount ?? "—"}</div><div class="sm">{b()?.cycleCount == null ? t("notReported") : ""}</div></Card>
        </div>
        <Card>
          <CardTitle icon={BatteryIcon}>{t("tipsTitle")}</CardTitle>
          <div class="grid g-2" style={{ "margin-bottom": "0" }}>
            <For each={tips}>{(x) => <div class="tile" style={{ "align-items": "flex-start" }}><div class="ico"><Icon n={x[0]} size={20} /></div><div><div class="t" style={{ "font-weight": 600 }}>{t(x[1])}</div><div class="muted">{t(x[2])}</div></div></div>}</For>
          </div>
        </Card>
        <div style={{ height: "12px" }} />
        <div class="shead" style={{ "margin-top": "0" }}>{t("reminders")}</div>
        <div class="rows">
          <SettingRow icon={Bell} title={t("notifyCharge")} desc={t("remindersSub")}><Switch label={t("notifyCharge")} on={getS("notifyCharge") === "true"} set={(v) => setS("notifyCharge", String(v))} /></SettingRow>
          <SettingRow icon={Zap} title={t("remindAt")}><NumberBox value={+getS("chargeLimit")} min={50} max={100} unit="%" set={(v) => setS("chargeLimit", String(v))} /></SettingRow>
        </div>
        <InfoBar warn><b>{t("limitTitle")}.</b> {t("limitBody")}</InfoBar>
        <Card hover>
          <CardTitle icon={Wrench}>{t("vendorTool")}</CardTitle>
          <div class="tile"><div class="ico"><Icon n={Lock} size={20} /></div><div><div class="v" style={{ "font-size": "17px" }}>{vendor() ?? "—"}</div><div class="muted">{vendor() ? sys()?.manufacturer : t("noVendor")}</div></div></div>
        </Card>
      </div>
    </div>
  );
}
