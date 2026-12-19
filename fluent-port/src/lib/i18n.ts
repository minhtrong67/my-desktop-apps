import { settingsStore, type Language } from "./settings";
import { vi } from "./locales/vi";

export type Lang = "en" | "vi";

export function resolveLang(pref: Language = settingsStore.get().language): Lang {
  if (pref === "system") return navigator.language.toLowerCase().startsWith("vi") ? "vi" : "en";
  return pref;
}

/** English text is the key; Vietnamese comes from the dictionary. Placeholders look like {name}. */
export function tr(text: string, vars?: Record<string, string | number>): string {
  let out = resolveLang() === "vi" ? (vi[text] ?? text) : text;
  if (vars) for (const k in vars) out = out.split(`{${k}}`).join(String(vars[k]));
  return out;
}
