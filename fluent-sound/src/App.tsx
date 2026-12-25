import { createEffect, Match, Show, Switch as SwitchFlow } from "solid-js";
import { AlertTriangle } from "@lucide/solid";
import { Button } from "./components/common/Button";
import { ConfirmDialog } from "./components/common/ConfirmDialog";
import { Spinner } from "./components/common/Spinner";
import { Toasts } from "./components/common/Toasts";
import { TooltipHost } from "./components/common/Tooltip";
import { EqualizerDialog } from "./components/equalizer/EqualizerDialog";
import { Sidebar } from "./components/layout/Sidebar";
import { TopBar } from "./components/layout/TopBar";
import { AppSessions } from "./pages/AppSessions";
import { AudioDevices } from "./pages/AudioDevices";
import { Microphone } from "./pages/Microphone";
import { Routing } from "./pages/Routing";
import { Settings } from "./pages/Settings";
import { settingsService } from "./services/settingsService";
import { createAppStore } from "./stores/app";
import { AppContext } from "./stores/context";

export default function App() {
  const store = createAppStore();
  // Once data and theme are painted (two frames), ask Rust to show the window: no startup flash.
  createEffect(
    () => store.ready(),
    (ready) => {
      if (ready) requestAnimationFrame(() => requestAnimationFrame(() => store.signalReady()));
    },
  );
  return (
    <AppContext value={store}>
      <div class="flex h-full w-full">
        <Sidebar />
        <div class="flex min-w-0 flex-1 flex-col">
          <TopBar />
          <main class="min-h-0 flex-1 overflow-auto px-4 pb-4">
            <Show when={store.ready()} fallback={<Spinner label="Reading audio devices…" />}>
              <Show
                when={!store.loadError()}
                fallback={
                  <div class="card mx-auto mt-10 flex max-w-[520px] flex-col items-center gap-3 p-8 text-center">
                    <AlertTriangle size={28} class="text-danger" />
                    <div class="text-[16px] font-semibold">Fluent Sound could not reach the Windows audio engine</div>
                    <div class="text-[13px] text-fg-3">{store.loadError()}</div>
                    <Button variant="primary" onClick={store.refresh}>Try again</Button>
                  </div>
                }
              >
                <div data-page={store.page()}>
                  <SwitchFlow>
                    <Match when={store.page() === "routing"}><div class="page-in"><Routing /></div></Match>
                    <Match when={store.page() === "devices"}><div class="page-in"><AudioDevices /></div></Match>
                    <Match when={store.page() === "microphone"}><div class="page-in"><Microphone /></div></Match>
                    <Match when={store.page() === "sessions"}><div class="page-in"><AppSessions /></div></Match>
                    <Match when={store.page() === "settings"}><div class="page-in"><Settings /></div></Match>
                  </SwitchFlow>
                </div>
              </Show>
            </Show>
          </main>
        </div>
      </div>
      <EqualizerDialog />
      <ConfirmDialog
        open={store.quitOpen()}
        title="Quit Fluent Sound?"
        message="Background routing and monitoring will stop."
        confirmLabel="Quit"
        onCancel={() => store.setQuitOpen(false)}
        onConfirm={() => settingsService.quit()}
      />
      <Toasts />
      <TooltipHost />
    </AppContext>
  );
}
