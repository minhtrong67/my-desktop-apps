import { AppWindow, Lock, LockOpen, SquareDashed, Trash2 } from "lucide-react";
import { Btn, PageHeader, Row, Section } from "../components/ui";
import { api } from "../lib/api";
import { useStore } from "../lib/store";

export default function Covers() {
  const { runtime, t } = useStore();
  const { areas, windows, picking } = runtime;
  const empty = areas.length + windows.length === 0;

  return (
    <div className="page-in">
      <PageHeader title={t("covers_title")} desc={picking ? t("picking") : undefined} />
      <div className="mb-5 flex flex-wrap gap-2">
        <Btn variant="primary" icon={<SquareDashed size={16} />} onClick={() => api.addArea()}>
          {t("act_area")}
        </Btn>
        <Btn icon={<AppWindow size={16} />} onClick={() => api.pickWindow()}>
          {t("act_window")}
        </Btn>
        {!empty && (
          <Btn variant="danger" icon={<Trash2 size={16} />} onClick={() => api.removeAllCovers()}>
            {t("remove_all")}
          </Btn>
        )}
      </div>

      {empty && (
        <div className="rounded-lg border border-dashed border-stroke p-10 text-center">
          <div className="font-medium">{t("covers_none")}</div>
          <div className="mt-1 text-muted">{t("covers_none_d")}</div>
        </div>
      )}

      {areas.length > 0 && (
        <Section title={t("areas")}>
          {areas.map((a, i) => (
            <Row key={a.label} icon={<SquareDashed size={18} />} title={t("area_n", { n: i + 1 })}>
              <Btn
                icon={a.locked ? <LockOpen size={15} /> : <Lock size={15} />}
                onClick={() => api.areaLock(a.label, !a.locked)}
              >
                {a.locked ? t("unlock") : t("lock")}
              </Btn>
              <Btn variant="danger" icon={<Trash2 size={15} />} onClick={() => api.removeCover(a.label)}>
                {t("remove")}
              </Btn>
            </Row>
          ))}
        </Section>
      )}

      {windows.length > 0 && (
        <Section title={t("windows")}>
          {windows.map((w) => (
            <Row key={w.label} icon={<AppWindow size={18} />} title={<span className="block truncate">{w.title || w.label}</span>}>
              <Btn variant="danger" icon={<Trash2 size={15} />} onClick={() => api.removeCover(w.label)}>
                {t("remove")}
              </Btn>
            </Row>
          ))}
        </Section>
      )}
    </div>
  );
}
