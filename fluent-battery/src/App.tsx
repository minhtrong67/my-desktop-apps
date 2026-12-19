import { createEffect, createMemo, createSignal, For, onSettled, Show, Switch, Match } from "solid-js";
import { Cpu, HeartPulse, History as HistoryIcon, LayoutDashboard, PanelLeft, Settings as SettingsIcon, Sparkles, Stethoscope, TriangleAlert, CircleCheck } from "lucide";
import { Icon } from "./components/Icon";
import { Logo } from "./components/Logo";
import { applyWindow, battery, error, getS, initStore, setError, settings, toast } from "./store";
import { t } from "./i18n";
import Dashboard from "./pages/Dashboard";
import Health from "./pages/Health";
import History from "./pages/History";
import Diagnostics from "./pages/Diagnostics";
import Care from "./pages/Care";
import System from "./pages/System";
import Settings from "./pages/Settings";

const NAV = [["dashboard", LayoutDashboard], ["health", HeartPulse], ["history", HistoryIcon], ["diagnostics", Stethoscope], ["care", Sparkles], ["system", Cpu], ["settings", SettingsIcon]] as const;

export default function App() {
  const [page, setPage] = createSignal<string>("dashboard");
  const [collapsed, setCollapsed] = createSignal(window.innerWidth < 900);
  const [sysDark, setSysDark] = createSignal(matchMedia("(prefers-color-scheme: dark)").matches);
  onSettled(() => {
    initStore();
    const mq = matchMedia("(prefers-color-scheme: dark)");
    const onMq = () => setSysDark(mq.matches);
    const onResize = () => { if (window.innerWidth < 760) setCollapsed(true); };
    mq.addEventListener("change", onMq); window.addEventListener("resize", onResize);
    return () => { mq.removeEventListener("change", onMq); window.removeEventListener("resize", onResize); };
  });
  const dark = createMemo(() => { settings(); const th = getS("theme"); return th === "dark" || (th === "system" && sysDark()); });
  createEffect(() => [dark(), getS("accent"), getS("density"), getS("theme"), getS("effect")] as const, ([d, a, dens, th, ef]) => {
    const r = document.documentElement;
    r.dataset.theme = d ? "dark" : "light"; r.dataset.density = dens; r.style.setProperty("--accent", a);
    applyWindow(th, ef);
  });
  const go = (id: string) => { setPage(id); if (window.innerWidth < 820) setCollapsed(true); };
  const b = () => battery();

  return (
    <div class="shell">
      <nav class={`nav-pane ${collapsed() ? "collapsed" : ""}`} aria-label="Navigation">
        <button class="nav" onClick={() => setCollapsed(!collapsed())} aria-label="Toggle navigation"><Icon n={PanelLeft} size={20} /></button>
        <div class="brand"><Logo size={28} /><span class="lbl">Fluent Battery</span></div>
        <For each={NAV}>{(n) =>
          <button class={`nav ${page() === n[0] ? "on" : ""}`} onClick={() => go(n[0])} aria-current={page() === n[0] ? "page" : undefined} title={t(n[0])}>
            <Icon n={n[1]} size={20} /><span class="lbl">{t(n[0])}</span>
          </button>}
        </For>
        <span style={{ flex: 1 }} /><div class="sm lbl" style={{ padding: "0 12px" }}>v1.0.0</div>
      </nav>
      <div class="main">
        <Show when={error()}>
          <div class="info warn" style={{ margin: "10px 24px 0" }}><Icon n={TriangleAlert} size={18} /><div style={{ flex: 1 }}>{error()}</div><button class="btn subtle" onClick={() => setError(undefined)}>✕</button></div>
        </Show>
        <div class="scroll"><div class="container">
          <Switch>
            <Match when={page() === "dashboard"}><Dashboard /></Match>
            <Match when={page() === "health"}><Health /></Match>
            <Match when={page() === "history"}><History /></Match>
            <Match when={page() === "diagnostics"}><Diagnostics /></Match>
            <Match when={page() === "care"}><Care /></Match>
            <Match when={page() === "system"}><System /></Match>
            <Match when={page() === "settings"}><Settings /></Match>
          </Switch>
        </div></div>
        <div class="statusbar">
          <span><i class={`dot ${b()?.present ? "" : "off"}`} />{b() ? (b()!.present ? `${b()!.percent ?? "—"}% · ${t(b()!.status)}` : t("notDetected")) : t("loading")}</span>
          <span>{b()?.present ? t("detected") : ""}</span>
          <span style={{ "margin-left": "auto" }}>{t("lastRefresh")}: {b() ? new Date(b()!.readAt * 1000).toLocaleTimeString() : "—"}</span>
        </div>
      </div>
      <Show when={toast()}><div class="toast"><Icon n={CircleCheck} size={18} />{toast()}</div></Show>
    </div>
  );
}
