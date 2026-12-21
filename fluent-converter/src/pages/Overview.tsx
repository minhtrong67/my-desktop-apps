import { For, Show, createMemo, createSignal, onSettled } from "solid-js";
import { Image as ImageIcon, Film, Music, Braces, FileText, Upload, CheckCircle2, XCircle, HardDrive, Files, Star } from "lucide";
import { Badge, Card, EmptyState, PageHeader } from "../components/ui";
import { Icon } from "../lib/icons";
import { api } from "../lib/tauri";
import { formatBytes, formatDate } from "../lib/format";
import { language, t } from "../lib/i18n";
import { dragging } from "../stores/drop";
import { go, registerDrop, setPendingPreset, type PageId } from "../stores/nav";
import { tasks } from "../stores/queue";
import { toast } from "../stores/toast";
import { installed } from "../stores/components";
import { goComponents } from "../stores/nav";
import { InstallButton } from "../components/ComponentCards";
import { settings, updateSettings } from "../stores/settings";
import { Button } from "../components/ui";
import type { Preset, Stats } from "../lib/types";
import { extToCategory } from "./converterConfig";
import { pickFiles } from "../lib/tauri";

export default function Overview() {
  const [stats, setStats] = createSignal<Stats | null>(null);
  const [favs, setFavs] = createSignal<Preset[]>([]);
  const finishedCount = createMemo(() => tasks.filter((x) => x.status === "completed" || x.status === "failed").length);

  const load = () => {
    api.stats().then(setStats).catch(() => {});
    api.presets().then((p) => setFavs(p.filter((x) => x.favorite))).catch(() => {});
  };

  function routeFiles(paths: string[]) {
    const first = paths[0]?.split(".").pop()?.toLowerCase() ?? "";
    const cat = extToCategory[first];
    if (!cat) return toast.error(`Unsupported file type: .${first}`);
    go(cat, paths);
  }

  onSettled(() => {
    load();
    registerDrop(routeFiles);
    return () => registerDrop(null);
  });
  // refresh statistics whenever a task finishes
  createMemoRefresh(finishedCount, load);

  const quick: { id: PageId; icon: typeof ImageIcon }[] = [
    { id: "image", icon: ImageIcon },
    { id: "video", icon: Film },
    { id: "audio", icon: Music },
    { id: "data", icon: Braces },
    { id: "document", icon: FileText },
  ];

  return (
    <div class="space-y-6">
      <PageHeader title={t("ov.welcome")} subtitle={t("ov.sub")} />

      <Show when={!settings.componentsBannerDismissed && (!installed("ffmpeg") || !installed("libreoffice"))}>
        <Card class="space-y-3 p-4">
          <div>
            <div class="font-semibold">{t("cmp.bannerTitle")}</div>
            <p class="mt-1 text-sm text-fg2">{t("cmp.bannerText")}</p>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <Show when={!installed("ffmpeg")}><InstallButton id="ffmpeg" small /></Show>
            <Show when={!installed("libreoffice")}><InstallButton id="libreoffice" small /></Show>
            <Button small onClick={goComponents}>{t("cmp.manage")}</Button>
            <Button small variant="subtle" onClick={() => updateSettings({ componentsBannerDismissed: true })}>{t("cmp.later")}</Button>
          </div>
        </Card>
      </Show>

      <Card
        class="card-hover flex cursor-pointer flex-col items-center gap-2 border-dashed px-6 py-10 text-center"
        onClick={async () => { const f = await pickFiles(); if (f.length) routeFiles(f); }}
      >
        <div class="grid h-12 w-12 place-items-center rounded-full transition-colors" style={{ background: dragging() ? "var(--accent)" : "var(--accent-subtle)", color: dragging() ? "var(--on-accent)" : "var(--accent-text)" }}>
          <Icon icon={Upload} size={24} />
        </div>
        <div class="font-medium">{t("conv.drop")}</div>
        <div class="text-xs text-fg3">{t("conv.dropHint")}</div>
      </Card>

      <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat icon={Files} label={t("ov.total")} value={String(stats()?.total ?? 0)} />
        <Stat icon={CheckCircle2} label={t("ov.ok")} value={String(stats()?.succeeded ?? 0)} tone="text-success" />
        <Stat icon={XCircle} label={t("ov.failed")} value={String(stats()?.failed ?? 0)} tone="text-danger" />
        <Stat icon={HardDrive} label={t("ov.saved")} value={formatBytes(stats()?.savedBytes ?? 0)} />
      </div>

      <section>
        <h2 class="mb-2 text-sm font-semibold text-fg2">{t("ov.quick")}</h2>
        <div class="grid grid-cols-2 gap-3 md:grid-cols-5">
          <For each={quick}>
            {(q) => (
              <button class="card card-hover flex flex-col items-center gap-2 px-3 py-4 text-sm" onClick={() => go(q.id)}>
                <Icon icon={q.icon} size={22} class="text-accent-text" />{t(`nav.${q.id}`)}
              </button>
            )}
          </For>
        </div>
      </section>

      <div class="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <section>
          <h2 class="mb-2 text-sm font-semibold text-fg2">{t("ov.recent")}</h2>
          <Card>
            <Show when={(stats()?.recent.length ?? 0) > 0} fallback={<EmptyState title={t("hist.empty")} />}>
              <div class="divide-y divide-[var(--stroke)]">
                <For each={stats()?.recent ?? []}>
                  {(r) => (
                    <div class="flex items-center gap-3 px-4 py-2.5 text-sm">
                      <div class="min-w-0 flex-1">
                        <div class="truncate">{r.sourceName}</div>
                        <div class="text-xs text-fg3">{formatDate(r.createdAt, language())}{r.status === "completed" ? ` · ${formatBytes(r.outputSize)}` : ""}</div>
                      </div>
                      <span class="badge uppercase">{r.sourceFormat} → {r.targetFormat}</span>
                      <Badge kind={r.status === "completed" ? "success" : r.status === "failed" ? "danger" : "warn"}>{t(`status.${r.status}`)}</Badge>
                    </div>
                  )}
                </For>
              </div>
            </Show>
          </Card>
        </section>
        <section class="space-y-5">
          <div>
            <h2 class="mb-2 text-sm font-semibold text-fg2">{t("ov.favorites")}</h2>
            <Card>
              <Show when={favs().length > 0} fallback={<p class="p-4 text-sm text-fg3">{t("ov.noFav")}</p>}>
                <div class="divide-y divide-[var(--stroke)]">
                  <For each={favs()}>
                    {(p) => (
                      <button class="flex w-full items-center gap-2 px-4 py-2.5 text-left text-sm hover:bg-subtle" onClick={() => { setPendingPreset(p.id); go(p.category); }}>
                        <Icon icon={Star} size={14} class="text-warn" /><span class="flex-1 truncate">{p.name}</span><span class="badge uppercase">{p.target}</span>
                      </button>
                    )}
                  </For>
                </div>
              </Show>
            </Card>
          </div>
          <Show when={(stats()?.byCategory.length ?? 0) > 0}>
            <div>
              <h2 class="mb-2 text-sm font-semibold text-fg2">{t("ov.top")}</h2>
              <Card class="space-y-2 p-4">
                <For each={stats()?.byCategory ?? []}>
                  {([cat, n]) => (
                    <div class="flex items-center gap-3 text-sm">
                      <span class="w-20 shrink-0">{t(`nav.${cat}`)}</span>
                      <div class="progress flex-1"><i style={{ width: `${(n / (stats()!.byCategory[0]![1] || 1)) * 100}%` }} /></div>
                      <span class="w-8 text-right tabular-nums text-fg2">{n}</span>
                    </div>
                  )}
                </For>
              </Card>
            </div>
          </Show>
        </section>
      </div>
    </div>
  );
}

function Stat(props: { icon: typeof Files; label: string; value: string; tone?: string }) {
  return (
    <Card class="p-4">
      <div class="flex items-center gap-2 text-xs text-fg2"><Icon icon={props.icon} size={14} class={props.tone} />{props.label}</div>
      <div class="mt-1 text-2xl font-semibold tabular-nums">{props.value}</div>
    </Card>
  );
}

import { createEffect } from "solid-js";
function createMemoRefresh(src: () => number, fn: () => void) {
  createEffect(src, (_v, _p) => { fn(); }, { defer: true });
}
