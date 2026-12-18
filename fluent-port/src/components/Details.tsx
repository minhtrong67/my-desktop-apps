import { Copy, Eye, EyeOff, FolderOpen, Lock, Power, X } from "lucide-react";
import { useMemo, type ReactNode } from "react";
import { addCustomPort, askKill, killStore, performKill, removeCustomPort, select, selStore, toast, useListening } from "../lib/app";
import { api } from "../lib/api";
import { displayName, scopeLabel } from "../lib/format";
import { assess } from "../lib/insights";
import { envStore } from "../lib/scanner";
import { resolveRow, type PortRow } from "../lib/rows";
import { settingsStore } from "../lib/settings";
import { useStore } from "../lib/store";
import { Badge, Button, Dialog } from "./ui";

export const statusBadge = (r: PortRow) =>
  r.status === "available" ? <Badge tone="ok">Available</Badge> : r.status === "system" ? <Badge>System</Badge> : <Badge tone="info">Occupied</Badge>;

const copy = (text: string, what: string) => {
  void navigator.clipboard.writeText(text).then(() => toast({ kind: "success", title: `${what} copied`, text }));
};

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <div className="text-[12px] text-fg3">{label}</div>
      <div className="selectable mt-0.5 break-all text-[13px]">{children}</div>
    </div>
  );
}

export function RowDetails() {
  const sel = useStore(selStore);
  const { advice } = useStore(settingsStore);
  const env = useStore(envStore);
  const { rows, custom } = useListening();
  const row = useMemo(() => (sel.key ? resolveRow(sel.key, sel.snapshot, rows, custom) : null), [sel, rows, custom]);
  if (!row) return null;

  const insight = assess(row);
  const watched = custom.has(row.port);
  const free = row.status === "available";
  const protectedProc = row.pid !== null && row.pid <= 4;
  const limited = !free && !row.path && !protectedProc && !env.elevated;
  const tone = insight.risk === "high" ? "bad" : insight.risk === "warning" ? "warn" : insight.risk === "info" ? "info" : "ok";

  return (
    <aside className="anim-slide flex w-[360px] shrink-0 flex-col border-l border-stroke bg-flyout/70" aria-label="Port details">
      <div className="flex items-start justify-between gap-2 px-5 pb-3 pt-5">
        <div className="min-w-0">
          <div className="text-[28px] font-semibold leading-9">:{row.port}</div>
          <div className="truncate text-[13px] text-fg2">{row.label || "Unregistered port"}</div>
        </div>
        <button onClick={() => select(null)} aria-label="Close details" className="grid size-8 place-items-center rounded-[4px] text-fg2 hover:bg-subtle-hover"><X size={16} /></button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto px-5 pb-5">
        <div className="flex flex-wrap gap-1.5">
          {statusBadge(row)}
          {!free && <Badge>{row.protocol}</Badge>}
          {row.scope && <Badge tone={row.scope === "localhost" ? "neutral" : "warn"}>{scopeLabel(row.scope)}</Badge>}
          {watched && <Badge tone="info">Watched</Badge>}
        </div>

        {!free && (
          <section className="space-y-3">
            <h3 className="text-[13px] font-semibold">Process</h3>
            <Field label="Name">{displayName(row.process, row.pid)}</Field>
            <Field label="PID">{row.pid}</Field>
            <Field label="Executable path">{row.path || (protectedProc ? "Windows kernel" : "Not available")}</Field>
            {limited && (
              <div className="flex gap-2 rounded-lg bg-subtle p-2.5 text-[12px] text-fg2">
                <Lock size={14} className="mt-0.5 shrink-0" />
                Windows hides this process path from standard users. Restart Fluent Port as administrator for full details.
              </div>
            )}
          </section>
        )}

        {!free && (
          <section className="space-y-3">
            <h3 className="text-[13px] font-semibold">Binding</h3>
            <Field label="Listening on">{row.addrs.join(", ")}</Field>
            <Field label="Network scope">{scopeLabel(row.scope)}</Field>
          </section>
        )}

        {advice && (
          <section className="space-y-2">
            <div className="flex items-center gap-2">
              <h3 className="text-[13px] font-semibold">Insight</h3>
              <Badge tone={tone}>{insight.badge}</Badge>
            </div>
            <div className="text-[13px] font-medium">{insight.title}</div>
            <p className="selectable text-[13px] leading-5 text-fg2">{insight.why}</p>
            <ul className="selectable list-disc space-y-1 pl-5 text-[13px] leading-5 text-fg2">
              {insight.actions.map((a) => <li key={a}>{a}</li>)}
            </ul>
          </section>
        )}
      </div>

      <div className="flex flex-wrap gap-2 border-t border-stroke p-4">
        {!free && (
          <Button variant="danger" icon={<Power size={15} />} disabled={protectedProc} onClick={() => askKill(row)}>
            Terminate
          </Button>
        )}
        <Button
          icon={watched ? <EyeOff size={15} /> : <Eye size={15} />}
          onClick={() => {
            if (watched) removeCustomPort(row.port);
            else {
              const err = addCustomPort(row.port, "");
              if (err) toast({ kind: "error", title: "Could not add", text: err });
            }
          }}
        >
          {watched ? "Unwatch" : "Watch"}
        </Button>
        <Button icon={<Copy size={15} />} onClick={() => copy(String(row.port), "Port")}>Copy port</Button>
        {!free && row.path && (
          <Button icon={<FolderOpen size={15} />} onClick={() => void api.reveal(row.path)}>Show file</Button>
        )}
      </div>
    </aside>
  );
}

export function KillDialog() {
  const { target } = useStore(killStore);
  if (!target) return null;
  const close = () => killStore.set({ target: null });
  return (
    <Dialog
      title={`Terminate ${target.name}?`}
      onClose={close}
      actions={
        <>
          <Button onClick={close}>Cancel</Button>
          <Button
            variant="accent"
            className="!bg-bad !text-white"
            autoFocus
            onClick={() => {
              close();
              void performKill(target);
            }}
          >
            Terminate
          </Button>
        </>
      }
    >
      <p>
        This ends process <b className="text-fg">{target.name}</b> (PID {target.pid}) and frees port{target.ports.length > 1 ? "s" : ""}{" "}
        {target.ports.join(", ")}. Any unsaved work in that program will be lost.
      </p>
    </Dialog>
  );
}
