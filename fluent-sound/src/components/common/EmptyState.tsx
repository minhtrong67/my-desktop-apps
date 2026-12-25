import type { JSX } from "@solidjs/web";

export function EmptyState(props: { icon: JSX.Element; title: string; message?: string; action?: JSX.Element }) {
  return (
    <div class="anim-fade grid place-items-center px-6 py-14 text-center">
      <div class="mb-3 grid h-14 w-14 place-items-center rounded-full text-fg-3" style={{ background: "var(--subtle)" }}>{props.icon}</div>
      <div class="text-[15px] font-semibold">{props.title}</div>
      {props.message && <p class="mt-1 mb-3 max-w-[420px] text-[13px] text-fg-3">{props.message}</p>}
      {props.action}
    </div>
  );
}
