import { For } from "solid-js";
import { Icon } from "../lib/icons";
import { t } from "../lib/i18n";
import { api, errMsg, type Settings } from "../lib/ipc";
import { patch, settings, toast } from "../lib/app";
import { Kbd, Segmented, Select, Switch } from "../components/ui";

const run = (kind: "screenshot" | "ocr" | "color") => api.trigger(kind).catch((e) => toast(errMsg(e), "error"));

export default function HomePage(props: { go: (p: string) => void }) {
  const accel = (id: string) => settings().shortcuts.find((s) => s.id === id);
  const Card = (p: { icon: "camera" | "scanText" | "pipette" | "video"; title: string; desc: string; id: string; onClick?: () => void; disabled?: boolean }) => (
    <button class="card capture-card reveal" disabled={p.disabled} onClick={p.onClick}>
      <div class="ico"><Icon n={p.icon} size={22} /></div>
      <div class="font-semibold text-[15px]">{t(p.title)}</div>
      <div class="subtitle flex-1">{t(p.desc)}</div>
      <div class="h-6 flex items-center">
        {p.disabled ? <span class="badge">{t("Not available in this build yet")}</span>
          : accel(p.id)?.enabled ? <Kbd accel={accel(p.id)!.accel} /> : null}
      </div>
    </button>
  );

  return (
    <>
      <div class="mb-6">
        <h1 class="title m-0">Fluent Capture</h1>
        <div class="subtitle mt-1">{t("Capture anything. Instantly.")}</div>
      </div>

      <div class="section-title" style={{ "margin-top": "0" }}>{t("Quick capture")}</div>
      <div class="grid gap-3 stagger" style={{ "grid-template-columns": "repeat(auto-fit, minmax(190px, 1fr))" }}>
        <Card icon="camera" title="Screenshot" desc="Capture an area, a window or the screen" id="screenshot" onClick={() => void run("screenshot")} />
        <Card icon="scanText" title="Text extractor" desc="Copy text from anywhere on screen" id="ocr" onClick={() => void run("ocr")} />
        <Card icon="pipette" title="Color picker" desc="Pick any pixel as HEX or RGB" id="color" onClick={() => void run("color")} />
        <Card icon="video" title="Screen recording" desc="Record the screen to MP4" id="record" disabled />
      </div>

      <div class="section-title">{t("Screenshot options")}</div>
      <div class="card">
        <div class="card-row">
          <div class="flex-1">{t("Capture mode")}</div>
          <Segmented value={settings().defaultMode}
            options={[
              { value: "rectangle", label: t("Rectangle"), icon: "rect" },
              { value: "window", label: t("Window"), icon: "window" },
              { value: "screen", label: t("Full screen"), icon: "screen" },
              { value: "freeform", label: t("Freeform"), icon: "lasso" },
            ]}
            onChange={(v) => void patch({ defaultMode: v as Settings["defaultMode"] })} />
        </div>
        <div class="card-row">
          <div class="flex-1">
            <div>{t("Instant capture")}</div>
            <div class="subtitle mt-0.5">{t("Releasing the mouse copies or saves right away, without the toolbar or markup.")}</div>
          </div>
          <Switch checked={!settings().quickMarkup} label={t("Instant capture")} onChange={(v) => void patch({ quickMarkup: !v })} />
        </div>
        <div class="card-row">
          <div class="flex-1">{t("Windows notification after capture")}</div>
          <Switch checked={settings().notifications} label={t("Windows notification after capture")} onChange={(v) => void patch({ notifications: v })} />
        </div>
        <div class="card-row">
          <div class="flex-1">{t("Delay")}</div>
          <Select value={settings().delay}
            options={[0, 3, 5, 10].map((s) => ({ value: s, label: s === 0 ? t("No delay") : `${s} ${t("seconds")}` }))}
            onChange={(v) => void patch({ delay: v })} />
        </div>
      </div>

      <div class="section-title">{t("Shortcuts")}</div>
      <div class="card">
        <For each={settings().shortcuts}>
          {(s) => (
            <div class="card-row" style={{ opacity: s.enabled && !settings().shortcutsPaused ? 1 : 0.5 }}>
              <div class="flex-1">{({ screenshot: "Screenshot", screenshot_prtsc: "Screenshot (PrtScn)", record: "Screen recording", ocr: "Text extractor", color: "Color picker", active_window: "Active window (Alt+PrtScn)" } as Record<string, string>)[s.id] ? t(({ screenshot: "Screenshot", screenshot_prtsc: "Screenshot (PrtScn)", record: "Screen recording", ocr: "Text extractor", color: "Color picker", active_window: "Active window (Alt+PrtScn)" } as Record<string, string>)[s.id]) : s.id}</div>
              <Kbd accel={s.accel} />
            </div>
          )}
        </For>
      </div>
    </>
  );
}
