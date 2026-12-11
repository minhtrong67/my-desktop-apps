import { ACCENTS, onColor } from "../theme.js";
import { Check } from "./Icons.jsx";
import { Switch } from "./Controls.jsx";

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

// Màu chủ đề: công tắc "Tự lấy màu từ Windows" và bảng màu nhấn của Windows
export default function AccentPicker({ t, auto, color, systemColor, onAuto, onPick }) {
  return (
    <div>
      <div className="grp line first">
        <div className="grow">
          <span className="lbl">{t("accentAuto")}</span>
          <p className="note">{t("accentAutoHint")}</p>
        </div>
        <span className="chip" style={{ background: systemColor }} aria-hidden="true" />
        <Switch checked={auto} onChange={onAuto} label={t("accentAuto")} />
      </div>
      <div className={`swatches ${auto ? "off" : ""}`} role="radiogroup" aria-label={t("accent")}>
        {ACCENTS.map((c) => {
          const on = !auto && c.toLowerCase() === color.toLowerCase();
          return (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={t("accentPick", { hex: c })}
              data-tip={c}
              disabled={auto}
              className="sw"
              style={{ background: c, color: onColor(rgb(c)) }}
              onClick={() => onPick(c)}
            >
              {on && <Check size={14} />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
