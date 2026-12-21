import { For, Show, type Component } from "solid-js";
import type { JSX } from "@solidjs/web";
import { Portal } from "@solidjs/web";
import type { IconNode } from "lucide";
import { X, CircleAlert, Inbox } from "lucide";
import { Icon } from "../lib/icons";
import { t } from "../lib/i18n";

type BtnProps = {
  variant?: "default" | "accent" | "subtle";
  danger?: boolean;
  small?: boolean;
  icon?: IconNode;
  tip?: string;
  class?: string;
  disabled?: boolean;
  type?: "button" | "submit";
  onClick?: (e: MouseEvent) => void;
  children?: JSX.Element;
};

export function Button(props: BtnProps) {
  return (
    <button
      type={props.type ?? "button"}
      class={["btn", { "btn-accent": props.variant === "accent", "btn-subtle": props.variant === "subtle", "btn-danger": props.danger, "btn-sm": props.small }, props.class]}
      disabled={props.disabled}
      data-tip={props.tip}
      onClick={(e) => props.onClick?.(e)}
    >
      <Show when={props.icon}>{(ic) => <Icon icon={ic()} size={16} />}</Show>
      {props.children}
    </button>
  );
}

export function IconButton(props: { icon: IconNode; tip: string; onClick?: (e: MouseEvent) => void; danger?: boolean; disabled?: boolean; class?: string; side?: "right" | "left" }) {
  return (
    <button
      type="button"
      class={["btn btn-subtle btn-icon", { "btn-danger": props.danger }, props.class]}
      aria-label={props.tip}
      data-tip={props.tip}
      data-tip-side={props.side}
      disabled={props.disabled}
      onClick={(e) => props.onClick?.(e)}
    >
      <Icon icon={props.icon} size={16} />
    </button>
  );
}

export function Toggle(props: { checked: boolean; onChange: (v: boolean) => void; label?: string; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      class="switch"
      aria-checked={String(props.checked) as "true" | "false"}
      aria-label={props.label}
      disabled={props.disabled}
      onClick={() => props.onChange(!props.checked)}
    />
  );
}

export function Checkbox(props: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <label class="flex items-center gap-2 text-sm">
      <input type="checkbox" class="chk" checked={props.checked} onChange={(e) => props.onChange(e.currentTarget.checked)} />
      {props.label}
    </label>
  );
}

export function Select<T extends string | number>(props: { value: T; options: { value: T; label: string; disabled?: boolean }[]; onChange: (v: T) => void; class?: string; disabled?: boolean }) {
  return (
    <select
      class={["field", props.class]}
      value={String(props.value)}
      disabled={props.disabled}
      onChange={(e) => {
        const raw = e.currentTarget.value;
        const found = props.options.find((o) => String(o.value) === raw);
        if (found) props.onChange(found.value);
      }}
    >
      <For each={props.options}>{(o) => <option value={String(o.value)} disabled={o.disabled}>{o.label}</option>}</For>
    </select>
  );
}

export function Segmented<T extends string>(props: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div class="seg" role="group">
      <For each={props.options}>
        {(o) => (
          <button type="button" aria-pressed={String(props.value === o.value) as "true" | "false"} onClick={() => props.onChange(o.value)}>
            {o.label}
          </button>
        )}
      </For>
    </div>
  );
}

export function Slider(props: { value: number; min: number; max: number; step?: number; onChange: (v: number) => void; format?: (v: number) => string }) {
  const pct = () => ((props.value - props.min) / (props.max - props.min)) * 100;
  return (
    <div class="flex items-center gap-3 w-full">
      <input
        type="range"
        min={props.min}
        max={props.max}
        step={props.step ?? 1}
        value={props.value}
        style={{ "--pct": `${pct()}%` }}
        onInput={(e) => props.onChange(Number(e.currentTarget.value))}
      />
      <span class="w-14 text-right text-sm tabular-nums text-fg2">{props.format ? props.format(props.value) : props.value}</span>
    </div>
  );
}

export function NumberField(props: { value: number | undefined; onChange: (v: number | undefined) => void; placeholder?: string; min?: number; max?: number; step?: number; class?: string; suffix?: string }) {
  return (
    <div class={["flex items-center gap-2", props.class]}>
      <input
        class="field"
        type="number"
        inputmode="decimal"
        min={props.min}
        max={props.max}
        step={props.step}
        placeholder={props.placeholder}
        value={props.value ?? ""}
        onChange={(e) => {
          const v = e.currentTarget.value.trim();
          props.onChange(v === "" ? undefined : Number(v));
        }}
      />
      <Show when={props.suffix}><span class="text-sm text-fg3">{props.suffix}</span></Show>
    </div>
  );
}

export function TextField(props: { value: string; onChange: (v: string) => void; placeholder?: string; icon?: IconNode; class?: string; onEnter?: () => void }) {
  return (
    <div class={["relative", props.class]}>
      <Show when={props.icon}>
        {(ic) => <Icon icon={ic()} size={15} class="absolute left-2.5 top-1/2 -translate-y-1/2 text-fg3" />}
      </Show>
      <input
        class="field"
        style={{ "padding-left": props.icon ? "2rem" : undefined }}
        value={props.value}
        placeholder={props.placeholder}
        onInput={(e) => props.onChange(e.currentTarget.value)}
        onKeyDown={(e) => e.key === "Enter" && props.onEnter?.()}
      />
    </div>
  );
}

export function ProgressBar(props: { value: number }) {
  return (
    <div class={["progress", { indeterminate: props.value < 0 }]} role="progressbar" aria-valuenow={props.value < 0 ? undefined : Math.round(props.value)}>
      <i style={props.value < 0 ? undefined : { width: `${Math.min(100, props.value)}%` }} />
    </div>
  );
}

export function ProgressRing(props: { size?: number }) {
  return (
    <svg class="spin" width={props.size ?? 20} height={props.size ?? 20} viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="3" stroke-linecap="round">
      <path d="M12 3a9 9 0 1 0 9 9" />
    </svg>
  );
}

export const Card: Component<{ class?: string; children?: JSX.Element; onClick?: () => void }> = (props) => (
  <div class={["card", props.class]} onClick={() => props.onClick?.()}>{props.children}</div>
);

export function Badge(props: { kind?: "success" | "danger" | "warn" | "accent"; children?: JSX.Element }) {
  return <span class={["badge", props.kind ? `badge-${props.kind}` : undefined]}>{props.children}</span>;
}

export function EmptyState(props: { icon?: IconNode; title: string; hint?: string; children?: JSX.Element }) {
  return (
    <div class="flex flex-col items-center justify-center gap-2 py-14 text-center anim-in">
      <div class="grid h-14 w-14 place-items-center rounded-full bg-subtle text-fg3"><Icon icon={props.icon ?? Inbox} size={26} /></div>
      <div class="font-semibold">{props.title}</div>
      <Show when={props.hint}><div class="max-w-md text-sm text-fg2">{props.hint}</div></Show>
      {props.children}
    </div>
  );
}

export function ErrorState(props: { message: string }) {
  return (
    <div class="flex items-start gap-2 rounded-card bg-danger-bg p-3 text-sm text-danger">
      <Icon icon={CircleAlert} size={16} class="mt-0.5" />
      <span class="selectable">{props.message}</span>
    </div>
  );
}

export function Dialog(props: { open: boolean; title: string; onClose: () => void; children?: JSX.Element; actions?: JSX.Element; width?: string }) {
  return (
    <Show when={props.open}>
      <Portal>
        <div class="fixed inset-0 z-50 grid place-items-center p-6" style={{ background: "var(--scrim)" }} onClick={(e) => e.target === e.currentTarget && props.onClose()}
          onKeyDown={(e) => e.key === "Escape" && props.onClose()}>
          <div class="flyout pop-in w-full" style={{ "max-width": props.width ?? "26rem" }} role="dialog" aria-modal="true" aria-label={props.title}>
            <div class="flex items-center justify-between px-5 pt-4">
              <h2 class="text-lg font-semibold">{props.title}</h2>
              <IconButton icon={X} tip={t("common.close")} onClick={props.onClose} />
            </div>
            <div class="px-5 py-3 text-sm">{props.children}</div>
            <Show when={props.actions}>
              <div class="flex justify-end gap-2 rounded-b-card border-t border-line px-5 py-3">{props.actions}</div>
            </Show>
          </div>
        </div>
      </Portal>
    </Show>
  );
}

export function ConfirmDialog(props: { open: boolean; title: string; message: string; confirmLabel: string; danger?: boolean; onConfirm: () => void; onClose: () => void }) {
  return (
    <Dialog
      open={props.open}
      title={props.title}
      onClose={props.onClose}
      actions={
        <>
          <Button onClick={props.onClose}>{t("common.cancel")}</Button>
          <Button variant="accent" onClick={() => { props.onClose(); props.onConfirm(); }}>{props.confirmLabel}</Button>
        </>
      }
    >
      <p class="text-fg2">{props.message}</p>
    </Dialog>
  );
}

/** A row in a settings or option group: label + description on the left, control on the right. */
export function Row(props: { title: string; desc?: string; children?: JSX.Element; stack?: boolean }) {
  return (
    <div class={["flex gap-4 px-4 py-3", props.stack ? "flex-col" : "items-center justify-between"]}>
      <div class="min-w-0">
        <div class="text-sm">{props.title}</div>
        <Show when={props.desc}><div class="text-xs text-fg3 mt-0.5">{props.desc}</div></Show>
      </div>
      <div class={props.stack ? "w-full" : "w-[min(20rem,50%)] flex justify-end"}>{props.children}</div>
    </div>
  );
}

export function Group(props: { title?: string; children?: JSX.Element }) {
  return (
    <section class="mb-5">
      <Show when={props.title}><h3 class="mb-2 px-1 text-sm font-semibold text-fg2">{props.title}</h3></Show>
      <div class="card divide-y divide-[var(--stroke)]">{props.children}</div>
    </section>
  );
}

export function PageHeader(props: { title: string; subtitle?: string; children?: JSX.Element }) {
  return (
    <header class="mb-5 flex items-end justify-between gap-4">
      <div>
        <h1 class="text-2xl font-semibold tracking-tight">{props.title}</h1>
        <Show when={props.subtitle}><p class="mt-1 text-sm text-fg2">{props.subtitle}</p></Show>
      </div>
      <div class="flex items-center gap-2">{props.children}</div>
    </header>
  );
}

