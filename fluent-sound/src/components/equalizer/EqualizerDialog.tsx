import { AlertTriangle, Play, RotateCcw, Save, Square, Trash2 } from "@lucide/solid";
import { createMemo, createSignal, For, onSettled, Show } from "solid-js";
import { audioService } from "../../services/audioService";
import { errorMessage } from "../../services/ipc";
import { events } from "../../services/events";
import { settingsService } from "../../services/settingsService";
import { BUILTIN_EQ_PRESETS, EQ_BANDS_HZ } from "../../stores/defaults";
import { useApp } from "../../stores/context";
import { formatGain, formatHz } from "../../utils/format";
import { throttle } from "../../utils/throttle";
import { Button } from "../common/Button";
import { Dialog } from "../common/Dialog";
import { Select } from "../common/Select";
import { Slider } from "../common/Slider";
import { Switch } from "../common/Switch";

export function EqualizerDialog() {
  const app = useApp();
  return (
    <Dialog open={app.eqOpen()} title="Equalizer" width={720} onClose={() => app.setEqOpen(false)}>
      <EqualizerBody />
    </Dialog>
  );
}

function EqualizerBody() {
  const app = useApp();
  const [gains, setGains] = createSignal<number[]>([0, 0, 0, 0, 0]);
  const [enabled, setEnabled] = createSignal(false);
  const [preset, setPreset] = createSignal("Flat");
  const [source, setSource] = createSignal("");
  const [target, setTarget] = createSignal("");
  const [running, setRunning] = createSignal(false);
  const [name, setName] = createSignal("");
  const [busy, setBusy] = createSignal(false);

  const active = createMemo(() => app.devices.playback.filter((d) => d.state === "active"));
  const presets = createMemo(() => [...BUILTIN_EQ_PRESETS, ...app.prefs.eqPresets]);

  onSettled(() => {
    Promise.all([settingsService.get(), audioService.eqStatus()]).then(([s, st]) => {
      setGains(s.eq.gains);
      setEnabled(s.eq.enabled);
      setPreset(s.eq.preset);
      setSource(st.running ? st.sourceId : s.eq.sourceDeviceId);
      setTarget(st.running ? st.targetId : s.eq.targetDeviceId);
      setRunning(st.running);
    }).catch((e) => app.toast("error", "Equalizer", errorMessage(e)));
    const off = events.eqStopped((reason) => {
      setRunning(false);
      app.toast("error", "Relay stopped", reason);
    });
    return () => { off(); push.cancel(); };
  });

  const push = throttle((g: number[], en: boolean, p: string) => {
    audioService.eqSet(g, en, p).catch((e) => app.toast("error", "Equalizer", errorMessage(e)));
  }, 60);

  const apply = (g: number[], en = enabled(), p = preset()) => {
    setGains(g);
    setEnabled(en);
    setPreset(p);
    push(g, en, p);
  };
  const setBand = (i: number, v: number) => apply(gains().map((x, j) => (j === i ? Math.round(v * 2) / 2 : x)), enabled(), "Custom");
  const choose = (n: string) => {
    const p = presets().find((x) => x.name === n);
    if (p) apply([...p.gains], enabled(), p.name);
  };

  async function toggleRelay() {
    setBusy(true);
    try {
      if (running()) {
        await audioService.eqStop();
        setRunning(false);
      } else {
        await audioService.eqStart(source(), target());
        setRunning(true);
        app.toast("success", "Relay running", "Source audio is equalized.");
      }
    } catch (e) {
      app.toast("error", "Relay not started", errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function savePreset() {
    const saved = name().trim();
    try {
      const list = await settingsService.savePreset(saved, gains());
      app.setPrefs((p) => { p.eqPresets = list; });
      setPreset(saved);
      setName("");
      app.toast("success", "Preset saved", saved);
    } catch (e) {
      app.toast("error", "Preset not saved", errorMessage(e));
    }
  }
  async function deletePreset() {
    try {
      const list = await settingsService.deletePreset(preset());
      app.setPrefs((p) => { p.eqPresets = list; });
      setPreset("Custom");
    } catch (e) {
      app.toast("error", "Preset not deleted", errorMessage(e));
    }
  }

  const isUserPreset = () => app.prefs.eqPresets.some((p) => p.name === preset());

  return (
    <div class="flex flex-col gap-4 pb-2">
      <div class="card flex gap-3 p-3 text-[13px]" style={{ background: "var(--accent-soft)" }}>
        <AlertTriangle size={18} class="mt-0.5 flex-none text-accent" />
        <div class="text-fg-2">
          <b class="text-fg">Relay equalizer.</b> Route apps to a <b>source</b> device (use a virtual cable such as VB-Cable).
          Fluent Sound equalizes it and plays it on the <b>target</b> device. Only audio sent to the source is affected.
        </div>
      </div>

      <div class="grid grid-cols-[1fr_1fr_auto] items-end gap-3">
        <label class="flex flex-col gap-1 text-[12px] text-fg-3">Source (apps are routed here)
          <Select label="Equalizer source device" value={source()} disabled={running()} onChange={setSource}
            options={[{ value: "", label: "Choose a device…" }, ...active().map((d) => ({ value: d.id, label: d.name }))]} />
        </label>
        <label class="flex flex-col gap-1 text-[12px] text-fg-3">Target (you listen here)
          <Select label="Equalizer target device" value={target()} disabled={running()} onChange={setTarget}
            options={[{ value: "", label: "Choose a device…" }, ...active().map((d) => ({ value: d.id, label: d.name, disabled: d.id === source() }))]} />
        </label>
        <Button variant={running() ? "standard" : "primary"} disabled={busy() || (!running() && (!source() || !target() || source() === target()))} onClick={toggleRelay}>
          {running() ? <Square size={14} /> : <Play size={14} />}{running() ? "Stop" : "Start relay"}
        </Button>
      </div>
      <Show when={!running()}><p class="m-0 text-[12px] text-fg-3">Relay stopped.</p></Show>

      <div class="card flex items-center justify-between p-3">
        <div class="font-semibold">Enable equalizer</div>
        <Switch label="Enable equalizer" checked={enabled()} onChange={(v) => apply(gains(), v)} />
      </div>

      <div class="card p-4" style={{ opacity: enabled() ? 1 : 0.6 }}>
        <div class="flex items-stretch gap-3">
          <div class="flex flex-col justify-between py-[26px] text-right text-[11px] tabular-nums text-fg-3" aria-hidden="true">
            <span>+12</span><span>0</span><span>−12</span>
          </div>
          <div class="flex flex-1 items-end justify-around gap-2">
            <For each={EQ_BANDS_HZ}>
              {(hz, i) => (
                <div class="flex w-[64px] flex-col items-center gap-2">
                  <span class="text-[12px] tabular-nums text-fg-2">{formatGain(gains()[i()]!)}</span>
                  <Slider vertical min={-12} max={12} step={0.5} value={gains()[i()]!} label={`${formatHz(hz)} gain`} wheelStep={0.5} onInput={(v) => setBand(i(), v)} />
                  <span class="text-[12px] font-semibold">{formatHz(hz)}</span>
                </div>
              )}
            </For>
          </div>
        </div>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <Select class="w-[170px]" label="Preset" value={presets().some((p) => p.name === preset()) ? preset() : "Custom"} onChange={choose}
          options={[{ value: "Custom", label: "Custom", disabled: true }, ...presets().map((p) => ({ value: p.name, label: p.name }))]} />
        <Button onClick={() => apply([0, 0, 0, 0, 0], enabled(), "Flat")}><RotateCcw size={14} />Reset (Flat)</Button>
        <div class="flex-1" />
        <input class="input w-[150px]" placeholder="Preset name" aria-label="New preset name" value={name()} onInput={(e) => setName(e.currentTarget.value)} />
        <Button disabled={!name().trim()} onClick={savePreset}><Save size={14} />Save preset</Button>
        <Show when={isUserPreset()}><Button variant="danger" icon tip="Delete this preset" onClick={deletePreset}><Trash2 size={14} /></Button></Show>
      </div>
    </div>
  );
}
