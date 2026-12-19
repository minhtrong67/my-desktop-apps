import { useState } from "react";
import { Gauge, Globe, Info, Maximize, Power, Rocket } from "lucide-react";
import { Btn, Dialog, PageHeader, Row, Section, Seg, Switch } from "../components/ui";
import { api } from "../lib/api";
import { useStore } from "../lib/store";

export function Credits({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t, env } = useStore();
  return (
    <Dialog open={open} title={t("st_credit")} onClose={onClose}>
      <div className="flex flex-col items-center gap-2 text-center">
        <img src="/icon.png" alt="" className="size-16" draggable={false} />
        <div className="text-lg font-semibold">Fluent Cover</div>
        <div className="text-[13px] text-muted">v{env.version}</div>
        <p className="mt-2 leading-7">
          {t("credit_by")} <b className="rounded bg-accent px-2 py-0.5 text-onaccent">minhtrong67</b>
          <br />
          {t("credit_ai")} <b className="rounded bg-accent px-2 py-0.5 text-onaccent">Claude</b>
        </p>
        <p className="text-[13px] text-muted">{t("credit_lic")}</p>
      </div>
    </Dialog>
  );
}

export default function SettingsPage() {
  const { s, env, t, update, setEnv } = useStore();
  const [credits, setCredits] = useState(false);

  return (
    <div className="page-in">
      <PageHeader title={t("st_title")} />
      <Section>
        <Row icon={<Globe size={18} />} title={t("st_lang")}>
          <Seg
            value={s.language === "vi" ? "vi" : "en"}
            onChange={(v) => update({ language: v })}
            options={[
              { id: "en", label: "English" },
              { id: "vi", label: "Tiếng Việt" },
            ]}
          />
        </Row>
        <Row icon={<Rocket size={18} />} title={t("st_start")} desc={t("st_start_d")}>
          <Switch checked={env.autostart} onChange={async (v) => setEnv({ autostart: await api.setAutostart(v) })} />
        </Row>
        <Row icon={<Gauge size={18} />} title={t("st_fast")} desc={t("st_fast_d")}>
          <Switch checked={s.fastActivation} onChange={(v) => update({ fastActivation: v })} />
        </Row>
        <Row icon={<Maximize size={18} />} title={t("st_window")}>
          <Seg
            value={s.windowStartup}
            onChange={(v) => update({ windowStartup: v })}
            options={[
              { id: "remember", label: t("st_remember") },
              { id: "maximized", label: t("st_max") },
            ]}
          />
        </Row>
        <Row title={t("st_tracking")}>
          <Seg
            value={s.tracking}
            onChange={(v) => update({ tracking: v })}
            options={[
              { id: "smooth", label: t("st_smooth") },
              { id: "eco", label: t("st_eco") },
            ]}
          />
        </Row>
      </Section>
      <Section title={t("st_about")}>
        <Row icon={<Info size={18} />} title={t("st_credit")} desc={`Fluent Cover v${env.version}`}>
          <Btn onClick={() => setCredits(true)}>{t("st_credit")}</Btn>
        </Row>
        <Row icon={<Power size={18} />} title={t("st_quit")}>
          <Btn variant="danger" onClick={() => api.quit()}>
            {t("st_quit")}
          </Btn>
        </Row>
      </Section>
      <Credits open={credits} onClose={() => setCredits(false)} />
    </div>
  );
}
