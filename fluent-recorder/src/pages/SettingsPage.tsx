import { useEffect, useRef, useState } from "react";
import {
  ArrowMinimize20Regular,
  ArrowReset20Regular,
  Checkmark16Filled,
  Checkmark20Filled,
  Code20Regular,
  Color20Regular,
  Cursor20Regular,
  DarkTheme20Regular,
  DataBarVertical20Regular,
  EyeOff20Regular,
  Folder20Regular,
  FolderOpen20Regular,
  FullScreenMaximize20Regular,
  Globe20Regular,
  Info20Regular,
  Keyboard20Regular,
  PaintBrush20Regular,
  Rename20Regular,
  ResizeLarge20Regular,
  Square20Regular,
  TextFontSize20Regular,
  TopSpeed20Regular,
  VideoClip20Regular,
  Bot20Regular,
} from "@fluentui/react-icons";
import { api } from "../api";
import { getVersion } from "../tauri";
import { shortcutParts, type Key } from "../i18n";
import { useApp, type Backdrop } from "../store";
import { ACCENTS, onColor } from "../theme";
import { Card, Dropdown, Expander, Keys, Range, Section, Segmented, Toggle, cx } from "../ui";

const EFFECTS: { id: Backdrop; name: Key; desc: Key }[] = [
  { id: "mica", name: "mica", desc: "micaDesc" },
  { id: "mica-alt", name: "micaAlt", desc: "micaAltDesc" },
  { id: "acrylic", name: "acrylic", desc: "acrylicDesc" },
  { id: "smoke", name: "smoke", desc: "smokeDesc" },
];

const KEY_OK =
  /^(Key[A-Z]|Digit\d|F\d{1,2}|Space|Enter|Tab|Backspace|Arrow(Up|Down|Left|Right)|Home|End|PageUp|PageDown|Insert|Delete|Numpad\w+|Minus|Equal|Comma|Period|Slash|Backquote|Semicolon|Quote|Backslash|Bracket(Left|Right))$/;

/** Click, then press the new keys. */
function ShortcutPicker() {
  const { t, settings, update } = useApp();
  const [capturing, setCapturing] = useState(false);
  const [error, setError] = useState("");
  const ref = useRef<HTMLButtonElement>(null);

  const onKeyDown = async (e: React.KeyboardEvent) => {
    if (!capturing) return;
    e.preventDefault();
    e.stopPropagation();
    if (e.key === "Escape") return setCapturing(false);
    if (["Control", "Shift", "Alt", "Meta"].includes(e.key)) return;
    if (!KEY_OK.test(e.code)) return;
    const hasMod = e.ctrlKey || e.altKey || e.shiftKey || e.metaKey;
    if (!hasMod && !/^F\d{1,2}$/.test(e.code)) return setError(t("shortcutNeedMod"));
    const parts = [e.ctrlKey && "Control", e.altKey && "Alt", e.shiftKey && "Shift", e.metaKey && "Super", e.code].filter(Boolean);
    const next = parts.join("+");
    setCapturing(false);
    if (next === settings.shortcut) return setError("");
    try {
      await api.setShortcut(next, settings.shortcut);
      update({ shortcut: next });
      setError("");
    } catch {
      setError(t("shortcutBusy"));
    }
  };

  return (
    <>
      {error && <span className="err-text">{error}</span>}
      <button
        ref={ref}
        className={cx("btn shortcut-btn", capturing && "capturing")}
        onClick={() => {
          setError("");
          setCapturing(true);
        }}
        onKeyDown={onKeyDown}
        onBlur={() => setCapturing(false)}
      >
        {capturing ? t("shortcutPress") : <Keys parts={shortcutParts(settings.shortcut)} />}
      </button>
    </>
  );
}

export default function SettingsPage() {
  const { t, settings, update, reset, dark, accent, backdropOk } = useApp();
  const [version, setVersion] = useState("");
  const [resetDone, setResetDone] = useState(false);
  const [defaultDir, setDefaultDir] = useState("");

  useEffect(() => {
    getVersion().then(setVersion).catch(() => undefined);
    api.defaultOutputDir().then(setDefaultDir).catch(() => undefined);
  }, []);

  const folder = settings.outputDir || defaultDir;
  const accentName = ACCENTS.find((c) => c.hex.toLowerCase() === settings.accent.toLowerCase())?.name;

  return (
    <div className="page">
      <div className="page-inner">
        <h1 className="page-title">{t("navSettings")}</h1>

        {/* ---------- Appearance ---------- */}
        <Section title={t("appearance")}>
          <Card title={t("theme")} icon={<DarkTheme20Regular />}>
            <Segmented
              value={settings.theme}
              onChange={(theme) => update({ theme })}
              options={[
                { value: "system", label: t("themeSystem") },
                { value: "light", label: t("themeLight") },
                { value: "dark", label: t("themeDark") },
              ]}
            />
          </Card>

          <Expander
            title={t("accent")}
            icon={<Color20Regular />}
            summary={
              <>
                <span className="muted text-sm">{settings.accentAuto ? t("accentAuto") : accentName}</span>
                <span className="auto-dot" style={{ background: accent }} />
              </>
            }
          >
            <div className="flex items-center gap-3">
              <Toggle label={t("accentAuto")} checked={settings.accentAuto} onChange={(accentAuto) => update({ accentAuto })} />
              <div className="flex flex-col">
                <span>{t("accentAuto")}</span>
                <span className="card-hint">{t("accentAutoHint")}</span>
              </div>
            </div>
            <div className={cx("swatches", settings.accentAuto && "dim")}>
              {ACCENTS.map((c) => {
                const on = !settings.accentAuto && settings.accent.toLowerCase() === c.hex.toLowerCase();
                return (
                  <button
                    key={c.id}
                    className={cx("swatch", on && "on")}
                    style={{ background: c.hex, color: onColor(c.hex) }}
                    title={c.name}
                    aria-label={c.name}
                    aria-pressed={on}
                    onClick={() => update({ accent: c.hex })}
                  >
                    {on && <Checkmark16Filled />}
                  </button>
                );
              })}
            </div>
          </Expander>

          <Card title={t("textSize")} icon={<TextFontSize20Regular />}>
            <Segmented
              value={settings.textSize}
              onChange={(textSize) => update({ textSize })}
              options={[
                { value: "small", label: t("sizeSmall") },
                { value: "medium", label: t("sizeMedium") },
                { value: "large", label: t("sizeLarge") },
              ]}
            />
          </Card>

          <Expander
            defaultOpen
            title={t("background")}
            hint={backdropOk ? t("backgroundHint") : t("noBackdrop")}
            icon={<PaintBrush20Regular />}
            summary={<span className="muted text-sm">{t(EFFECTS.find((e) => e.id === settings.backdrop)!.name)}</span>}
          >
            <div className="effects" role="radiogroup">
              {EFFECTS.map((e) => {
                const on = settings.backdrop === e.id;
                return (
                  <button key={e.id} role="radio" aria-checked={on} className={cx("effect", on && "on")} onClick={() => update({ backdrop: e.id })}>
                    <div className={cx("fx", dark ? "dark" : "light")}>
                      <div className={cx("fx-win", `fx-${e.id}`)}>
                        <i />
                        <i />
                        <i />
                      </div>
                    </div>
                    <div className="effect-name">
                      {t(e.name)}
                      {on && <Checkmark20Filled />}
                    </div>
                    <div className="effect-desc">{t(e.desc)}</div>
                  </button>
                );
              })}
            </div>
          </Expander>
        </Section>

        {/* ---------- General ---------- */}
        <Section title={t("general")}>
          <Card title={t("language")} icon={<Globe20Regular />}>
            <Dropdown
              label={t("language")}
              value={settings.language}
              onChange={(language) => update({ language: language as typeof settings.language })}
              options={[
                { value: "system", label: t("langSystem") },
                { value: "en", label: t("langEn") },
                { value: "vi", label: t("langVi") },
              ]}
            />
          </Card>
        </Section>

        {/* ---------- Recording ---------- */}
        <Section title={t("recordingSection")}>
          <Card title={t("frameRate")} icon={<TopSpeed20Regular />}>
            <Segmented
              value={settings.fps}
              onChange={(fps) => update({ fps })}
              options={[
                { value: 30, label: "30 fps" },
                { value: 60, label: "60 fps" },
              ]}
            />
          </Card>
          <Card title={t("codec")} icon={<VideoClip20Regular />}>
            <Segmented
              value={settings.codec}
              onChange={(codec) => update({ codec })}
              options={[
                { value: "h264", label: "MP4 · H.264" },
                { value: "h265", label: "MP4 · H.265" },
              ]}
            />
          </Card>
          <Card title={t("bitrate")} hint={t("bitrateHint")} icon={<DataBarVertical20Regular />}>
            <Range label={t("bitrate")} min={2} max={50} step={1} value={settings.bitrateMbps} onChange={(bitrateMbps) => update({ bitrateMbps })} format={(v) => `${v} Mbps`} />
          </Card>
          <Card title={t("showCursor")} icon={<Cursor20Regular />}>
            <Toggle label={t("showCursor")} checked={settings.cursor} onChange={(cursor) => update({ cursor })} />
          </Card>
          <Card title={t("showBorder")} hint={t("showBorderHint")} icon={<Square20Regular />}>
            <Toggle label={t("showBorder")} checked={settings.border} onChange={(border) => update({ border })} />
          </Card>
          <Card title={t("hideApp")} hint={t("hideAppHint")} icon={<EyeOff20Regular />}>
            <Toggle label={t("hideApp")} checked={settings.hideFromRecording} onChange={(hideFromRecording) => update({ hideFromRecording })} />
          </Card>
          <Card title={t("minimizeOnStart")} hint={t("minimizeHint")} icon={<ArrowMinimize20Regular />}>
            <Toggle label={t("minimizeOnStart")} checked={settings.minimizeOnStart} onChange={(minimizeOnStart) => update({ minimizeOnStart })} />
          </Card>
        </Section>

        {/* ---------- Files ---------- */}
        <Section title={t("files")}>
          <Card title={t("output")} hint={<span className="path" title={folder}>{folder}</span>} icon={<Folder20Regular />}>
            <button
              className="btn"
              onClick={async () => {
                const dir = await api.pickFolder(folder);
                if (dir) update({ outputDir: dir });
              }}
            >
              {t("browse")}
            </button>
            <button className="btn btn-subtle btn-icon" title={t("openFolder")} aria-label={t("openFolder")} onClick={() => api.openFolder(settings.outputDir)}>
              <FolderOpen20Regular />
            </button>
          </Card>
          <Card title={t("filePrefix")} hint={t("filePrefixHint")} icon={<Rename20Regular />}>
            <input
              className="input"
              maxLength={60}
              value={settings.filePrefix}
              placeholder="Fluent Recorder"
              aria-label={t("filePrefix")}
              onChange={(e) => update({ filePrefix: e.target.value })}
            />
          </Card>
          <Card title={t("shortcut")} hint={t("shortcutHint")} icon={<Keyboard20Regular />}>
            <ShortcutPicker />
          </Card>
        </Section>

        {/* ---------- Window ---------- */}
        <Section title={t("windowSection")}>
          <Card title={t("rememberSize")} hint={t("rememberSizeHint")} icon={<ResizeLarge20Regular />} disabled={settings.startMaximized}>
            <Toggle label={t("rememberSize")} checked={settings.rememberSize} onChange={(rememberSize) => update({ rememberSize })} />
          </Card>
          <Card title={t("startMaximized")} hint={t("startMaximizedHint")} icon={<FullScreenMaximize20Regular />}>
            <Toggle label={t("startMaximized")} checked={settings.startMaximized} onChange={(startMaximized) => update({ startMaximized })} />
          </Card>
        </Section>

        {/* ---------- About ---------- */}
        <Section title={t("about")}>
          <Card
            title={t("appName")}
            hint={`${t("version")} ${version}`}
            icon={<img className="about-logo" src="/icon.svg" alt="" />}
          />
          <Card title={t("author")} hint="minhtrong67" icon={<Info20Regular />}>
            <button className="btn" onClick={() => api.openUrl("https://github.com/minhtrong67")}>
              <Code20Regular />
              {t("github")}
            </button>
          </Card>
          <Card title={t("aiSupport")} icon={<Bot20Regular />}>
            <span className="muted">Claude Sonnet 5.5</span>
          </Card>
          <Card title={t("openSettingsFolder")} icon={<FolderOpen20Regular />}>
            <button className="btn" onClick={() => api.openSettingsFolder()}>
              {t("openFolder")}
            </button>
          </Card>
          <Card title={t("reset")} icon={<ArrowReset20Regular />}>
            <button
              className="btn"
              onClick={() => {
                reset();
                setResetDone(true);
                window.setTimeout(() => setResetDone(false), 2500);
              }}
            >
              {resetDone ? t("resetDone") : t("reset")}
            </button>
          </Card>
        </Section>
      </div>
    </div>
  );
}
