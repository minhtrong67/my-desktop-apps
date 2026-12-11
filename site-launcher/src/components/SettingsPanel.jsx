import { useEffect, useRef, useState } from "react";
import { effectSupport } from "../tauri.js";
import { Opt, Seg } from "./Controls.jsx";
import AccentPicker from "./AccentPicker.jsx";
import EffectPicker from "./EffectPicker.jsx";
import { Cross, Info, Logo } from "./Icons.jsx";

// Bảng cài đặt trượt từ bên phải, cuộn bên trong nên không bao giờ bị cắt
export default function SettingsPanel({ t, s, patch, fx, systemAccent, onClose }) {
  const ref = useRef(null);
  const [support, setSupport] = useState(null);

  useEffect(() => {
    ref.current?.focus();
    effectSupport().then(setSupport);
    // Bấm ra ngoài thì đóng (nút cài đặt trên thanh tiêu đề tự xử lý việc bật/tắt)
    const away = (e) => {
      if (!ref.current?.contains(e.target) && !e.target.closest?.(".tb-gear, .tip")) onClose();
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [onClose]);

  const fallback = fx !== "none" ? fx !== s.effect : support && !support[s.effect];

  return (
    <section ref={ref} className="panel" role="dialog" aria-label={t("settings")} tabIndex={-1}>
      <div className="ph">
        <h2>{t("settings")}</h2>
        <button type="button" className="ib" aria-label={t("closePanel")} data-tip={t("closePanel")} onClick={onClose}>
          <Cross size={16} />
        </button>
      </div>

      <div className="pb">
        <div className="grp">
          <span className="lbl">{t("language")}</span>
          <Seg
            label={t("language")}
            value={s.lang}
            onChange={(lang) => patch({ lang })}
            options={[
              { v: "system", l: t("system") },
              { v: "en", l: "English" },
              { v: "vi", l: "Tiếng Việt" },
            ]}
          />
        </div>

        <div className="grp">
          <span className="lbl">{t("theme")}</span>
          <Seg
            label={t("theme")}
            value={s.theme}
            onChange={(theme) => patch({ theme })}
            options={[
              { v: "light", l: t("light") },
              { v: "dark", l: t("dark") },
              { v: "system", l: t("system") },
            ]}
          />
          {s.effect === "smoke" && <p className="note">{t("smokeNote")}</p>}
        </div>

        <div className="grp">
          <span className="lbl">{t("accent")}</span>
          <AccentPicker
            t={t}
            auto={s.accentAuto}
            color={s.accent}
            systemColor={systemAccent}
            onAuto={(accentAuto) => patch({ accentAuto })}
            onPick={(accent) => patch({ accent, accentAuto: false })}
          />
        </div>

        <div className="grp">
          <span className="lbl">{t("fontSize")}</span>
          <Seg
            label={t("fontSize")}
            value={s.fontSize}
            onChange={(fontSize) => patch({ fontSize })}
            options={[
              { v: "s", l: t("fontSmall") },
              { v: "m", l: t("fontMedium") },
              { v: "l", l: t("fontLarge") },
            ]}
          />
        </div>

        <div className="grp">
          <span className="lbl">{t("effect")}</span>
          <p className="note top">{t("effectHint")}</p>
          <EffectPicker t={t} value={s.effect} onChange={(effect) => patch({ effect })} support={support} />
          {fallback && (
            <div className="infobar" role="note">
              <Info />
              <span>{t("fxFallback")}</span>
            </div>
          )}
        </div>

        <div className="grp">
          <span className="lbl">{t("windowStart")}</span>
          <div className="opts" role="radiogroup" aria-label={t("windowStart")}>
            <Opt checked={s.windowMode === "remember"} title={t("remember")} hint={t("rememberHint")} onClick={() => patch({ windowMode: "remember" })} />
            <Opt checked={s.windowMode === "maximized"} title={t("maximized")} hint={t("maximizedHint")} onClick={() => patch({ windowMode: "maximized" })} />
          </div>
          <p className="note">{t("appliesNext")}</p>
        </div>

        <div className="grp line">
          <div className="grow">
            <span className="lbl">{t("savedSites")}</span>
            <b>{t("sitesCount", { n: s.sites.length })}</b>
          </div>
          <button type="button" className="btn sm danger" disabled={!s.sites.length} onClick={() => patch({ sites: [] })}>
            {t("clearSites")}
          </button>
        </div>

        <div className="about">
          <span className="lbl">{t("about")}</span>
          <div className="aboutcard">
            <Logo size={44} />
            <div className="grow">
              <b>Site Launcher</b>
              <small>
                {t("version")} {__APP_VERSION__}
              </small>
            </div>
          </div>
          <p className="note top">{t("tagline")}</p>
          <dl className="facts">
            <div>
              <dt>{t("author")}</dt>
              <dd>
                <span className="tag author">minhtrong67</span>
              </dd>
            </div>
            <div>
              <dt>{t("aiSupport")}</dt>
              <dd>
                <span className="tag ai">Claude Sonnet 5.5</span>
              </dd>
            </div>
            <div>
              <dt>{t("license")}</dt>
              <dd>{t("licenseValue")}</dd>
            </div>
          </dl>
        </div>
      </div>
    </section>
  );
}
