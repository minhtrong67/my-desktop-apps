import {
  Bell, Check, Database, Download, FolderOpen, Palette, Power, RefreshCw, RotateCcw, SlidersHorizontal, Timer, Upload, Waypoints,
} from "@lucide/solid";
import { open as openDialog, save as saveDialog } from "@tauri-apps/plugin-dialog";
import { createSignal, For, onSettled, Show } from "solid-js";
import { About } from "../components/common/About";
import { Button } from "../components/common/Button";
import { ConfirmDialog } from "../components/common/ConfirmDialog";
import { Segmented } from "../components/common/Segmented";
import { Select } from "../components/common/Select";
import { SettingRow, SettingsSection } from "../components/common/SettingRow";
import { Switch } from "../components/common/Switch";
import { errorMessage } from "../services/ipc";
import { events } from "../services/events";
import { routingService } from "../services/routingService";
import { settingsService } from "../services/settingsService";
import { updaterService } from "../services/updaterService";
import { ACCENTS } from "../stores/defaults";
import { useApp } from "../stores/context";
import type { UpdateInfo } from "../types";

export function Settings() {
  const app = useApp();
  const s = app.settings;
  const [confirm, setConfirm] = createSignal<null | "reset" | "devices" | "routes">(null);
  const [update, setUpdate] = createSignal<UpdateInfo | null>(null);
  const [checking, setChecking] = createSignal(false);
  const [installing, setInstalling] = createSignal(false);
  const [progress, setProgress] = createSignal<number | null>(null);
  const [repoDraft, setRepoDraft] = createSignal("");

  onSettled(() => {
    setRepoDraft(app.settings.updateRepo);
    return events.updateProgress((p) => setProgress(p.done ? 100 : p.total ? Math.round((p.downloaded / p.total) * 100) : null));
  });

  async function check() {
    setChecking(true);
    try {
      setUpdate(await updaterService.check());
    } catch (e) {
      app.toast("error", "Update check failed", errorMessage(e));
    } finally {
      setChecking(false);
    }
  }
  async function install() {
    setInstalling(true);
    try {
      await updaterService.install();
    } catch (e) {
      app.toast("error", "Update failed", errorMessage(e));
      setInstalling(false);
    }
  }
  async function exportSettings() {
    const path = await saveDialog({ defaultPath: "fluent-sound-settings.json", filters: [{ name: "JSON", extensions: ["json"] }] });
    if (!path) return;
    try { await settingsService.exportTo(path); app.toast("success", "Settings exported"); }
    catch (e) { app.toast("error", "Export failed", errorMessage(e)); }
  }
  async function importSettings() {
    const path = await openDialog({ multiple: false, filters: [{ name: "JSON", extensions: ["json"] }] });
    if (typeof path !== "string") return;
    try {
      await settingsService.importFrom(path);
      location.reload();
    } catch (e) { app.toast("error", "Import failed", errorMessage(e)); }
  }
  async function runConfirmed() {
    const what = confirm();
    setConfirm(null);
    try {
      if (what === "reset") { await settingsService.reset(); location.reload(); }
      if (what === "devices") { await settingsService.clearDevicePrefs(); app.setPrefs((p) => { p.knownDevices = []; p.routes = []; p.volumes = {}; }); app.toast("success", "Saved devices cleared"); }
      if (what === "routes") { await routingService.clearSaved(); app.setPrefs((p) => { p.routes = []; }); app.toast("success", "Saved routes cleared"); }
    } catch (e) { app.toast("error", "Action failed", errorMessage(e)); }
  }

  const num = (v: string, min: number, max: number, fallback: number) => { const n = parseInt(v, 10); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback; };

  return (
    <div class="mx-auto max-w-[860px] pb-8">
      <SettingsSection title="Appearance">
        <SettingRow title="Theme" icon={<Palette size={18} />} >
          <Segmented label="Theme" value={s.theme} onChange={(v) => app.updateSettings({ theme: v })}
            options={[{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }, { value: "system", label: "System" }]} />
        </SettingRow>
        <SettingRow title="Accent color">
          <div class="flex items-center gap-1.5" role="group" aria-label="Accent color">
            <button class="btn btn-sm" aria-pressed={s.accent === "system" ? "true" : "false"} onClick={() => app.updateSettings({ accent: "system" })}>Windows</button>
            <For each={ACCENTS}>
              {(a) => (
                <button class="tip grid h-6 w-6 place-items-center rounded-full border border-stroke-strong" data-tip={a.name} aria-label={a.name} aria-pressed={s.accent === a.value ? "true" : "false"}
                  style={{ background: a.value }} onClick={() => app.updateSettings({ accent: a.value })}>
                  <Show when={s.accent === a.value}><Check size={13} color="#fff" /></Show>
                </button>
              )}
            </For>
          </div>
        </SettingRow>
        <SettingRow title="Density">
          <Segmented label="Density" value={s.density} onChange={(v) => app.updateSettings({ density: v })}
            options={[{ value: "comfortable", label: "Comfortable" }, { value: "compact", label: "Compact" }]} />
        </SettingRow>
      </SettingsSection>

      <SettingsSection title="General">
        <SettingRow title="Launch on Windows startup" icon={<Power size={18} />}><Switch label="Launch on startup" checked={s.launchOnStartup} onChange={(v) => app.updateSettings({ launchOnStartup: v })} /></SettingRow>
        <SettingRow title="Start minimized" ><Switch label="Start minimized" checked={s.startMinimized} onChange={(v) => app.updateSettings({ startMinimized: v })} /></SettingRow>
        <SettingRow title="Minimize to system tray"><Switch label="Minimize to tray" checked={s.minimizeToTray} onChange={(v) => app.updateSettings({ minimizeToTray: v })} /></SettingRow>
        <SettingRow title="Close to system tray" description="Keeps routing and monitoring running."><Switch label="Close to tray" checked={s.closeToTray} onChange={(v) => app.updateSettings({ closeToTray: v })} /></SettingRow>
        <SettingRow title="Confirm before quitting" ><Switch label="Confirm before quitting" checked={s.confirmQuit} onChange={(v) => app.updateSettings({ confirmQuit: v })} /></SettingRow>
        <SettingRow title="Restore layout" description="Reopen the last page."><Switch label="Restore layout" checked={s.restoreLayout} onChange={(v) => app.updateSettings({ restoreLayout: v })} /></SettingRow>
        <SettingRow title="Free memory in tray" description="Unload the window after 20 s; reopens quickly."><Switch label="Free memory in tray" checked={s.freeMemoryWhenHidden} onChange={(v) => app.updateSettings({ freeMemoryWhenHidden: v })} /></SettingRow>
      </SettingsSection>

      <SettingsSection title="Audio">
        <SettingRow title="Automatic device refresh" icon={<Waypoints size={18} />} description="Update lists when devices change."><Switch label="Automatic device refresh" checked={s.autoRefreshDevices} onChange={(v) => app.updateSettings({ autoRefreshDevices: v })} /></SettingRow>
        <SettingRow title="Audio session monitoring" description="Detect apps while hidden in the tray."><Switch label="Session monitoring" checked={s.sessionMonitoring} onChange={(v) => app.updateSettings({ sessionMonitoring: v })} /></SettingRow>
        <SettingRow title="Remember routing preferences" ><Switch label="Remember routing" checked={s.rememberRouting} onChange={(v) => app.updateSettings({ rememberRouting: v })} /></SettingRow>
        <SettingRow title="Restore routing on app restart" disabled={!s.rememberRouting}><Switch label="Restore routing" disabled={!s.rememberRouting} checked={s.autoRestoreRouting} onChange={(v) => app.updateSettings({ autoRestoreRouting: v })} /></SettingRow>
        <SettingRow title="Remember app volume" description="Re-apply it when an app starts."><Switch label="Remember volumes" checked={s.rememberVolumes} onChange={(v) => app.updateSettings({ rememberVolumes: v })} /></SettingRow>
        <SettingRow title="New apps"><span class="pill">Windows default</span></SettingRow>
        <SettingRow title="Reset saved routes" description={`${app.prefs.routes.length} saved route${app.prefs.routes.length === 1 ? "" : "s"}`}><Button size="sm" onClick={() => setConfirm("routes")}><RotateCcw size={14} />Reset</Button></SettingRow>
      </SettingsSection>

      <SettingsSection title="Monitoring">
        <SettingRow title="Refresh interval" icon={<Timer size={18} />} description="Window open: 100–5000 ms.">
          <input class="input w-[90px]" type="number" min="100" max="5000" step="50" aria-label="Session refresh interval in milliseconds" value={s.sessionIntervalMs} onChange={(e) => app.updateSettings({ sessionIntervalMs: num(e.currentTarget.value, 100, 5000, 500) })} /><span class="text-[12px] text-fg-3">ms</span>
        </SettingRow>
        <SettingRow title="Background interval" description="In the tray: 500–10000 ms.">
          <input class="input w-[90px]" type="number" min="500" max="10000" step="100" aria-label="Background interval in milliseconds" value={s.backgroundIntervalMs} onChange={(e) => app.updateSettings({ backgroundIntervalMs: num(e.currentTarget.value, 500, 10000, 2000) })} /><span class="text-[12px] text-fg-3">ms</span>
        </SettingRow>
        <SettingRow title="Mic meter rate">
          <Select label="Meter rate" value={String(s.micMeterFps)} onChange={(v) => app.updateSettings({ micMeterFps: parseInt(v, 10) })} options={[{ value: "15", label: "15 fps" }, { value: "30", label: "30 fps" }, { value: "60", label: "60 fps" }]} />
        </SettingRow>
      </SettingsSection>

      <SettingsSection title="Notifications">
        <SettingRow title="Enable notifications" icon={<Bell size={18} />}><Switch label="Enable notifications" checked={s.notifications.enabled} onChange={(v) => app.updateSettings({ notifications: { enabled: v } })} /></SettingRow>
        <SettingRow title="Device connected" disabled={!s.notifications.enabled}><Switch label="Device connected" disabled={!s.notifications.enabled} checked={s.notifications.deviceConnected} onChange={(v) => app.updateSettings({ notifications: { deviceConnected: v } })} /></SettingRow>
        <SettingRow title="Device disconnected" disabled={!s.notifications.enabled}><Switch label="Device disconnected" disabled={!s.notifications.enabled} checked={s.notifications.deviceDisconnected} onChange={(v) => app.updateSettings({ notifications: { deviceDisconnected: v } })} /></SettingRow>
        <SettingRow title="Routing success" disabled={!s.notifications.enabled}><Switch label="Routing success" disabled={!s.notifications.enabled} checked={s.notifications.routingSuccess} onChange={(v) => app.updateSettings({ notifications: { routingSuccess: v } })} /></SettingRow>
        <SettingRow title="Routing failure" disabled={!s.notifications.enabled}><Switch label="Routing failure" disabled={!s.notifications.enabled} checked={s.notifications.routingFailure} onChange={(v) => app.updateSettings({ notifications: { routingFailure: v } })} /></SettingRow>
      </SettingsSection>

      <SettingsSection title="Updates" description="From GitHub Releases, signature-verified.">
        <SettingRow title="Check automatically" icon={<RefreshCw size={18} />}><Switch label="Auto check updates" checked={s.autoCheckUpdates} onChange={(v) => app.updateSettings({ autoCheckUpdates: v })} /></SettingRow>
        <SettingRow title="GitHub repository" description="owner/repo">
          <input class="input w-[220px]" placeholder="owner/repo" aria-label="GitHub repository" value={repoDraft()} onInput={(e) => setRepoDraft(e.currentTarget.value)} onChange={() => app.updateSettings({ updateRepo: repoDraft().trim() })} />
        </SettingRow>
        <SettingRow title="Current version" description={update()?.available ? `Version ${update()!.latestVersion} available` : update() ? "You're up to date." : "Not checked yet."}>
          <span class="pill">{app.info()?.version ?? "—"}</span>
          <Button size="sm" disabled={checking() || installing()} onClick={check}><RefreshCw size={14} class={checking() ? "spin" : ""} />Check for updates</Button>
        </SettingRow>
        <Show when={update()?.available}>
          <div class="px-4 py-3">
            <Show when={update()!.notes}><pre class="m-0 mb-3 max-h-[140px] overflow-auto whitespace-pre-wrap rounded p-2 font-sans text-[12px] text-fg-2" style={{ background: "var(--subtle)" }}>{update()!.notes}</pre></Show>
            <div class="flex items-center gap-3">
              <Button variant="primary" disabled={installing()} onClick={install}><Download size={14} />{installing() ? "Installing…" : `Download and install ${update()!.latestVersion}`}</Button>
              <Show when={progress() !== null}><div class="meter w-[200px]"><i style={{ transform: `scaleX(${(progress() ?? 0) / 100})` }} /></div><span class="text-[12px] text-fg-3">{progress()}%</span></Show>
            </div>
          </div>
        </Show>
      </SettingsSection>

      <SettingsSection title="Data">
        <SettingRow title="Export settings" icon={<Database size={18} />} description="Settings, routes and EQ presets (JSON)."><Button size="sm" onClick={exportSettings}><Upload size={14} />Export…</Button></SettingRow>
        <SettingRow title="Import settings"><Button size="sm" onClick={importSettings}><FolderOpen size={14} />Import…</Button></SettingRow>
        <SettingRow title="Clear saved devices" description="Devices, routes and volumes saved by the app."><Button size="sm" variant="danger" onClick={() => setConfirm("devices")}>Clear</Button></SettingRow>
        <SettingRow title="Reset settings"><Button size="sm" variant="danger" onClick={() => setConfirm("reset")}><SlidersHorizontal size={14} />Reset</Button></SettingRow>
      </SettingsSection>

      <About />

      <ConfirmDialog
        open={confirm() !== null}
        title={confirm() === "reset" ? "Reset all settings?" : confirm() === "devices" ? "Clear saved devices?" : "Reset saved routes?"}
        message={confirm() === "reset" ? "Routes and presets are kept." : confirm() === "devices" ? "Windows settings are not changed." : "Routes stored by Windows are not changed."}
        confirmLabel="Continue" danger onCancel={() => setConfirm(null)} onConfirm={runConfirmed}
      />
    </div>
  );
}
