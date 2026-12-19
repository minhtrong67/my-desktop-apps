import type { OcrLine } from "../lib/ipc";

export interface Box { x: number; y: number; w: number; h: number }
export interface Sensitive { kind: "email" | "phone"; text: string; box: Box }

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9-]+(?:\.[A-Z0-9-]+)+/gi;
const PHONE = /(?:\+?\d[\d\s().-]{6,}\d)/g;

/** Finds email addresses and phone numbers in OCR lines and returns the boxes covering them. */
export function findSensitive(lines: OcrLine[]): Sensitive[] {
  const out: Sensitive[] = [];
  for (const line of lines) {
    let text = "";
    const spans = line.words.map((w) => {
      const start = text.length;
      text += (text ? " " : "") + w.text;
      return { start: text.length - w.text.length, end: text.length, w, _s: start };
    });
    const scan = (re: RegExp, kind: Sensitive["kind"], ok: (s: string) => boolean) => {
      re.lastIndex = 0;
      for (const m of text.matchAll(re)) {
        if (!ok(m[0])) continue;
        const a = m.index!, b = a + m[0].length;
        const hit = spans.filter((s) => s.start < b && s.end > a).map((s) => s.w);
        if (!hit.length) continue;
        const x = Math.min(...hit.map((h) => h.x)), y = Math.min(...hit.map((h) => h.y));
        const x2 = Math.max(...hit.map((h) => h.x + h.w)), y2 = Math.max(...hit.map((h) => h.y + h.h));
        out.push({ kind, text: m[0], box: { x, y, w: x2 - x, h: y2 - y } });
      }
    };
    scan(EMAIL, "email", () => true);
    scan(PHONE, "phone", (s) => { const d = s.replace(/\D/g, ""); return d.length >= 8 && d.length <= 15; });
  }
  return out;
}

export const joinText = (lines: OcrLine[], keepBreaks: boolean) =>
  lines.map((l) => l.text).join(keepBreaks ? "\n" : " ");
