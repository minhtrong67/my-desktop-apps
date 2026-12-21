import { For, Show, createMemo, onSettled } from "solid-js";
import { Download, X, Trash2, ExternalLink, RefreshCw, CircleCheck, CircleDashed, Package, Image as ImageIcon, Braces, Film, Music, FileText, Check, Minus } from "lucide";
import type { IconNode } from "lucide";
import { Badge, Button, Card, ProgressBar } from "./ui";
import { Brand, BrandTile, brands } from "./Brand";
import { Icon } from "../lib/icons";
import { api, errorMessage } from "../lib/tauri";
import { t } from "../lib/i18n";
import { capabilities, loadCaps } from "../stores/caps";
import { cancelInstall, info, installComponent, installed, installs, refreshComponents } from "../stores/components";
import { toast } from "../stores/toast";

type Id = "ffmpeg" | "libreoffice";
const label = (id: string) => (id === "ffmpeg" ? "FFmpeg" : "LibreOffice");
const catIcon: Record<string, IconNode> = { image: ImageIcon, data: Braces, video: Film, audio: Music, document: FileText };

/** One-click install control with live progress; used on converter pages and in Settings. */
export function InstallButton(props: { id: Id; small?: boolean }) {
  const st = () => installs[props.id];
  const c = () => info(props.id);
  return (
    <Show when={!installed(props.id)}>
      <Show when={st()?.running} fallback={
        <Show when={c()?.installable} fallback={<Button small={props.small} icon={ExternalLink} onClick={() => api.openComponentPage(props.id).catch((e) => toast.error(errorMessage(e)))}>{t("cmp.openPage")}</Button>}>
          <Button small={props.small} variant="accent" onClick={() => installComponent(props.id)}>
            <Brand icon={brands[props.id]} size={15} mono />{t("cmp.install")} {label(props.id)}
          </Button>
        </Show>
      }>
        <div class="flex min-w-[15rem] items-center gap-3">
          <div class="flex-1">
            <ProgressBar value={st()?.progress ?? -1} />
            <div class="mt-1 text-xs text-fg2">{st()?.stage}</div>
          </div>
          <Button small variant="subtle" icon={X} onClick={() => cancelInstall(props.id)}>{t("common.cancel")}</Button>
        </div>
      </Show>
    </Show>
  );
}

function CategoryRow(props: { category: string }) {
  const cap = createMemo(() => capabilities().find((c) => c.category === props.category));
  return (
    <div class="space-y-1.5">
      <div class="flex items-center gap-2 text-sm font-medium">
        <Icon icon={catIcon[props.category] ?? Package} size={15} class="text-accent-text" />
        {t(`nav.${props.category}`)}
        <span class="ml-auto text-xs font-normal text-fg3">{cap()?.inputs?.length ?? 0} → {cap()?.outputs?.length ?? 0}</span>
      </div>
      <div class="flex flex-wrap gap-1">
        <For each={cap()?.outputs ?? []}>{(o) => <span class="badge uppercase">{o.format}</span>}</For>
      </div>
    </div>
  );
}

function Tier(props: { title: string; sub: string; ready: boolean; cats: string[]; logo: "builtin" | Id }) {
  return (
    <Card class="space-y-4 p-4">
      <div class="flex items-center gap-3">
        <Show when={props.logo !== "builtin"} fallback={
          <div class="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent-subtle text-accent-text"><Icon icon={Package} size={22} /></div>
        }>
          <BrandTile icon={brands[props.logo as Id]} />
        </Show>
        <div class="min-w-0 flex-1">
          <div class="font-semibold leading-tight">{props.title}</div>
          <div class="text-xs text-fg3">{props.sub}</div>
        </div>
      </div>
      <div>
        <Badge kind={props.ready ? "success" : "warn"}>
          <Icon icon={props.ready ? CircleCheck : CircleDashed} size={12} />{props.ready ? t("cmp.ready") : t("cmp.notReady")}
        </Badge>
      </div>
      <For each={props.cats}>{(c) => <CategoryRow category={c} />}</For>
    </Card>
  );
}

function ComponentCard(props: { id: Id }) {
  const c = () => info(props.id);
  const st = () => installs[props.id];
  const isFf = props.id === "ffmpeg";
  return (
    <Card class="space-y-4 p-4">
      <div class="flex items-center gap-3">
        <BrandTile icon={brands[props.id]} size={52} />
        <div class="min-w-0 flex-1">
          <div class="text-lg font-semibold leading-tight">{label(props.id)}</div>
          <div class="text-sm text-fg2">{isFf ? t("cmp.ffWhat") : t("cmp.loWhat")} · <span class="text-fg3">{isFf ? t("cmp.ffSize") : t("cmp.loSize")}</span></div>
        </div>
        <Badge kind={installed(props.id) ? "success" : "warn"}>
          <Icon icon={installed(props.id) ? CircleCheck : CircleDashed} size={12} />{installed(props.id) ? t("cmp.installed") : t("cmp.notInstalled")}
        </Badge>
      </div>
      <div class="grid gap-2 text-sm sm:grid-cols-2">
        <div class="flex items-start gap-2 rounded-card bg-warn-bg px-3 py-2 text-warn"><Icon icon={Minus} size={16} class="mt-0.5" /><span><b>{t("cmp.without")}:</b> {isFf ? t("cmp.ffWithout") : t("cmp.loWithout")}</span></div>
        <div class="flex items-start gap-2 rounded-card bg-success-bg px-3 py-2 text-success"><Icon icon={Check} size={16} class="mt-0.5" /><span><b>{t("cmp.with")}:</b> {isFf ? t("cmp.ffWith") : t("cmp.loWith")}</span></div>
      </div>
      <Show when={installed(props.id)}>
        <div class="selectable break-all text-xs text-fg3">{c()?.version}<br />{c()?.path} · {c()?.source ? t(`cmp.src.${c()!.source}`) : ""}</div>
      </Show>
      <Show when={st()?.error && st()?.error !== "Cancelled"}><p class="selectable text-xs text-danger">{st()?.error}</p></Show>
      <div class="flex flex-wrap items-center gap-2">
        <InstallButton id={props.id} />
        <Show when={!installed(props.id) && !st()?.running}>
          <Button variant="subtle" icon={ExternalLink} onClick={() => api.openComponentPage(props.id).catch((e) => toast.error(errorMessage(e)))}>{t("cmp.openPage")}</Button>
        </Show>
        <Show when={isFf && c()?.removable && !st()?.running}>
          <Button variant="subtle" danger icon={Trash2} onClick={async () => { try { await api.removeFfmpeg(); } catch (e) { toast.error(errorMessage(e)); } refreshComponents(); }}>{t("cmp.remove")}</Button>
        </Show>
        <span class="ml-auto text-xs text-fg3">{isFf ? t("cmp.ffNote") : t("cmp.loNote")}{!c()?.installable ? ` · ${t("cmp.winOnly")}` : ""}</span>
      </div>
    </Card>
  );
}

export function ComponentsPanel() {
  onSettled(() => { loadCaps(); });
  const both = () => installed("ffmpeg") && installed("libreoffice");
  return (
    <div class="space-y-6">
      <p class="text-sm text-fg2">{t("cmp.intro")}</p>
      <section>
        <h3 class="mb-2 px-1 text-sm font-semibold text-fg2">{t("cmp.whatWorks")}</h3>
        <div class="grid gap-3 lg:grid-cols-3">
          <Tier logo="builtin" title={t("cmp.builtin")} sub={t("cmp.builtinSub")} ready cats={["image", "data"]} />
          <Tier logo="ffmpeg" title={t("cmp.tierFf")} sub={t("cmp.tierFfSub")} ready={installed("ffmpeg")} cats={["video", "audio"]} />
          <Tier logo="libreoffice" title={t("cmp.tierLo")} sub={t("cmp.tierLoSub")} ready={installed("libreoffice")} cats={["document"]} />
        </div>
        <div class="mt-3 flex items-center gap-2 rounded-card bg-subtle px-3 py-2.5 text-sm">
          <Icon icon={both() ? CircleCheck : CircleDashed} size={16} class={both() ? "text-success" : "text-fg3"} />
          <span>{both() ? t("cmp.allReady") : t("cmp.summary")}</span>
        </div>
      </section>
      <section class="space-y-3">
        <div class="flex items-center justify-between px-1">
          <h3 class="text-sm font-semibold text-fg2">{t("cmp.install")}</h3>
          <Button small variant="subtle" icon={RefreshCw} onClick={refreshComponents}>{t("cmp.rescan")}</Button>
        </div>
        <ComponentCard id="ffmpeg" />
        <ComponentCard id="libreoffice" />
      </section>
    </div>
  );
}

export { Download };
