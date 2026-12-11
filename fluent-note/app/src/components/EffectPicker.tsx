import type { CSSProperties } from "react";
import { resolveDark, type WindowEffectId } from "../lib/theme";
import { WINDOW_EFFECTS, useSettings } from "../store/settings";
import { useT } from "../lib/i18n";
import { Check } from "./ui/icons";
import { cn } from "../lib/utils";

const WALLPAPER = "linear-gradient(115deg,#2f6fe0 0%,#7b4fc9 48%,#e8765a 100%)";

/** What a miniature window looks like over the wallpaper for each material. */
function windowStyle(effect: WindowEffectId, dark: boolean): { frame: CSSProperties; bar: string; body: string } {
  switch (effect) {
    case "micaAlt":
      return dark
        ? { frame: { background: "rgba(36,30,44,0.9)" }, bar: "rgba(0,0,0,0.34)", body: "rgba(255,255,255,0.05)" }
        : { frame: { background: "rgba(232,226,240,0.92)" }, bar: "rgba(0,0,0,0.1)", body: "rgba(255,255,255,0.7)" };
    case "acrylic":
      return dark
        ? { frame: { background: "rgba(44,44,52,0.38)", backdropFilter: "blur(7px) saturate(1.3)", WebkitBackdropFilter: "blur(7px) saturate(1.3)" }, bar: "rgba(255,255,255,0.06)", body: "rgba(255,255,255,0.06)" }
        : { frame: { background: "rgba(255,255,255,0.4)", backdropFilter: "blur(7px) saturate(1.3)", WebkitBackdropFilter: "blur(7px) saturate(1.3)" }, bar: "rgba(255,255,255,0.35)", body: "rgba(255,255,255,0.35)" };
    case "smoke":
      return { frame: { background: "rgba(40,40,40,0.96)" }, bar: "transparent", body: "transparent" };
    default:
      return dark
        ? { frame: { background: "rgba(48,40,48,0.86)" }, bar: "rgba(255,255,255,0.03)", body: "rgba(255,255,255,0.05)" }
        : { frame: { background: "rgba(238,234,246,0.9)" }, bar: "rgba(255,255,255,0.4)", body: "rgba(255,255,255,0.85)" };
  }
}

/** A miniature app over a sample wallpaper, drawn the way the material lets the desktop through. */
function Preview({ effect, dark }: { effect: WindowEffectId; dark: boolean }) {
  const smoke = effect === "smoke";
  const w = windowStyle(effect, smoke ? true : dark);
  const ink = smoke || dark ? "rgba(255,255,255,0.32)" : "rgba(0,0,0,0.28)";
  return (
    <div className="relative aspect-[16/8.4] w-full overflow-hidden rounded-[5px]" style={{ background: WALLPAPER }} aria-hidden>
      {/* two glowing dots behind the window: they show how much the material blurs what is behind it */}
      <span className="absolute left-[24%] top-[40%] h-[26%] w-[11%] rounded-full" style={{ background: "#f5c518", filter: "blur(2px)" }} />
      <span className="absolute right-[18%] top-[48%] h-[22%] w-[9%] rounded-full" style={{ background: "#12c276", filter: "blur(2px)" }} />
      {smoke && <span className="absolute inset-0" style={{ background: "rgba(0,0,0,0.62)" }} />}
      {smoke ? (
        <div className="absolute inset-x-[16%] inset-y-[22%] flex flex-col justify-center gap-[9%] rounded-[4px] px-[7%] shadow-[0_6px_18px_rgba(0,0,0,0.55)]" style={w.frame}>
          <span className="h-[6%] min-h-[3px] w-[72%] rounded-full" style={{ background: ink }} />
          <span className="h-[6%] min-h-[3px] w-[50%] rounded-full" style={{ background: ink }} />
          <span className="h-[6%] min-h-[3px] w-[60%] rounded-full" style={{ background: ink }} />
        </div>
      ) : (
        <div className="absolute inset-x-[7%] bottom-0 top-[13%] flex flex-col overflow-hidden rounded-t-[5px] border border-b-0 border-white/20" style={w.frame}>
          <div className="h-[17%] flex-none" style={{ background: w.bar }} />
          <div className="flex flex-1 flex-col gap-[7%] px-[6%] pt-[5%]" style={{ background: w.body }}>
            <span className="h-[5%] min-h-[3px] w-[70%] rounded-full" style={{ background: ink }} />
            <span className="h-[5%] min-h-[3px] w-[48%] rounded-full" style={{ background: ink }} />
            <span className="h-[5%] min-h-[3px] w-[58%] rounded-full" style={{ background: ink }} />
          </div>
        </div>
      )}
      {!smoke && <span className="absolute left-[10%] top-[17%] h-[8%] w-[2px] rounded-full bg-brand" />}
    </div>
  );
}

/** 2 x 2 cards, one per window material, each with a preview and a one-line description. */
export function EffectPicker({ value, onChange }: { value: WindowEffectId; onChange: (v: WindowEffectId) => void }) {
  const t = useT();
  const theme = useSettings((s) => s.theme);
  const dark = resolveDark(theme);
  return (
    <div role="radiogroup" aria-label={t("settings.effect")} className="grid grid-cols-1 gap-2 min-[560px]:grid-cols-2">
      {WINDOW_EFFECTS.map((e) => {
        const on = e === value;
        return (
          <button
            key={e}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(e)}
            className={cn(
              "relative flex flex-col gap-2 rounded-md border p-2 text-left transition-colors duration-150",
              on ? "border-brand bg-brand-tint" : "border-stroke bg-card hover:bg-sub-hover active:bg-sub-press",
            )}
          >
            <Preview effect={e} dark={dark} />
            {on && (
              <span className="absolute right-3.5 top-3.5 grid h-5 w-5 place-items-center rounded-full bg-brand text-on-brand shadow-fl4">
                <Check size={14} strokeWidth={2.6} />
              </span>
            )}
            <span className="flex flex-col gap-0.5 px-1 pb-1">
              <span className="flex items-center gap-2 text-sm font-semibold leading-5">
                {t("effect." + e)}
                {e === "mica" && <span className="rounded-full bg-brand-tint px-2 text-xs font-semibold leading-5 text-on-brand-tint">{t("effect.default")}</span>}
              </span>
              <span className="text-xs leading-4 text-fg2">{t("effect.d." + e)}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
