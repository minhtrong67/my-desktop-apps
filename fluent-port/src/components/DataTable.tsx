import { ArrowDown, ArrowUp } from "lucide-react";
import { useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "../lib/store";

export interface Column<T> {
  id: string;
  label: string;
  width: string;
  sortable?: boolean;
  /** Hide this column when the table is narrower than this many px. */
  hideBelow?: number;
  cell: (row: T) => ReactNode;
}
export interface SortState {
  id: string;
  dir: "asc" | "desc";
}

interface Props<T> {
  rows: T[];
  columns: Column<T>[];
  getKey: (r: T) => string;
  rowHeight?: number;
  sort: SortState;
  onSort: (id: string) => void;
  selectedKey: string | null;
  onSelect: (r: T) => void;
  empty: ReactNode;
}

const OVERSCAN = 6;

/** Windowed table: only the visible rows are in the DOM, so thousands of connections stay cheap. */
export function DataTable<T>({ rows, columns, getKey, rowHeight = 52, sort, onSort, selectedKey, onSelect, empty }: Props<T>) {
  const wrap = useRef<HTMLDivElement>(null);
  const sc = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 1000, h: 500, sb: 0 });
  const [first, setFirst] = useState(0);

  useLayoutEffect(() => {
    const el = sc.current;
    if (!el) return;
    const measure = () =>
      setSize((p) => {
        const n = { w: el.offsetWidth, h: el.clientHeight, sb: el.offsetWidth - el.clientWidth };
        return p.w === n.w && p.h === n.h && p.sb === n.sb ? p : n;
      });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const cols = columns.filter((c) => !c.hideBelow || size.w >= c.hideBelow);
  const tpl = cols.map((c) => c.width).join(" ");
  const start = Math.max(0, first - OVERSCAN);
  const end = Math.min(rows.length, start + Math.ceil(size.h / rowHeight) + OVERSCAN * 2);

  const ensureVisible = (idx: number) => {
    const el = sc.current;
    if (!el) return;
    const top = idx * rowHeight;
    if (top < el.scrollTop) el.scrollTop = top;
    else if (top + rowHeight > el.scrollTop + el.clientHeight) el.scrollTop = top + rowHeight - el.clientHeight;
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (!rows.length || !["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const cur = rows.findIndex((r) => getKey(r) === selectedKey);
    const next = e.key === "Home" ? 0 : e.key === "End" ? rows.length - 1 : Math.min(rows.length - 1, Math.max(0, cur + (e.key === "ArrowDown" ? 1 : -1)));
    onSelect(rows[next]);
    ensureVisible(next);
  };

  return (
    <div ref={wrap} tabIndex={0} onKeyDown={onKeyDown} className="flex min-h-0 flex-1 flex-col outline-none focus-visible:outline-none" role="table">
      <div
        role="row"
        className="grid h-9 shrink-0 items-center gap-3 border-b border-stroke px-4 text-[12px] text-fg2"
        style={{ gridTemplateColumns: tpl, paddingRight: 16 + size.sb }}
      >
        {cols.map((c) =>
          c.sortable ? (
            <button key={c.id} onClick={() => onSort(c.id)} className={cn("flex h-7 items-center gap-1 rounded-[4px] px-1 -mx-1 text-left hover:bg-subtle-hover", sort.id === c.id && "text-fg")}>
              <span className="truncate">{c.label}</span>
              {sort.id === c.id && (sort.dir === "asc" ? <ArrowUp size={12} /> : <ArrowDown size={12} />)}
            </button>
          ) : (
            <div key={c.id} className="truncate">{c.label}</div>
          ),
        )}
      </div>
      <div ref={sc} style={{ contain: "layout paint" }} className="relative min-h-0 flex-1 overflow-y-auto overflow-x-hidden" onScroll={(e) => {
        const f = Math.floor(e.currentTarget.scrollTop / rowHeight);
        setFirst((p) => (p === f ? p : f));
      }}>
        {rows.length === 0 ? (
          empty
        ) : (
          <div style={{ height: rows.length * rowHeight, position: "relative" }}>
            {rows.slice(start, end).map((r, i) => {
              const key = getKey(r);
              const selected = key === selectedKey;
              return (
                <div
                  key={key}
                  role="row"
                  aria-selected={selected}
                  onClick={() => {
                    onSelect(r);
                    wrap.current?.focus({ preventScroll: true });
                  }}
                  className={cn(
                    "absolute inset-x-0 grid items-center gap-3 border-b border-stroke/60 px-4 transition-colors",
                    selected ? "bg-subtle-hover" : "hover:bg-subtle",
                  )}
                  style={{ top: (start + i) * rowHeight, height: rowHeight, gridTemplateColumns: tpl }}
                >
                  {selected && <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-full bg-accent" />}
                  {cols.map((c) => (
                    <div key={c.id} role="cell" className="min-w-0">{c.cell(r)}</div>
                  ))}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
