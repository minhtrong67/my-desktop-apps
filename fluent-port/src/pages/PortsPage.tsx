import { tr } from "../lib/i18n";
import { CircleCheck, Eye, Info, Plus, Power, SearchX, X } from "lucide-react";
import { useDeferredValue, useMemo, useState } from "react";
import { DataTable, type Column, type SortState } from "../components/DataTable";
import { statusBadge } from "../components/Details";
import { Page, SearchBox } from "../components/Page";
import { Badge, Button, EmptyState, IconButton, Segmented, Select } from "../components/ui";
import { addCustomPort, askKill, removeCustomPort, select, selStore, useListening } from "../lib/app";
import { displayName, scopeLabel } from "../lib/format";
import { assess } from "../lib/insights";
import { DEV_PORTS } from "../lib/ports-info";
import { buildForPorts, isExposed, type PortRow, type Status, type Tag } from "../lib/rows";
import { settingsStore } from "../lib/settings";
import { cn, useStore } from "../lib/store";

export type PortsKind = "all" | "developer" | "exposed" | "watch";

const META: Record<PortsKind, { title: string; subtitle: string }> = {
  all: { title: "All ports", subtitle: "Every endpoint on this PC that is waiting for connections." },
  developer: { title: "Developer ports", subtitle: "Common ports used by web, database and API tooling, and whether they are free." },
  exposed: { title: "Exposed ports", subtitle: "Listening endpoints reachable beyond localhost." },
  watch: { title: "Watchlist", subtitle: "Ports you monitor. They are checked every time Fluent Port starts." },
};

const STATUS_RANK: Record<Status, number> = { occupied: 0, system: 1, available: 2 };
const SCOPE_RANK = { all: 0, interface: 1, localhost: 2 } as const;
const RISK_RANK = { high: 0, warning: 1, info: 2, none: 3 } as const;

function sortRows(rows: PortRow[], s: SortState): PortRow[] {
  const d = s.dir === "asc" ? 1 : -1;
  const cmp: Record<string, (a: PortRow, b: PortRow) => number> = {
    port: (a, b) => a.port - b.port,
    protocol: (a, b) => a.protocol.localeCompare(b.protocol),
    status: (a, b) => STATUS_RANK[a.status] - STATUS_RANK[b.status],
    process: (a, b) => a.process.localeCompare(b.process, undefined, { sensitivity: "base" }),
    pid: (a, b) => (a.pid ?? -1) - (b.pid ?? -1),
    scope: (a, b) => (a.scope ? SCOPE_RANK[a.scope] : 9) - (b.scope ? SCOPE_RANK[b.scope] : 9),
    insight: (a, b) => RISK_RANK[assess(a).risk] - RISK_RANK[assess(b).risk],
  };
  const f = cmp[s.id] ?? cmp.port;
  return [...rows].sort((a, b) => d * f(a, b) || a.port - b.port);
}

function AddPortBar() {
  const [port, setPort] = useState("");
  const [label, setLabel] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const submit = () => {
    const e = addCustomPort(Number(port), label);
    setErr(e);
    if (!e) {
      setPort("");
      setLabel("");
    }
  };
  const input = "h-8 rounded-[4px] border border-stroke-strong/70 bg-card px-2.5 text-[13px] outline-none placeholder:text-fg3 hover:bg-card-hover focus:border-accent";
  return (
    <div className="flex flex-wrap items-center gap-2 px-6 pb-3 lg:px-8">
      <input value={port} onChange={(e) => setPort(e.target.value.replace(/\D/g, "").slice(0, 5))} onKeyDown={(e) => e.key === "Enter" && submit()} placeholder={tr("Port number")} inputMode="numeric" className={cn(input, "w-32")} aria-label={tr("Port number")} />
      <input value={label} onChange={(e) => setLabel(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submit()} placeholder={tr("Label (optional)")} className={cn(input, "w-52")} aria-label={tr("Label")} />
      <Button variant="accent" icon={<Plus size={15} />} onClick={submit} disabled={!port}>{tr("Add port")}</Button>
      {err && <span className="text-[12px] text-bad">{err}</span>}
    </div>
  );
}

export function PortsPage({ kind }: { kind: PortsKind }) {
  const { rows: listening, custom, loaded, error } = useListening();
  const { advice, customPorts } = useStore(settingsStore);
  const sel = useStore(selStore);

  const [q, setQ] = useState("");
  const dq = useDeferredValue(q).trim().toLowerCase();
  const [proto, setProto] = useState<"all" | "TCP" | "UDP">("all");
  const [status, setStatus] = useState<"all" | Status>("all");
  const [tag, setTag] = useState<"all" | Tag>("all");
  const [sort, setSort] = useState<SortState>({ id: "port", dir: "asc" });

  const base = useMemo(() => {
    if (kind === "exposed") return listening.filter(isExposed);
    if (kind === "developer") return buildForPorts(listening, DEV_PORTS, custom);
    if (kind === "watch") return buildForPorts(listening, customPorts.map((c) => c.port), custom);
    return listening;
  }, [kind, listening, custom, customPorts]);

  const rows = useMemo(() => {
    const f = base.filter(
      (r) =>
        (proto === "all" || r.protocol === proto) &&
        (status === "all" || r.status === status) &&
        (tag === "all" || r.tags.includes(tag)) &&
        (!dq || r.hay.includes(dq)),
    );
    return kind === "watch" || kind === "developer" ? (sort.id === "port" && sort.dir === "asc" ? f : sortRows(f, sort)) : sortRows(f, sort);
  }, [base, proto, status, tag, dq, sort, kind]);

  const onSort = (id: string) => setSort((s) => (s.id === id ? { id, dir: s.dir === "asc" ? "desc" : "asc" } : { id, dir: "asc" }));
  const filtersActive = q || proto !== "all" || status !== "all" || tag !== "all";
  const clearFilters = () => { setQ(""); setProto("all"); setStatus("all"); setTag("all"); };

  const columns: Column<PortRow>[] = [
    {
      id: "port", label: tr("Port"), width: "minmax(110px,1.1fr)", sortable: true,
      cell: (r) => (
        <div className="min-w-0">
          <div className="truncate text-[14px] font-semibold tabular-nums">{r.port}</div>
          <div className="truncate text-[12px] text-fg3">{r.label || "—"}</div>
        </div>
      ),
    },
    { id: "protocol", label: tr("Proto"), width: "56px", sortable: true, hideBelow: 520, cell: (r) => <span className="text-[13px] text-fg2">{r.status === "available" ? "—" : r.protocol}</span> },
    { id: "status", label: tr("Status"), width: "100px", sortable: true, cell: statusBadge },
    {
      id: "process", label: tr("Process"), width: "minmax(150px,2fr)", sortable: true,
      cell: (r) =>
        r.status === "available" ? (
          <span className="text-[13px] text-fg3">{tr("Nothing listening")}</span>
        ) : (
          <div className="min-w-0">
            <div className="truncate text-[13px]">{displayName(r.process, r.pid)}</div>
            <div className="truncate text-[12px] text-fg3">{r.path || tr("Path unavailable")}</div>
          </div>
        ),
    },
    { id: "pid", label: tr("PID"), width: "64px", sortable: true, hideBelow: 760, cell: (r) => <span className="text-[13px] tabular-nums text-fg2">{r.pid ?? "—"}</span> },
    { id: "scope", label: tr("Scope"), width: "minmax(110px,1fr)", sortable: true, hideBelow: 880, cell: (r) => <span className="truncate text-[13px] text-fg2">{scopeLabel(r.scope)}</span> },
  ];
  if (advice) {
    columns.push({
      id: "insight", label: tr("Insight"), width: "96px", sortable: true, hideBelow: 980,
      cell: (r) => {
        const i = assess(r);
        if (r.status === "available") return <span className="text-fg3">—</span>;
        return <Badge tone={i.risk === "high" ? "bad" : i.risk === "warning" ? "warn" : i.risk === "info" ? "info" : "neutral"}>{i.badge}</Badge>;
      },
    });
  }
  columns.push({
    id: "actions", label: "", width: kind === "watch" ? "72px" : "40px",
    cell: (r) => (
      <div className="flex justify-end" onClick={(e) => e.stopPropagation()}>
        {kind === "watch" && <IconButton tip={tr("Remove")} tipPos="left" onClick={() => removeCustomPort(r.port)}><X size={15} /></IconButton>}
        {r.status !== "available" && <IconButton tip={tr("Terminate process")} tipPos="left" danger disabled={r.pid !== null && r.pid <= 4} onClick={() => askKill(r)}><Power size={15} /></IconButton>}
      </div>
    ),
  });

  const empty = !loaded ? (
    <EmptyState icon={<Info size={22} />} title={tr("Scanning ports…")} />
  ) : error ? (
    <EmptyState icon={<Info size={22} />} title={tr("Could not read ports")} text={error} />
  ) : filtersActive ? (
    <EmptyState icon={<SearchX size={22} />} title={tr("No ports match your filters")} action={<Button onClick={clearFilters}>{tr("Clear filters")}</Button>} />
  ) : kind === "exposed" ? (
    <EmptyState icon={<CircleCheck size={22} className="text-ok" />} title={tr("Nothing is listening beyond localhost")} text={tr("Every listening port on this PC is bound to the loopback address.")} />
  ) : kind === "watch" ? (
    <EmptyState icon={<Eye size={22} />} title={tr("Your watchlist is empty")} text={tr("Add a port above to see whether it is free or which process holds it.")} />
  ) : (
    <EmptyState icon={<Info size={22} />} title={tr("No listening ports found")} />
  );

  const tagOptions: { id: "all" | Tag; label: string }[] = [
    { id: "all", label: tr("All") }, { id: "developer", label: tr("Developer") }, { id: "common", label: tr("Common") }, { id: "system", label: tr("System") }, { id: "custom", label: tr("Custom") },
  ];

  return (
    <Page title={tr(META[kind].title)} subtitle={tr(META[kind].subtitle)}>
      {kind === "watch" && <AddPortBar />}
      <div className="flex flex-wrap items-center gap-2 px-6 pb-3 lg:px-8">
        <SearchBox value={q} onChange={setQ} placeholder={tr("Search port, process, PID or path")} />
        {kind !== "exposed" && <Segmented value={proto} onChange={setProto} options={[{ id: "all", label: tr("All") }, { id: "TCP", label: tr("TCP") }, { id: "UDP", label: tr("UDP") }]} />}
        <Select<"all" | Status> value={status} onChange={setStatus} width={140} label={tr("Status filter")} options={[{ id: "all", label: tr("Any status") }, { id: "occupied", label: tr("Occupied") }, { id: "system", label: tr("System") }, ...(kind === "developer" || kind === "watch" ? [{ id: "available" as const, label: tr("Available") }] : [])]} />
        {kind === "all" && <Select<"all" | Tag> value={tag} onChange={setTag} width={140} label={tr("Category filter")} options={tagOptions.map((o) => (o.id === "all" ? { ...o, label: tr("Any category") } : o))} />}
        <span className="ml-auto text-[12px] text-fg3">{tr(rows.length === 1 ? "{n} port" : "{n} ports", { n: rows.length })}</span>
      </div>
      <div className="flex min-h-0 flex-1 flex-col border-t border-stroke">
        <DataTable rows={rows} columns={columns} getKey={(r) => r.key} sort={sort} onSort={onSort} selectedKey={sel.key} onSelect={select} empty={empty} />
      </div>
    </Page>
  );
}
