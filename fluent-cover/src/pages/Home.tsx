import { AppWindow, Layers, Eye, ShieldAlert, ShieldCheck, ShieldOff, SquareDashed, Shuffle } from "lucide-react";
import type { ReactNode } from "react";
import { Btn, Kbd, PageHeader } from "../components/ui";
import { api } from "../lib/api";
import { useStore } from "../lib/store";

function Action({ icon, title, desc, keys, onClick }: { icon: ReactNode; title: string; desc: string; keys: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="group flex flex-col items-start gap-2 rounded-lg border border-stroke bg-surface p-4 text-left shadow-card themed transition hover:bg-hover active:scale-[0.99]"
    >
      <span className="text-accent">{icon}</span>
      <span className="font-medium">{title}</span>
      <span className="text-[13px] text-muted">{desc}</span>
      <span className="mt-auto pt-1">
        <Kbd>{keys}</Kbd>
      </span>
    </button>
  );
}

export default function Home({ go }: { go: (p: "covers") => void }) {
  const { s, runtime, t } = useStore();
  const on = runtime.veiled;
  const n = runtime.areas.length + runtime.windows.length;
  const sceneName = t(`scene_${s.scene}` as "scene_frost");

  return (
    <div className="page-in">
      <PageHeader title="Fluent Cover" />
      <div
        className="mb-5 flex items-center gap-5 rounded-xl border border-stroke p-6 shadow-card themed"
        style={{ background: on ? "color-mix(in oklab, var(--accent) 16%, var(--surface-2))" : "var(--surface)" }}
      >
        <div
          className={`grid size-16 shrink-0 place-items-center rounded-2xl ${on ? "bg-accent text-onaccent" : "bg-hover text-muted"}`}
        >
          {on ? <ShieldCheck size={32} /> : <ShieldOff size={32} />}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-xl font-semibold">{on ? t("home_on") : t("home_off")}</div>
          <p className="mt-1 text-muted">{(on ? t("home_on_d", { key: s.shortcuts.veil }) : t("home_off_d", { key: s.shortcuts.veil }))}</p>
        </div>
        <Btn variant="primary" className="h-10 px-5" icon={on ? <Eye size={18} /> : <ShieldCheck size={18} />} onClick={() => api.toggleVeil()}>
          {on ? t("btn_reveal") : t("btn_cover")}
        </Btn>
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <Action icon={<ShieldAlert size={22} />} title={t("act_panic")} desc={t("act_panic_d")} keys={s.shortcuts.panic} onClick={() => api.panicVeil()} />
        <Action icon={<Shuffle size={22} />} title={t("act_scene")} desc={t("act_scene_d", { scene: sceneName })} keys={s.shortcuts.scene} onClick={() => api.switchScene()} />
        <Action icon={<SquareDashed size={22} />} title={t("act_area")} desc={t("act_area_d")} keys={s.shortcuts.area} onClick={() => api.addArea()} />
        <Action icon={<AppWindow size={22} />} title={t("act_window")} desc={t("act_window_d")} keys={s.shortcuts.window} onClick={() => api.pickWindow()} />
      </div>

      <div className="mt-5 flex items-center gap-3 rounded-lg border border-stroke bg-surface p-4 themed">
        <Layers size={18} className="text-muted" />
        <span className="flex-1">
          {t("covers_title")}: <b>{n}</b>
        </span>
        <Btn onClick={() => go("covers")}>{t("manage")}</Btn>
      </div>
    </div>
  );
}
