import { onSettled, Show } from "solid-js";
import { Portal } from "@solidjs/web";
import type { JSX } from "@solidjs/web";
import { X } from "@lucide/solid";
import { Button } from "./Button";

interface Props {
  open: boolean;
  title: string;
  width?: number;
  onClose: () => void;
  children: JSX.Element;
  footer?: JSX.Element;
}

export function Dialog(props: Props) {
  return (
    <Show when={props.open}>
      <Portal mount={document.body}>
        <DialogBody {...props} />
      </Portal>
    </Show>
  );
}

function DialogBody(props: Props) {
  let panel: HTMLDivElement | undefined;
  onSettled(() => {
    const prev = document.activeElement as HTMLElement | null;
    panel?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") props.onClose();
      if (e.key === "Tab" && panel) {
        const f = [...panel.querySelectorAll<HTMLElement>("button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])")].filter((x) => !x.hasAttribute("disabled"));
        if (f.length === 0) return;
        const first = f[0]!, last = f[f.length - 1]!;
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      prev?.focus?.();
    };
  });
  return (
    <div class="fixed inset-0 z-50 grid place-items-center anim-fade" style={{ background: "rgba(0,0,0,0.35)" }} onPointerDown={(e) => e.target === e.currentTarget && props.onClose()}>
      <div
        ref={(el) => (panel = el)}
        role="dialog"
        aria-modal="true"
        aria-label={props.title}
        tabindex="-1"
        class="anim-pop flex max-h-[88vh] flex-col rounded-dialog border border-stroke-strong outline-none"
        style={{ width: `min(${props.width ?? 520}px, 94vw)`, background: "var(--bg-solid)", "box-shadow": "var(--shadow-pop)" }}
      >
        <div class="flex items-center justify-between gap-3 px-5 pt-4 pb-2">
          <h2 class="m-0 text-[18px] font-semibold font-display">{props.title}</h2>
          <Button variant="subtle" icon size="sm" tip="Close" onClick={props.onClose}><X size={16} /></Button>
        </div>
        <div class="min-h-0 flex-1 overflow-auto px-5 py-2">{props.children}</div>
        <Show when={props.footer}>
          <div class="flex justify-end gap-2 border-t border-stroke px-5 py-3" style={{ background: "var(--subtle)" }}>{props.footer}</div>
        </Show>
      </div>
    </div>
  );
}
