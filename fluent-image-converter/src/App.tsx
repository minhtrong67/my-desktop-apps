import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow, Effect } from "@tauri-apps/api/window";
import { PhysicalSize } from "@tauri-apps/api/dpi";
import { open } from "@tauri-apps/plugin-dialog";
import { makeT } from "./i18n";
import { useSettings } from "./settings";
import SettingsDialog from "./SettingsDialog";
import { Btn, Ic, Toast, Tooltip } from "./ui";

const IN = "png jpg jpeg jfif webp bmp gif tif tiff ico svg tga qoi pbm pgm ppm pnm".split(" ");
const OUT = "png jpg webp avif bmp gif tiff ico tga qoi ppm pdf".split(" ");
type F = { path: string; name: string; ext: string; to: string; state: "" | "wait" | "done" | "error"; msg: string };
const win = getCurrentWindow();
const isDark = (theme: string) => theme === "dark" || (theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches);

export default function App() {
  const [s, set] = useSettings();
  const t = useMemo(() => makeT(s.lang), [s.lang]);
  const [files, setFiles] = useState<F[]>([]);
  const [busy, setBusy] = useState(false);
  const [prog, setProg] = useState<[number, number] | null>(null);
  const [toast, setToast] = useState("");
  const [sys, setSys] = useState("#0078d4");
  const [admin, setAdmin] = useState(false);
  const [over, setOver] = useState(false);
  const [maxed, setMaxed] = useState(false);
  const [sysDark, setDark] = useState(() => isDark(s.theme));
  const dark = s.fx === "smoke" || sysDark; // Smoke is a dark layer in any mode
  const saveTimer = useRef<ReturnType<typeof setTimeout>>(undefined), stop = useRef(false), dlg = useRef<HTMLDialogElement>(null), ready = useRef(false);
  const say = (m: string) => setToast(m + "\u200b".repeat(Date.now() % 7));

  useEffect(() => {
    const mq = matchMedia("(prefers-color-scheme: dark)"), f = () => setDark(isDark(s.theme));
    f(); mq.addEventListener("change", f); return () => mq.removeEventListener("change", f);
  }, [s.theme]);

  useEffect(() => {
    const r = document.documentElement, a = s.accent === "auto" ? sys : s.accent, n = parseInt(a.slice(1), 16);
    r.classList.toggle("dark", dark);
    r.style.setProperty("--a", a);
    r.style.setProperty("--on", .299 * (n >> 16) + .587 * ((n >> 8) & 255) + .114 * (n & 255) > 150 ? "#000" : "#fff");
    r.style.setProperty("--smoke", s.fx === "smoke" ? "#000000a6" : "transparent");
    r.style.fontSize = { small: "13.5px", medium: "15px", large: "16.5px" }[s.size];
  }, [s.accent, s.fx, s.size, sys, dark]);

  // Window effect only changes with its own settings, so accent changes never flash the background
  useEffect(() => {
    const effect = { mica: Effect.Mica, alt: Effect.Tabbed, acrylic: Effect.Acrylic }[s.fx as "mica" | "alt" | "acrylic"];
    (async () => {
      await win.setTheme(s.fx === "smoke" ? "dark" : s.theme === "system" ? null : s.theme);
      if (effect) await win.setEffects({ effects: [effect] }); else await win.clearEffects(); // Smoke: tint only
    })().catch(console.warn);
  }, [s.fx, s.theme]);

  const add = useCallback((paths: string[]) => {
    if (busy) return;
    let bad = false;
    setFiles((cur) => {
      const next = [...cur];
      for (const path of paths) {
        const name = path.split(/[\\/]/).pop()!, ext = name.split(".").pop()!.toLowerCase();
        if (!IN.includes(ext)) { bad = true; continue; }
        if (!next.some((f) => f.path === path)) next.push({ path, name, ext, to: ext === "png" ? "jpg" : "png", state: "", msg: "" });
      }
      return next;
    });
    queueMicrotask(() => bad && say(t("bad")));
  }, [busy, t]);
  const addRef = useRef(add); addRef.current = add;

  useEffect(() => {
    const un = [win.onDragDropEvent(({ payload: p }) => { setOver(p.type === "enter" || p.type === "over"); if (p.type === "drop") addRef.current(p.paths); }),
      win.onResized(async () => {
        const m = await win.isMaximized(); setMaxed(m);
        const z = await win.innerSize();
        if (m || !ready.current || z.width < 600 || z.height < 400) return;
        clearTimeout(saveTimer.current); saveTimer.current = setTimeout(() => set({ win: [z.width, z.height] }), 400);
      })];
    const noMenu = (e: Event) => e.preventDefault();
    addEventListener("contextmenu", noMenu);
    (async () => {
      try { if (s.remember && s.win) { await win.setSize(new PhysicalSize(s.win[0], s.win[1])); await win.center(); } if (s.max) await win.maximize(); }
      finally { ready.current = true; await win.show(); }
      setSys((await invoke<string | null>("accent")) ?? "#0078d4"); setAdmin(await invoke<boolean>("elevated"));
    })();
    return () => { un.forEach((p) => p.then((f) => f())); removeEventListener("contextmenu", noMenu); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pick = async () => {
    if (busy) return;
    const p = await open({ multiple: true, filters: [{ name: "Images", extensions: IN }] });
    if (p) add(p);
  };
  const patch = (f: F, p: Partial<F>) => setFiles((cur) => cur.map((x) => (x === f ? { ...x, ...p } : x)));

  const run = async () => {
    if (busy) { stop.current = true; return; }
    const queue = files.filter((f) => f.state !== "done");
    setBusy(true); stop.current = false; setProg([0, queue.length]);
    let failed = 0, done = 0;
    for (const f of queue) {
      if (stop.current) break;
      setFiles((c) => c.map((x) => (x.path === f.path ? { ...x, state: "wait" } : x)));
      let upd: Partial<F>;
      try { upd = { state: "done", msg: await invoke<string>("convert", { input: f.path, target: f.to, outDir: s.dir, quality: s.quality }) }; }
      catch (e) { failed++; upd = { state: "error", msg: String(e) }; }
      setFiles((c) => c.map((x) => (x.path === f.path ? { ...x, ...upd } : x)));
      setProg([++done, queue.length]);
    }
    setBusy(false);
    if (!stop.current) say(failed ? `${t("fail")}: ${failed}` : t("done"));
  };

  const pct = prog && prog[1] ? Math.round((prog[0] / prog[1]) * 100) : 0;
  return (
    <>
      <div data-tauri-drag-region className="flex h-[40px] flex-none items-center gap-2.5 pl-3.5 text-xs">
        <img src="/icon.svg" className="size-4.5" alt="" />
        <span data-tauri-drag-region className="flex flex-1 items-center self-stretch">Fluent Image Converter</span>
        {[[0xE921, () => win.minimize()], [maxed ? 0xE923 : 0xE922, () => win.toggleMaximize()], [0xE8BB, () => win.close()]].map(([c, fn], i) => (
          <button key={i} onClick={fn as () => void} className={`h-[40px] w-[46px] text-[10px] ${i === 2 ? "hover:bg-[#c42b1c] hover:text-white" : "hover:bg-[#8882]"}`}><Ic c={c as number} /></button>
        ))}
      </div>
      <header className="flex items-center gap-2 px-5 py-2">
        <h1 className="flex-1 text-[28px] font-semibold">{t("title")}</h1>
        <Btn pri icon={0xE710} disabled={busy} onClick={pick}>{t("add")}</Btn>
        <Btn icon={0xE74D} disabled={busy || !files.length} onClick={() => { setFiles([]); setProg(null); }}>{t("clear")}</Btn>
        <Btn icon={0xE713} onClick={() => { dlg.current?.showModal(); dlg.current?.focus(); }}>{t("settings")}</Btn>
      </header>
      <main className={`flex flex-1 flex-col gap-1 overflow-auto px-5 py-2`}>
        {files.length ? files.map((f) => (
          <div key={f.path} className="flex animate-enter items-center gap-2 rounded-md border border-line bg-card px-3 py-2.5 transition-colors hover:bg-[#8881]">
            <span className="w-11 flex-none rounded-sm bg-accent py-2 text-center text-[11px] font-semibold text-on">{f.ext.toUpperCase()}</span>
            <div className="min-w-0 flex-1">
              <div data-tip={f.path} className="truncate">{f.name}</div>
              {f.state === "wait" ? (
                <div><div className="mt-1.5 h-1 overflow-hidden rounded-full bg-line"><div className="h-full w-1/3 animate-slide bg-accent" /></div><small className="text-dim">{t("wait")}</small></div>
              ) : <small data-tip={f.msg} className="block truncate text-dim">{f.state === "done" ? `${t("saved")}: ${f.msg}` : f.state === "error" ? `${t("fail")}: ${f.msg}` : ""}</small>}
            </div>
            {f.state === "done" && <Btn icon={0xE838} onClick={() => invoke("reveal", { path: f.msg })}>{t("open")}</Btn>}
            <select className="btn" disabled={busy} value={f.to} onChange={(e) => patch(f, { to: e.target.value, state: "", msg: "" })}>
              {OUT.filter((v) => v !== f.ext).map((v) => <option key={v} value={v}>{v.toUpperCase()}</option>)}
            </select>
            <button className="btn" data-tip={t("remove")} disabled={busy} onClick={() => setFiles((c) => c.filter((x) => x !== f))}><Ic c={0xE711} /></button>
          </div>
        )) : (
          <div onClick={pick} className={`group grid flex-1 animate-enter cursor-pointer place-content-center justify-items-center gap-3 rounded-xl border-2 border-dashed p-6 text-center transition duration-300 ease-fluent ${over ? "scale-[1.01] border-accent bg-accent/10" : "border-line bg-card text-dim hover:border-accent hover:bg-accent/5"}`}>
            <span className="grid size-20 place-items-center rounded-full bg-accent/15 transition duration-300 ease-fluent group-hover:-translate-y-1 group-hover:scale-105">
              <i className="ico text-4xl text-accent">{"\uE898"}</i>
            </span>
            <b className="text-lg text-(--fg)">{t("drop")}</b>
            <span className="text-sm">{t("or")} <u className="text-accent">{t("add").toLowerCase()}</u></span>
            <small className="mt-2 max-w-md">PNG · JPG · WebP · SVG · GIF · TIFF · ICO · TGA · QOI · PPM</small>
            {admin && <b>⚠ {t("admin")}</b>}
          </div>
        )}
      </main>
      <footer className="flex items-center gap-2 border-t border-line px-5 py-3">
        <div className={`flex flex-1 items-center gap-2.5 ${prog && files.length ? "" : "invisible"}`}>
          <div className="h-1 w-56 overflow-hidden rounded-full bg-line"><div className="h-full bg-accent transition-[width] duration-300 ease-fluent" style={{ width: `${pct}%` }} /></div>
          <small className="text-dim">{pct}% · {prog?.[0] ?? 0}/{prog?.[1] ?? 0}</small>
        </div>
        <select className="btn" disabled={busy || !files.length} value="" onChange={(e) => { const v = e.target.value; if (!v) return; setFiles((c) => c.map((f) => (v !== f.ext ? { ...f, to: v, state: "", msg: "" } : f))); }}>
          <option value="">{t("all")}</option>{OUT.map((v) => <option key={v} value={v}>{v.toUpperCase()}</option>)}
        </select>
        <Btn pri icon={busy ? 0xE711 : 0xE895} disabled={!busy && !files.some((f) => f.state !== "done")} onClick={run}>{t(busy ? "cancel" : "go")}</Btn>
      </footer>
      <SettingsDialog s={s} set={set} dlg={dlg} />
      <Tooltip /><Toast message={toast} />
    </>
  );
}
