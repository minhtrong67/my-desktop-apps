import { useEffect, useRef, useState, type ReactNode } from "react";

export const Ic = ({ c }: { c: number }) => <i className="ico">{String.fromCharCode(c)}</i>;

export function Btn({ icon, children, pri, ...p }: { icon: number; pri?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button {...p} className={`btn ${pri ? "pri" : ""} ${p.className ?? ""}`}><Ic c={icon} />{children}</button>;
}

/** One tooltip for the whole app, kept inside the window and above dialogs */
export function Tooltip() {
  const ref = useRef<HTMLDivElement>(null);
  const [text, setText] = useState("");
  useEffect(() => {
    const over = (e: PointerEvent) => {
      const a = (e.target as HTMLElement).closest<HTMLElement>("[data-tip]"), b = ref.current!;
      b.hidePopover();
      if (!a?.dataset.tip) return;
      setText(a.dataset.tip);
      requestAnimationFrame(() => {
        b.showPopover();
        const r = a.getBoundingClientRect(), o = b.getBoundingClientRect();
        const x = Math.max(8, Math.min(r.left + r.width / 2 - o.width / 2, innerWidth - o.width - 8));
        const y = r.top - o.height - 6 < 8 ? r.bottom + 6 : r.top - o.height - 6;
        b.style.left = x + "px"; b.style.top = y + "px";
      });
    };
    const hide = () => ref.current?.hidePopover();
    document.addEventListener("pointerover", over);
    addEventListener("pointerdown", hide);
    return () => { document.removeEventListener("pointerover", over); removeEventListener("pointerdown", hide); };
  }, []);
  return <div ref={ref} popover="manual" className="tt max-w-60 break-all px-2 py-1 text-xs">{text}</div>;
}

export function Toast({ message }: { message: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!message) return;
    const e = ref.current!;
    try { e.hidePopover(); } catch { /* not open */ }
    setShown(false); e.showPopover();
    const a = requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)));
    const id = setTimeout(() => setShown(false), 2600);
    return () => { cancelAnimationFrame(a); clearTimeout(id); };
  }, [message]);
  return (
    <div ref={ref} popover="manual" role="status" style={{ left: "50%", bottom: 72 }}
      className={`whitespace-nowrap px-4 py-2.5 transition duration-300 ease-fluent ${shown ? "opacity-100 -translate-x-1/2" : "opacity-0 -translate-x-1/2 translate-y-3"}`}>{message}</div>
  );
}

export const Row = ({ icon, label, children, as: As = "div" }: { icon: number; label: string; children?: ReactNode; as?: "div" | "label" }) => (
  <As className="grid min-h-13 grid-cols-[20px_1fr_auto] items-center gap-3 px-3.5 py-2">
    <Ic c={icon} /><span>{label}</span><div className="flex items-center gap-1.5 justify-self-end">{children}</div>
  </As>
);
