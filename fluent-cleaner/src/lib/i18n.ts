import { vi } from "./vi";

export type Lang = "en" | "vi";

const DICTS: Record<Lang, Record<string, string>> = { en: {}, vi };

/** Keys are the English strings. Missing translations fall back to English. */
export function translate(lang: Lang, key: string, params?: Record<string, string | number>): string {
  let s = DICTS[lang][key] ?? key;
  if (params) for (const k in params) s = s.split(`{${k}}`).join(String(params[k]));
  return s;
}
