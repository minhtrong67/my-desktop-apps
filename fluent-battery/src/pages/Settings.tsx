import { createSignal, For, onSettled, Show } from "solid-js";
import { Bell, BellRing, Check, Clock, Database, Download, FileText, FolderInput, HardDriveDownload, HeartPulse, Info, Languages, Layers, Moon, Monitor, Palette, Play, Power, PowerOff, Sun, Timer, Trash2, Zap, BatteryLow, BatteryWarning, PanelBottom, Rows3 } from "lucide";
import { api } from "../api";
import { flash, getS, refresh, setError, setS, setSettings, applyWindow } from "../store";
import { t, lang } from "../i18n";
import { Button, Card, ConfirmDialog, NumberBox, PageHeader, Segmented, Select, SettingRow, Switch } from "../components/Controls";
import { Icon } from "../components/Icon";
import { Logo } from "../components/Logo";
import { open, save } from "@tauri-apps/plugin-dialog";
import { disable, enable, isEnabled } from "@tauri-apps/plugin-autostart";

const ACCENTS = ["#0067c0", "#0f7b0f", "#8764b8", "#c42b1c", "#ca5010", "#038387", "#e3008c"];

export default function Settings() {
  const [confirming, setConfirming] = createSignal(false);
  const [auto, setAuto] = createSignal(false);
  onSettled(() => { isEnabled().then(setAuto).catch(() => {}); });
  const on = (k: string) => getS(k) === "true";
  const tog = (k: string) => <Switch label={k} on={on(k)} set={(v) => setS(k, String(v))} />;
  const num = (k: string, min: number, max: number, unit?: string) => <NumberBox value={+getS(k)} min={min} max={max} unit={unit} set={(v) => setS(k, String(v))} />;
  const guard = async (f: () => Promise<void>) => { try { await f(); } catch (e) { setError(String(e)); } };
  const exp = (fm: "csv" | "json") => guard(async () => { const p = await save({ defaultPath: `battery-history.${fm}`, filters: [{ name: fm, extensions: [fm] }] }); if (p) { await api.exportHistory(p, fm, 0); flash(t("exported")); } });
  const backup = () => guard(async () => { const p = await save({ defaultPath: "fluent-battery-backup.db", filters: [{ name: "Backup", extensions: ["db"] }] }); if (p) { await api.backup(p); flash(t("saved")); } });
  const restore = () => guard(async () => { const p = await open({ filters: [{ name: "Backup", extensions: ["db"] }] }); if (typeof p === "string") { await api.restore(p); setSettings(await api.settings()); await refresh(); flash(t("restored")); } });
  const toggleAuto = (v: boolean) => guard(async () => { await (v ? enable() : disable()); setAuto(v); });
  const effect = (v: string) => { setS("effect", v); applyWindow(getS("theme"), v); };
  const theme = (v: string) => { setS("theme", v); applyWindow(v, getS("effect")); };
  return (
    <div class="page">
      <PageHeader title={t("settings")} sub={t("settingsSub")} />
      <div class="stagger">
        <div class="shead" style={{ "margin-top": "0" }}>{t("appearance")}</div>
        <div class="rows">
          <SettingRow icon={Palette} title={t("theme")} desc={t("themeSub")}>
            <Segmented value={getS("theme")} set={theme} options={[{ value: "light", label: t("light"), icon: Sun }, { value: "dark", label: t("dark"), icon: Moon }, { value: "system", label: t("sys"), icon: Monitor }]} />
          </SettingRow>
          <SettingRow icon={Palette} title={t("accent")} desc={t("accentSub")}>
            <div class="sw-acc"><For each={ACCENTS}>{(c) => <button aria-label={c} class={getS("accent") === c ? "on" : ""} style={{ background: c }} onClick={() => setS("accent", c)}><Show when={getS("accent") === c}><Icon n={Check} size={14} /></Show></button>}</For></div>
          </SettingRow>
          <SettingRow icon={Layers} title={t("material")} desc={t("materialSub")}>
            <Select value={getS("effect")} set={effect} options={[{ value: "mica", label: t("mica") }, { value: "micaAlt", label: t("micaAlt") }, { value: "acrylic", label: t("acrylic") }, { value: "none", label: t("none") }]} />
          </SettingRow>
          <SettingRow icon={Rows3} title={t("density")} desc={t("densitySub")}>
            <Segmented value={getS("density")} set={(v) => setS("density", v)} options={[{ value: "comfortable", label: t("comfortable") }, { value: "compact", label: t("compact") }]} />
          </SettingRow>
        </div>

        <div class="shead">{t("general")}</div>
        <div class="rows">
          <SettingRow icon={Languages} title={t("language")} desc={t("languageSub")}><Select value={lang()} set={(v) => setS("lang", v)} options={[{ value: "en", label: "English" }, { value: "vi", label: "Tiếng Việt" }]} /></SettingRow>
          <SettingRow icon={Power} title={t("startup")} desc={t("startupSub")}><Switch label="startup" on={auto()} set={toggleAuto} /></SettingRow>
          <SettingRow icon={PowerOff} title={t("startMin")} desc={t("startMinSub")}>{tog("startMinimized")}</SettingRow>
          <SettingRow icon={PanelBottom} title={t("closeTray")} desc={t("closeTraySub")}>{tog("closeTray")}</SettingRow>
        </div>

        <div class="shead">{t("monitoring")}</div>
        <div class="rows">
          <SettingRow icon={Timer} title={t("interval")} desc={t("intervalSub")}>{num("interval", 10, 3600, t("seconds"))}</SettingRow>
          <SettingRow icon={Clock} title={t("retention")} desc={t("retentionSub")}>{num("retention", 0, 3650, t("days"))}</SettingRow>
        </div>

        <div class="shead">{t("notifications")}</div>
        <div class="rows">
          <SettingRow icon={Bell} title={t("notify")} desc={t("notifySub")}>{tog("notify")}</SettingRow>
          <SettingRow icon={BatteryLow} title={t("low")} desc={t("lowSub")}>{num("low", 5, 60, "%")}</SettingRow>
          <SettingRow icon={BatteryWarning} title={t("critical")} desc={t("criticalSub")}>{num("critical", 3, 30, "%")}</SettingRow>
          <SettingRow icon={BellRing} title={t("notifyFull")} desc={t("notifyFullSub")}>{tog("notifyFull")}</SettingRow>
          <SettingRow icon={HeartPulse} title={t("notifyHealth")} desc={t("notifyHealthSub")}><div style={{ display: "flex", gap: "12px", "align-items": "center" }}>{num("healthWarn", 30, 95, "%")}{tog("notifyHealth")}</div></SettingRow>
          <SettingRow icon={Zap} title={t("notifyCharge")} desc={t("notifyChargeSub")}><div style={{ display: "flex", gap: "12px", "align-items": "center" }}>{num("chargeLimit", 50, 100, "%")}{tog("notifyCharge")}</div></SettingRow>
        </div>

        <div class="shead">{t("data")}</div>
        <div class="muted" style={{ "margin-bottom": "8px" }}>{t("dataSub")}</div>
        <div class="rows">
          <SettingRow icon={Download} title={t("exportCsv")}><Button onClick={() => exp("csv")}>{t("exportData")}</Button></SettingRow>
          <SettingRow icon={FileText} title={t("exportJson")}><Button onClick={() => exp("json")}>{t("exportData")}</Button></SettingRow>
          <SettingRow icon={HardDriveDownload} title={t("backup")}><Button onClick={backup}>{t("backup")}</Button></SettingRow>
          <SettingRow icon={FolderInput} title={t("restore")}><Button onClick={restore}>{t("restore")}</Button></SettingRow>
          <SettingRow icon={Trash2} title={t("clear")} desc={t("clearBody")}><Button kind="danger" onClick={() => setConfirming(true)}>{t("clear")}</Button></SettingRow>
        </div>

        <div class="shead">{t("about")}</div>
        <Card>
          <div class="tile" style={{ "margin-bottom": "10px" }}><Logo size={48} /><div><div class="v">Fluent Battery</div><div class="muted">{t("version")} 1.0.0 · {t("open")}</div></div></div>
          <div class="kv"><span>{t("tech")}</span><span>Tauri 2 · SolidJS 2.0 · TypeScript · Rust · SQLite</span></div>
          <div class="kv"><span>{t("developer")}</span><span>gnort67</span></div>
          <div class="kv"><span>{t("repo")}</span><span>github.com/&lt;your-name&gt;/fluent-battery</span></div>
          <div class="kv"><span>{t("licenses")}</span><span>MIT · Apache-2.0 (Tauri, SolidJS, Lucide, SQLite)</span></div>
        </Card>
      </div>
      <Show when={confirming()}>
        <ConfirmDialog title={t("clearTitle")} body={t("clearBody")} confirm={t("confirm")} onCancel={() => setConfirming(false)}
          onConfirm={() => guard(async () => { await api.clearHistory(); setConfirming(false); flash(t("cleared")); })} />
      </Show>
    </div>
  );
}
