import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "@lucide/solid";
import { For } from "solid-js";
import { useApp } from "../../stores/context";

const COLOR = { error: "danger", warning: "warning", success: "success", info: "accent" } as const;

export function Toasts() {
  const app = useApp();
  return (
    <div class="toast-stack" aria-live="polite">
      <For each={app.toasts()}>
        {(t) => (
          <div class="toast" role="status" onPointerEnter={() => app.holdToast(t.id)} onPointerLeave={() => app.releaseToast(t.id)}>
            <span class="toast-icon" style={{ color: `var(--${COLOR[t.kind]})` }}>
              {t.kind === "error" ? <XCircle size={18} /> : t.kind === "warning" ? <AlertTriangle size={18} /> : t.kind === "success" ? <CheckCircle2 size={18} /> : <Info size={18} />}
            </span>
            <div class="min-w-0 flex-1">
              <div class="toast-title">{t.title}</div>
              {t.message && <div class="toast-msg">{t.message}</div>}
            </div>
            <button class="btn btn-subtle btn-icon btn-sm" aria-label="Dismiss" onClick={() => app.dismissToast(t.id)}><X size={14} /></button>
          </div>
        )}
      </For>
    </div>
  );
}
