import { useEffect, useState } from "react";
import type { Lang } from "./i18n";

export type Fx = "mica" | "alt" | "acrylic" | "smoke";
export type Settings = {
  lang: Lang; theme: "system" | "light" | "dark"; accent: string; size: "small" | "medium" | "large"; fx: Fx;
  remember: boolean; max: boolean; quality: number; dir: string | null; win: [number, number] | null;
};
const DEFAULTS: Settings = { lang: "system", theme: "system", accent: "auto", size: "medium", fx: "mica", remember: true, max: false, quality: 90, dir: null, win: null };
const KEY = "fic-settings";

export function useSettings() {
  const [s, setS] = useState<Settings>(() => {
    try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") }; } catch { return DEFAULTS; }
  });
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage unavailable */ } }, [s]);
  return [s, (p: Partial<Settings>) => setS((v) => ({ ...v, ...p }))] as const;
}
