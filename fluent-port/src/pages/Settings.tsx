import { tr } from "../lib/i18n";
import { Eye, Keyboard, Languages, RefreshCw, ShieldCheck, Sparkles, SunMoon, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Logo } from "../components/Chrome";
import { Page } from "../components/Page";
import { Button, Card, Segmented, Select, Switch } from "../components/ui";
import { relaunchAsAdmin } from "../lib/app";
import { envStore } from "../lib/scanner";
import { resetSettings, settingsStore, updateSettings, type Language, type ThemeMode } from "../lib/settings";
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
    <Page title={tr("Settings")} subtitle={tr("Everything is stored locally on this PC.")}>
      <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-8 lg:px-8">
        <div className="max-w-[760px]">
          <Group title={tr("Appearance")}>
            <Row icon={SunMoon} title={tr("Theme")} desc={tr("Light, dark, or follow Windows.")}>
              <Segmented<ThemeMode> value={s.theme} onChange={(theme) => updateSettings({ theme })} options={[{ id: "system", label: tr("System") }, { id: "light", label: tr("Light") }, { id: "dark", label: tr("Dark") }]} />
            </Row>
            <Row icon={Languages} title={tr("Language")} desc={tr("Choose the display language.")}>
              <Select<Language> value={s.language} onChange={(language) => updateSettings({ language })} width={150} label={tr("Language")} options={[
                { id: "system", label: tr("System default") }, { id: "en", label: "English" }, { id: "vi", label: "Tiếng Việt" },
              ]} />
            </Row>
          </Group>

          <Group title={tr("Monitoring")}>
            <Row icon={RefreshCw} title={tr("Auto-refresh")} desc={tr("Pauses automatically while the window is minimized.")}>
              <Switch checked={s.autoRefresh} onChange={(autoRefresh) => updateSettings({ autoRefresh })} label={tr("Auto-refresh")} />
            </Row>
            <Row title={tr("Refresh interval")} desc={tr("Longer intervals use less CPU.")}>
              <Select<number> value={s.refreshMs} onChange={(refreshMs) => updateSettings({ refreshMs })} width={120} label={tr("Refresh interval")} options={[
                { id: 1000, label: tr("1 second") }, { id: 2000, label: tr("2 seconds") }, { id: 3000, label: tr("3 seconds") }, { id: 5000, label: tr("5 seconds") }, { id: 10000, label: tr("10 seconds") }, { id: 30000, label: tr("30 seconds") },
              ]} />
            </Row>
            <Row title={tr("Include UDP endpoints")} desc={tr("Show UDP sockets alongside listening TCP ports.")}>
              <Switch checked={s.includeUdp} onChange={(includeUdp) => updateSettings({ includeUdp })} label={tr("Include UDP")} />
            </Row>
            <Row title={tr("Inspect active connections")} desc={tr("Lets the Connections page read outgoing and established TCP connections.")}>
              <Switch checked={s.inspectConnections} onChange={(inspectConnections) => updateSettings({ inspectConnections })} label={tr("Inspect connections")} />
            </Row>
            <Row icon={Eye} title={tr("Watchlist notifications")} desc={tr("Show a message when a watched port becomes occupied or free.")}>
              <Switch checked={s.notifyWatch} onChange={(notifyWatch) => updateSettings({ notifyWatch })} label={tr("Watchlist notifications")} />
            </Row>
          </Group>

          <Group title={tr("Insights and safety")}>
            <Row icon={Sparkles} title={tr("Port advice")} desc={tr("Explanations, exposure indicators and recommendations.")}>
              <Switch checked={s.advice} onChange={(advice) => updateSettings({ advice })} label={tr("Port advice")} />
            </Row>
            <Row title={tr("Confirm before terminating")} desc={tr("Ask before ending a process.")}>
              <Switch checked={s.confirmKill} onChange={(confirmKill) => updateSettings({ confirmKill })} label={tr("Confirm before terminating")} />
            </Row>
            <Row icon={ShieldCheck} title={tr("Administrator rights")} desc={env.elevated ? "Fluent Port is running as administrator." : "Needed to see every process path and to end elevated processes."}>
              {!env.elevated && <Button onClick={() => void relaunchAsAdmin()}>{tr("Restart as administrator")}</Button>}
            </Row>
          </Group>

          <Group title={tr("Keyboard shortcuts")}>
            {SHORTCUTS.map((k, i) => (
              <Row key={k.keys} icon={i === 0 ? Keyboard : undefined} title={tr(k.action)}>
                <kbd className="rounded-[4px] border border-stroke-strong bg-subtle px-2 py-0.5 text-[12px] text-fg2">{k.keys}</kbd>
              </Row>
            ))}
          </Group>

          <Group title={tr("About")}>
            <div className="flex items-center gap-4 px-4 py-4">
              <Logo size={44} />
              <div className="min-w-0 flex-1">
                <div className="text-[15px] font-semibold">Fluent Port 1.0.0</div>
                <div className="text-[12px] text-fg2">{tr("Windows port monitor. Local-first: no telemetry, no network calls.")}</div>
                <div className="mt-1 text-[12px] text-fg2">
                  {tr("Made by")} <span className="font-semibold text-accent">minhtrong67</span> {tr("with AI support from Claude.")}
                </div>
              </div>
              <Button onClick={resetSettings}>{tr("Reset settings")}</Button>
            </div>
          </Group>
        </div>
      </div>
    </Page>
  );
}
