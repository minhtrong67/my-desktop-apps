import { useCallback, useEffect, useState } from "react";
import {
  ArrowClockwise20Regular,
  Delete20Regular,
  Folder20Regular,
  FolderOpen20Regular,
  Play20Filled,
  VideoClip24Regular,
  VideoClip48Regular,
} from "@fluentui/react-icons";
import { api, type Recording } from "../api";
import { formatDuration, formatSize } from "../i18n";
import { useApp } from "../store";
import { Card } from "../ui";

export default function LibraryPage() {
  const { t, lang, settings, libraryVersion } = useApp();
  const [items, setItems] = useState<Recording[] | null>(null);
  const [confirm, setConfirm] = useState<string | null>(null);

  const load = useCallback(() => {
    api
      .recordings(settings.outputDir)
      .then(setItems)
      .catch(() => setItems([]));
  }, [settings.outputDir]);

  useEffect(load, [load, libraryVersion]);

  const remove = async (path: string) => {
    setConfirm(null);
    try {
      await api.deleteRecording(path);
    } finally {
      load();
    }
  };

  const fmtDate = (ms: number) =>
    new Date(ms).toLocaleString(lang === "vi" ? "vi-VN" : "en-US", { dateStyle: "medium", timeStyle: "short" });

  return (
    <div className="page">
      <div className="page-inner">
        <div className="flex items-end justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="page-title">{t("navLibrary")}</h1>
            {items && items.length > 0 && (
              <span className="page-sub">
                {items.length} {t("videos")}
              </span>
            )}
          </div>
          <div className="flex gap-2">
            <button className="btn btn-subtle btn-icon" title={t("refresh")} aria-label={t("refresh")} onClick={load}>
              <ArrowClockwise20Regular />
            </button>
            <button className="btn" onClick={() => api.openFolder(settings.outputDir)}>
              <FolderOpen20Regular />
              {t("openFolder")}
            </button>
          </div>
        </div>

        {items && items.length === 0 && (
          <div className="empty">
            <VideoClip48Regular />
            <span className="text-xl font-semibold">{t("libraryEmpty")}</span>
            <span className="muted">{t("libraryEmptyHint")}</span>
          </div>
        )}

        {items && items.length > 0 && (
          <div className="group">
            {items.map((r) => (
              <Card
                key={r.path}
                icon={
                  <span className="lib-thumb">
                    <VideoClip24Regular />
                  </span>
                }
                title={<span className="block max-w-[28rem] truncate">{r.name}</span>}
                hint={
                  <>
                    {fmtDate(r.modifiedMs)}
                    {r.durationSecs != null && ` · ${formatDuration(r.durationSecs)}`} · {formatSize(r.size)}
                  </>
                }
              >
                {confirm === r.path ? (
                  <>
                    <span className="muted text-sm">{t("deleteConfirm")}</span>
                    <button className="btn btn-sm btn-danger" onClick={() => remove(r.path)}>
                      {t("deleteYes")}
                    </button>
                    <button className="btn btn-sm" onClick={() => setConfirm(null)}>
                      {t("deleteNo")}
                    </button>
                  </>
                ) : (
                  <>
                    <button className="btn btn-subtle btn-icon" title={t("play")} aria-label={t("play")} onClick={() => api.openFile(r.path)}>
                      <Play20Filled />
                    </button>
                    <button className="btn btn-subtle btn-icon" title={t("showInFolder")} aria-label={t("showInFolder")} onClick={() => api.showInFolder(r.path)}>
                      <Folder20Regular />
                    </button>
                    <button className="btn btn-subtle btn-icon" title={t("delete")} aria-label={t("delete")} onClick={() => setConfirm(r.path)}>
                      <Delete20Regular />
                    </button>
                  </>
                )}
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
