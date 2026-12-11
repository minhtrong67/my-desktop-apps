import { useEffect, useState } from "react";
import { CheckCircle, ErrorCircle } from "./Icons.jsx";

const SHOW = { ok: 3000, err: 5000 }; // thời gian hiển thị (ms)
const LEAVE = 180;

// Thông báo ngắn ở cuối cửa sổ. Bấm vào để tắt ngay, rê chuột vào để giữ lại.
export default function Toast({ toast, onDone }) {
  const [leaving, setLeaving] = useState(false);
  const [hold, setHold] = useState(false);

  useEffect(() => {
    setLeaving(false);
    setHold(false);
  }, [toast?.id]);

  useEffect(() => {
    if (!toast || hold) return;
    const a = setTimeout(() => setLeaving(true), SHOW[toast.kind] ?? SHOW.ok);
    return () => clearTimeout(a);
  }, [toast, hold]);

  useEffect(() => {
    if (!leaving) return;
    const b = setTimeout(onDone, LEAVE);
    return () => clearTimeout(b);
  }, [leaving, onDone]);

  if (!toast) return null;
  const err = toast.kind === "err";
  return (
    <div className="toastwrap">
      <div
        key={toast.id}
        className={`toast ${err ? "err" : ""} ${leaving ? "out" : ""}`}
        role={err ? "alert" : "status"}
        onMouseEnter={() => setHold(true)}
        onMouseLeave={() => setHold(false)}
        onClick={() => setLeaving(true)}
      >
        <span className="ticon">{err ? <ErrorCircle /> : <CheckCircle />}</span>
        <span className="ttext">{toast.text}</span>
      </div>
    </div>
  );
}
