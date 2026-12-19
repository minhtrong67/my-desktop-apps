import { Icon } from "../lib/icons";
import { t } from "../lib/i18n";
import { api, errMsg } from "../lib/ipc";
import { toast } from "../lib/app";
import { open } from "@tauri-apps/plugin-dialog";

export default function EditorPage() {
  const pick = async () => {
    const p = await open({ multiple: false, filters: [{ name: "Images", extensions: ["png", "jpg", "jpeg", "bmp"] }] });
    if (typeof p === "string") await api.openImageFile(p).catch((e) => toast(errMsg(e), "error"));
  };
  return (
    <>
      <h1 class="title m-0 mb-4">{t("Editor")}</h1>
      <div class="card p-8 flex flex-col items-center text-center gap-3">
        <div class="capture-card"><div class="ico"><Icon n="edit" size={26} /></div></div>
        <div class="text-[18px] font-semibold">{t("Edit an image")}</div>
        <div class="subtitle max-w-[420px]">{t("Open an image to crop, annotate, blur or resize it.")}</div>
        <div class="flex gap-2 mt-2">
          <button class="btn btn-primary" onClick={() => void pick()}><Icon n="image" size={16} />{t("Open image…")}</button>
          <button class="btn" onClick={() => void api.openEditor()}>{t("Open editor")}</button>
        </div>
      </div>
    </>
  );
}
