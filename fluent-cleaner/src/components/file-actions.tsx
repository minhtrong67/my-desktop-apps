import { api, errText } from "../lib/api";
import { useApp } from "../lib/app";
import { useSettings } from "../lib/settings";
import { fmtSize } from "../lib/format";
import { useConfirm } from "./ui";
import { External, FolderOpen, Trash } from "./icons";

/** Reveal / open helpers with toast errors. */
export function useFileOps() {
  const { toast } = useApp();
  const wrap = (p: Promise<unknown>) => p.catch((e) => toast("error", errText(e)));
  return {
    reveal: (path: string) => wrap(api.reveal(path)),
    open: (path: string) => wrap(api.openPath(path)),
  };
}

/** Confirm + delete a list of paths using the user's delete mode. Resolves true if anything was removed. */
export function useDeleter() {
  const { toast } = useApp();
  const { settings } = useSettings();
  const [ask, node] = useConfirm();

  const remove = async (items: { path: string; size: number; kind?: "contents" | "path" }[]): Promise<boolean> => {
    if (!items.length) return false;
    const total = items.reduce((s, i) => s + i.size, 0);
    const perm = settings.deleteMode === "permanent";
    const ok = await ask({
      title: perm ? "Delete permanently?" : "Move to Recycle Bin?",
      danger: perm,
      confirm: perm ? "Delete" : "Move to Recycle Bin",
      body: (
        <>
          <p>
            {items.length === 1 ? items[0].path : `${items.length} items`} · {fmtSize(total)}
          </p>
          <p className="muted">{perm ? "This cannot be undone." : "You can restore it from the Recycle Bin."}</p>
        </>
      ),
    });
    if (!ok) return false;
    try {
      const r = await api.exec(
        items.map((i) => ({ path: i.path, kind: i.kind ?? "path", size: i.size })),
        settings.deleteMode,
      );
      if (r.failed.length) {
        toast("error", `${r.failed.length} item(s) failed. ${r.failed[0].error}`);
      } else {
        toast("ok", `Freed ${fmtSize(r.freed)}`);
      }
      return r.ok > 0;
    } catch (e) {
      toast("error", errText(e));
      return false;
    }
  };
  return { remove, dialog: node };
}

export function RowActions({
  path,
  onDelete,
  canOpen = true,
}: {
  path: string;
  onDelete?: () => void;
  canOpen?: boolean;
}) {
  const ops = useFileOps();
  return (
    <div className="row-actions">
      <button className="btn btn-ghost btn-icon" title="Show in Explorer" onClick={() => ops.reveal(path)}>
        <FolderOpen />
      </button>
      {canOpen && (
        <button className="btn btn-ghost btn-icon" title="Open" onClick={() => ops.open(path)}>
          <External />
        </button>
      )}
      {onDelete && (
        <button className="btn btn-ghost btn-icon" title="Delete" onClick={onDelete}>
          <Trash />
        </button>
      )}
    </div>
  );
}
