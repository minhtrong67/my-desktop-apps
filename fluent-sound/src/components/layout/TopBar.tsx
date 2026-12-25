import { PanelLeft, RefreshCw, Search, Settings as SettingsIcon, SlidersVertical, X } from "@lucide/solid";
import { Show } from "solid-js";
import { useApp } from "../../stores/context";
import { Button } from "../common/Button";
import { Segmented } from "../common/Segmented";

const TITLES: Record<string, string> = {
  routing: "Routing",
  devices: "Audio Devices",
  microphone: "Microphone",
  sessions: "App Sessions",
  settings: "Settings",
};

export function TopBar() {
  const app = useApp();
  return (
    <header class="flex h-14 flex-none items-center gap-2 px-4">
      <Button variant="subtle" icon tip="Toggle sidebar" onClick={app.toggleNav}>
        <PanelLeft size={18} />
      </Button>
      <h1 class="m-0 font-display text-[20px] font-semibold whitespace-nowrap">{TITLES[app.page()]}</h1>

      <div class="flex-1" />

      <Show when={app.page() !== "settings"}>
        <div class="relative w-[240px] min-w-[130px] shrink">
          <Search size={14} class="pointer-events-none absolute top-[9px] left-2.5 text-fg-3" />
          <input
            class="input w-full !pl-8 !pr-8"
            type="search"
            placeholder="Search"
            aria-label="Search applications and devices"
            value={app.search()}
            onInput={(e) => app.setSearch(e.currentTarget.value)}
          />
          <Show when={app.search()}>
            <button class="absolute top-1 right-1 grid h-6 w-6 place-items-center rounded text-fg-3 hover:bg-subtle" aria-label="Clear search" onClick={() => app.setSearch("")}><X size={14} /></button>
          </Show>
        </div>
        <Segmented
          label="Filter"
          value={app.settings.activeOnly ? "active" : "all"}
          options={[{ value: "active", label: "Active" }, { value: "all", label: "All" }]}
          onChange={(v) => app.updateSettings({ activeOnly: v === "active" })}
        />
      </Show>

      <Button variant="subtle" icon tip="Refresh devices and sessions" onClick={app.refresh} disabled={app.refreshing()}>
        <RefreshCw size={17} class={app.refreshing() ? "spin" : ""} />
      </Button>
      <Button variant="subtle" icon tip="Equalizer" onClick={() => app.setEqOpen(true)}><SlidersVertical size={17} /></Button>
      <Button variant="subtle" icon tip="Settings" onClick={() => app.setPage("settings")}><SettingsIcon size={17} /></Button>
    </header>
  );
}
