import { For, Show, onSettled } from "solid-js";
import { ArrowRight } from "lucide";
import { Badge, Card, PageHeader } from "../components/ui";
import { Icon } from "../lib/icons";
import { t } from "../lib/i18n";
import { go, navItems, type PageId } from "../stores/nav";
import { capabilities, loadCaps } from "../stores/caps";

const ids: PageId[] = ["image", "video", "audio", "document", "data"];

export default function AllConverters() {
  onSettled(() => { loadCaps(); });
  const cap = (id: string) => capabilities().find((c) => c.category === id);
  return (
    <div>
      <PageHeader title={t("nav.all")} subtitle={t("ov.sub")} />
      <div class="grid gap-4 md:grid-cols-2">
        <For each={ids}>
          {(id) => (
            <Card class="card-hover cursor-pointer p-4" onClick={() => go(id)}>
              <div class="flex items-center gap-3">
                <div class="grid h-10 w-10 place-items-center rounded-lg bg-accent-subtle text-accent-text">
                  <Icon icon={navItems.find((n) => n.id === id)!.icon} size={20} />
                </div>
                <div class="min-w-0 flex-1">
                  <div class="font-semibold">{t(`nav.${id}`)}</div>
                  <div class="truncate text-xs text-fg3">{(cap(id)?.inputs ?? []).slice(0, 8).join(", ")}</div>
                </div>
                <Show when={cap(id)?.requires}><Badge kind="warn">{cap(id)?.requires}</Badge></Show>
                <Icon icon={ArrowRight} size={16} class="text-fg3" />
              </div>
            </Card>
          )}
        </For>
      </div>
    </div>
  );
}
