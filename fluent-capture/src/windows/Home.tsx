import { For, Match, Switch, createSignal, onSettled } from "solid-js";
import { listen } from "@tauri-apps/api/event";
import { Icon, I } from "../lib/icons";
import { t } from "../lib/i18n";
import { ToastHost } from "../components/ui";
import { useAppChrome } from "../lib/app";
import HomePage from "../pages/HomePage";
import HistoryPage from "../pages/HistoryPage";
import EditorPage from "../pages/EditorPage";
import RecordingsPage from "../pages/RecordingsPage";
import SettingsPage from "../pages/SettingsPage";

type Page = "home" | "history" | "editor" | "recordings" | "settings";
const PAGES: Page[] = ["home", "history", "editor", "recordings", "settings"];
const NAV: { id: Page; label: string; icon: keyof typeof I }[] = [
  { id: "home", label: "Home", icon: "home" },
  { id: "history", label: "Capture History", icon: "history" },
  { id: "editor", label: "Editor", icon: "edit" },
  { id: "recordings", label: "Recordings", icon: "video" },
];

function initialPage(): Page {
  const p = new URLSearchParams(location.hash.slice(1)).get("page") as Page | null;
  return p && PAGES.includes(p) ? p : "home";
}

export default function Home() {
  useAppChrome(true);
  const [page, setPage] = createSignal<Page>(initialPage());
  onSettled(() => {
    let un: (() => void) | undefined;
    void listen<string>("navigate", (e) => PAGES.includes(e.payload as Page) && setPage(e.payload as Page)).then((u) => (un = u));
    return () => un?.();
  });

  const NavBtn = (p: { id: Page; label: string; icon: keyof typeof I }) => (
    <button class={["nav-item reveal", { on: page() === p.id }]} aria-current={page() === p.id ? "page" : undefined} onClick={() => setPage(p.id)}>
      <Icon n={p.icon} size={18} />
      <span>{t(p.label)}</span>
    </button>
  );

  return (
    <div class="flex h-full mica-tint">
      <nav class="w-[232px] flex-none flex flex-col p-3 gap-1">
        <div class="flex items-center gap-2.5 px-2 py-3 mb-2">
          <img src="/logo.png" alt="" width="28" height="28" draggable={false} />
          <span class="font-semibold text-[15px]">Fluent Capture</span>
        </div>
        <For each={NAV}>{(n) => <NavBtn id={n.id} label={n.label} icon={n.icon} />}</For>
        <div class="flex-1" />
        <NavBtn id="settings" label="Settings" icon="settings" />
      </nav>
      <main class="flex-1 min-w-0 overflow-y-auto overflow-x-hidden pr-4 pb-6 pt-4">
        <div class="max-w-[920px] mx-auto pl-2">
          <Switch>
            <Match when={page() === "home"}><div class="page"><HomePage go={(p) => setPage(p as Page)} /></div></Match>
            <Match when={page() === "history"}><div class="page"><HistoryPage /></div></Match>
            <Match when={page() === "editor"}><div class="page"><EditorPage /></div></Match>
            <Match when={page() === "recordings"}><div class="page"><RecordingsPage /></div></Match>
            <Match when={page() === "settings"}><div class="page"><SettingsPage /></div></Match>
          </Switch>
        </div>
      </main>
      <ToastHost />
    </div>
  );
}
