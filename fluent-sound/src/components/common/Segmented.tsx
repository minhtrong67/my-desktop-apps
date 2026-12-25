import { For } from "solid-js";
import type { JSX } from "@solidjs/web";

interface Option<T extends string> {
  value: T;
  label: string;
  icon?: () => JSX.Element;
}

interface Props<T extends string> {
  value: T;
  options: Option<T>[];
  label: string;
  onChange: (v: T) => void;
}

export function Segmented<T extends string>(props: Props<T>) {
  return (
    <div class="seg" role="group" aria-label={props.label}>
      <For each={props.options}>
        {(o) => (
          <button type="button" aria-pressed={props.value === o.value ? "true" : "false"} onClick={() => props.onChange(o.value)}>
            {o.icon?.()}
            {o.label}
          </button>
        )}
      </For>
    </div>
  );
}
