import { open } from "@tauri-apps/plugin-dialog";
import { invoke } from "@tauri-apps/api/core";
import type { RefObject } from "react";
import { makeT, type Key } from "./i18n";
import type { Fx, Settings } from "./settings";
import { Btn, Ic, Row } from "./ui";

const COLORS = ["#ffb900", "#f7630c", "#e81123", "#ea005e", "#881798", "#744da9", "#0078d4", "#038387", "#107c10", "#69797e"];
const FX: [Fx, string, string][] = [
  ["mica", "Mica", "linear-gradient(135deg,#8883,#4a6fa544)"], ["alt", "Mica Alt", "linear-gradient(135deg,#8887,#4a6fa588)"],
  ["acrylic", "Acrylic", "radial-gradient(circle at 30% 30%,#c239b399,#0078d466,#8883)"], ["smoke", "Smoke", "linear-gradient(#0008,#000b)"],
];
const GH = "https://github.com/minhtrong67";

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
    <dialog ref={dlg} className="m-auto h-[min(640px,88vh)] w-[min(520px,92vw)] flex-col overflow-hidden rounded-lg border border-line bg-sub p-0 text-(--fg) shadow-2xl open:flex open:animate-pop">
      <div className="flex items-center justify-between py-3.5 pl-5 pr-4 text-xl font-semibold">
        {t("settings")}<button className="btn w-8 border-0 bg-transparent p-0" onClick={() => dlg.current?.close()}><Ic c={0xE8BB} /></button>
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
        <Card>
          <Row icon={0xE91B} label={t("fx")} />
          <div className="grid grid-cols-4 gap-2 px-3.5 pb-3.5">
            {FX.map(([v, label, bg]) => (
              <button key={v} onClick={() => set({ fx: v })} className={`btn flex-col gap-1 p-1.5 text-xs ${s.fx === v ? "border-2 border-accent" : ""}`}>
                <span className="h-10 w-full rounded-sm" style={{ background: bg }} />{label}
              </button>
            ))}
          </div>
        </Card>
        <H k="window" />
        <Card><Row icon={0xE740} label={t("remember")}><Toggle k="remember" /></Row></Card>
        <Card><Row icon={0xE922} label={t("max")}><Toggle k="max" /></Row></Card>
        <H k="output" />
        <Card><Row icon={0xE9E9} label={t("quality")}>
          <input type="range" min={40} max={100} defaultValue={s.quality} onPointerUp={(e) => set({ quality: +e.currentTarget.value })} />
          <span className="w-6 text-right">{s.quality}</span></Row></Card>
        <Card><Row icon={0xE8B7} label={t("folder")}>
          <button className="btn" data-tip={s.dir ?? t("same")} onClick={async () => { const d = await open({ directory: true }); if (typeof d === "string") set({ dir: d }); }}>{folder ?? t("same")}</button>
          <button className="btn" onClick={() => set({ dir: null })}><Ic c={0xE72C} /></button></Row></Card>
        <H k="about" />
        <Card>
          <div className="flex gap-3.5 p-3.5">
            <img src="/icon.svg" alt="" className="size-14" />
            <div className="grid gap-1">
              <b>fluent-image-converter 1.0.0</b><span>{t("intro")}</span>
              <small className="text-dim">{t("author")}: minhtrong67 · {t("ai")}: Claude Sonnet 5.5 · MIT</small>
              <div className="mt-1.5 flex flex-wrap gap-2">{link(0xE77B, "GitHub", GH)}{link(0xE943, t("source"), `${GH}/fluent-image-converter`)}</div>
            </div>
          </div>
        </Card>
      </div>
    </dialog>
  );
}
