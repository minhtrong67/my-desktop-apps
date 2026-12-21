import { For, Show, createSignal, onSettled } from "solid-js";
import { ShieldCheck, WifiOff, Cpu, Code } from "lucide";
import { Card, PageHeader } from "../components/ui";
import { Icon } from "../lib/icons";
import { api } from "../lib/tauri";
import { t } from "../lib/i18n";
import type { StorageInfo } from "../lib/types";

export default function About() {
  const [info, setInfo] = createSignal<StorageInfo | null>(null);
  onSettled(() => { api.storageInfo().then(setInfo).catch(() => {}); });
  const stack = ["Tauri 2", "Solid 2", "TypeScript", "Rust", "Tailwind CSS 4", "Vite", "SQLite", "FFmpeg", "LibreOffice"];
  return (
    <div class="max-w-2xl">
      <PageHeader title={t("about.title")} />
      <Card class="mb-4 flex items-center gap-4 p-5">
        <img src="/favicon.svg" width="64" height="64" alt="" />
        <div>
          <div class="text-xl font-semibold">Fluent Converter</div>
          <div class="text-sm text-fg2">{t("about.desc")}</div>
          <Show when={info()}><div class="mt-1 text-xs text-fg3">v{info()!.version}</div></Show>
        </div>
      </Card>
      <div class="mb-4 grid gap-3 sm:grid-cols-3">
        <For each={[{ i: WifiOff, l: "Works offline" }, { i: ShieldCheck, l: "Files never leave your PC" }, { i: Cpu, l: "Native Rust engine" }]}>
          {(f) => <Card class="flex items-center gap-2 p-3 text-sm"><Icon icon={f.i} size={18} class="text-accent-text" />{f.l}</Card>}
        </For>
      </div>
      <Card class="mb-4 p-4">
        <div class="mb-2 text-sm font-semibold">Built with</div>
        <div class="flex flex-wrap gap-1.5"><For each={stack}>{(s) => <span class="badge badge-accent">{s}</span>}</For></div>
      </Card>
      <Card class="space-y-1 p-4 text-sm">
        <div class="flex items-center gap-2"><Icon icon={Code} size={16} />Author: minhtrong67 · open source</div>
        <div class="text-fg2">AI support: Claude Sonnet 5.5</div>
        <Show when={info()}>
          <div class="selectable pt-2 text-xs text-fg3 break-all">Database: {info()!.dbPath}<br />Settings: {info()!.settingsPath}</div>
        </Show>
      </Card>
    </div>
  );
}
