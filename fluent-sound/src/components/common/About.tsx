import { ExternalLink, Scale } from "@lucide/solid";
import { openUrl } from "@tauri-apps/plugin-opener";
import { createSignal, For, Show } from "solid-js";
import { useApp } from "../../stores/context";
import { Logo } from "../layout/Logo";
import { Button } from "./Button";

const AUTHOR = "minhtrong67";
const AUTHOR_URL = "https://github.com/minhtrong67";

const LICENSES = [
  ["Tauri", "MIT / Apache-2.0"], ["SolidJS", "MIT"], ["Tailwind CSS", "MIT"],
  ["Lucide", "ISC"], ["windows-rs", "MIT / Apache-2.0"], ["Rust", "MIT / Apache-2.0"],
];

function ClaudeMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" class="flex-none">
      <g stroke="#D97757" stroke-width="2.2" stroke-linecap="round">
        <For each={[0, 30, 60, 90, 120, 150]}>
          {(a) => <line x1="12" y1="3" x2="12" y2="21" transform={`rotate(${a} 12 12)`} />}
        </For>
      </g>
      <circle cx="12" cy="12" r="3.2" fill="#D97757" />
    </svg>
  );
}

export function About() {
  const app = useApp();
  const [licenses, setLicenses] = createSignal(false);
  return (
    <section class="mb-6" aria-label="About">
      <h3 class="m-0 mb-2 px-1 text-[13px] font-semibold text-fg-2">About</h3>
      <div class="card overflow-hidden">
        <div class="flex flex-col items-center gap-2 px-5 pt-6 pb-5 text-center">
          <Logo size={72} />
          <div class="mt-1 font-display text-[22px] font-semibold">Fluent Sound</div>
          <p class="m-0 max-w-[380px] text-[13px] text-fg-2">Send each app to its own output and control its volume. Free and open source.</p>
          <span class="pill">Version {app.info()?.version ?? "—"}</span>
        </div>
        <div class="grid grid-cols-2 gap-px border-t border-stroke" style={{ background: "var(--stroke)" }}>
          <div class="flex flex-col items-center gap-1.5 p-3" style={{ background: "var(--card)" }}>
            <span class="text-[12px] text-fg-3">Author</span>
            <Button size="sm" onClick={() => openUrl(AUTHOR_URL)}>{AUTHOR}<ExternalLink size={13} /></Button>
          </div>
          <div class="flex flex-col items-center gap-1.5 p-3" style={{ background: "var(--card)" }}>
            <span class="text-[12px] text-fg-3">AI support</span>
            <span class="flex h-7 items-center gap-2 text-[13px] font-semibold"><ClaudeMark />Claude Sonnet 5.5</span>
          </div>
        </div>
        <div class="flex items-center justify-between gap-3 border-t border-stroke px-4 py-2.5">
          <span class="flex items-center gap-2 text-[13px]"><Scale size={16} />Open source · MIT</span>
          <Button size="sm" variant="subtle" aria-expanded={licenses() ? "true" : "false"} onClick={() => setLicenses(!licenses())}>{licenses() ? "Hide licenses" : "Licenses"}</Button>
        </div>
        <Show when={licenses()}>
          <div class="anim-fade border-t border-stroke px-4 py-2 text-[12px]">
            <For each={LICENSES}>{([n, l]) => <div class="flex justify-between py-0.5"><span>{n}</span><span class="text-fg-3">{l}</span></div>}</For>
          </div>
        </Show>
      </div>
    </section>
  );
}
