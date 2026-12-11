import { Check } from "./Icons.jsx";

const ITEMS = [
  { v: "mica", name: "effectMica", desc: "effectMicaDesc" },
  { v: "tabbed", name: "effectTabbed", desc: "effectTabbedDesc" },
  { v: "acrylic", name: "effectAcrylic", desc: "effectAcrylicDesc" },
  { v: "smoke", name: "effectSmoke", desc: "effectSmokeDesc" },
];

// Hình minh họa nhỏ cho từng hiệu ứng, trên một hình nền nhiều màu
const Preview = ({ v }) => (
  <span className={`fxp fxp-${v}`} aria-hidden="true">
    {v === "acrylic" && (
      <>
        <i className="orb o1" />
        <i className="orb o2" />
      </>
    )}
    {v === "tabbed" && (
      <>
        <i className="orb o3" />
        <i className="orb o4" />
      </>
    )}
    <span className="fxw">
      <span className="fxbar" />
      <span className="fxl l1" />
      <span className="fxl l2" />
      <span className="fxl l3" />
    </span>
  </span>
);

// Lưới 2 x 2 thẻ chọn hiệu ứng nền, có hình minh họa để dễ phân biệt
export default function EffectPicker({ t, value, onChange, support }) {
  return (
    <div className="fxs" role="radiogroup" aria-label={t("effect")}>
      {ITEMS.map((it) => {
        const ok = support ? support[it.v] : true;
        const on = value === it.v;
        return (
          <button
            key={it.v}
            type="button"
            role="radio"
            aria-checked={on}
            disabled={!ok}
            className="fx"
            onClick={() => onChange(it.v)}
          >
            <Preview v={it.v} />
            {on && (
              <span className="fxchk" aria-hidden="true">
                <Check size={12} />
              </span>
            )}
            <span className="fxt">
              <b>{t(it.name)}</b>
              {it.v === "mica" && <em>{t("default")}</em>}
              {!ok && <em className="warn">{t("needsWin11")}</em>}
            </span>
            <small>{t(it.desc)}</small>
          </button>
        );
      })}
    </div>
  );
}
