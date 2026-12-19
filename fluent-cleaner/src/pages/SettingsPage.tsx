import { useEffect, useState } from "react";
import { api, errText } from "../lib/api";
import { useApp } from "../lib/app";
import { useSettings, useT, type Settings } from "../lib/settings";
import { Badge, NumberBox, PageHead, Section, Select, SettingRow, Seg, Switch, useConfirm } from "../components/ui";
import { Check } from "../components/icons";

const ACCENTS = [
  "#ffb900", "#ff8c00", "#f7630c", "#ca5010", "#da3b01", "#ef6950", "#d13438", "#ff4343",
  "#e74856", "#e81123", "#ea005e", "#c30052", "#e3008c", "#bf0077", "#c239b3", "#9a0089",
  "#0078d4", "#0063b1", "#8e8cd8", "#6b69d6", "#8764b8", "#744da9", "#b146c2", "#881798",
  "#0099bc", "#2d7d9a", "#00b7c3", "#038387", "#00b294", "#018574", "#00cc6a", "#10893e",
  "#7a7574", "#5d5a58", "#68768a", "#515c6b", "#567c73", "#486860", "#498205", "#107c10",
  "#767676", "#4c4a48", "#69797e", "#4a5459", "#647c64", "#525e54", "#847545", "#7e735f",
];

export default function SettingsPage() {
  const t = useT();
  const { settings, set } = useSettings();
  const { toast } = useApp();
  const [dir, setDir] = useState("");
  const [ask, dialog] = useConfirm();

  useEffect(() => {
    api.dataDir().then(setDir).catch(() => {});
  }, []);

  const clear = async () => {
    const ok = await ask({
      title: t("Clear saved data?"),
      confirm: t("Clear"),
      danger: true,
      body: <p className="muted">{t("Clears history, journal and changes. Files are kept.")}</p>,
    });
    if (!ok) return;
    try {
      await api.clearAll();
      toast("ok", t("Saved data cleared"));
    } catch (e) {
      toast("error", errText(e));
    }
  };

  const seg = <K extends keyof Settings>(key: K, options: { value: string; label: string }[]) => (
    <Seg value={settings[key] as string} options={options} onChange={(v) => set({ [key]: v } as unknown as Partial<Settings>)} />
  );

  return (
    <div className="scroll">
      <div className="wrap">
        <PageHead title={t("Settings")} />

        <Section title={t("Appearance")}>
          <div className="card">
            <SettingRow title={t("Theme")}>
              {seg("theme", [
                { value: "system", label: t("System") },
                { value: "light", label: t("Light") },
                { value: "dark", label: t("Dark") },
              ])}
            </SettingRow>
            <SettingRow title={t("Language")}>
              <Select
                width={160}
                value={settings.language}
                options={[
                  { value: "system", label: t("System") },
                  { value: "en", label: "English" },
                  { value: "vi", label: "Tiếng Việt" },
                ]}
                onChange={(v) => set({ language: v })}
              />
            </SettingRow>
            <SettingRow title={t("Text size")}>
              {seg("textSize", [
                { value: "small", label: t("Small") },
                { value: "medium", label: t("Medium") },
                { value: "large", label: t("Large") },
              ])}
            </SettingRow>
            <SettingRow title={t("Accent colour")} desc={settings.accent === "auto" ? t("Follows Windows") : settings.accent.toUpperCase()}>
              <Seg
                value={settings.accent === "auto" ? "auto" : "custom"}
                options={[
                  { value: "auto", label: t("Automatic") },
                  { value: "custom", label: t("Custom") },
                ]}
                onChange={(v) => set({ accent: v === "auto" ? "auto" : ACCENTS[16] })}
              />
            </SettingRow>
            {settings.accent !== "auto" && (
              <div className="pad fade-in">
                <div className="swatches">
                  {ACCENTS.map((c) => (
                    <button key={c} className={`swatch ${settings.accent === c ? "on" : ""}`} style={{ background: c }} title={c} onClick={() => set({ accent: c })}>
                      {settings.accent === c && <Check />}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </Section>

        <Section title={t("Window")}>
          <div className="card">
            <SettingRow title={t("Remember window size")}>
              <Switch on={settings.rememberSize} onChange={(v) => set({ rememberSize: v })} />
            </SettingRow>
            <SettingRow title={t("Always open maximized")}>
              <Switch on={settings.startMaximized} onChange={(v) => set({ startMaximized: v })} />
            </SettingRow>
          </div>
        </Section>

        <Section title={t("Cleanup")}>
          <div className="card">
            <SettingRow title={t("When removing files")} desc={t("Recycle Bin can be undone.")}>
              {seg("deleteMode", [
                { value: "trash", label: t("Recycle Bin") },
                { value: "permanent", label: t("Permanently") },
              ])}
            </SettingRow>
            <SettingRow title={t("Old downloads")} desc={t("Suggest installers and archives older than this.")}>
              <NumberBox value={settings.downloadDays} min={7} max={3650} step={7} width={52} onChange={(v) => set({ downloadDays: Math.round(v) })} />
              <span className="muted">{t("days")}</span>
            </SettingRow>
          </div>
        </Section>

        <Section title={t("Data")}>
          <div className="card">
            <SettingRow title={t("Stays on this PC")} desc={t("No telemetry, no accounts, works offline.")} />
            <SettingRow title={t("Storage folder")} desc={dir}>
              <button className="btn" disabled={!dir} onClick={() => api.openPath(dir).catch((e) => toast("error", errText(e)))}>
                {t("Open")}
              </button>
            </SettingRow>
            <SettingRow title={t("Clear saved data")} desc={t("History, journal and changes.")}>
              <button className="btn" onClick={clear}>
                {t("Clear")}
              </button>
            </SettingRow>
          </div>
        </Section>

        <Section title={t("Shortcuts")}>
          <div className="card pad sel" style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: "8px 24px" }}>
            <kbd>Ctrl + 1 … 7</kbd>
            <span className="muted">{t("Switch pages")}</span>
            <kbd>Ctrl + F</kbd>
            <span className="muted">{t("File search")}</span>
            <kbd>Ctrl + ,</kbd>
            <span className="muted">{t("Settings")}</span>
          </div>
        </Section>

        <Section title={t("About")}>
          <div className="card">
            <div className="about">
              <img src="/icon.svg" alt="" />
              <div className="grow">
                <h3>Fluent Cleaner</h3>
                <div className="muted">{t("See what uses your disk, then clean it up. Fast, private, offline.")}</div>
              </div>
              <Badge>v0.1.0</Badge>
            </div>
            <SettingRow title={t("Author")}>
              <b>minhtrong67</b>
            </SettingRow>
            <SettingRow title={t("AI support")}>
              <b>Claude Sonnet 5.5</b>
            </SettingRow>
            <SettingRow title={t("Built with")}>
              <span className="muted">Tauri · React · Rust</span>
            </SettingRow>
          </div>
        </Section>
      </div>
      {dialog}
    </div>
  );
}
