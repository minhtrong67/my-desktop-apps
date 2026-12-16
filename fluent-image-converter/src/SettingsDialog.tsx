import { open } from "@tauri-apps/plugin-dialog";
import { invoke } from "@tauri-apps/api/core";
import type { RefObject } from "react";
import { makeT, type Key } from "./i18n";
import type { Fx, Settings } from "./settings";
import { Btn, Ic, Row } from "./ui";

const COLORS = ["#ffb900", "#f7630c", "#e81123", "#ea005e", "#881798", "#744da9", "#0078d4", "#038387", "#107c10", "#69797e"];
const FX: Fx[] = ["mica", "alt", "acrylic", "smoke"];
const NAME: Record<Fx, string> = { mica: "Mica", alt: "Mica Alt", acrylic: "Acrylic", smoke: "Smoke" };
const GH = "https://github.com/minhtrong67";

/** Mini desktop: wallpaper with a window drawn the way each material looks */
function FxCard({ v, on, t, onClick }: { v: Fx; on: boolean; t: ReturnType<typeof makeT>; onClick: () => void }) {
  const win: Record<Fx, string> = {
    mica: "bg-[#3a3436]", alt: "bg-[#2b2a4a]/90", acrylic: "bg-white/20 backdrop-blur-md", smoke: "bg-black/70",
  };
  return (
    <button onClick={onClick} className={`flex flex-col gap-2 rounded-md border bg-card p-2 text-left transition duration-200 hover:bg-[#8881] active:scale-[.98] ${on ? "border-2 border-accent" : "border-line"}`}>
      <div className={`relative h-18 overflow-hidden rounded-sm ${v === "smoke" ? "bg-[linear-gradient(135deg,#16254a,#3b1d3a_60%,#4a2a22)]" : "bg-[linear-gradient(120deg,#2f6fd6,#8a4fc4_55%,#e0745a)]"}`}>
        {v === "acrylic" && <><i className="absolute left-12 top-5 size-6 rounded-full bg-amber-400 blur-sm" /><i className="absolute right-6 top-8 size-5 rounded-full bg-emerald-500 blur-sm" /></>}
        <div className={`absolute inset-x-3 top-3 bottom-0 grid content-start gap-1.5 rounded-t-sm p-2 shadow-lg ${win[v]}`}>
          <i className="h-1 w-3/5 rounded bg-white/30" /><i className="h-1 w-2/5 rounded bg-white/20" /><i className="h-1 w-1/2 rounded bg-white/20" />
        </div>
        {on && <span className="absolute right-1.5 top-1.5 grid size-5 place-items-center rounded-full bg-accent text-[10px] text-on"><Ic c={0xE73E} /></span>}
      </div>
      <div className="flex items-center gap-2 font-semibold">{NAME[v]}{v === "mica" && <span className="rounded-full bg-accent/20 px-2 py-px text-[11px] font-normal text-accent">{t("defaultTag")}</span>}</div>
      <small className="text-dim">{t(v)}</small>
    </button>
  );
}

type P = { s: Settings; set: (p: Partial<Settings>) => void; dlg: RefObject<HTMLDialogElement | null> };

export default function SettingsDialog({ s, set, dlg }: P) {
  const t = makeT(s.lang);
  const H = ({ k }: { k: Key }) => <h3 className="mx-1 mb-1.5 mt-3 text-[13px] font-semibold">{t(k)}</h3>;
  const Card = ({ children }: { children: React.ReactNode }) => <div className="mb-[3px] rounded-md border border-line bg-card">{children}</div>;
  const Pick = ({ k, vals }: { k: "lang" | "theme" | "size"; vals: string[] }) => (
    <select className="btn w-37.5 justify-start" value={s[k]} onChange={(e) => set({ [k]: e.target.value } as Partial<Settings>)}>
      {vals.map((v) => <option key={v} value={v}>{v === "en" ? "English" : v === "vi" ? "Tiếng Việt" : t(v as Key)}</option>)}
    </select>
  );
  const Toggle = ({ k }: { k: "remember" | "max" }) => <input type="checkbox" checked={s[k]} onChange={(e) => set({ [k]: e.target.checked })} />;
  const folder = s.dir?.split(/[\\/]/).filter(Boolean).pop();
  const link = (icon: number, label: string, url: string) => <Btn icon={icon} onClick={() => invoke("open_url", { url })}>{label}</Btn>;
  return (
    <dialog ref={dlg} tabIndex={-1} onClick={(e) => e.target === dlg.current && dlg.current?.close()} className="outline-none m-auto h-[min(640px,88vh)] w-[min(520px,92vw)] flex-col overflow-hidden rounded-lg border border-line bg-sub p-0 text-(--fg) shadow-2xl open:flex open:animate-pop">
      <div className="flex items-center justify-between py-3.5 pl-5 pr-4 text-xl font-semibold">
        {t("settings")}<button className="btn size-8 border-0 bg-transparent p-0 text-xs focus-visible:outline-0" aria-label="Close" onClick={() => dlg.current?.close()}><Ic c={0xE8BB} /></button>
      </div>
      <div className="flex-1 overflow-auto px-4 pb-4">
        <H k="general" />
        <Card><Row icon={0xE774} label={t("lang")}><Pick k="lang" vals={["system", "en", "vi"]} /></Row></Card>
        <Card><Row icon={0xE793} label={t("theme")}><Pick k="theme" vals={["system", "light", "dark"]} /></Row></Card>
        <Card><Row icon={0xE8D2} label={t("size")}><Pick k="size" vals={["small", "medium", "large"]} /></Row></Card>
        <Card>
          <Row icon={0xE790} label={t("color")}><button className={`btn ${s.accent === "auto" ? "pri" : ""}`} onClick={() => set({ accent: "auto" })}>{t("auto")}</button></Row>
          <div className="flex flex-wrap gap-2 pb-3.5 pl-11.5 pr-3.5">
            {COLORS.map((c) => <button key={c} data-tip={c} onClick={() => set({ accent: c })} style={{ background: c }}
              className={`size-7 rounded-full ${s.accent === c ? "outline-2 outline-offset-2 outline-(--fg)" : ""}`} />)}
          </div>
        </Card>
        <h3 className="mx-1 mb-0.5 mt-3 text-[13px] font-semibold">{t("fx")}</h3>
        <p className="mx-1 mb-2 text-xs text-dim">{t("fxHint")}</p>
        <div className="grid grid-cols-2 gap-2">
          {FX.map((v) => <FxCard key={v} v={v} on={s.fx === v} t={t} onClick={() => set({ fx: v })} />)}
        </div>
        <H k="window" />
        <Card><Row as="label" icon={0xE740} label={t("remember")}><Toggle k="remember" /></Row></Card>
        <Card><Row as="label" icon={0xE922} label={t("max")}><Toggle k="max" /></Row></Card>
        <H k="output" />
        <Card><Row icon={0xE9E9} label={t("quality")}>
          <input type="range" min={40} max={100} value={s.quality} onChange={(e) => set({ quality: +e.target.value })} />
          <span className="w-6 text-right">{s.quality}</span></Row></Card>
        <Card><Row icon={0xE8B7} label={t("folder")}>
          <button className="btn" data-tip={s.dir ?? t("same")} onClick={async () => { const d = await open({ directory: true }); if (typeof d === "string") set({ dir: d }); }}>{folder ?? t("same")}</button>
          <button className="btn" onClick={() => set({ dir: null })}><Ic c={0xE72C} /></button></Row></Card>
        <H k="about" />
        <Card>
          <div className="flex gap-3.5 p-3.5">
            <img src="/icon.svg" alt="" className="size-14" />
            <div className="grid gap-1">
              <b>Fluent Image Converter 1.0.0</b><span>{t("intro")}</span>
              <small className="text-dim">{t("author")}: minhtrong67 · {t("ai")}: Claude Sonnet 5.5 · MIT</small>
              <div className="mt-1.5 flex flex-wrap gap-2">{link(0xE77B, "GitHub", GH)}</div>
            </div>
          </div>
        </Card>
      </div>
    </dialog>
  );
}
