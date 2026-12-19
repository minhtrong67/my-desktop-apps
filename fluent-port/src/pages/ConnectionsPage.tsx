import { tr } from "../lib/i18n";
import { Network, Power, SearchX } from "lucide-react";
import { useDeferredValue, useMemo, useState } from "react";
import { DataTable, type Column, type SortState } from "../components/DataTable";
import { Page, SearchBox } from "../components/Page";
import { Badge, Button, EmptyState, IconButton, Select } from "../components/ui";
import { askKill } from "../lib/app";
import type { Endpoint } from "../lib/api";
import { displayName } from "../lib/format";
import { scanStore } from "../lib/scanner";
import { settingsStore, updateSettings } from "../lib/settings";
import { useStore } from "../lib/store";
import { availableRow } from "../lib/rows";

const addr = (a: string, p: number) => (a.includes(":") ? `[${a}]:${p}` : `${a}:${p}`);
const key = (e: Endpoint) => `${e.localAddr}:${e.localPort}>${e.remoteAddr}:${e.remotePort}:${e.pid}`;

const STATE_GROUPS: Record<string, string[]> = {
  established: ["ESTABLISHED"],
  time_wait: ["TIME_WAIT"],
  close_wait: ["CLOSE_WAIT", "FIN_WAIT1", "FIN_WAIT2", "CLOSING", "LAST_ACK"],
  syn: ["SYN_SENT", "SYN_RCVD"],
};

const tone = (s: string) => (s === "ESTABLISHED" ? "ok" : s === "TIME_WAIT" ? "neutral" : s.startsWith("SYN") ? "info" : "warn");

export function ConnectionsPage() {
  const { endpoints, loaded } = useStore(scanStore);
  const { inspectConnections } = useStore(settingsStore);
  const [q, setQ] = useState("");
  const dq = useDeferredValue(q).trim().toLowerCase();
  const [state, setState] = useState("all");
  const [selKey, setSelKey] = useState<string | null>(null);
  const [sort, setSort] = useState<SortState>({ id: "local", dir: "asc" });

  const rows = useMemo(() => {
    const d = sort.dir === "asc" ? 1 : -1;
    const f = endpoints.filter((e) => {
      if (e.protocol !== "TCP" || e.state === "LISTEN") return false;
      if (state !== "all") {
        const group = STATE_GROUPS[state];
        if (group ? !group.includes(e.state) : STATE_GROUPS.established.concat(STATE_GROUPS.time_wait, STATE_GROUPS.close_wait, STATE_GROUPS.syn).includes(e.state)) return false;
      }
      return !dq || `${e.localAddr}:${e.localPort} ${e.remoteAddr}:${e.remotePort} ${e.state} ${e.process} ${e.pid}`.toLowerCase().includes(dq);
    });
    const cmp: Record<string, (a: Endpoint, b: Endpoint) => number> = {
      local: (a, b) => a.localPort - b.localPort,
      remote: (a, b) => a.remoteAddr.localeCompare(b.remoteAddr) || a.remotePort - b.remotePort,
      state: (a, b) => a.state.localeCompare(b.state),
      process: (a, b) => a.process.localeCompare(b.process, undefined, { sensitivity: "base" }),
    };
    return f.sort((a, b) => d * (cmp[sort.id] ?? cmp.local)(a, b));
  }, [endpoints, dq, state, sort]);

  const columns: Column<Endpoint>[] = [
    { id: "local", label: tr("Local address"), width: "minmax(150px,1.3fr)", sortable: true, cell: (e) => <span className="truncate text-[13px] tabular-nums">{addr(e.localAddr, e.localPort)}</span> },
    { id: "remote", label: tr("Remote address"), width: "minmax(150px,1.3fr)", sortable: true, cell: (e) => <span className="truncate text-[13px] tabular-nums text-fg2">{addr(e.remoteAddr, e.remotePort)}</span> },
    { id: "state", label: tr("State"), width: "120px", sortable: true, cell: (e) => <Badge tone={tone(e.state)}>{e.state.replace("_", " ").toLowerCase()}</Badge> },
    {
      id: "process", label: tr("Process"), width: "minmax(130px,1.4fr)", sortable: true,
      cell: (e) => (
        <div className="min-w-0">
          <div className="truncate text-[13px]">{displayName(e.process, e.pid)}</div>
          <div className="text-[12px] text-fg3">PID {e.pid}</div>
        </div>
      ),
    },
    {
      id: "actions", label: "", width: "40px",
      cell: (e) => (
        <div className="flex justify-end" onClick={(ev) => ev.stopPropagation()}>
          <IconButton tip={tr("Terminate process")} tipPos="left" danger disabled={e.pid <= 4} onClick={() => askKill({ ...availableRow(e.localPort, new Map()), pid: e.pid, process: e.process, status: "occupied" })}>
            <Power size={15} />
          </IconButton>
        </div>
      ),
    },
  ];

  const body = !inspectConnections ? (
    <EmptyState
      icon={<Network size={22} />}
      title={tr("Connection inspection is off")}
      text={tr("Turn it on to list active TCP connections with their remote addresses and states. Fluent Port only reads them while this page is open.")}
      action={<Button variant="accent" onClick={() => updateSettings({ inspectConnections: true })}>{tr("Turn on")}</Button>}
    />
  ) : (
    <>
      <div className="flex flex-wrap items-center gap-2 px-6 pb-3 lg:px-8">
        <SearchBox value={q} onChange={setQ} placeholder={tr("Search address, state, process or PID")} />
        <Select value={state} onChange={setState} width={170} label={tr("State filter")} options={[
          { id: "all", label: tr("Any state") }, { id: "established", label: tr("Established") }, { id: "time_wait", label: tr("Time wait") },
          { id: "close_wait", label: tr("Closing") }, { id: "syn", label: tr("Connecting") }, { id: "other", label: tr("Other") },
        ]} />
        <span className="ml-auto text-[12px] text-fg3">{tr("{n} connections", { n: rows.length })}</span>
      </div>
      <div className="flex min-h-0 flex-1 flex-col border-t border-stroke">
        <DataTable
          rows={rows} columns={columns} getKey={key} rowHeight={48} sort={sort}
          onSort={(id) => setSort((s) => (s.id === id ? { id, dir: s.dir === "asc" ? "desc" : "asc" } : { id, dir: "asc" }))}
          selectedKey={selKey} onSelect={(e) => setSelKey(key(e))}
          empty={!loaded ? <EmptyState icon={<Network size={22} />} title={tr("Reading connections…")} /> : (
            <EmptyState icon={<SearchX size={22} />} title={tr("No connections to show")} text={tr("Try another state filter or clear the search.")} />
          )}
        />
      </div>
    </>
  );

  return (
    <Page title={tr("Connections")} subtitle={tr("Active TCP connections and the local ports they use.")}>
      {body}
    </Page>
  );
}
