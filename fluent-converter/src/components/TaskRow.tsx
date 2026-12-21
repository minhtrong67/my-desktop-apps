import { Show } from "solid-js";
import { X, RotateCcw, FolderOpen, ExternalLink, CircleCheck, CircleAlert, Ban } from "lucide";
import type { Task } from "../lib/types";
import { Badge, IconButton, ProgressBar } from "./ui";
import { Icon } from "../lib/icons";
import { formatBytes } from "../lib/format";
import { t } from "../lib/i18n";
import { api } from "../lib/tauri";
import { run, isActive } from "../stores/queue";

const kind = (s: Task["status"]) => (s === "completed" ? "success" : s === "failed" ? "danger" : s === "cancelled" ? "warn" : "accent");

export function TaskRow(props: { task: Task }) {
  return (
    <div class="card px-4 py-3 anim-in">
      <div class="flex items-center gap-3">
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-2">
            <span class="truncate font-medium" title={props.task.source}>{props.task.sourceName}</span>
            <span class="badge shrink-0 uppercase">{props.task.sourceFormat}</span>
            <span class="text-fg3">→</span>
            <span class="badge badge-accent shrink-0 uppercase">{props.task.targetFormat}</span>
          </div>
          <div class="mt-0.5 flex items-center gap-2 text-xs text-fg3">
            <span>{formatBytes(props.task.size)}</span>
            <Show when={props.task.outputSize != null && props.task.status === "completed"}>
              <span>→ {formatBytes(props.task.outputSize ?? 0)}</span>
            </Show>
          </div>
        </div>
        <Badge kind={kind(props.task.status)}>
          <Show when={props.task.status === "completed"}><Icon icon={CircleCheck} size={12} /></Show>
          <Show when={props.task.status === "failed"}><Icon icon={CircleAlert} size={12} /></Show>
          <Show when={props.task.status === "cancelled"}><Icon icon={Ban} size={12} /></Show>
          {t(`status.${props.task.status}`)}
        </Badge>
        <div class="flex shrink-0">
          <Show when={isActive(props.task)}>
            <IconButton icon={X} tip={t("common.cancel")} onClick={() => run(api.cancelTask(props.task.id))} />
          </Show>
          <Show when={props.task.status === "completed" && props.task.output}>
            <IconButton icon={ExternalLink} tip={t("common.open")} onClick={() => run(api.openPath(props.task.output!))} />
            <IconButton icon={FolderOpen} tip={t("common.reveal")} onClick={() => run(api.openPath(props.task.output!, true))} />
          </Show>
          <Show when={props.task.status === "failed" || props.task.status === "cancelled"}>
            <IconButton icon={RotateCcw} tip={t("common.retry")} onClick={() => run(api.retryTasks([props.task.id]))} />
          </Show>
        </div>
      </div>
      <Show when={props.task.status === "processing" || props.task.status === "validating"}>
        <div class="mt-2.5 flex items-center gap-3">
          <div class="flex-1"><ProgressBar value={props.task.progress} /></div>
          <span class="w-28 text-right text-xs tabular-nums text-fg2">
            {props.task.progress >= 0 ? `${Math.round(props.task.progress)}% · ` : ""}{props.task.stage}
          </span>
        </div>
      </Show>
      <Show when={props.task.status === "failed" && props.task.error}>
        <p class="selectable mt-2 whitespace-pre-wrap break-words text-xs text-danger">{props.task.error}</p>
      </Show>
    </div>
  );
}
