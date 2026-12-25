import { AlertTriangle, LayoutGrid, Network, RotateCcw, Volume2, VolumeX, X } from "@lucide/solid";
import { createSignal, Match, Show, Switch as SwitchFlow } from "solid-js";
import { Button } from "../components/common/Button";
import { ConfirmDialog } from "../components/common/ConfirmDialog";
import { Segmented } from "../components/common/Segmented";
import { MatrixView } from "../components/matrix/MatrixView";
import { NodeGraphView } from "../components/node-graph/NodeGraphView";
import { useApp } from "../stores/context";

export function Routing() {
  const app = useApp();
  const [confirmReset, setConfirmReset] = createSignal(false);
  return (
    <div class="flex flex-col gap-3">
      <Show when={app.routingCap() && !app.routingCap()!.supported}>
        <div class="card flex gap-3 p-3" style={{ "border-color": "var(--warning)" }}>
          <AlertTriangle size={18} class="mt-0.5 flex-none text-warning" />
          <div class="text-[13px]">
            <b>Routing isn't available.</b>
            <div class="text-fg-2">{app.routingCap()!.detail} Volume and mute still work.</div>
          </div>
        </div>
      </Show>
      <Show when={app.routeError()}>
        <div class="card flex items-start gap-3 p-3" style={{ "border-color": "var(--danger)" }}>
          <AlertTriangle size={18} class="mt-0.5 flex-none text-danger" />
          <div class="flex-1 text-[13px]"><b>Routing failed.</b> <span class="text-fg-2">{app.routeError()}</span></div>
          <Button variant="subtle" icon size="sm" tip="Dismiss" onClick={() => app.setRouteError(null)}><X size={14} /></Button>
        </div>
      </Show>

      <div class="flex flex-wrap items-center gap-2">
        <Segmented
          label="Routing view"
          value={app.settings.routingView}
          options={[
            { value: "matrix", label: "Matrix", icon: () => <LayoutGrid size={14} /> },
            { value: "graph", label: "Node graph", icon: () => <Network size={14} /> },
          ]}
          onChange={(v) => app.updateSettings({ routingView: v })}
        />
        <div class="flex-1" />
        <Button size="sm" onClick={() => app.muteAll(true)}><VolumeX size={14} />Mute all</Button>
        <Button size="sm" onClick={() => app.muteAll(false)}><Volume2 size={14} />Unmute all</Button>
        <Button size="sm" variant="danger" onClick={() => setConfirmReset(true)}><RotateCcw size={14} />Reset all routing</Button>
      </div>

      <SwitchFlow>
        <Match when={app.settings.routingView === "matrix"}><MatrixView /></Match>
        <Match when={app.settings.routingView === "graph"}><NodeGraphView /></Match>
      </SwitchFlow>

      <ConfirmDialog
        open={confirmReset()}
        title="Reset all routing?"
        message="Apps will follow the Windows default device again."
        confirmLabel="Reset routing"
        danger
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => { setConfirmReset(false); app.resetRouting(); }}
      />
    </div>
  );
}
