import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

const GAP = 8; // khoảng cách tới phần tử và tới mép cửa sổ
const DELAY = 450;

// Tooltip dùng chung cho mọi phần tử có data-tip. Luôn nằm gọn trong cửa sổ:
// ưu tiên bên dưới, hết chỗ thì lật lên trên, và canh lại theo mép trái/phải.
export default function Tooltip() {
  const [tip, setTip] = useState(null); // { text, rect }
  const [pos, setPos] = useState(null);
  const ref = useRef(null);
  const cur = useRef(null);

  useEffect(() => {
    let timer;
    let mo;
    const find = (n) => (n instanceof Element ? n.closest("[data-tip]") : null);
    const hide = () => {
      clearTimeout(timer);
      mo?.disconnect();
      cur.current = null;
      setTip(null);
      setPos(null);
    };
    const show = (el, wait) => {
      clearTimeout(timer);
      if (cur.current === el) return;
      timer = setTimeout(() => {
        if (!el.isConnected) return;
        cur.current = el;
        setPos(null);
        setTip({ text: el.dataset.tip, rect: el.getBoundingClientRect() });
        mo = new MutationObserver(() => !el.isConnected && hide());
        mo.observe(document.body, { childList: true, subtree: true });
      }, wait);
    };

    const over = (e) => {
      if (e.pointerType && e.pointerType !== "mouse") return;
      const el = find(e.target);
      if (!el) return hide();
      show(el, cur.current ? 0 : DELAY);
    };
    const focus = (e) => {
      const el = find(e.target);
      if (el && e.target.matches?.(":focus-visible")) show(el, 0);
    };

    addEventListener("pointerover", over);
    addEventListener("focusin", focus);
    addEventListener("focusout", hide);
    addEventListener("pointerdown", hide, true);
    addEventListener("keydown", hide, true);
    addEventListener("wheel", hide, { passive: true });
    addEventListener("scroll", hide, true);
    addEventListener("blur", hide);
    addEventListener("resize", hide);
    document.addEventListener("pointerleave", hide);
    return () => {
      hide();
      removeEventListener("pointerover", over);
      removeEventListener("focusin", focus);
      removeEventListener("focusout", hide);
      removeEventListener("pointerdown", hide, true);
      removeEventListener("keydown", hide, true);
      removeEventListener("wheel", hide);
      removeEventListener("scroll", hide, true);
      removeEventListener("blur", hide);
      removeEventListener("resize", hide);
      document.removeEventListener("pointerleave", hide);
    };
  }, []);

  // Đo kích thước thật rồi mới đặt vị trí, nên không bao giờ bị cắt ở mép
  useLayoutEffect(() => {
    if (!tip || !ref.current) return;
    const { width: w, height: h } = ref.current.getBoundingClientRect();
    const { rect: r } = tip;
    const vw = document.documentElement.clientWidth;
    const vh = document.documentElement.clientHeight;
    const below = vh - r.bottom - GAP;
    const above = r.top - GAP;
    const top = below >= h + 4 || below >= above ? Math.min(r.bottom + 4, vh - h - GAP) : Math.max(r.top - h - 4, GAP);
    const left = Math.min(Math.max(r.left + r.width / 2 - w / 2, GAP), Math.max(vw - w - GAP, GAP));
    setPos({ left, top });
  }, [tip]);

  if (!tip) return null;
  return createPortal(
    <div ref={ref} className="tip" role="tooltip" style={{ left: pos?.left ?? 0, top: pos?.top ?? 0, visibility: pos ? "visible" : "hidden" }}>
      {tip.text}
    </div>,
    document.body
  );
}
