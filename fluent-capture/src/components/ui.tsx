import { For, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import { Icon, I } from "../lib/icons";
import { t } from "../lib/i18n";
import { toasts } from "../lib/app";

type IconName = keyof typeof I;

export function Switch(props: { checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; label?: string }) {
  return (
    <label class="switch" aria-label={props.label}>
      <input type="checkbox" role="switch" checked={props.checked} disabled={props.disabled}
        onChange={(e) => props.onChange(e.currentTarget.checked)} />
    </label>
  );
}

export function Segmented<T extends string | number>(props: {
  value: T; options: { value: T; label: string; icon?: IconName }[]; onChange: (v: T) => void;
}) {
  return (
    <div class="seg" role="radiogroup">
      <For each={props.options}>
        {(o) => (
          <button role="radio" aria-checked={props.value === o.value ? "true" : "false"} class={{ on: props.value === o.value }}
            onClick={() => props.onChange(o.value)}>
            <Show when={o.icon}><Icon n={o.icon!} size={15} /></Show>
            {o.label}
          </button>
        )}
      </For>
    </div>
  );
}

export function Select<T extends string | number>(props: {
  value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; class?: string;
}) {
  return (
    <select class={["select", props.class]} value={String(props.value)}
      onChange={(e) => {
        const raw = e.currentTarget.value;
        props.onChange((typeof props.value === "number" ? Number(raw) : raw) as T);
      }}>
      <For each={props.options}>{(o) => <option value={String(o.value)} selected={String(props.value) === String(o.value)}>{o.label}</option>}</For>
    </select>
  );
}

export function Row(props: { title: string; desc?: string; children?: JSX.Element; icon?: IconName }) {
  return (
    <div class="card-row">
      <Show when={props.icon}><Icon n={props.icon!} size={20} class="text-[var(--text2)]" /></Show>
      <div class="flex-1 min-w-0">
        <div>{props.title}</div>
        <Show when={props.desc}><div class="subtitle mt-0.5">{props.desc}</div></Show>
      </div>
      <div class="flex items-center gap-2 flex-none">{props.children}</div>
    </div>
  );
}

export function Kbd(props: { accel: string }) {
  return (
    <span class="inline-flex gap-1">
      <For each={props.accel.split("+")}>{(k) => <span class="kbd">{k === "PrintScreen" ? "PrtScn" : k}</span>}</For>
    </span>
  );
}

export function ToastHost() {
  return (
    <div class="toast-host" role="status" aria-live="polite">
      <For each={toasts()}>{(x) => <div class={["toast", { error: x.kind === "error" }]}>{x.message}</div>}</For>
    </div>
  );
}

export function ConfirmDialog(props: { title: string; body: string; confirm: string; danger?: boolean; onConfirm: () => void; onCancel: () => void }) {
  return (
    <div class="dialog-back" onClick={props.onCancel}>
      <div class="dialog" role="alertdialog" onClick={(e) => e.stopPropagation()}>
        <div class="text-[18px] font-semibold mb-2">{props.title}</div>
        <div class="subtitle mb-5">{props.body}</div>
        <div class="flex justify-end gap-2">
          <button class="btn" onClick={props.onCancel}>{t("Cancel")}</button>
          <button class={["btn", props.danger ? "btn-primary" : "btn-primary"]} onClick={props.onConfirm}>{props.confirm}</button>
        </div>
      </div>
    </div>
  );
}

export const fmtSize = (b: number) =>
  b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : b > 1024 ? `${Math.round(b / 1024)} KB` : `${b} B`;
