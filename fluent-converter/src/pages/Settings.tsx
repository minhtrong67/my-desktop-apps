import { For, Show, createSignal, onSettled } from "solid-js";
import { Palette, Settings2, Shuffle, Database, Wrench, FolderOpen, Puzzle, Info } from "lucide";
import { Badge, Button, Card, ConfirmDialog, Group, PageHeader, Row, Segmented, Select, Slider, Toggle, TextField } from "../components/ui";
import { Icon } from "../lib/icons";
import { api, pickFolder } from "../lib/tauri";
import { formatBytes } from "../lib/format";
import { t } from "../lib/i18n";
import type { FfStatus, OfficeStatus, Settings, StorageInfo } from "../lib/types";
import { resetSettings, settings, updateSettings } from "../stores/settings";
import { ComponentsPanel } from "../components/ComponentCards";
import { AboutPanel } from "./AboutPanel";
import { settingsTab as tab, setSettingsTab as setTab } from "../stores/nav";
import { run } from "../stores/queue";

const accents = ["#0F6CBD", "#0078D4", "#5B5FC7", "#8764B8", "#C239B3", "#E3008C", "#D13438", "#CA5010", "#986F0B", "#107C10", "#00B294", "#038387"];

export default function SettingsPage() {
  const [storage, setStorage] = createSignal<StorageInfo | null>(null);
  const [ff, setFf] = createSignal<FfStatus | null>(null);
  const [office, setOffice] = createSignal<OfficeStatus | null>(null);
  const [confirmReset, setConfirmReset] = createSignal(false);
  const set = (p: Partial<Settings>) => updateSettings(p);

  const refresh = () => {
    api.storageInfo().then(setStorage).catch(() => {});
    api.ffmpegStatus().then(setFf).catch(() => {});
    api.officeStatus().then(setOffice).catch(() => {});
  };
  onSettled(() => { refresh(); });

  const tabs = [
    { id: "appearance", icon: Palette },
    { id: "general", icon: Settings2 },
    { id: "conversion", icon: Shuffle },
    { id: "components", icon: Puzzle },
    { id: "storage", icon: Database },
    { id: "advanced", icon: Wrench },
    { id: "about", icon: Info },
  ] as const;

  return (
    <div>
      <PageHeader title={t("nav.settings")} />
      <div class="mb-5 flex flex-wrap gap-1">
        <For each={tabs}>
          {(x) => (
            <button class="nav-item !w-auto" aria-current={tab() === x.id ? "page" : undefined} onClick={() => setTab(x.id)}>
              <Icon icon={x.icon} size={16} />{x.id === "about" ? t("nav.about") : t(`set.${x.id}`)}
            </button>
          )}
        </For>
      </div>

      <Show when={tab() === "appearance"}>
        <Group>
          <Row title={t("set.language")}><Select value={settings.language} onChange={(v) => set({ language: v })} options={[{ value: "system", label: t("set.system") }, { value: "en", label: "English" }, { value: "vi", label: "Tiếng Việt" }]} /></Row>
          <Row title={t("set.theme")}><Segmented value={settings.theme} onChange={(v) => set({ theme: v })} options={[{ value: "system", label: t("set.system") }, { value: "light", label: t("set.light") }, { value: "dark", label: t("set.dark") }]} /></Row>
          <Row title={t("set.autoAccent")}><Toggle checked={settings.accentAuto} onChange={(v) => set({ accentAuto: v })} /></Row>
          <Show when={!settings.accentAuto}>
            <Row title={t("set.accent")} stack>
              <div class="flex flex-wrap items-center gap-2">
                <For each={accents}>
                  {(c) => (
                    <button class="h-7 w-7 rounded-full border border-line" aria-label={c} style={{ background: c, outline: settings.accent.toLowerCase() === c.toLowerCase() ? "2px solid var(--fg)" : "none", "outline-offset": "2px" }} onClick={() => set({ accent: c })} />
                  )}
                </For>
                <input type="color" class="h-7 w-10 cursor-pointer rounded bg-transparent" value={settings.accent} onChange={(e) => set({ accent: e.currentTarget.value })} />
              </div>
            </Row>
          </Show>
          <Row title={t("set.textSize")}><Segmented value={settings.textSize} onChange={(v) => set({ textSize: v })} options={[{ value: "small", label: t("set.small") }, { value: "medium", label: t("set.medium") }, { value: "large", label: t("set.large") }]} /></Row>
          <Row title={t("set.compact")}><Toggle checked={settings.compact} onChange={(v) => set({ compact: v })} /></Row>
          <Row title={t("set.animations")}><Toggle checked={settings.animations} onChange={(v) => set({ animations: v })} /></Row>
        </Group>
      </Show>

      <Show when={tab() === "general"}>
        <Group>
          <Row title={t("set.maximized")}><Toggle checked={settings.startMaximized} onChange={(v) => set({ startMaximized: v })} /></Row>
          <Row title={t("conv.sameFolder")} desc="Save converted files next to the originals"><Toggle checked={settings.sameFolder} onChange={(v) => set({ sameFolder: v })} /></Row>
          <Show when={!settings.sameFolder}>
            <Row title={t("set.outDir")} stack>
              <div class="flex items-center gap-2">
                <span class="selectable min-w-0 flex-1 truncate text-sm text-fg2">{settings.defaultOutDir ?? "—"}</span>
                <Button icon={FolderOpen} onClick={async () => { const d = await pickFolder(); if (d) set({ defaultOutDir: d }); }}>{t("common.browse")}</Button>
              </div>
            </Row>
          </Show>
          <Row title={t("set.existing")}>
            <Select value={settings.existingFiles} onChange={(v) => set({ existingFiles: v })} options={[{ value: "rename", label: t("set.rename") }, { value: "overwrite", label: t("set.overwrite") }, { value: "skip", label: t("set.skip") }]} />
          </Row>
          <Row title={t("set.openFolder")}><Toggle checked={settings.autoOpenFolder} onChange={(v) => set({ autoOpenFolder: v })} /></Row>
        </Group>
      </Show>

      <Show when={tab() === "conversion"}>
        <Group>
          <Row title={t("set.concurrent")} desc="More parallel tasks are faster but use more memory" stack><Slider value={settings.maxConcurrent} min={1} max={8} onChange={(v) => set({ maxConcurrent: v })} /></Row>
          <Row title={t("set.naming")} desc="{name} {format} {date}" stack><TextField value={settings.naming} onChange={(v) => set({ naming: v })} /></Row>
          <Row title={t("set.imageQ")} stack><Slider value={settings.imageQuality} min={1} max={100} onChange={(v) => set({ imageQuality: v })} format={(v) => `${v}%`} /></Row>
          <Row title={t("set.videoCrf")} stack><Slider value={settings.videoCrf} min={0} max={51} onChange={(v) => set({ videoCrf: v })} /></Row>
          <Row title={t("set.audioBr")}><Select value={settings.audioBitrate} onChange={(v) => set({ audioBitrate: v })} options={[96, 128, 192, 256, 320].map((v) => ({ value: v, label: `${v} kbps` }))} /></Row>
          <Row title={t("set.level")} stack><Slider value={settings.compressionLevel} min={0} max={9} onChange={(v) => set({ compressionLevel: v })} /></Row>
        </Group>
        <p class="px-1 text-xs text-fg3">Defaults apply to new conversions; each converter page can override them.</p>
      </Show>

      <Show when={tab() === "components"}><ComponentsPanel /></Show>
      <Show when={tab() === "about"}><AboutPanel /></Show>

      <Show when={tab() === "storage"}>
        <Group>
          <Row title="Database" desc={storage()?.dbPath}><span class="text-sm text-fg2">{formatBytes(storage()?.dbBytes ?? 0)} · {storage()?.historyCount ?? 0}</span></Row>
          <Row title="Settings file" desc={storage()?.settingsPath}><span /></Row>
          <Row title={t("set.retention")}>
            <Select value={settings.historyRetentionDays} onChange={(v) => set({ historyRetentionDays: v })} options={[{ value: 0, label: t("set.forever") }, ...[30, 90, 365].map((d) => ({ value: d, label: `${d} ${t("set.days")}` }))]} />
          </Row>
          <Row title={t("hist.clear")}><Button danger onClick={async () => { await run(api.historyClear()); refresh(); }}>{t("common.clear")}</Button></Row>
        </Group>
        <p class="px-1 text-xs text-fg3">Conversions write to a temporary “.fs-part” file next to the output and are renamed only after the result is verified, so no other cache is kept.</p>
      </Show>

      <Show when={tab() === "advanced"}>
        <Group>
          <Row title={t("set.ffmpeg")} desc="Leave empty to use the bundled copy, or FFmpeg from PATH" stack>
            <div class="flex items-center gap-2">
              <input class="field" placeholder="C:\\tools\\ffmpeg\\bin\\ffmpeg.exe" value={settings.ffmpegPath ?? ""} onChange={async (e) => { await set({ ffmpegPath: e.currentTarget.value.trim() || null }); refresh(); }} />
              <Button icon={FolderOpen} onClick={async () => { const d = await pickFolder(); if (d) { await set({ ffmpegPath: d }); refresh(); } }}>{t("common.browse")}</Button>
            </div>
          </Row>
          <Row title="FFmpeg status" desc={ff()?.path ?? undefined}>
            <Badge kind={ff()?.found ? "success" : "warn"}>{ff()?.found ? "Found" : "Not found"}</Badge>
          </Row>
          <Show when={ff()?.version}><div class="selectable px-4 py-3 text-xs text-fg3">{ff()!.version}</div></Show>
        </Group>
        <Group>
          <Row title={t("set.office")} desc="Leave empty to detect LibreOffice automatically (Program Files or PATH)" stack>
            <div class="flex items-center gap-2">
              <input class="field" placeholder="C:\\Program Files\\LibreOffice\\program\\soffice.exe" value={settings.libreofficePath ?? ""} onChange={async (e) => { await set({ libreofficePath: e.currentTarget.value.trim() || null }); refresh(); }} />
              <Button icon={FolderOpen} onClick={async () => { const d = await pickFolder(); if (d) { await set({ libreofficePath: d }); refresh(); } }}>{t("common.browse")}</Button>
            </div>
          </Row>
          <Row title="LibreOffice status" desc={office()?.path ?? undefined}>
            <Badge kind={office()?.found ? "success" : "warn"}>{office()?.found ? "Found" : "Not found"}</Badge>
          </Row>
          <Show when={office()?.version}><div class="selectable px-4 py-3 text-xs text-fg3">{office()!.version}</div></Show>
        </Group>
        <Card class="p-4"><Button danger onClick={() => setConfirmReset(true)}>{t("set.reset")}</Button></Card>
      </Show>

      <ConfirmDialog open={confirmReset()} title={t("set.reset")} message="All settings return to their defaults. Your history and presets are kept." confirmLabel={t("common.reset")}
        onClose={() => setConfirmReset(false)} onConfirm={() => { resetSettings(); }} />
    </div>
  );
}
