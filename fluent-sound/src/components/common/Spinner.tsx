import { Loader2 } from "@lucide/solid";

export function Spinner(props: { label?: string }) {
  return (
    <div class="grid place-items-center gap-2 py-16 text-fg-3" role="status">
      <Loader2 size={26} class="spin" />
      {props.label && <span class="text-[13px]">{props.label}</span>}
    </div>
  );
}
