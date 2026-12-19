import { useState } from "react";
import { KeyRound, Lock, MonitorSmartphone, Timer, TrashIcon, AppWindowMac } from "lucide-react";
import { Btn, Dialog, PageHeader, Row, Section, Seg, Slider, Switch } from "../components/ui";
import { api } from "../lib/api";
import { useStore } from "../lib/store";

function PinDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t, setEnv, update, toast } = useStore();
  const [pin, setPin] = useState("");
  const ok = pin.length >= 4;

  const save = async () => {
    try {
      await api.setPin(pin);
      setEnv({ hasPin: true });
      update({ lockEnabled: true });
      setPin("");
      onClose();
    } catch (e) {
      toast(String(e));
    }
  };

  return (
    <Dialog open={open} title={t("pv_pin_t")} onClose={onClose}>
      <p className="mb-3 text-[13px] text-muted">{t("pv_pin_d")}</p>
      <input
        autoFocus
        type="password"
        inputMode="numeric"
        maxLength={12}
        placeholder={t("pv_pin_ph")}
        value={pin}
        onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
        onKeyDown={(e) => e.key === "Enter" && ok && save()}
        className="mb-4 w-full rounded-md border border-stroke bg-surface px-3 py-2 text-center text-lg tracking-[6px] outline-none focus:border-accent"
      />
      <div className="flex justify-end gap-2">
        <Btn onClick={onClose}>{t("cancel")}</Btn>
        <Btn variant="primary" disabled={!ok} onClick={save}>
          {t("save")}
        </Btn>
      </div>
    </Dialog>
  );
}

export default function Privacy() {
  const { s, env, t, update, setEnv } = useStore();
  const [dlg, setDlg] = useState(false);
  const av = s.autoVeil;
  const setAv = (p: Partial<typeof av>) => update({ autoVeil: { ...av, ...p } });

  return (
    <div className="page-in">
      <PageHeader title={t("pv_title")} />

      <Section>
        <Row icon={<Timer size={18} />} title={t("pv_auto")} desc={t("pv_auto_d")}>
          <Switch checked={av.enabled} onChange={(v) => setAv({ enabled: v })} />
        </Row>
        {av.enabled && (
          <>
            <Row title={t("pv_after")}>
              <Slider value={av.minutes} min={1} max={60} label={t("pv_min", { n: av.minutes })} onChange={(v) => setAv({ minutes: v })} />
            </Row>
            <Row title={t("pv_recover")}>
              <Seg
                value={av.recover}
                onChange={(v) => setAv({ recover: v })}
                options={[
                  { id: "manual", label: t("pv_manual") },
                  { id: "auto", label: t("pv_autorecover") },
                ]}
              />
            </Row>
          </>
        )}
      </Section>

      <Section>
        <Row icon={<Lock size={18} />} title={t("pv_lock")} desc={t("pv_lock_d")}>
          <Switch
            checked={s.lockEnabled && env.hasPin}
            onChange={(v) => (v ? (env.hasPin ? update({ lockEnabled: true }) : setDlg(true)) : update({ lockEnabled: false }))}
          />
        </Row>
        {env.hasPin && (
          <Row icon={<KeyRound size={18} />} title="PIN">
            <Btn onClick={() => setDlg(true)}>{t("pv_changepin")}</Btn>
            <Btn
              variant="danger"
              icon={<TrashIcon size={15} />}
              onClick={async () => {
                await api.clearPin();
                setEnv({ hasPin: false });
              }}
            >
              {t("pv_rmpin")}
            </Btn>
          </Row>
        )}
      </Section>

      <Section>
        <Row icon={<AppWindowMac size={18} />} title={t("pv_switch")} desc={t("pv_switch_d")}>
          <Switch checked={s.blockSwitching} onChange={(v) => update({ blockSwitching: v })} />
        </Row>
        <Row icon={<MonitorSmartphone size={18} />} title={t("pv_displays")} desc={t("pv_displays_d")}>
          <Seg
            value={s.monitors}
            onChange={(v) => update({ monitors: v })}
            options={[
              { id: "all", label: t("pv_all") },
              { id: "primary", label: t("pv_primary") },
            ]}
          />
        </Row>
      </Section>

      <PinDialog open={dlg} onClose={() => setDlg(false)} />
    </div>
  );
}
