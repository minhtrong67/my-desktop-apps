import { For } from "solid-js";

interface Props {
  value: string;
  label: string;
  options: { value: string; label: string; disabled?: boolean }[];
  disabled?: boolean;
  class?: string;
  onChange: (v: string) => void;
}

export function Select(props: Props) {
  return (
    <select
      class={["input", props.class]}
      aria-label={props.label}
      disabled={props.disabled}
      value={props.value}
      onChange={(e) => props.onChange(e.currentTarget.value)}
    >
      <For each={props.options}>
        {(o) => (
          <option value={o.value} disabled={o.disabled} selected={o.value === props.value}>
            {o.label}
          </option>
        )}
      </For>
    </select>
  );
}
