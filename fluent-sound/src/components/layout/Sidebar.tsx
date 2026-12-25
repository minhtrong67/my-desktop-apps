import { AppWindow, Mic, Settings as SettingsIcon, Speaker, Waypoints } from "@lucide/solid";
import { For } from "solid-js";
import type { JSX } from "@solidjs/web";
import type { PageId } from "../../types";
import { useApp } from "../../stores/context";
import { Logo } from "./Logo";

const ITEMS: { id: PageId; label: string; icon: () => JSX.Element }[] = [
  { id: "routing", label: "Routing", icon: () => <Waypoints size={18} /> },
  { id: "devices", label: "Audio Devices", icon: () => <Speaker size={18} /> },
  { id: "microphone", label: "Microphone", icon: () => <Mic size={18} /> },
  { id: "sessions", label: "App Sessions", icon: () => <AppWindow size={18} /> },
];

export function Sidebar() {
  const app = useApp();
  const collapsed = () => app.navCollapsed();
  return (
    <nav
      aria-label="Main navigation"
      class="flex flex-none flex-col gap-1 overflow-hidden p-2"
      style={{ width: collapsed() ? "56px" : "228px", transition: "width 220ms cubic-bezier(.2,.8,.2,1)" }}
    >
      <div class="mb-2 flex h-12 items-center gap-3 px-1.5">
        <Logo />
        <div class="min-w-0" style={{ opacity: collapsed() ? 0 : 1, transition: "opacity 140ms" }}>
          <div class="font-display text-[15px] leading-tight font-semibold">Fluent Sound</div>
          <div class="truncate text-[11px] text-fg-3">Every app, its own output.</div>
        </div>
      </div>

      <For each={ITEMS}>
        {(it) => (
          <button class="nav-item tip" data-tip={collapsed() ? it.label : undefined} aria-current={app.page() === it.id ? "page" : undefined} onClick={() => app.setPage(it.id)}>
            <span class="flex-none">{it.icon()}</span>
            <span class="truncate">{it.label}</span>
          </button>
        )}
      </For>

      <div class="flex-1" />
      <button class="nav-item tip" data-tip={collapsed() ? "Settings" : undefined} aria-current={app.page() === "settings" ? "page" : undefined} onClick={() => app.setPage("settings")}>
        <span class="flex-none"><SettingsIcon size={18} /></span>
        <span class="truncate">Settings</span>
      </button>
      <div class="truncate px-3 pb-1 text-[11px] text-fg-3" style={{ opacity: collapsed() ? 0 : 1 }}>
        Version {app.info()?.version ?? "—"}
      </div>
    </nav>
  );
}
