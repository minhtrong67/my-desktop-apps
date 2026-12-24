import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowUp } from "lucide-react";
import { t } from "./i18n";

export function Tooltip() {
  const [tip, setTip] = useState<{ text: string; r: DOMRect } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const over = (e: Event) => { const el = (e.target as Element).closest<HTMLElement>("[data-tip]"); setTip(el?.dataset.tip ? { text: el.dataset.tip, r: el.getBoundingClientRect() } : null); };
    const hide = () => setTip(null);
    addEventListener("mouseover", over); addEventListener("mousedown", hide); addEventListener("keydown", hide);
    return () => { removeEventListener("mouseover", over); removeEventListener("mousedown", hide); removeEventListener("keydown", hide); };
  }, []);
  // Giữ tooltip luôn nằm trong cửa sổ
  useLayoutEffect(() => {
    const el = box.current; if (!el || !tip) return;
    const { r } = tip, w = el.offsetWidth, h = el.offsetHeight;
    el.style.left = `${Math.max(8, Math.min(r.left + r.width / 2 - w / 2, innerWidth - w - 8))}px`;
    el.style.top = `${r.bottom + h + 14 > innerHeight ? r.top - h - 6 : r.bottom + 6}px`;
  }, [tip]);
  return tip && <div ref={box} role="tooltip" className="pointer-events-none fixed z-[70] max-w-xs break-all rounded border border-(--line) bg-(--card) px-2 py-1 text-xs shadow-lg">{tip.text}</div>;
}

export function ScrollTop() {
  const [el, setEl] = useState<Element | null>(null);
  useEffect(() => {
    const on = (e: Event) => { const x = e.target; if (x instanceof Element) setEl(c => x.scrollTop > 300 ? x : c === x ? null : c); };
    document.addEventListener("scroll", on, true); return () => document.removeEventListener("scroll", on, true);
  }, []);
  return el?.isConnected ? <button data-tip={t("Lên đầu trang")} aria-label={t("Lên đầu trang")} className="pop fixed bottom-12 right-7 z-50 grid size-9 place-items-center rounded-full bg-(--accent) text-(--on) shadow-lg" onClick={() => { el.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }}><ArrowUp size={18} /></button> : null;
}
