import { ImageIcon, ImageOff, Laptop, Moon, Sun } from "lucide-react";
import { convertFileSrc } from "@tauri-apps/api/core";
import { Btn, PageHeader, Row, Section, Seg, Slider } from "../components/ui";
import { api } from "../lib/api";
import { useStore } from "../lib/store";
import { ACCENTS, THEMES, rgba } from "../lib/theme";
import type { Scene, ThemeId } from "../lib/types";

export default function Appearance() {
  const { s, env, dark, t, update } = useStore();
  const mode = dark ? "dark" : "light";

  const pickTheme = (id: ThemeId) => {
    const th = THEMES.find((x) => x.id === id)!;
    update({ theme: id, accent: th.accent, ...(th.mode ? { themeMode: th.mode } : {}) });
  };

  const sceneBg =
    s.scene === "solid"
      ? s.solidColor
      : s.scene === "wallpaper" && s.wallpaper
        ? `center / cover url(${convertFileSrc(s.wallpaper)})`
        : rgba(s.tint, (s.blurOpacity / 100) * 0.8);

  return (
    <div className="page-in">
      <PageHeader title={t("ap_title")} />

      <Section>
        <Row title={t("ap_mode")}>
          <Seg
            value={s.themeMode}
            onChange={(v) => update({ themeMode: v })}
            options={[
              { id: "light", label: t("mode_light"), icon: <Sun size={14} /> },
              { id: "dark", label: t("mode_dark"), icon: <Moon size={14} /> },
              { id: "system", label: t("mode_system"), icon: <Laptop size={14} /> },
            ]}
          />
        </Row>
        <div className="p-4">
          <div className="mb-3 font-medium">{t("ap_theme")}</div>
          <div className="grid grid-cols-3 gap-3 xl:grid-cols-6">
            {THEMES.map((th) => (
              <button
                key={th.id}
                data-theme={th.id}
                data-mode={mode}
                onClick={() => pickTheme(th.id)}
                className={`rounded-lg border bg-bg p-2 text-left transition hover:scale-[1.02] ${
                  s.theme === th.id ? "border-accent ring-2 ring-accent" : "border-stroke"
                }`}
                style={{ ["--accent" as string]: th.accent }}
              >
                <div className="flex h-12 gap-1 overflow-hidden rounded-md border border-stroke">
                  <div className="w-1/3 bg-side" />
                  <div className="flex flex-1 flex-col justify-center gap-1 bg-surface2 p-1.5">
                    <div className="h-1.5 w-3/4 rounded bg-fg/60" />
                    <div className="h-2 w-1/2 rounded bg-accent" />
                  </div>
                </div>
                <div className="mt-1.5 text-[13px] font-medium text-fg">{t(`th_${th.id}` as "th_blush")}</div>
              </button>
            ))}
          </div>
        </div>
        <div className="p-4">
          <div className="mb-3 font-medium">{t("ap_accent")}</div>
          <div className="flex flex-wrap items-center gap-2">
            {ACCENTS.map((c) => (
              <button
                key={c}
                aria-label={c}
                onClick={() => update({ accent: c })}
                className={`size-7 rounded-full border-2 transition hover:scale-110 ${
                  s.accent.toLowerCase() === c ? "border-fg" : "border-transparent"
                }`}
                style={{ background: c }}
              />
            ))}
            <label className="ml-2 flex items-center gap-2 text-[13px] text-muted">
              {t("ap_custom")}
              <input
                type="color"
                value={s.accent}
                onChange={(e) => update({ accent: e.target.value })}
                className="h-7 w-9 cursor-pointer rounded border border-stroke bg-transparent p-0.5"
              />
            </label>
          </div>
        </div>
      </Section>

      <Section title={t("ap_cover")}>
        <div className="flex gap-4 p-4">
          <div className="min-w-0 flex-1">
            <div className="mb-2 font-medium">{t("ap_scene")}</div>
            <Seg<Scene>
              value={s.scene}
              onChange={(v) => update({ scene: v })}
              options={[
                { id: "frost", label: t("scene_frost") },
                { id: "wallpaper", label: t("scene_wallpaper") },
                { id: "solid", label: t("scene_solid") },
              ]}
            />
            {!env.blurSupported && <p className="mt-3 text-[13px] text-muted">{t("ap_noblur")}</p>}
          </div>
          <div
            aria-label={t("ap_preview")}
            className="relative h-24 w-40 shrink-0 overflow-hidden rounded-lg border border-stroke"
            style={{ background: "linear-gradient(135deg,#7b61e8,#ec82aa 55%,#f6c177)" }}
          >
            <div className="absolute inset-0 themed" style={{ background: sceneBg }} />
          </div>
        </div>
        <Row title={t("ap_opacity")} desc={t("ap_opacity_d")}>
          <Slider value={s.blurOpacity} min={10} max={100} label={`${s.blurOpacity}%`} onChange={(v) => update({ blurOpacity: v })} />
        </Row>
        <Row title={t("ap_tint")}>
          <input type="color" value={s.tint} onChange={(e) => update({ tint: e.target.value })} className="h-8 w-12 cursor-pointer rounded border border-stroke bg-transparent p-0.5" />
        </Row>
        <Row title={t("ap_solid")}>
          <input type="color" value={s.solidColor} onChange={(e) => update({ solidColor: e.target.value })} className="h-8 w-12 cursor-pointer rounded border border-stroke bg-transparent p-0.5" />
        </Row>
        <Row title={t("ap_wallpaper")} desc={t("ap_wallpaper_d")}>
          {s.wallpaper && (
            <Btn variant="danger" icon={<ImageOff size={15} />} onClick={() => api.clearWallpaper()}>
              {t("ap_clear")}
            </Btn>
          )}
          <Btn icon={<ImageIcon size={15} />} onClick={() => api.pickWallpaper()}>
            {t("ap_choose")}
          </Btn>
        </Row>
      </Section>
    </div>
  );
}
