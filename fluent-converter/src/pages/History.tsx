import { For, Show, createMemo, createSignal, createEffect, onSettled } from "solid-js";
import { Search, RotateCcw, ExternalLink, FolderOpen, Trash2, History as HistoryIcon } from "lucide";
import { Badge, Button, Card, ConfirmDialog, EmptyState, IconButton, PageHeader, Select, TextField } from "../components/ui";
import { api } from "../lib/tauri";
import { formatBytes, formatDate, formatDuration } from "../lib/format";
import { language, t } from "../lib/i18n";
import type { HistoryRecord } from "../lib/types";
import { run } from "../stores/queue";
import { toast } from "../stores/toast";
import { tasks } from "../stores/queue";

export default function HistoryPage() {
  const [rows, setRows] = createSignal<HistoryRecord[]>([]);
  const [search, setSearch] = createSignal("");
  const [category, setCategory] = createSignal("");
  const [status, setStatus] = createSignal("");
  const [oldest, setOldest] = createSignal(false);
  const [confirm, setConfirm] = createSignal(false);
  const [loaded, setLoaded] = createSignal(false);

  async function load() {
    const r = await run(api.historyList({ search: search(), category: category(), status: status(), oldestFirst: oldest(), limit: 500 }));
    if (r) setRows(r);
    setLoaded(true);
  }
  // reload when filters change (debounced for the search box) or a task finishes
  const finished = createMemo(() => tasks.filter((x) => x.status === "completed" || x.status === "failed").length);
  createEffect(() => [search(), category(), status(), oldest(), finished()] as const, () => {
    const h = setTimeout(load, 180);
    return () => clearTimeout(h);
  });
  onSettled(() => { load(); });

  const exists = (r: HistoryRecord) => r.status === "completed" && !!r.outputPath;

  return (
    <div>
      <PageHeader title={t("hist.title")} subtitle={`${rows().length}`}>
        <Button icon={Trash2} danger disabled={rows().length === 0} onClick={() => setConfirm(true)}>{t("hist.clear")}</Button>
      </PageHeader>

      <div class="mb-4 grid gap-2 md:grid-cols-[1fr_10rem_10rem_11rem]">
        <TextField icon={Search} value={search()} onChange={setSearch} placeholder={t("common.search")} />
        <Select value={category()} onChange={setCategory} options={[{ value: "", label: t("common.all") }, ...["image", "video", "audio", "document", "data"].map((c) => ({ value: c, label: t(`nav.${c}`) }))]} />
        <Select value={status()} onChange={setStatus} options={[{ value: "", label: t("common.all") }, ...["completed", "failed", "cancelled"].map((c) => ({ value: c, label: t(`status.${c}`) }))]} />
        <Select value={oldest() ? "old" : "new"} onChange={(v) => setOldest(v === "old")} options={[{ value: "new", label: t("hist.newest") }, { value: "old", label: t("hist.oldest") }]} />
      </div>

      <Show when={rows().length > 0 || !loaded()} fallback={<EmptyState icon={HistoryIcon} title={t("hist.empty")} />}>
        <Card class="divide-y divide-[var(--stroke)]">
          <For each={rows()}>
            {(r) => (
              <div class="flex items-center gap-3 px-4 py-2.5 text-sm anim-in">
                <div class="min-w-0 flex-1">
                  <div class="truncate" title={r.sourcePath}>{r.sourceName}</div>
                  <div class="truncate text-xs text-fg3">
                    {formatDate(r.createdAt, language())} · {formatDuration(r.durationMs)} · {formatBytes(r.inputSize)}
                    <Show when={r.status === "completed"}> → {formatBytes(r.outputSize)}</Show>
                  </div>
                  <Show when={r.error}><div class="selectable truncate text-xs text-danger" title={r.error ?? ""}>{r.error}</div></Show>
                </div>
                <span class="badge hidden uppercase md:inline-flex">{r.sourceFormat} → {r.targetFormat}</span>
                <Badge kind={r.status === "completed" ? "success" : r.status === "failed" ? "danger" : "warn"}>{t(`status.${r.status}`)}</Badge>
                <div class="flex">
                  <Show when={exists(r)}>
                    <IconButton icon={ExternalLink} tip={t("common.open")} onClick={() => run(api.openPath(r.outputPath))} />
                    <IconButton icon={FolderOpen} tip={t("common.reveal")} onClick={() => run(api.openPath(r.outputPath, true))} />
                  </Show>
                  <Show when={r.status !== "completed"}>
                    <IconButton icon={RotateCcw} tip={t("common.retry")} onClick={async () => { if (await run(api.historyRetry(r.id))) toast.success(t("conv.queued")); }} />
                  </Show>
                  <IconButton icon={Trash2} tip={t("common.delete")} onClick={async () => { await run(api.historyDelete([r.id])); load(); }} />
                </div>
              </div>
            )}
          </For>
        </Card>
      </Show>

      <ConfirmDialog open={confirm()} title={t("hist.clear")} message="All conversion records will be deleted. Converted files on disk are not touched." confirmLabel={t("hist.clear")}
        onClose={() => setConfirm(false)} onConfirm={async () => { await run(api.historyClear()); load(); }} />
    </div>
  );
}
