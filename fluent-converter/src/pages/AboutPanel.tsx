import { For, Show, createSignal, onSettled } from "solid-js";
import { Bot, User, Scale } from "lucide";
import { Card } from "../components/ui";
import { Brand, brands, type BrandData } from "../components/Brand";
import { Icon } from "../lib/icons";
import { api } from "../lib/tauri";
import { t } from "../lib/i18n";
import type { StorageInfo } from "../lib/types";

const stack: { name: string; icon: BrandData }[] = [
  { name: "Tauri 2", icon: brands.tauri }, { name: "Solid 2", icon: brands.solid }, { name: "TypeScript", icon: brands.typescript },
  { name: "Rust", icon: brands.rust }, { name: "Tailwind CSS", icon: brands.tailwind }, { name: "Vite", icon: brands.vite },
  { name: "SQLite", icon: brands.sqlite }, { name: "FFmpeg", icon: brands.ffmpeg }, { name: "LibreOffice", icon: brands.libreoffice },
  { name: "Lucide", icon: brands.lucide },
];

/** About section shown inside Settings. */
export function AboutPanel() {
  const [info, setInfo] = createSignal<StorageInfo | null>(null);
  onSettled(() => { api.storageInfo().then(setInfo).catch(() => {}); });
  return (
    <div class="max-w-3xl space-y-4">
      <Card class="flex items-center gap-5 p-6">
        <img src="/favicon.svg" width="88" height="88" alt="Fluent Converter logo" class="shrink-0" />
        <div class="min-w-0">
          <div class="text-2xl font-semibold tracking-tight">Fluent Converter</div>
          <Show when={info()}><div class="text-xs text-fg3">v{info()!.version}</div></Show>
          <p class="mt-2 text-sm text-fg2">{t("about.desc")}</p>
        </div>
      </Card>

      <Card class="divide-y divide-[var(--stroke)]">
        <div class="flex items-center gap-3 px-4 py-3">
          <Icon icon={User} size={18} class="text-fg3" /><span class="w-28 text-sm text-fg2">{t("about.author")}</span>
          <button class="flex items-center gap-2 text-sm font-medium hover:underline" onClick={() => api.openComponentPage("github").catch(() => {})}>
            <Brand icon={brands.github} size={16} />minhtrong67
          </button>
        </div>
        <div class="flex items-center gap-3 px-4 py-3">
          <Icon icon={Bot} size={18} class="text-fg3" /><span class="w-28 text-sm text-fg2">{t("about.ai")}</span>
          <span class="text-sm font-medium">Claude Sonnet 5.5</span>
        </div>
        <div class="flex items-center gap-3 px-4 py-3">
          <Icon icon={Scale} size={18} class="text-fg3" /><span class="w-28 text-sm text-fg2">{t("about.license")}</span>
        </div>
      </Card>

      <Card class="space-y-3 p-4">
        <div class="text-sm font-semibold">{t("about.stack")}</div>
        <div class="flex flex-wrap gap-2">
          <For each={stack}>{(s) => <span class="inline-flex items-center gap-2 rounded-lg border border-line bg-subtle px-2.5 py-1.5 text-sm"><Brand icon={s.icon} size={16} />{s.name}</span>}</For>
        </div>
      </Card>

      <Show when={info()}>
        <p class="selectable break-all px-1 text-xs text-fg3">{t("about.paths")}: {info()!.dbPath} · {info()!.settingsPath}</p>
      </Show>
    </div>
  );
}
