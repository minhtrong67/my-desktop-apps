import { For, Show, createMemo, createSignal, onSettled } from "solid-js";
import { save } from "@tauri-apps/plugin-dialog";
import { Icon } from "../lib/icons";
import { t } from "../lib/i18n";
import { api, errMsg, thumbUrl, type HistoryItem } from "../lib/ipc";
import { toast } from "../lib/app";
import { ConfirmDialog, MoreMenu, Segmented, Select, fmtSize } from "../components/ui";

const when = (ms: number) => new Date(ms).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

export default function HistoryPage() {
  const [items, setItems] = createSignal<HistoryItem[]>([]);
  const [q, setQ] = createSignal("");
  const [kind, setKind] = createSignal<"all" | "image" | "video">("all");
  const [sort, setSort] = createSignal<"new" | "old">("new");
  const [del, setDel] = createSignal<HistoryItem | null>(null);

  const reload = () => api.history(500).then(setItems).catch((e) => toast(errMsg(e), "error"));
  onSettled(() => { void reload(); });

  const shown = createMemo(() => {
    const s = q().trim().toLowerCase();
    const l = items().filter((i) => (kind() === "all" || i.kind === kind()) && (!s || i.name.toLowerCase().includes(s)));
    return sort() === "new" ? l : [...l].reverse();
  });

  const guard = (p: Promise<unknown>, ok?: string) => p.then(() => ok && toast(ok)).catch((e) => toast(errMsg(e), "error"));
  const saveAs = async (i: HistoryItem) => {
    const dest = await save({ defaultPath: i.name });
    if (dest) await guard(api.saveCopyOf(i.path, dest), t("Saved"));
  };

  return (
    <>
      <h1 class="title m-0 mb-4">{t("Capture History")}</h1>
      <div class="flex flex-wrap gap-2 items-center mb-4">
        <div class="relative flex-1 min-w-[200px]">
          <Icon n="search" size={15} class="absolute left-3 top-[9px] text-[var(--text3)]" />
          <input class="input w-full" style={{ "padding-left": "34px" }} placeholder={t("Search captures")} value={q()}
            onInput={(e) => setQ(e.currentTarget.value)} />
        </div>
        <Segmented value={kind()} onChange={setKind}
          options={[{ value: "all", label: t("All") }, { value: "image", label: t("Images") }, { value: "video", label: t("Videos") }]} />
        <Select value={sort()} onChange={setSort} options={[{ value: "new", label: t("Newest") }, { value: "old", label: t("Oldest") }]} />
      </div>

      <Show when={shown().length} fallback={
        <div class="card p-10 text-center">
          <Icon n="images" size={32} class="mx-auto text-[var(--text3)]" />
          <div class="mt-3 font-semibold">{t("Nothing here yet")}</div>
          <div class="subtitle">{t("Screenshots you save appear here.")}</div>
        </div>}>
        <div class="grid gap-3" style={{ "grid-template-columns": "repeat(auto-fill, minmax(210px, 1fr))" }}>
          <For each={shown()} keyed={(i) => i.path}>
            {(i) => (
              <div class="card overflow-hidden reveal hist-card">
                <div class="aspect-[16/10] bg-[var(--hover)] grid place-items-center overflow-hidden">
                  <Show when={i().kind === "image"} fallback={<Icon n="film" size={30} class="text-[var(--text3)]" />}>
                    <img src={thumbUrl(i().path)} loading="lazy" decoding="async" alt="" class="w-full h-full object-cover"
                      onDblClick={() => void guard(api.openDefault(i().path))} />
                  </Show>
                </div>
                <div class="p-3">
                  <div class="truncate font-medium" title={i().name}>{i().name}</div>
                  <div class="subtitle mt-0.5 truncate">{when(i().modified)}</div>
                  <div class="subtitle truncate">
                    <Show when={i().width}>{i().width}×{i().height} · </Show>{fmtSize(i().size)}
                  </div>
                  <div class="flex items-center gap-0.5 mt-2 -ml-1.5">
                    <button class="icon-btn" title={t("Open")} onClick={() => void guard(api.openDefault(i().path))}><Icon n="eye" size={16} /></button>
                    <Show when={i().kind === "image"}>
                      <button class="icon-btn" title={t("Copy")} onClick={() => void guard(api.copyFileImage(i().path), t("Copied"))}><Icon n="copy" size={16} /></button>
                    </Show>
                    <div class="flex-1" />
                    <MoreMenu label={t("More")} items={[
                      ...(i().kind === "image" ? [{ icon: "edit" as const, label: t("Open in editor"), onClick: () => void guard(api.openImageFile(i().path)) }] : []),
                      { icon: "folder", label: t("Show in folder"), onClick: () => void api.reveal(i().path) },
                      { icon: "save", label: t("Save as…"), onClick: () => void saveAs(i()) },
                      { icon: "trash", label: t("Delete"), onClick: () => setDel(i()), danger: true, separatorBefore: true },
                    ]} />
                  </div>
                </div>
              </div>
            )}
          </For>
        </div>
      </Show>

      <Show when={del()}>
        {(d) => (
          <ConfirmDialog title={t("Move to the Recycle Bin?")} body={`${d().name}\n${t("The file will be moved to the Recycle Bin.")}`}
            confirm={t("Delete")} onCancel={() => setDel(null)}
            onConfirm={() => { const it = d(); setDel(null); void guard(api.deleteCapture(it.path).then(reload)); }} />
        )}
      </Show>
    </>
  );
}
