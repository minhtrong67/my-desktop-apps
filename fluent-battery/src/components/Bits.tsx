import type { JSX } from "@solidjs/web";
export const Row = (p: { k: string; children: JSX.Element }) => <div class="row"><span class="sub">{p.k}</span><span>{p.children}</span></div>;
export const Toggle = (p: { on: boolean; set: (v: boolean) => void; label: string }) =>
  <button class={`tog ${p.on ? "on" : ""}`} role="switch" aria-checked={p.on ? "true" : "false"} aria-label={p.label} onClick={() => p.set(!p.on)} />;
