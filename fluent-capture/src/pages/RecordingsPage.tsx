import { For, Show, createSignal, onSettled } from "solid-js";
import { Icon } from "../lib/icons";
import { t } from "../lib/i18n";
import { api, type HistoryItem } from "../lib/ipc";
import { settings } from "../lib/app";
import { fmtSize } from "../components/ui";

export default function RecordingsPage() {
  const [items, setItems] = createSignal<HistoryItem[]>([]);
  onSettled(() => { void api.history(500).then((l) => setItems(l.filter((i) => i.kind === "video"))); });
  return (
    <>
      <h1 class="title m-0 mb-4">{t("Recordings")}</h1>
      <div class="card card-row">
        <Icon n="video" size={22} class="text-[var(--accent)]" />
        <div class="flex-1">
          <div>{t("Screen recording is planned for the next release. This build focuses on a fast, reliable screenshot experience.")}</div>
          <div class="subtitle mt-1">{t("Recording folder")}: {settings().recordingDir}</div>
        </div>
        <button class="btn" onClick={() => void api.openFolder(settings().recordingDir)}><Icon n="folder" size={16} />{t("Open folder")}</button>
      </div>
      <Show when={items().length}>
        <div class="card mt-4">
          <For each={items()}>
            {(i) => (
              <div class="card-row">
                <Icon n="film" size={20} />
                <div class="flex-1 min-w-0 truncate">{i.name}</div>
                <span class="subtitle">{fmtSize(i.size)}</span>
                <button class="icon-btn" title={t("Show in folder")} onClick={() => void api.reveal(i.path)}><Icon n="folder" size={16} /></button>
              </div>
            )}
          </For>
        </div>
      </Show>
    </>
  );
}
