import { For, Show, Switch, Match, Loading, Errored, createMemo, createSignal, lazy, onSettled } from "solid-js";
import { Minus, Square, Copy, X, Search, Bell, PanelLeftClose, PanelLeftOpen } from "lucide";
import { Icon } from "../lib/icons";
import { ProgressBar, ErrorState, ProgressRing } from "./ui";
import { t } from "../lib/i18n";
import { win, api } from "../lib/tauri";
import { navItems, page, setPage, go, type PageId } from "../stores/nav";
import { settings, updateSettings } from "../stores/settings";
import { tasks, isActive, overallProgress } from "../stores/queue";
import { toasts, dismiss } from "../stores/toast";
import { CircleCheck, CircleAlert, Info } from "lucide";
import { TaskRow } from "./TaskRow";

const Overview = lazy(() => import("../pages/Overview"));
const Converter = lazy(() => import("../pages/Converter"));
const AllConverters = lazy(() => import("../pages/AllConverters"));
const Utilities = lazy(() => import("../pages/Utilities"));
const Queue = lazy(() => import("../pages/Queue"));
const HistoryPage = lazy(() => import("../pages/History"));
const Presets = lazy(() => import("../pages/Presets"));
const SettingsPage = lazy(() => import("../pages/Settings"));

/** Warm the page chunks right after first paint so navigation never shows a loading flash. */
export function preloadPages() {
  const run = () => { import("../pages/Converter"); import("../pages/Settings"); import("../pages/Queue"); import("../pages/History"); import("../pages/Presets"); import("../pages/Utilities"); import("../pages/AllConverters"); };
  const w = window as unknown as { requestIdleCallback?: (cb: () => void) => void };
  if (w.requestIdleCallback) w.requestIdleCallback(run); else setTimeout(run, 300);
}

const converterPages: PageId[] = ["image", "video", "audio", "document", "data"];

function TitleBar() {
  const [maxed, setMaxed] = createSignal(false);
  onSettled(() => {
    const sync = () => win.isMaximized().then(setMaxed).catch(() => {});
    sync();
    let un: (() => void) | undefined;
    win.onResized(sync).then((u) => (un = u));
    return () => un?.();
  });
  const [q, setQ] = createSignal("");
  const [focus, setFocus] = createSignal(false);
  const [bell, setBell] = createSignal(false);
  const results = createMemo(() => {
    const s = q().trim().toLowerCase();
    if (!s) return [];
    return navItems.filter((n) => t(`nav.${n.id}`).toLowerCase().includes(s) || n.id.includes(s)).slice(0, 6);
  });
  const finished = createMemo(() => tasks.filter((x) => !isActive(x)).slice(-8).reverse());
  const activeCount = createMemo(() => tasks.filter(isActive).length);

  const jump = (id: PageId) => { setQ(""); setFocus(false); go(id); };

  return (
    <div class="relative flex h-10 shrink-0 items-center" data-tauri-drag-region>
      <div class={["sidebar flex items-center gap-2 overflow-hidden pl-3 pr-2 pointer-events-none", { collapsed: settings.sidebarCollapsed }]} style={{ width: settings.sidebarCollapsed ? "3.6rem" : "15rem" }}>
        <img src="/favicon.svg" width="18" height="18" alt="" />
        <span class="nav-label text-xs">Fluent Converter</span>
      </div>
      <div class="pointer-events-none flex-1" />
      <div class="absolute left-1/2 top-1 w-[min(26rem,40vw)] -translate-x-1/2">
        <div class="relative">
          <Icon icon={Search} size={14} class="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-fg3" />
          <input
            class="field !min-h-[28px] !pl-8 text-[13px]"
            placeholder={`${t("common.search")}… (Ctrl+F)`}
            id="global-search"
            value={q()}
            onInput={(e) => setQ(e.currentTarget.value)}
            onFocus={() => setFocus(true)}
            onBlur={() => setTimeout(() => setFocus(false), 120)}
            onKeyDown={(e) => { if (e.key === "Enter" && results()[0]) jump(results()[0]!.id); if (e.key === "Escape") { setQ(""); e.currentTarget.blur(); } }}
          />
          <Show when={focus() && results().length > 0}>
            <div class="flyout pop-in absolute left-0 right-0 top-9 z-50 p-1">
              <For each={results()}>
                {(n) => (
                  <button class="nav-item !h-9" onMouseDown={() => jump(n.id)}>
                    <Icon icon={n.icon} size={16} />{t(`nav.${n.id}`)}
                  </button>
                )}
              </For>
            </div>
          </Show>
        </div>
      </div>
      <div class="relative flex h-full items-center pr-1">
        <button class="btn btn-subtle btn-icon relative" aria-label="Notifications" data-tip="Notifications" onClick={() => setBell(!bell())}>
          <Icon icon={Bell} size={16} />
          <Show when={activeCount() > 0}><span class="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-accent" /></Show>
        </button>
        <Show when={bell()}>
          <div class="fixed inset-0 z-40" onClick={() => setBell(false)} />
          <div class="flyout pop-in absolute right-2 top-10 z-50 w-[26rem] max-w-[90vw] p-3">
            <div class="mb-2 text-sm font-semibold">Notifications</div>
            <Show when={finished().length > 0} fallback={<p class="py-6 text-center text-sm text-fg3">{t("queue.empty")}</p>}>
              <div class="flex max-h-80 flex-col gap-2 overflow-auto"><For each={finished()}>{(task) => <TaskRow task={task} />}</For></div>
            </Show>
          </div>
        </Show>
      </div>
      <div class="flex h-full">
        <button class="grid w-[46px] place-items-center hover:bg-subtle" aria-label="Minimize" onClick={() => win.minimize()}><Icon icon={Minus} size={14} /></button>
        <button class="grid w-[46px] place-items-center hover:bg-subtle" aria-label="Maximize" onClick={() => win.toggleMaximize()}>
          <Icon icon={maxed() ? Copy : Square} size={12} />
        </button>
        <button class="grid w-[46px] place-items-center hover:bg-[#c42b1c] hover:text-white" aria-label="Close" onClick={() => win.close()}><Icon icon={X} size={14} /></button>
      </div>
    </div>
  );
}

function Sidebar() {
  const groups: ("workspace" | "library" | "app")[] = ["workspace", "library", "app"];
  const activeCount = createMemo(() => tasks.filter(isActive).length);
  return (
    <nav class={["sidebar flex shrink-0 flex-col gap-1 px-2 pb-2", { collapsed: settings.sidebarCollapsed }]} style={{ width: settings.sidebarCollapsed ? "3.6rem" : "15rem" }}>
      <For each={groups}>
        {(g) => (
          <div class="mb-1">
            <Show when={g !== "app" && g !== "workspace"} fallback={<Show when={g === "workspace"}><div class="nav-label h-6 px-3 pt-2 text-xs text-fg3">{t(`nav.${g}`)}</div></Show>}>
              <div class="nav-label h-6 px-3 pt-2 text-xs text-fg3">{t(`nav.${g}`)}</div>
            </Show>
            <For each={navItems.filter((n) => n.group === g)}>
              {(n) => (
                <button
                  class="nav-item"
                  aria-current={page() === n.id ? "page" : undefined}
                  data-tip={settings.sidebarCollapsed ? t(`nav.${n.id}`) : undefined}
                  data-tip-side="right"
                  onClick={() => setPage(n.id)}
                >
                  <Icon icon={n.icon} size={18} />
                  <span class="nav-label flex-1">{t(`nav.${n.id}`)}</span>
                  <Show when={n.id === "queue" && activeCount() > 0}>
                    <span class="badge badge-accent nav-label">{activeCount()}</span>
                  </Show>
                </button>
              )}
            </For>
          </div>
        )}
      </For>
      <div class="mt-auto">
        <button class="nav-item" data-tip={settings.sidebarCollapsed ? "Expand" : undefined} data-tip-side="right" onClick={() => updateSettings({ sidebarCollapsed: !settings.sidebarCollapsed })}>
          <Icon icon={settings.sidebarCollapsed ? PanelLeftOpen : PanelLeftClose} size={18} />
          <span class="nav-label">Collapse</span>
        </button>
      </div>
    </nav>
  );
}

function PageView() {
  return (
    <Switch>
      <Match when={page() === "overview"}><Overview /></Match>
      <Match when={page() === "all"}><AllConverters /></Match>
      <Match when={converterPages.includes(page())}><Show when={page()} keyed>{(p) => <Converter category={p} />}</Show></Match>
      <Match when={page() === "utilities"}><Utilities /></Match>
      <Match when={page() === "queue"}><Queue /></Match>
      <Match when={page() === "history"}><HistoryPage /></Match>
      <Match when={page() === "presets"}><Presets /></Match>
      <Match when={page() === "settings"}><SettingsPage /></Match>
    </Switch>
  );
}

export function Shell() {
  const overall = createMemo(() => overallProgress(tasks));
  return (
    <div class="flex h-full flex-col">
      <TitleBar />
      <div class="flex min-h-0 flex-1">
        <Sidebar />
        <main class="relative min-w-0 flex-1 overflow-hidden rounded-tl-xl border-l border-t border-line bg-layer">
          <Show when={overall() !== null}>
            <div class="absolute inset-x-0 top-0 z-10" title={t("queue.overall")}><ProgressBar value={overall()!} /></div>
          </Show>
          <div class="scroll-y h-full px-8 py-6">
            <Errored fallback={(err, reset) => <div class="space-y-3"><ErrorState message={String(err())} /><button class="btn" onClick={reset}>{t("common.retry")}</button></div>}>
              <Loading fallback={<div class="grid h-60 place-items-center opacity-0 [animation:fade-in_200ms_400ms_forwards]"><ProgressRing size={28} /></div>} on={page()}>
                <div class="anim-in mx-auto max-w-[68rem]" id={`page-${page()}`}><PageView /></div>
              </Loading>
            </Errored>
          </div>
        </main>
      </div>
      <div class="pointer-events-none fixed bottom-5 right-5 z-[70] flex flex-col gap-2">
        <For each={toasts}>
          {(item) => (
            <div class="flyout pop-in pointer-events-auto flex max-w-sm items-start gap-2.5 px-3.5 py-2.5 text-sm" onClick={() => dismiss(item.id)}>
              <Icon icon={item.kind === "success" ? CircleCheck : item.kind === "error" ? CircleAlert : Info} size={16}
                class={item.kind === "success" ? "text-success mt-0.5" : item.kind === "error" ? "text-danger mt-0.5" : "text-accent-text mt-0.5"} />
              <span class="selectable break-words">{item.text}</span>
            </div>
          )}
        </For>
      </div>
    </div>
  );
}

export { api };
