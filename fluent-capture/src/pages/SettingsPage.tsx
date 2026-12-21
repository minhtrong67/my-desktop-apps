import { For, Show, createSignal, onSettled } from "solid-js";
import { open } from "@tauri-apps/plugin-dialog";
import { Icon } from "../lib/icons";
import { t } from "../lib/i18n";
import { api, errMsg, type OcrLanguage, type Settings, type ShortcutCfg } from "../lib/ipc";
import { patch, settings, toast } from "../lib/app";
import { ConfirmDialog, Row, Segmented, Select, Switch, fmtSize } from "../components/ui";

const NAMES: Record<string, string> = {
  screenshot: "Screenshot", screenshot_prtsc: "Screenshot (PrtScn)", record: "Screen recording", ocr: "Text extractor",
  color: "Color picker", active_window: "Active window (Alt+PrtScn)",
};
const KEYS = [
  "PrintScreen", ...Array.from("ABCDEFGHIJKLMNOPQRSTUVWXYZ"), ...Array.from("0123456789"),
  ...Array.from({ length: 12 }, (_, i) => `F${i + 1}`), "Space", "Insert", "Delete", "Home", "End", "PageUp", "PageDown", "Pause",
];
const MODS = ["Win", "Ctrl", "Alt", "Shift"];

function parts(accel: string) {
  const p = accel.split("+");
  return { mods: p.filter((x) => MODS.includes(x)), key: p.find((x) => !MODS.includes(x)) ?? "PrintScreen" };
}
const build = (mods: string[], key: string) => [...MODS.filter((m) => mods.includes(m)), key].join("+");

function ShortcutRow(props: { s: ShortcutCfg }) {
  const set = (p: Partial<ShortcutCfg>) =>
    void patch({ shortcuts: settings().shortcuts.map((x) => (x.id === props.s.id ? { ...x, ...p } : x)) });
  return (
    <div class="card-row flex-wrap">
      <div class="flex-1 min-w-[160px]">{NAMES[props.s.id] ? t(NAMES[props.s.id]) : props.s.id}</div>
      <div class="seg">
        <For each={MODS}>
          {(m) => (
            <button class={{ on: parts(props.s.accel).mods.includes(m) }}
              onClick={() => {
                const { mods, key } = parts(props.s.accel);
                set({ accel: build(mods.includes(m) ? mods.filter((x) => x !== m) : [...mods, m], key) });
              }}>{m}</button>
          )}
        </For>
      </div>
      <Select value={parts(props.s.accel).key} options={KEYS.map((k) => ({ value: k, label: k === "PrintScreen" ? "PrtScn" : k }))}
        onChange={(k) => set({ accel: build(parts(props.s.accel).mods, k) })} />
      <Switch checked={props.s.enabled} label={t("Enabled")} onChange={(v) => set({ enabled: v })} />
    </div>
  );
}

export default function SettingsPage() {
  const [langs, setLangs] = createSignal<OcrLanguage[]>([]);
  const [cache, setCache] = createSignal({ files: 0, bytes: 0 });
  const [confirmClear, setConfirmClear] = createSignal(false);
  onSettled(() => {
    void api.ocrLanguages().then(setLangs).catch(() => setLangs([]));
    void api.cacheInfo().then(setCache);
  });
  const set = <K extends keyof Settings>(k: K) => (v: Settings[K]) => void patch({ [k]: v } as Partial<Settings>);
  const pickDir = async (k: "saveDir" | "recordingDir") => {
    const d = await open({ directory: true, defaultPath: settings()[k] });
    if (typeof d === "string") void patch({ [k]: d });
  };

  return (
    <>
      <h1 class="title m-0 mb-2">{t("Settings")}</h1>

      <div class="section-title">{t("General")}</div>
      <div class="card">
        <Row title={t("Theme")} icon="sun">
          <Segmented value={settings().theme} onChange={set("theme")}
            options={[{ value: "system", label: t("System"), icon: "laptop" }, { value: "light", label: t("Light"), icon: "sun" }, { value: "dark", label: t("Dark"), icon: "moon" }]} />
        </Row>
        <Row title={t("Language")}>
          <Select value={settings().language} onChange={set("language")}
            options={[{ value: "system", label: t("System") }, { value: "en", label: "English" }, { value: "vi", label: "Tiếng Việt" }]} />
        </Row>
        <Row title={t("Start with Windows")}><Switch checked={settings().startWithWindows} onChange={set("startWithWindows")} /></Row>
        <Row title={t("Show tray icon")}><Switch checked={settings().showTray} onChange={set("showTray")} /></Row>
        <Row title={t("Save resources in the tray")} desc={t("Trims memory and uses efficiency mode while only the tray icon is active. The first capture after a long idle can take a moment longer.")}><Switch checked={settings().idleSaver} onChange={set("idleSaver")} /></Row>
        <Row title={t("Close to tray")}><Switch checked={settings().closeToTray} disabled={!settings().showTray} onChange={set("closeToTray")} /></Row>
      </div>

      <div class="section-title">{t("Shortcuts")}</div>
      <div class="card">
        <Row title={t("Pause all shortcuts")}>
          <Switch checked={settings().shortcutsPaused} onChange={(v) => void api.setShortcutsPaused(v).catch((e) => toast(errMsg(e), "error"))} />
        </Row>
        <For each={settings().shortcuts}>{(s) => <ShortcutRow s={s} />}</For>
        <div class="card-row">
          <div class="flex-1 subtitle">Win+L and Ctrl+Alt+Del cannot be intercepted by any app. Shortcuts do not fire while an elevated (admin) window has focus.</div>
          <button class="btn" onClick={() => void api.resetSettings().then(() => toast(t("Restore defaults"))).catch((e) => toast(errMsg(e), "error"))}>{t("Restore defaults")}</button>
        </div>
      </div>

      <div class="section-title">{t("Screenshot")}</div>
      <div class="card">
        <Row title={t("Default capture mode")}>
          <Select value={settings().defaultMode} onChange={set("defaultMode")}
            options={[{ value: "rectangle", label: t("Rectangle") }, { value: "window", label: t("Window") }, { value: "screen", label: t("Full screen") }, { value: "freeform", label: t("Freeform") }]} />
        </Row>
        <Row title={t("Quick Markup")} desc="Annotate right after selecting. Turn off for instant capture: releasing the mouse completes the capture."><Switch checked={settings().quickMarkup} onChange={set("quickMarkup")} /></Row>
        <Row title={t("Automatically copy")}><Switch checked={settings().autoCopy} onChange={set("autoCopy")} /></Row>
        <Row title={t("Automatically save")}><Switch checked={settings().autoSave} onChange={set("autoSave")} /></Row>
        <Row title={t("Save folder")} desc={settings().saveDir}>
          <button class="btn" onClick={() => void pickDir("saveDir")}>{t("Change…")}</button>
          <button class="icon-btn" title={t("Open folder")} onClick={() => void api.openFolder(settings().saveDir)}><Icon n="folder" size={16} /></button>
        </Row>
        <Row title={t("Image format")}>
          <Segmented value={settings().format} onChange={set("format")} options={[{ value: "png", label: "PNG" }, { value: "jpeg", label: "JPEG" }]} />
        </Row>
        <Show when={settings().format === "jpeg"}>
          <Row title={t("JPEG quality")}>
            <input type="range" min="40" max="100" value={settings().jpegQuality}
              onChange={(e) => void patch({ jpegQuality: Number(e.currentTarget.value) })} />
            <span class="w-8 text-right">{settings().jpegQuality}</span>
          </Row>
        </Show>
        <Row title={t("Capture delay")}>
          <Select value={settings().delay} onChange={set("delay")}
            options={[0, 3, 5, 10].map((s) => ({ value: s, label: s === 0 ? t("No delay") : `${s} ${t("seconds")}` }))} />
        </Row>
        <Row title={t("Magnetic border snapping")}><Switch checked={settings().magnetic} onChange={set("magnetic")} /></Row>
        <Row title={t("Windows notification after capture")} desc={t("Show a Windows notification when a capture is copied or saved.")}><Switch checked={settings().notifications} onChange={set("notifications")} /></Row>
      </div>

      <div class="section-title">{t("Screen recording")}</div>
      <div class="card">
        <Row title={t("Recording folder")} desc={settings().recordingDir}>
          <button class="btn" onClick={() => void pickDir("recordingDir")}>{t("Change…")}</button>
        </Row>
        <div class="card-row subtitle">{t("Screen recording is planned for the next release. This build focuses on a fast, reliable screenshot experience.")}</div>
      </div>

      <div class="section-title">{t("Text recognition (OCR)")}</div>
      <div class="card">
        <Row title={t("Recognition language")} desc={langs().length ? undefined : "No Windows OCR language pack found. Add one in Settings > Time & language."}>
          <Select value={settings().ocrLanguage} onChange={set("ocrLanguage")}
            options={[{ value: "auto", label: t("Automatic (user languages)") }, ...langs().map((l) => ({ value: l.tag, label: l.name }))]} />
        </Row>
        <Row title={t("Copy text automatically")}><Switch checked={settings().ocrAutoCopy} onChange={set("ocrAutoCopy")} /></Row>
        <Row title={t("Keep line breaks")}><Switch checked={settings().ocrKeepBreaks} onChange={set("ocrKeepBreaks")} /></Row>
        <Row title={t("Detect emails and phone numbers")}><Switch checked={settings().ocrDetectSensitive} onChange={set("ocrDetectSensitive")} /></Row>
      </div>

      <div class="section-title">{t("Privacy")}</div>
      <div class="card">
        <div class="card-row"><Icon n="shield" size={20} class="text-[var(--ok)]" /><div class="flex-1">{t("Everything is processed locally. There is no telemetry, no cloud upload, no account and no update check.")}</div></div>
        <Row title={t("Thumbnail cache")} desc={`${cache().files} files · ${fmtSize(cache().bytes)}`}>
          <button class="btn" onClick={() => void api.clearCache().then(() => api.cacheInfo().then(setCache))}>{t("Clear cache")}</button>
        </Row>
        <Row title={t("Clear capture history")} desc={t("Moves captures created by this app to the Recycle Bin.")}>
          <button class="btn" onClick={() => setConfirmClear(true)}>{t("Clear capture history")}</button>
        </Row>
      </div>

      <div class="section-title">{t("About")}</div>
      <div class="card">
        <div class="card-row" style={{ "padding-top": "20px", "padding-bottom": "20px", gap: "18px" }}>
          <img src="/logo.png" alt="" width="64" height="64" draggable={false} />
          <div class="flex-1 min-w-[200px]">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="text-[20px] font-semibold" style={{ "font-family": "var(--font-display)" }}>Fluent Capture</span>
              <span class="badge">{t("Version")} 0.1.0</span>
            </div>
            <div class="subtitle mt-1">{t("A fast, private screenshot tool for Windows 11. Everything runs on your PC: no accounts, no telemetry, no cloud.")}</div>
          </div>
        </div>
        <Row title={t("Author")}><span>minhtrong67</span></Row>
        <Row title={t("AI support")}><span>Claude Sonnet 5.5 · Anthropic</span></Row>
        <Row title={t("License")} desc={t("Free and open source")}><span>MIT</span></Row>
      </div>

      <Show when={confirmClear()}>
        <ConfirmDialog title={t("Clear capture history")} body={t("Moves captures created by this app to the Recycle Bin.")} confirm={t("Delete")}
          onCancel={() => setConfirmClear(false)}
          onConfirm={() => { setConfirmClear(false); void api.clearHistory().then((n) => toast(`${n}`)).catch((e) => toast(errMsg(e), "error")); }} />
      </Show>
    </>
  );
}
