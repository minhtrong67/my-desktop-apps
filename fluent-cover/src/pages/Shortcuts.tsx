import { useEffect, useState } from "react";
import { RotateCcw } from "lucide-react";
import { Btn, Kbd, PageHeader, Row, Section } from "../components/ui";
import { useStore } from "../lib/store";
import type { ActionId, Shortcuts as SC } from "../lib/types";

export const DEFAULT_SHORTCUTS: SC = {
  veil: "Ctrl+Alt+H",
  panic: "Ctrl+Alt+P",
  scene: "Ctrl+Alt+N",
  area: "Ctrl+Alt+B",
  window: "Ctrl+Alt+W",
};

const ACTIONS: ActionId[] = ["veil", "panic", "scene", "area", "window"];
const MODS = ["Control", "Alt", "Shift", "Meta", "AltGraph"];

function toAccelerator(e: KeyboardEvent): string | null {
  if (MODS.includes(e.key)) return null;
  const mods = [e.ctrlKey && "Ctrl", e.altKey && "Alt", e.shiftKey && "Shift", e.metaKey && "Super"].filter(Boolean);
  if (!mods.length) return null;
  const c = e.code;
  const key = c.startsWith("Key") ? c.slice(3) : c.startsWith("Digit") ? c.slice(5) : c;
  return [...mods, key].join("+");
}

function Recorder({ value, onChange, bad }: { value: string; onChange: (v: string) => void; bad: boolean }) {
  const { t } = useStore();
  const [rec, setRec] = useState(false);

  useEffect(() => {
    if (!rec) return;
    const down = (e: KeyboardEvent) => {
      e.preventDefault();
      if (e.key === "Escape") return setRec(false);
      const acc = toAccelerator(e);
      if (acc) {
        onChange(acc);
        setRec(false);
      }
    };
    window.addEventListener("keydown", down, true);
    return () => window.removeEventListener("keydown", down, true);
  }, [rec, onChange]);

  return (
    <button
      onClick={() => setRec(true)}
      onBlur={() => setRec(false)}
      className={`min-w-40 rounded-md border px-3 py-1.5 text-[13px] transition ${
        rec ? "border-accent text-muted" : bad ? "border-[#d13438]" : "border-stroke hover:bg-hover"
      }`}
    >
      {rec ? t("sc_record") : <span className="flex flex-wrap justify-center gap-1">{value.split("+").map((k) => <Kbd key={k}>{k}</Kbd>)}</span>}
    </button>
  );
}

export default function Shortcuts() {
  const { s, issues, t, update } = useStore();
  const set = (a: ActionId, v: string) => update({ shortcuts: { ...s.shortcuts, [a]: v } });

  return (
    <div className="page-in">
      <PageHeader title={t("sc_title")} desc={t("sc_desc")} />
      <Section>
        {ACTIONS.map((a) => {
          const dup = ACTIONS.some((o) => o !== a && s.shortcuts[o].toLowerCase() === s.shortcuts[a].toLowerCase());
          const bad = dup || issues.some((i) => i.action === a);
          return (
            <Row key={a} title={t(`sc_${a}` as "sc_veil")} desc={bad ? <span className="text-[#d13438]">{t("sc_conflict")}</span> : undefined}>
              <Recorder value={s.shortcuts[a]} onChange={(v) => set(a, v)} bad={bad} />
            </Row>
          );
        })}
      </Section>
      <p className="mb-4 text-[13px] text-muted">{t("sc_hint")}</p>
      <Btn icon={<RotateCcw size={15} />} onClick={() => update({ shortcuts: DEFAULT_SHORTCUTS })}>
        {t("sc_reset")}
      </Btn>
    </div>
  );
}
