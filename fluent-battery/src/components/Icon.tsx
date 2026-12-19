import type { IconNode } from "lucide";

export function Icon(props: { n: IconNode; size?: number; class?: string }) {
  const inner = () => props.n.map(([tag, a]) => `<${tag} ${Object.entries(a).map(([k, v]) => `${k}="${v}"`).join(" ")}/>`).join("");
  return <svg class={props.class} width={props.size ?? 18} height={props.size ?? 18} viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" innerHTML={inner()} />;
}
