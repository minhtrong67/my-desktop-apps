import { api, errText } from "../lib/api";
import { useApp } from "../lib/app";
import { useSettings, useT } from "../lib/settings";
import { fmtSize } from "../lib/format";
import { useConfirm } from "./ui";
import { External, FolderOpen, Trash } from "./icons";

export function useFileOps() {
  const { toast } = useApp();
  const wrap = (p: Promise<unknown>) => p.catch((e) => toast("error", errText(e)));
  return {
    reveal: (path: string) => wrap(api.reveal(path)),
    open: (path: string) => wrap(api.openPath(path)),
  };
}

/** Refuses to continue when a path is a protected Windows location. Shows a serious warning. */
export function useGuard() {
  const { toast } = useApp();
  const t = useT();
  return async (paths: string[]): Promise<boolean> => {
    try {
      const blocked = await api.guardCheck(paths);
      if (blocked.length === 0) return true;
      toast("critical", t("Blocked: {path} is protected ({reason}). Deleting it could stop Windows from working.", { path: blocked[0].path, reason: t(blocked[0].reason) }));
      return false;
    } catch {
      return true; // the backend still refuses protected paths when deleting
    }
  };
}

/** Confirm, then delete using the user's delete mode. Resolves true if anything was removed. */
export function useDeleter() {
  const { toast } = useApp();
  const { settings } = useSettings();
  const t = useT();
  const [ask, node] = useConfirm();
  const safe = useGuard();

  const remove = async (items: { path: string; size: number; kind?: "contents" | "path" }[]): Promise<boolean> => {
    if (!items.length) return false;
    if (!(await safe(items.map((i) => i.path)))) return false;
    const total = items.reduce((s, i) => s + i.size, 0);
    const perm = settings.deleteMode === "permanent";
    const ok = await ask({
      title: perm ? t("Delete permanently?") : t("Move to Recycle Bin?"),
      danger: perm,
      confirm: perm ? t("Delete") : t("Move"),
      body: (
        <>
          <p className="ell" style={{ maxWidth: 380 }}>
            {items.length === 1 ? items[0].path : t("{n} items", { n: items.length })}
          </p>
          <p className="muted">
            {fmtSize(total)} · {perm ? t("This cannot be undone.") : t("You can restore it from the Recycle Bin.")}
          </p>
        </>
      ),
    });
    if (!ok) return false;
    try {
      const r = await api.exec(
        items.map((i) => ({ path: i.path, kind: i.kind ?? "path", size: i.size })),
        settings.deleteMode,
      );
      if (r.failed.length) toast("error", `${t("{n} failed", { n: r.failed.length })}: ${r.failed[0].error}`);
      else toast("ok", t("Done · {size}", { size: fmtSize(r.freed) }));
      return r.ok > 0;
    } catch (e) {
      toast("error", errText(e));
      return false;
    }
  };
  return { remove, dialog: node };
}

export function RowActions({ path, onDelete, canOpen = true }: { path: string; onDelete?: () => void; canOpen?: boolean }) {
  const ops = useFileOps();
  const t = useT();
  return (
    <div className="actions">
      <button className="btn btn-ghost btn-icon btn-sm" title={t("Show in Explorer")} onClick={() => ops.reveal(path)}>
        <FolderOpen />
      </button>
      {canOpen && (
        <button className="btn btn-ghost btn-icon btn-sm" title={t("Open")} onClick={() => ops.open(path)}>
          <External />
        </button>
      )}
      {onDelete && (
        <button className="btn btn-ghost btn-icon btn-sm" title={t("Delete")} onClick={onDelete}>
          <Trash />
        </button>
      )}
    </div>
  );
}
