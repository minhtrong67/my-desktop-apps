import { For, Show, createSignal, onSettled } from "solid-js";
import { Star, Copy, Trash2, Play, Download, Upload, SlidersHorizontal, Pencil, BadgeCheck } from "lucide";
import { Badge, Button, Card, Dialog, EmptyState, IconButton, PageHeader, TextField } from "../components/ui";
import { Icon } from "../lib/icons";
import { api, pickJson, pickSavePath } from "../lib/tauri";
import { t } from "../lib/i18n";
import type { Preset } from "../lib/types";
import { go, setPendingPreset } from "../stores/nav";
import { run } from "../stores/queue";
import { toast } from "../stores/toast";

export default function Presets() {
  const [list, setList] = createSignal<Preset[]>([]);
  const [editing, setEditing] = createSignal<Preset | null>(null);
  const [name, setName] = createSignal("");

  onSettled(() => { api.presets().then(setList).catch(() => {}); });

  const save = async (p: Preset) => { const r = await run(api.savePreset(p)); if (r) setList(r); };

  return (
    <div>
      <PageHeader title={t("preset.title")} subtitle="Save conversion settings from any converter with “Save as preset”.">
        <Button icon={Upload} onClick={async () => {
          const f = await pickJson(); if (!f) return;
          const r = await run(api.importPresets(f)); if (r) { setList(r); toast.success(t("preset.import")); }
        }}>{t("preset.import")}</Button>
        <Button icon={Download} disabled={list().length === 0} onClick={async () => {
          const f = await pickSavePath("fluent-converter-presets.json"); if (!f) return;
          const n = await run(api.exportPresets(f)); if (n != null) toast.success(`${n}`);
        }}>{t("preset.export")}</Button>
      </PageHeader>

      <Show when={list().length > 0} fallback={<EmptyState icon={SlidersHorizontal} title={t("preset.title")} hint="No presets yet. Configure a conversion and choose “Save as preset”." />}>
        <div class="grid gap-3 md:grid-cols-2">
          <For each={list()}>
            {(p) => (
              <Card class="p-4 anim-in">
                <div class="flex items-start gap-2">
                  <div class="min-w-0 flex-1">
                    <div class="truncate font-semibold">{p.name}</div>
                    <div class="mt-1 flex flex-wrap items-center gap-1.5">
                      <Badge>{t(`nav.${p.category}`)}</Badge><Badge kind="accent">{p.target.toUpperCase()}</Badge>
                      <Show when={p.isDefault}><Badge kind="success"><Icon icon={BadgeCheck} size={12} />{t("preset.default")}</Badge></Show>
                    </div>
                  </div>
                  <IconButton icon={Star} tip={t("preset.favorite")} class={p.favorite ? "!text-warn" : ""} onClick={() => save({ ...p, favorite: !p.favorite })} />
                </div>
                <div class="mt-3 flex flex-wrap gap-1">
                  <Button small icon={Play} onClick={() => { setPendingPreset(p.id); go(p.category); }}>{t("preset.use")}</Button>
                  <Button small variant="subtle" icon={Pencil} onClick={() => { setEditing(p); setName(p.name); }}>{t("common.save")}</Button>
                  <Button small variant="subtle" onClick={() => save({ ...p, isDefault: !p.isDefault })}>{t("preset.default")}</Button>
                  <IconButton icon={Copy} tip={t("preset.duplicate")} onClick={() => save({ ...p, id: null, name: `${p.name} (copy)`, isDefault: false })} />
                  <IconButton icon={Trash2} danger tip={t("common.delete")} onClick={async () => { const r = await run(api.deletePreset(p.id!)); if (r) setList(r); }} />
                </div>
              </Card>
            )}
          </For>
        </div>
      </Show>

      <Dialog open={editing() !== null} title={t("preset.name")} onClose={() => setEditing(null)}
        actions={<><Button onClick={() => setEditing(null)}>{t("common.cancel")}</Button>
          <Button variant="accent" disabled={!name().trim()} onClick={async () => { const e = editing(); if (e) await save({ ...e, name: name().trim() }); setEditing(null); }}>{t("common.save")}</Button></>}>
        <TextField value={name()} onChange={setName} />
      </Dialog>
    </div>
  );
}
