import { For, Show, createMemo, createSignal } from "solid-js";
import { Ban, RotateCcw, CheckCheck, Trash2, ListChecks } from "lucide";
import { Button, ConfirmDialog, EmptyState, PageHeader, ProgressBar } from "../components/ui";
import { TaskRow } from "../components/TaskRow";
import { api } from "../lib/tauri";
import { t } from "../lib/i18n";
import { tasks, replaceTasks, run, isActive, overallProgress } from "../stores/queue";

export default function Queue() {
  const [confirm, setConfirm] = createSignal(false);
  const active = createMemo(() => tasks.filter(isActive).length);
  const failed = createMemo(() => tasks.filter((x) => x.status === "failed").length);
  const done = createMemo(() => tasks.filter((x) => x.status === "completed" || x.status === "failed" || x.status === "cancelled").length);
  const overall = createMemo(() => overallProgress(tasks));
  const ordered = createMemo(() => [...tasks].reverse());

  return (
    <div>
      <PageHeader title={t("queue.title")} subtitle={`${active()} · ${tasks.length}`}>
        <Button icon={Ban} disabled={active() === 0} onClick={() => run(api.cancelAll())}>{t("queue.cancelAll")}</Button>
        <Button icon={RotateCcw} disabled={failed() === 0} onClick={async () => {
          const r = await run(api.retryTasks(tasks.filter((x) => x.status === "failed").map((x) => x.id)));
          if (r) replaceTasks(r);
        }}>{t("queue.retryFailed")}</Button>
        <Button icon={CheckCheck} disabled={done() === 0} onClick={async () => { const r = await run(api.removeFinished()); if (r) replaceTasks(r); }}>{t("queue.removeDone")}</Button>
        <Button icon={Trash2} danger disabled={tasks.length === 0} onClick={() => setConfirm(true)}>{t("queue.clear")}</Button>
      </PageHeader>

      <Show when={overall() !== null}>
        <div class="card mb-4 px-4 py-3">
          <div class="mb-2 flex justify-between text-sm"><span>{t("queue.overall")}</span><span class="tabular-nums text-fg2">{Math.round(overall()!)}%</span></div>
          <ProgressBar value={overall()!} />
        </div>
      </Show>

      <Show when={tasks.length > 0} fallback={<EmptyState icon={ListChecks} title={t("queue.empty")} />}>
        <div class="space-y-2"><For each={ordered()}>{(task) => <TaskRow task={task} />}</For></div>
      </Show>

      <ConfirmDialog open={confirm()} title={t("queue.clear")} message="Running tasks will be cancelled and all entries removed from the list." confirmLabel={t("queue.clear")}
        onClose={() => setConfirm(false)} onConfirm={async () => { const r = await run(api.clearQueue()); if (r) replaceTasks(r); }} />
    </div>
  );
}
