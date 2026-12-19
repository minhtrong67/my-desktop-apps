import { tr } from "../lib/i18n";
import { Activity, Cpu, Eye, Power, Search, ShieldAlert, ShieldCheck, TriangleAlert } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { statusBadge } from "../components/Details";
import { Page } from "../components/Page";
import { Badge, Button, Card } from "../components/ui";
import { askKill, navigate, select, useListening, type Page as PageId } from "../lib/app";
import { displayName } from "../lib/format";
import { assess } from "../lib/insights";
import { DEV_PORTS } from "../lib/ports-info";
import { buildForPorts, isExposed, type PortRow } from "../lib/rows";
import { settingsStore } from "../lib/settings";
import { cn, useStore } from "../lib/store";

function Stat({ icon, label, value, hint, to, tone }: { icon: ReactNode; label: string; value: string | number; hint: string; to: PageId; tone?: "warn" }) {
  return (
    <button onClick={() => navigate(to)} className="rounded-lg border border-stroke bg-card p-4 text-left transition-colors hover:bg-card-hover">
      <div className={cn("flex items-center gap-2 text-[13px] text-fg2", tone === "warn" && "text-warn")}>{icon}{label}</div>
      <div className="mt-2 text-[32px] font-semibold leading-9 tabular-nums">{value}</div>
      <div className="mt-1 truncate text-[12px] text-fg3">{hint}</div>
    </button>
  );
}

function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <Card className="flex min-h-[180px] flex-col">
      <div className="flex h-12 items-center justify-between px-4">
        <h2 className="text-[14px] font-semibold">{title}</h2>
        {action}
      </div>
      <div className="min-h-0 flex-1 px-2 pb-2">{children}</div>
    </Card>
  );
}

function RowItem({ r, right }: { r: PortRow; right?: ReactNode }) {
  return (
    <button onClick={() => select(r)} className="flex h-12 w-full items-center gap-3 rounded-[4px] px-2 text-left hover:bg-subtle">
      <span className="w-14 shrink-0 text-[14px] font-semibold tabular-nums">{r.port}</span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px]">{r.status === "available" ? tr("Available") : displayName(r.process, r.pid)}</span>
        <span className="block truncate text-[12px] text-fg3">{r.label || (r.status === "available" ? tr("Nothing listening") : r.path || "—")}</span>
      </span>
      {right}
    </button>
  );
}

const Empty = ({ text }: { text: string }) => <div className="grid h-full min-h-[110px] place-items-center px-4 text-center text-[13px] text-fg3">{text}</div>;

function PortCheck({ rows }: { rows: PortRow[] }) {
  const [v, setV] = useState("");
  const [asked, setAsked] = useState<number | null>(null);
  const result = useMemo(() => (asked === null ? [] : buildForPorts(rows, [asked], new Map())), [asked, rows]);
  const go = () => {
    const n = Number(v);
    if (Number.isInteger(n) && n >= 1 && n <= 65535) setAsked(n);
  };
  return (
    <Section title={tr("Check a port")}>
      <div className="flex gap-2 px-2 pb-2">
        <input
          value={v}
          onChange={(e) => setV(e.target.value.replace(/\D/g, "").slice(0, 5))}
          onKeyDown={(e) => e.key === "Enter" && go()}
          placeholder={tr("e.g. 3000")}
          inputMode="numeric"
          aria-label={tr("Port to check")}
          className="h-8 min-w-0 flex-1 rounded-[4px] border border-stroke-strong/70 bg-card px-2.5 text-[13px] outline-none placeholder:text-fg3 hover:bg-card-hover focus:border-accent"
        />
        <Button variant="accent" icon={<Search size={15} />} onClick={go} disabled={!v}>{tr("Check")}</Button>
      </div>
      {asked === null ? (
        <Empty text={tr("Find out who is using a port before you start your dev server.")} />
      ) : (
        result.map((r) => (
          <RowItem key={r.key} r={r} right={
            r.status === "available" ? <Badge tone="ok">{tr("Available")}</Badge> : (
              <span onClick={(e) => e.stopPropagation()}>
                <Button variant="danger" className="h-7" icon={<Power size={14} />} disabled={r.pid !== null && r.pid <= 4} onClick={() => askKill(r)}>{tr("Free port")}</Button>
              </span>
            )
          } />
        ))
      )}
    </Section>
  );
}

export function Overview() {
  const { rows, custom, loaded } = useListening();
  const { advice, customPorts } = useStore(settingsStore);

  const d = useMemo(() => {
    const exposed = rows.filter(isExposed);
    const attention = advice
      ? exposed.map((r) => ({ r, i: assess(r) })).filter((x) => x.i.risk === "high" || x.i.risk === "warning").sort((a, b) => (a.i.risk === b.i.risk ? a.r.port - b.r.port : a.i.risk === "high" ? -1 : 1))
      : [];
    const byPid = new Map<number, { name: string; rows: PortRow[] }>();
    for (const r of rows) {
      if (r.pid === null) continue;
      const e = byPid.get(r.pid);
      if (e) e.rows.push(r);
      else byPid.set(r.pid, { name: displayName(r.process, r.pid), rows: [r] });
    }
    const top = [...byPid.values()].sort((a, b) => b.rows.length - a.rows.length).slice(0, 6);
    const devInUse = new Set(rows.filter((r) => DEV_PORTS.includes(r.port)).map((r) => r.port)).size;
    const watch = buildForPorts(rows, customPorts.map((c) => c.port), custom);
    return { exposed, attention, top, devInUse, watch, procs: byPid.size };
  }, [rows, advice, customPorts, custom]);

  const high = d.attention.filter((x) => x.i.risk === "high").length;

  return (
    <Page title={tr("Overview")} subtitle={tr("A live summary of what is listening on this PC.")}>
      <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6 lg:px-8">
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          <Stat icon={<Activity size={16} />} label={tr("Listening ports")} value={loaded ? rows.length : "—"} hint={tr("TCP and UDP endpoints")} to="ports" />
          <Stat icon={<Cpu size={16} />} label={tr("Processes")} value={loaded ? d.procs : "—"} hint={tr("Owning at least one port")} to="ports" />
          <Stat icon={d.exposed.length ? <ShieldAlert size={16} /> : <ShieldCheck size={16} />} label={tr("Beyond localhost")} value={loaded ? d.exposed.length : "—"} hint={advice && high ? tr("{n} sensitive", { n: high }) : tr("Reachable from the network")} to="exposed" tone={high ? "warn" : undefined} />
          <Stat icon={<Eye size={16} />} label={tr("Dev ports in use")} value={loaded ? d.devInUse : "—"} hint={tr("of {n} common ports", { n: DEV_PORTS.length })} to="developer" />
        </div>

        <div className="mt-3 grid gap-3 lg:grid-cols-2">
          {advice && (
            <Section title={tr("Needs attention")} action={<Button variant="subtle" className="h-7" onClick={() => navigate("exposed")}>{tr("View exposed")}</Button>}>
              {d.attention.length === 0 ? (
                <Empty text={loaded ? tr("No sensitive or wide-open listeners found.") : tr("Scanning…")} />
              ) : (
                d.attention.slice(0, 5).map(({ r, i }) => (
                  <RowItem key={r.key} r={r} right={<Badge tone={i.risk === "high" ? "bad" : "warn"} className="shrink-0"><TriangleAlert size={11} className="mr-1" />{i.badge}</Badge>} />
                ))
              )}
            </Section>
          )}

          <Section title={tr("Watchlist")} action={<Button variant="subtle" className="h-7" onClick={() => navigate("watchlist")}>{tr("Manage")}</Button>}>
            {d.watch.length === 0 ? <Empty text={tr("Add ports to your watchlist to track them here.")} /> : d.watch.slice(0, 5).map((r) => <RowItem key={r.key} r={r} right={statusBadge(r)} />)}
          </Section>

          <PortCheck rows={rows} />

          <Section title={tr("Busiest processes")}>
            {d.top.length === 0 ? (
              <Empty text={loaded ? tr("No processes are listening.") : tr("Scanning…")} />
            ) : (
              d.top.map((p) => (
                <button key={p.rows[0].pid} onClick={() => select(p.rows[0])} className="flex h-12 w-full items-center gap-3 rounded-[4px] px-2 text-left hover:bg-subtle">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px]">{p.name}</span>
                    <span className="block truncate text-[12px] text-fg3">{[...new Set(p.rows.map((r) => r.port))].slice(0, 6).join(", ")}</span>
                  </span>
                  <Badge>{tr(p.rows.length === 1 ? "{n} port" : "{n} ports", { n: p.rows.length })}</Badge>
                </button>
              ))
            )}
          </Section>
        </div>
      </div>
    </Page>
  );
}
