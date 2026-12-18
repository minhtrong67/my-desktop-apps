import { Eye, Keyboard, Layers, RefreshCw, ShieldCheck, Sparkles, SunMoon, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Logo } from "../components/Chrome";
import { Page } from "../components/Page";
import { Button, Card, Segmented, Select, Switch } from "../components/ui";
import { relaunchAsAdmin } from "../lib/app";
import { envStore } from "../lib/scanner";
import { resetSettings, settingsStore, updateSettings, type Effect, type ThemeMode } from "../lib/settings";
import { SHORTCUTS } from "../lib/shortcuts";
import { useStore } from "../lib/store";

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-6">
      <h2 className="mb-2 text-[14px] font-semibold">{title}</h2>
      <Card className="divide-y divide-stroke">{children}</Card>
    </section>
  );
}

function Row({ icon: Icon, title, desc, children }: { icon?: LucideIcon; title: string; desc?: string; children?: ReactNode }) {
  return (
    <div className="flex min-h-[64px] items-center gap-4 px-4 py-3">
      {Icon && <Icon size={18} strokeWidth={1.75} className="shrink-0 text-fg2" />}
      <div className="min-w-0 flex-1">
        <div className="text-[14px]">{title}</div>
        {desc && <div className="text-[12px] text-fg2">{desc}</div>}
      </div>
      {children}
    </div>
  );
}

export function SettingsPage() {
  const s = useStore(settingsStore);
  const env = useStore(envStore);

  return (
    <Page title="Settings" subtitle="Everything is stored locally on this PC.">
      <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-8 lg:px-8">
        <div className="max-w-[760px]">
          <Group title="Appearance">
            <Row icon={SunMoon} title="Theme" desc="Light, dark, or follow Windows.">
              <Segmented<ThemeMode> value={s.theme} onChange={(theme) => updateSettings({ theme })} options={[{ id: "system", label: "System" }, { id: "light", label: "Light" }, { id: "dark", label: "Dark" }]} />
            </Row>
            <Row icon={Layers} title="Window material" desc="Mica and Mica Alt need Windows 11. Acrylic may slow window resizing.">
              <Select<Effect> value={s.effect} onChange={(effect) => updateSettings({ effect })} width={150} label="Window material" options={[
                { id: "mica", label: "Mica" }, { id: "mica-alt", label: "Mica Alt" }, { id: "acrylic", label: "Acrylic" }, { id: "none", label: "Solid" },
              ]} />
            </Row>
          </Group>

          <Group title="Monitoring">
            <Row icon={RefreshCw} title="Auto-refresh" desc="Pauses automatically while the window is minimized.">
              <Switch checked={s.autoRefresh} onChange={(autoRefresh) => updateSettings({ autoRefresh })} label="Auto-refresh" />
            </Row>
            <Row title="Refresh interval" desc="Longer intervals use less CPU.">
              <Select<number> value={s.refreshMs} onChange={(refreshMs) => updateSettings({ refreshMs })} width={120} label="Refresh interval" options={[
                { id: 1000, label: "1 second" }, { id: 2000, label: "2 seconds" }, { id: 3000, label: "3 seconds" }, { id: 5000, label: "5 seconds" }, { id: 10000, label: "10 seconds" }, { id: 30000, label: "30 seconds" },
              ]} />
            </Row>
            <Row title="Include UDP endpoints" desc="Show UDP sockets alongside listening TCP ports.">
              <Switch checked={s.includeUdp} onChange={(includeUdp) => updateSettings({ includeUdp })} label="Include UDP" />
            </Row>
            <Row title="Inspect active connections" desc="Lets the Connections page read outgoing and established TCP connections.">
              <Switch checked={s.inspectConnections} onChange={(inspectConnections) => updateSettings({ inspectConnections })} label="Inspect connections" />
            </Row>
            <Row icon={Eye} title="Watchlist notifications" desc="Show a message when a watched port becomes occupied or free.">
              <Switch checked={s.notifyWatch} onChange={(notifyWatch) => updateSettings({ notifyWatch })} label="Watchlist notifications" />
            </Row>
          </Group>

          <Group title="Insights and safety">
            <Row icon={Sparkles} title="Port advice" desc="Explanations, exposure indicators and recommendations.">
              <Switch checked={s.advice} onChange={(advice) => updateSettings({ advice })} label="Port advice" />
            </Row>
            <Row title="Confirm before terminating" desc="Ask before ending a process.">
              <Switch checked={s.confirmKill} onChange={(confirmKill) => updateSettings({ confirmKill })} label="Confirm before terminating" />
            </Row>
            <Row icon={ShieldCheck} title="Administrator rights" desc={env.elevated ? "Fluent Port is running as administrator." : "Needed to see every process path and to end elevated processes."}>
              {!env.elevated && <Button onClick={() => void relaunchAsAdmin()}>Restart as administrator</Button>}
            </Row>
          </Group>

          <Group title="Keyboard shortcuts">
            {SHORTCUTS.map((k, i) => (
              <Row key={k.keys} icon={i === 0 ? Keyboard : undefined} title={k.action}>
                <kbd className="rounded-[4px] border border-stroke-strong bg-subtle px-2 py-0.5 text-[12px] text-fg2">{k.keys}</kbd>
              </Row>
            ))}
          </Group>

          <Group title="About">
            <div className="flex items-center gap-4 px-4 py-4">
              <Logo size={44} />
              <div className="min-w-0 flex-1">
                <div className="text-[15px] font-semibold">Fluent Port 1.0.0</div>
                <div className="text-[12px] text-fg2">Windows port monitor. Local-first: no telemetry, no network calls.</div>
                <div className="mt-1 text-[12px] text-fg2">
                  Made by <span className="font-semibold text-accent">minhtrong67</span> with AI support from Claude.
                </div>
              </div>
              <Button onClick={resetSettings}>Reset settings</Button>
            </div>
          </Group>
        </div>
      </div>
    </Page>
  );
}
