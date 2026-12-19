import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { convertFileSrc } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Lock, LockOpen, MousePointerClick, ShieldCheck, X } from "lucide-react";
import { api } from "../lib/api";
import { makeT } from "../lib/i18n";
import { applyTheme, rgba } from "../lib/theme";
import type { Env, Settings } from "../lib/types";

interface Meta {
  kind: "full" | "area" | "window" | "hint";
  label: string;
  primary: boolean;
}

declare global {
  interface Window {
    __FC__?: Meta;
  }
}

const meta: Meta = window.__FC__ ?? { kind: "full", label: "full-0", primary: true };

export default function Overlay() {
  const [s, setS] = useState<Settings | null>(null);
  const [env, setEnv] = useState<Env | null>(null);
  const [hiding, setHiding] = useState(false);
  const [asking, setAsking] = useState(false);
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    api.getSettings().then(setS);
    api.getEnv().then(setEnv);
    const subs = [
      listen<Settings>("settings://changed", (e) => setS(e.payload)),
      listen("overlay://hide", () => setHiding(true)),
      listen("overlay://prompt", () => meta.primary && setAsking(true)),
    ];
    return () => subs.forEach((p) => p.then((f) => f()));
  }, []);

  useEffect(() => {
    if (s) applyTheme(s);
  }, [s]);

  if (!s) return null;
  const t = makeT(s.language || "en");

  if (meta.kind === "hint") {
    return (
      <p className="hint">
        <MousePointerClick size={18} />
        {t("hint_pick")}
      </p>
    );
  }

  const scene = s.scene === "wallpaper" && s.wallpaper ? "wallpaper" : s.scene === "solid" ? "solid" : "frost";
  const needPin = meta.kind === "full" && meta.primary && s.lockEnabled && !!env?.hasPin;
  const alpha = env && !env.blurSupported ? Math.max(0.93, s.blurOpacity / 100) : (s.blurOpacity / 100) * 0.35;

  const style: CSSProperties =
    scene === "frost"
      ? { background: rgba(s.tint, alpha) }
      : { background: scene === "solid" ? s.solidColor : "#000" };

  const startDrag = (e: PointerEvent) => {
    if (meta.kind !== "area" || locked || (e.target as HTMLElement).closest("button")) return;
    getCurrentWindow().startDragging();
  };

  const toggleLock = async () => {
    await api.areaLock(meta.label, !locked);
    setLocked(!locked);
  };

  return (
    <div
      className={`veil ${meta.kind}${hiding ? " out" : ""}`}
      style={style}
      onPointerDown={(e) => {
        if (needPin) setAsking(true);
        startDrag(e);
      }}
      onKeyDown={() => needPin && setAsking(true)}
      tabIndex={-1}
    >
      {scene === "wallpaper" && s.wallpaper && <img src={convertFileSrc(s.wallpaper)} alt="" draggable={false} />}
      {meta.kind === "area" && (
        <div className="tools">
          <button onClick={toggleLock} title={locked ? t("unlock") : t("lock")}>
            {locked ? <LockOpen size={15} /> : <Lock size={15} />}
          </button>
          <button onClick={() => api.removeCover(meta.label)} title={t("remove")}>
            <X size={15} />
          </button>
        </div>
      )}
      {asking && needPin && <PinPrompt t={t} onClose={() => setAsking(false)} />}
    </div>
  );
}

function PinPrompt({ t, onClose }: { t: ReturnType<typeof makeT>; onClose: () => void }) {
  const [pin, setPin] = useState("");
  const [err, setErr] = useState(false);
  const [shake, setShake] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  const idle = useRef<number | undefined>(undefined);

  const bump = () => {
    window.clearTimeout(idle.current);
    idle.current = window.setTimeout(onClose, 15000);
  };
  useEffect(() => {
    ref.current?.focus();
    bump();
    return () => window.clearTimeout(idle.current);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async () => {
    if (!pin) return;
    const ok = await api.unlock(pin);
    if (!ok) {
      setErr(true);
      setShake(true);
      setPin("");
      window.setTimeout(() => setShake(false), 320);
    }
  };

  return (
    <div className="pin-wrap" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`pin${shake ? " shake" : ""}`} onPointerDown={(e) => e.stopPropagation()}>
        <ShieldCheck size={36} color="var(--accent)" />
        <h1>{t("pin_title")}</h1>
        <input
          ref={ref}
          type="password"
          inputMode="numeric"
          maxLength={12}
          value={pin}
          onChange={(e) => {
            setPin(e.target.value.replace(/\D/g, ""));
            setErr(false);
            bump();
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") submit();
            if (e.key === "Escape") onClose();
          }}
        />
        <p>{err ? t("pin_wrong") : ""}</p>
      </div>
    </div>
  );
}
