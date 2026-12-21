import type { IconNode } from "lucide";

const cache = new WeakMap<IconNode, string>();

function toSvg(node: IconNode): string {
  let s = cache.get(node);
  if (!s) {
    s = node
      .map(([tag, attrs]) => `<${tag} ${Object.entries(attrs).map(([k, v]) => `${k}="${String(v)}"`).join(" ")}/>`)
      .join("");
    cache.set(node, s);
  }
  return s;
}

export function Icon(props: { icon: IconNode; size?: number; class?: string; stroke?: number }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={props.size ?? 18}
      height={props.size ?? 18}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width={props.stroke ?? 1.75}
      stroke-linecap="round"
      stroke-linejoin="round"
      class={["shrink-0", props.class]}
      aria-hidden="true"
      innerHTML={toSvg(props.icon)}
    />
  );
}
