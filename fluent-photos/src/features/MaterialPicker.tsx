import { Check, TriangleAlert } from "lucide-react";
import { useApp, useT } from "../lib/store";
import type { Key } from "../lib/i18n";
import type { Material } from "../lib/types";
import { cx } from "../lib/utils";

const ITEMS: { id: Material; name: Key; desc: Key }[] = [
  { id: "mica", name: "set.mat.mica", desc: "set.mat.mica.d" },
  { id: "mica-alt", name: "set.mat.micaAlt", desc: "set.mat.micaAlt.d" },
  { id: "acrylic", name: "set.mat.acrylic", desc: "set.mat.acrylic.d" },
  { id: "smoke", name: "set.mat.smoke", desc: "set.mat.smoke.d" },
];

/** Four cards that show what each window effect looks like, so nobody has to guess from a name. */
export function MaterialPicker({ value, onChange }: { value: Material; onChange: (m: Material) => void }) {
  const tt = useT();
  const ok = useApp((s) => s.materialOk);
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-1 min-[560px]:grid-cols-2 gap-2" role="radiogroup" aria-label={tt("set.material")}>
        {ITEMS.map((m) => {
          const on = value === m.id;
          return (
            <button key={m.id} role="radio" aria-checked={on} onClick={() => onChange(m.id)} className={cx("mat-card", on && "on")}>
              <span className={cx("mat-prev", `mat-${m.id}`)} aria-hidden>
                <i className="mat-blob a" /><i className="mat-blob b" />
                <span className="mat-win"><span className="mat-bar" /><span className="mat-side" /><span className="mat-lines"><i /><i /><i /></span></span>
              </span>
              {on && <span className="mat-check" aria-hidden><Check size={13} strokeWidth={3} /></span>}
              <span className="mat-name">{tt(m.name)}{m.id === "mica" && <span className="mat-badge">{tt("set.default")}</span>}</span>
              <span className="mat-desc">{tt(m.desc)}</span>
            </button>
          );
        })}
      </div>
      {!ok && (
        <p className="flex items-start gap-2 text-xs text-on-surface-variant"><TriangleAlert size={14} className="shrink-0 mt-0.5 text-[#9d5d00] dark:text-[#fce100]" />{tt("set.material.unsupported")}</p>
      )}
    </div>
  );
}
