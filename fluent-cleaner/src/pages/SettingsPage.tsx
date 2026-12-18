import { useEffect, useState, type ReactNode } from "react";
import { api, errText } from "../lib/api";
import { useApp } from "../lib/app";
import { useSettings, type Settings } from "../lib/settings";
import { PageHead, Seg, useConfirm } from "../components/ui";

const ACCENTS = [
  "#ffb900", "#ff8c00", "#f7630c", "#ca5010", "#da3b01", "#ef6950", "#d13438", "#ff4343",
  "#e74856", "#e81123", "#ea005e", "#c30052", "#e3008c", "#bf0077", "#c239b3", "#9a0089",
  "#0078d4", "#0063b1", "#8e8cd8", "#6b69d6", "#8764b8", "#744da9", "#b146c2", "#881798",
  "#0099bc", "#2d7d9a", "#00b7c3", "#038387", "#00b294", "#018574", "#00cc6a", "#10893e",
  "#7a7574", "#5d5a58", "#68768a", "#515c6b", "#567c73", "#486860", "#498205", "#107c10",
];

function Row({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
  return (
    <div className="row" style={{ padding: "12px 16px", borderBottom: "1px solid var(--stroke)", minHeight: 56 }}>
      <div className="grow">
        <div>{title}</div>
        {sub && <div className="faint">{sub}</div>}
      </div>
      {children}
    </div>
  );
}

export default function SettingsPage() {
  const { settings, set } = useSettings();
  const { toast } = useApp();
  const [dir, setDir] = useState("");
  const [ask, dialog] = useConfirm();

  useEffect(() => {
    api.dataDir().then(setDir).catch(() => {});
  }, []);

  const clear = async () => {
    const ok = await ask({
      title: "Clear all saved data?",
      confirm: "Clear",
      danger: true,
      body: <p>Removes scan history, the cleanup journal and the change history. Search indexes and your files are kept.</p>,
    });
    if (!ok) return;
    try {
      await api.clearAll();
      toast("ok", "Saved data cleared");
    } catch (e) {
      toast("error", errText(e));
    }
  };

  const seg = <K extends keyof Settings>(key: K, options: { value: Settings[K] & string; label: string }[]) => (
    <Seg value={settings[key] as string} options={options as { value: string; label: string }[]} onChange={(v) => set({ [key]: v } as Partial<Settings>)} />
  );

  return (
    <div className="page">
      <PageHead title="Settings" />

      <section className="stack" style={{ gap: 8 }}>
        <h2>Appearance</h2>
        <div className="card">
          <Row title="Theme">
            {seg("theme", [
              { value: "system", label: "System" },
              { value: "light", label: "Light" },
              { value: "dark", label: "Dark" },
            ])}
          </Row>
          <Row title="Text size">
            {seg("textSize", [
              { value: "small", label: "Small" },
              { value: "medium", label: "Medium" },
              { value: "large", label: "Large" },
            ])}
          </Row>
          <div style={{ padding: "12px 16px" }} className="stack">
            <div className="row">
              <div className="grow">Accent colour</div>
              <Seg
                value={settings.accent === "auto" ? "auto" : "custom"}
                options={[
                  { value: "auto", label: "Windows accent" },
                  { value: "custom", label: "Custom" },
                ]}
                onChange={(v) => set({ accent: v === "auto" ? "auto" : settings.accent === "auto" ? ACCENTS[16] : settings.accent })}
              />
            </div>
            {settings.accent !== "auto" && (
              <div className="row-wrap" style={{ gap: 6 }}>
                {ACCENTS.map((c) => (
                  <button key={c} className={`swatch ${settings.accent === c ? "on" : ""}`} style={{ background: c }} title={c} onClick={() => set({ accent: c })} />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="stack" style={{ gap: 8 }}>
        <h2>Cleanup</h2>
        <div className="card">
          <Row title="When removing files" sub="The Recycle Bin lets you undo. Permanent deletion cannot be undone.">
            {seg("deleteMode", [
              { value: "trash", label: "Recycle Bin" },
              { value: "permanent", label: "Delete permanently" },
            ])}
          </Row>
          <Row title="Old downloads" sub="Installers and archives older than this are suggested for cleanup.">
            <div className="row">
              <input
                className="input"
                type="number"
                min={7}
                max={3650}
                style={{ width: 80 }}
                value={settings.downloadDays}
                onChange={(e) => set({ downloadDays: Math.max(7, Math.min(3650, +e.target.value || 90)) })}
              />
              <span className="muted">days</span>
            </div>
          </Row>
        </div>
      </section>

      <section className="stack" style={{ gap: 8 }}>
        <h2>Data and privacy</h2>
        <div className="card">
          <Row title="Everything stays on this PC" sub="No telemetry, no accounts, no uploads. The app works offline.">
            <span />
          </Row>
          <Row title="Storage location" sub={dir}>
            <button className="btn" disabled={!dir} onClick={() => api.openPath(dir).catch((e) => toast("error", errText(e)))}>
              Open folder
            </button>
          </Row>
          <Row title="Clear saved data" sub="Scan history, cleanup journal and change history.">
            <button className="btn" onClick={clear}>
              Clear
            </button>
          </Row>
        </div>
      </section>

      <section className="stack" style={{ gap: 8 }}>
        <h2>Shortcuts</h2>
        <div className="card card-pad sel" style={{ columnGap: 24, display: "grid", gridTemplateColumns: "auto 1fr", rowGap: 6 }}>
          <kbd>Ctrl + 1 … 7</kbd>
          <span className="muted">Switch pages</span>
          <kbd>Ctrl + F</kbd>
          <span className="muted">File search</span>
          <kbd>Ctrl + ,</kbd>
          <span className="muted">Settings</span>
        </div>
      </section>

      <section className="stack" style={{ gap: 8 }}>
        <h2>About</h2>
        <div className="card card-pad">
          <b>Fluent Cleaner</b> <span className="muted">0.1.0 · Windows 10 and 11 · Tauri, React, Rust</span>
        </div>
      </section>
      {dialog}
    </div>
  );
}
