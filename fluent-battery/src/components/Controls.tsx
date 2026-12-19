import { createSignal, For, onSettled, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import type { IconNode } from "lucide";
import { ChevronDown, Check, Minus, Plus, Info, TriangleAlert, LoaderCircle } from "lucide";
import { Icon } from "./Icon";
import { t } from "../i18n";

export const Card = (p: { class?: string; hover?: boolean; children: JSX.Element }) =>
  <div class={`card ${p.hover ? "hover" : ""} ${p.class ?? ""}`}>{p.children}</div>;

export const CardTitle = (p: { icon?: IconNode; children: JSX.Element }) =>
  <h2><Show when={p.icon}><Icon n={p.icon!} size={18} /></Show>{p.children}</h2>;

export const PageHeader = (p: { title: string; sub?: string; children?: JSX.Element }) =>
  <div class="phead"><div><h1>{p.title}</h1><Show when={p.sub}><p>{p.sub}</p></Show></div><div class="actions">{p.children}</div></div>;

export const Chip = (p: { kind?: "ok" | "warn" | "bad" | "neutral"; icon?: IconNode; children: JSX.Element }) =>
  <span class={`chip ${p.kind ?? ""}`}><Show when={p.icon}><Icon n={p.icon!} size={13} /></Show>{p.children}</span>;

export function Button(p: { kind?: "accent" | "subtle" | "danger"; icon?: IconNode; busy?: boolean; disabled?: boolean; onClick?: () => void; children: JSX.Element }) {
  return (
    <button class={`btn ${p.kind ?? ""}`} disabled={p.disabled || p.busy} onClick={() => p.onClick?.()}>
      <Show when={p.busy} fallback={<Show when={p.icon}><Icon n={p.icon!} size={16} /></Show>}><Icon n={LoaderCircle} size={16} class="spin" /></Show>
      {p.children}
    </button>
  );
}

export function Switch(p: { on: boolean; set: (v: boolean) => void; label: string }) {
  return (
    <button class={`sw ${p.on ? "on" : ""}`} role="switch" aria-checked={p.on ? "true" : "false"} aria-label={p.label} onClick={() => p.set(!p.on)}>
      <span class="st">{p.on ? "On" : "Off"}</span><span class="track" />
    </button>
  );
}

export function Segmented<T extends string | number>(p: { value: T; options: { value: T; label: string; icon?: IconNode }[]; set: (v: T) => void }) {
  return (
    <div class="seg" role="tablist">
      <For each={p.options}>{(o) =>
        <button role="tab" aria-selected={p.value === o.value ? "true" : "false"} class={p.value === o.value ? "on" : ""} onClick={() => p.set(o.value)}>
          <Show when={o.icon}><Icon n={o.icon!} size={14} /></Show>{o.label}
        </button>}
      </For>
    </div>
  );
}

export function NumberBox(p: { value: number; min: number; max: number; step?: number; unit?: string; set: (v: number) => void }) {
  const clamp = (n: number) => Math.min(p.max, Math.max(p.min, Number.isFinite(n) ? n : p.min));
  const step = () => p.step ?? 1;
  return (
    <div class="nb">
      <button aria-label="decrease" onClick={() => p.set(clamp(p.value - step()))}><Icon n={Minus} size={14} /></button>
      <input type="number" value={p.value} onChange={(e) => p.set(clamp(+e.currentTarget.value))} />
      <Show when={p.unit}><span class="u">{p.unit}</span></Show>
      <button aria-label="increase" onClick={() => p.set(clamp(p.value + step()))}><Icon n={Plus} size={14} /></button>
    </div>
  );
}

export function Select(p: { value: string; options: { value: string; label: string }[]; set: (v: string) => void }) {
  const [open, setOpen] = createSignal(false);
  onSettled(() => {
    const close = () => setOpen(false);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  });
  const label = () => p.options.find((o) => o.value === p.value)?.label ?? "";
  return (
    <div class="dd" onClick={(e) => e.stopPropagation()}>
      <button class="btn" aria-haspopup="listbox" aria-expanded={open() ? "true" : "false"} onClick={() => setOpen(!open())}>{label()}<Icon n={ChevronDown} size={14} /></button>
      <Show when={open()}>
        <div class="list" role="listbox">
          <For each={p.options}>{(o) =>
            <button role="option" class={o.value === p.value ? "on" : ""} onClick={() => { p.set(o.value); setOpen(false); }}>
              {o.label}<Show when={o.value === p.value}><Icon n={Check} size={14} /></Show>
            </button>}
          </For>
        </div>
      </Show>
    </div>
  );
}

export const SettingRow = (p: { icon?: IconNode; title: string; desc?: string; children?: JSX.Element }) =>
  <div class="row">
    <Show when={p.icon}><Icon n={p.icon!} size={20} class="ico" /></Show>
    <div class="grow"><div class="t">{p.title}</div><Show when={p.desc}><div class="d">{p.desc}</div></Show></div>
    <div class="ctl">{p.children}</div>
  </div>;

export const Kv = (p: { k: string; children: JSX.Element }) => <div class="kv"><span>{p.k}</span><span>{p.children}</span></div>;

export const Empty = (p: { icon: IconNode; title: string; sub?: string }) =>
  <div class="empty"><Icon n={p.icon} size={36} /><div style={{ "font-weight": 600, color: "var(--text)" }}>{p.title}</div><Show when={p.sub}><div>{p.sub}</div></Show></div>;

export const InfoBar = (p: { warn?: boolean; children: JSX.Element }) =>
  <div class={`info ${p.warn ? "warn" : ""}`}><Icon n={p.warn ? TriangleAlert : Info} size={18} /><div>{p.children}</div></div>;

export function ConfirmDialog(p: { title: string; body: string; confirm: string; onConfirm: () => void; onCancel: () => void }) {
  return (
    <div class="scrim" onClick={() => p.onCancel()}>
      <div class="dlg" role="alertdialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        <h3>{p.title}</h3><p class="muted">{p.body}</p>
        <div class="actions"><Button kind="danger" onClick={p.onConfirm}>{p.confirm}</Button><Button onClick={p.onCancel}>{t("cancel")}</Button></div>
      </div>
    </div>
  );
}
