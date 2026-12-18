import { useEffect, useMemo, useState } from "react";
import { api, errText, type FootItem, type InstalledApp, type Leftover } from "../lib/api";
import { useApp } from "../lib/app";
import { fmtDate, fmtNum, fmtSize } from "../lib/format";
import { Empty, PageHead, Seg, Spinner, StatusBadge, useConfirm } from "../components/ui";
import { Apps, Trash } from "../components/icons";
import { RowActions, useDeleter } from "../components/file-actions";

type Tab = "installed" | "leftovers";

export default function AppsPage() {
  const [tab, setTab] = useState<Tab>("installed");
  return (
    <div className="page">
      <PageHead title="Apps" sub="Installed apps, their data and what they leave behind.">
        <Seg
          value={tab}
          options={[
            { value: "installed", label: "Installed" },
            { value: "leftovers", label: "Leftovers" },
          ]}
          onChange={setTab}
        />
      </PageHead>
      {tab === "installed" ? <Installed /> : <Leftovers />}
    </div>
  );
}

function Installed() {
  const { toast } = useApp();
  const [apps, setApps] = useState<InstalledApp[] | null>(null);
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"name" | "size">("name");
  const [open, setOpen] = useState<string | null>(null);
  const [foot, setFoot] = useState<FootItem[] | null>(null);
  const [ask, dialog] = useConfirm();
  const del = useDeleter();

  useEffect(() => {
    api.apps().then(setApps).catch((e) => toast("error", errText(e)));
  }, [toast]);

  const list = useMemo(() => {
    const f = (apps ?? []).filter((a) => !q || `${a.name} ${a.publisher}`.toLowerCase().includes(q.toLowerCase()));
    return sort === "size" ? [...f].sort((a, b) => b.size - a.size) : f;
  }, [apps, q, sort]);

  const toggle = async (a: InstalledApp) => {
    if (open === a.id) {
      setOpen(null);
      return;
    }
    setOpen(a.id);
    setFoot(null);
    try {
      setFoot(await api.footprint(a.name, a.publisher, a.install_location));
    } catch (e) {
      setFoot([]);
      toast("error", errText(e));
    }
  };

  const uninstall = async (a: InstalledApp) => {
    const ok = await ask({
      title: `Uninstall ${a.name}?`,
      confirm: "Uninstall",
      danger: true,
      body: <p className="muted">Windows will start the app's own uninstaller. Follow its steps to finish.</p>,
    });
    if (!ok) return;
    try {
      await api.uninstall(a.id);
      toast("info", "Uninstaller started");
    } catch (e) {
      toast("error", errText(e));
    }
  };

  if (!apps) return <Spinner />;
  if (apps.length === 0) return <Empty icon={<Apps />} title="No apps found" />;

  return (
    <>
      <div className="row">
        <input className="input" style={{ width: 280 }} placeholder="Search apps" value={q} onChange={(e) => setQ(e.target.value)} />
        <Seg
          value={sort}
          options={[
            { value: "name", label: "Name" },
            { value: "size", label: "Size" },
          ]}
          onChange={setSort}
        />
        <span className="faint">{fmtNum(list.length)} apps</span>
      </div>
      <div className="card">
        <table className="t">
          <thead>
            <tr>
              <th>Name</th>
              <th>Publisher</th>
              <th className="fit">Version</th>
              <th className="fit r">Size</th>
              <th className="fit" />
            </tr>
          </thead>
          <tbody>
            {list.flatMap((a) => {
              const rows = [
                <tr key={a.id} className={open === a.id ? "sel-row" : ""}>
                  <td>
                    <div className="cell" title={a.install_location}>
                      <span>{a.name}</span>
                    </div>
                  </td>
                  <td>
                    <div className="cell muted">
                      <span>{a.publisher}</span>
                    </div>
                  </td>
                  <td className="fit muted">{a.version}</td>
                  <td className="fit r num">{a.size ? fmtSize(a.size) : "—"}</td>
                  <td className="fit">
                    <div className="row" style={{ justifyContent: "flex-end" }}>
                      <button className="btn btn-sm" onClick={() => toggle(a)}>
                        {open === a.id ? "Hide data" : "Data"}
                      </button>
                      <button className="btn btn-sm" disabled={!a.can_uninstall} onClick={() => uninstall(a)}>
                        Uninstall
                      </button>
                    </div>
                  </td>
                </tr>,
              ];
              if (open === a.id) {
                rows.push(
                  <tr key={`${a.id}-f`}>
                    <td colSpan={5} style={{ maxWidth: "none", background: "var(--layer-2)" }}>
                      {foot === null ? (
                        <Spinner />
                      ) : foot.length === 0 ? (
                        <span className="muted">No related folders found.</span>
                      ) : (
                        <div className="stack" style={{ gap: 2 }}>
                          <div className="faint">Install date: {a.install_date || "unknown"} · {a.scope === "user" ? "Current user" : "All users"}</div>
                          {foot.map((f) => (
                            <div key={f.path} className="row" style={{ height: 30 }}>
                              <StatusBadge>{f.kind}</StatusBadge>
                              <span className="grow ellipsis sel" title={f.path}>
                                {f.path}
                              </span>
                              <span className="num">{fmtSize(f.size)}</span>
                              <RowActions path={f.path} canOpen={false} />
                            </div>
                          ))}
                          <div className="faint">Only app data and caches should be deleted by hand. Use Uninstall for the app itself.</div>
                        </div>
                      )}
                    </td>
                  </tr>,
                );
              }
              return rows;
            })}
          </tbody>
        </table>
      </div>
      {dialog}
      {del.dialog}
    </>
  );
}

function Leftovers() {
  const { toast } = useApp();
  const [items, setItems] = useState<Leftover[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const del = useDeleter();

  const find = async () => {
    setBusy(true);
    try {
      setItems(await api.leftovers());
      setSel(new Set());
    } catch (e) {
      toast("error", errText(e));
    } finally {
      setBusy(false);
    }
  };

  const chosen = (items ?? []).filter((i) => sel.has(i.path));

  return (
    <>
      <div className="card card-pad stack" style={{ maxWidth: 640 }}>
        <div className="muted">
          Looks for folders in AppData, ProgramData and Program Files that do not match any installed app and were not used for 60 days. These are guesses: check each one before you remove it.
        </div>
        <div>
          <button className="btn btn-accent" onClick={find} disabled={busy}>
            {busy ? "Looking…" : items ? "Look again" : "Find leftovers"}
          </button>
        </div>
      </div>
      {busy && <Spinner />}
      {items && !busy &&
        (items.length === 0 ? (
          <Empty title="No leftovers found" />
        ) : (
          <>
            <div className="card">
              <table className="t">
                <thead>
                  <tr>
                    <th className="fit" />
                    <th>Folder</th>
                    <th className="fit">Where</th>
                    <th className="fit">Last used</th>
                    <th className="fit r">Size</th>
                    <th className="fit" />
                  </tr>
                </thead>
                <tbody>
                  {items.map((i) => (
                    <tr key={i.path}>
                      <td className="fit">
                        <input
                          type="checkbox"
                          className="check"
                          checked={sel.has(i.path)}
                          onChange={(e) => {
                            const n = new Set(sel);
                            e.target.checked ? n.add(i.path) : n.delete(i.path);
                            setSel(n);
                          }}
                        />
                      </td>
                      <td>
                        <div className="cell" title={i.path}>
                          <span>{i.path}</span>
                        </div>
                      </td>
                      <td className="fit">
                        <StatusBadge kind={i.confidence === "high" ? "warn" : undefined}>{i.location}</StatusBadge>
                      </td>
                      <td className="fit muted">{fmtDate(i.modified)}</td>
                      <td className="fit r num">{fmtSize(i.size)}</td>
                      <td className="fit">
                        <RowActions path={i.path} canOpen={false} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="sticky-bar">
              <span className="grow">
                <b className="num">{fmtSize(chosen.reduce((s, i) => s + i.size, 0))}</b> <span className="muted">selected</span>
              </span>
              <button
                className="btn btn-accent"
                disabled={chosen.length === 0}
                onClick={async () => {
                  if (await del.remove(chosen.map((i) => ({ path: i.path, size: i.size, kind: "path" as const })))) {
                    setItems(items.filter((i) => !sel.has(i.path)));
                    setSel(new Set());
                  }
                }}
              >
                <Trash /> Remove selected
              </button>
            </div>
          </>
        ))}
      {del.dialog}
    </>
  );
}
