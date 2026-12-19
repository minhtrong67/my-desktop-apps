import { createSignal, Show } from "solid-js";
import { Eye, EyeOff, Laptop, Battery as BatteryIcon } from "lucide";
import { fmt, NA } from "../api";
import { battery, sys } from "../store";
import { t } from "../i18n";
import { Button, Card, CardTitle, Kv, PageHeader } from "../components/Controls";

export default function System() {
  const [hide, setHide] = createSignal(true);
  const s = () => sys(); const b = () => battery();
  return (
    <div class="page">
      <PageHeader title={t("system")} sub={t("systemSub")} />
      <div class="grid g-2 stagger">
        <Card>
          <CardTitle icon={Laptop}>{t("device")}</CardTitle>
          <Show when={s()} fallback={<div class="skel" style={{ height: "260px" }} />}>
            <Kv k={t("manufacturer")}>{s()!.manufacturer ?? NA}</Kv><Kv k={t("model")}>{s()!.model ?? NA}</Kv><Kv k={t("hostName")}>{s()!.host ?? NA}</Kv>
            <Kv k={t("os")}>{s()!.os ?? NA}</Kv><Kv k={t("build")}>{s()!.build ?? NA}</Kv><Kv k={t("arch")}>{s()!.arch}</Kv>
            <Kv k={t("cpu")}>{s()!.cpu ?? NA}{s()!.cores ? ` · ${s()!.cores} ${t("cores")} / ${s()!.threads} ${t("threads")}` : ""}</Kv>
            <Kv k={t("ram")}>{s()!.ramGb != null ? `${s()!.ramGb} GB` : NA}</Kv><Kv k={t("bios")}>{s()!.bios ?? NA}</Kv>
            <Kv k={t("plan")}>{s()!.powerPlan ?? NA}</Kv><Kv k={t("uptime")}>{s()!.uptimeHours != null ? `${Math.floor(s()!.uptimeHours! / 24)}d ${Math.round(s()!.uptimeHours! % 24)}h` : NA}</Kv>
          </Show>
        </Card>
        <Card>
          <CardTitle icon={BatteryIcon}>{t("batteryHw")}</CardTitle>
          <Show when={b()} fallback={<div class="skel" style={{ height: "260px" }} />}>
            <Kv k={t("name")}>{b()!.name ?? NA}</Kv><Kv k={t("manufacturer")}>{b()!.manufacturer ?? NA}</Kv><Kv k={t("chemistry")}>{b()!.chemistry ?? NA}</Kv>
            <Kv k={t("designCap")}>{fmt.mwh(b()!.designCapacity)}</Kv><Kv k={t("fullCap")}>{fmt.mwh(b()!.fullChargeCapacity)}</Kv><Kv k={t("remainCap")}>{fmt.mwh(b()!.remainingCapacity)}</Kv>
            <Kv k={t("cycles")}>{b()!.cycleCount ?? NA}</Kv><Kv k={t("voltage")}>{fmt.mv(b()!.voltage)}</Kv>
            <Kv k={t("serial")}><span style={{ display: "inline-flex", gap: "8px", "align-items": "center" }}>{b()!.serial ? (hide() ? "••••••••" : b()!.serial) : NA}
              <Show when={b()!.serial}><Button kind="subtle" icon={hide() ? Eye : EyeOff} onClick={() => setHide(!hide())}>{hide() ? t("show") : t("hide")}</Button></Show></span></Kv>
          </Show>
        </Card>
      </div>
    </div>
  );
}
