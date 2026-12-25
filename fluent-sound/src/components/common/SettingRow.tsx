import type { JSX } from "@solidjs/web";
import { Show } from "solid-js";

export function SettingsSection(props: { title: string; description?: string; children: JSX.Element }) {
  return (
    <section class="mb-6">
      <h3 class="m-0 mb-2 px-1 text-[13px] font-semibold text-fg-2">{props.title}</h3>
      <Show when={props.description}><p class="m-0 mb-2 px-1 text-[12px] text-fg-3">{props.description}</p></Show>
      <div class="card divide-y divide-stroke overflow-hidden">{props.children}</div>
    </section>
  );
}

export function SettingRow(props: { title: string; description?: string; icon?: JSX.Element; children?: JSX.Element; disabled?: boolean }) {
  return (
    <div class={["flex min-h-[56px] items-center gap-4 px-4 py-2.5", { "opacity-50": props.disabled }]}>
      <Show when={props.icon}><div class="flex-none text-fg-2">{props.icon}</div></Show>
      <div class="min-w-0 flex-1">
        <div class="text-[14px]">{props.title}</div>
        <Show when={props.description}><div class="text-[12px] text-fg-3">{props.description}</div></Show>
      </div>
      <div class="flex flex-none items-center gap-2">{props.children}</div>
    </div>
  );
}
