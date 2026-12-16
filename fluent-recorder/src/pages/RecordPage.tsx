import { useCallback, useEffect, useState } from "react";
import {
  AppGeneric24Regular,
  ArrowClockwise20Regular,
  Checkmark16Filled,
  Desktop24Regular,
  Mic20Regular,
  Mic16Regular,
  Record20Filled,
  Speaker216Regular,
  Speaker220Regular,
  Stop20Filled,
  Timer20Regular,
  TimerOff20Regular,
  DataBarVertical20Regular,
  Desktop20Regular,
  Window20Regular,
} from "@fluentui/react-icons";
import { api, type MicInfo, type MonitorInfo, type WindowInfo } from "../api";
import { formatDuration, formatSize, shortcutParts, type Key } from "../i18n";
import { useApp } from "../store";
import { useNow } from "../hooks";
import { Card, Dropdown, InfoBar, Keys, Range, Section, Toggle, cx } from "../ui";
import type { Page } from "../App";

const ERRORS: Record<string, Key> = {
  busy: "errBusy",
  source_missing: "errSource",
  output_dir: "errFolder",
  no_frames: "errNoFrames",
  source_too_small: "errSmall",
};

const WARNINGS: Record<string, Key> = {
  audio: "warnAudio",
  mic: "warnMic",
  system: "warnSystem",
  partial: "warnPartial",
};

/** Big timer. Isolated so only this small part re-renders every second. */
function Elapsed({ since }: { since: number }) {
  const now = useNow(true);
  return <>{formatDuration((now - since) / 1000)}</>;
}

function Countdown({ until }: { until: number }) {
  const now = useNow(true, 250);
  return <>{Math.max(0, Math.ceil((until - now) / 1000))}</>;
}

export default function RecordPage({ go }: { go: (p: Page) => void }) {
  const { t, settings, update, state, result, clearResult, start, stop, windowHandle, setWindowHandle } = useApp();
  const [monitors, setMonitors] = useState<MonitorInfo[]>([]);
  const [windows, setWindows] = useState<WindowInfo[]>([]);
  const [mics, setMics] = useState<MicInfo[]>([]);

  const idle = state.phase === "idle";
  const waiting = state.phase === "waiting";
  const recording = state.phase === "recording";
  const stopping = state.phase === "stopping";
  const locked = !idle;

  const refreshSources = useCallback(async () => {
    const [m, w] = await Promise.all([api.monitors(), api.windows()]);
    setMonitors(m);
    setWindows(w);
    if (m.length > 0 && !m.some((x) => x.index === settings.monitorIndex)) update({ monitorIndex: m[0].index });
    setWindowHandle(w.some((x) => x.handle === windowHandle) ? windowHandle : (w[0]?.handle ?? 0));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.monitorIndex, windowHandle]);

  useEffect(() => {
    refreshSources().catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (settings.mic) api.microphones().then(setMics).catch(() => undefined);
  }, [settings.mic]);

  const monitor = monitors.find((m) => m.index === settings.monitorIndex);
  const win = windows.find((w) => w.handle === windowHandle);
  const noSource = settings.source === "window" ? !windowHandle : monitors.length === 0;
  const sourceName = settings.source === "screen" ? (monitor ? `${monitor.index}. ${monitor.name}` : t("screen")) : (win?.title ?? t("window"));
  const keys = shortcutParts(settings.shortcut);

  const warnings = Array.from(new Set([...(state.warnings ?? []), ...(result?.warnings ?? [])])).filter((w) => WARNINGS[w]);
  const dismiss = (
    <button className="btn btn-sm btn-subtle" onClick={clearResult}>
      {t("dismiss")}
    </button>
  );

  return (
    <div className="page">
      <div className="page-inner">
        {/* ---------- Hero ---------- */}
        <div className="hero">
          <div className="hero-text">
            {idle && (
              <>
                <div className="hero-title">{t("ready")}</div>
                <div className="chips">
                  <span className="chip">
                    {settings.source === "screen" ? <Desktop20Regular /> : <Window20Regular />}
                    <span className="max-w-64 truncate">{sourceName}</span>
                  </span>
                  <span className="chip">{settings.fps} fps</span>
                  <span className="chip">{settings.codec === "h265" ? "H.265" : "H.264"}</span>
                  <span className="chip">{settings.bitrateMbps} Mbps</span>
                  {settings.mic && (
                    <span className="chip">
                      <Mic16Regular />
                    </span>
                  )}
                  {settings.systemAudio && (
                    <span className="chip">
                      <Speaker216Regular />
                    </span>
                  )}
                </div>
                <div className="hint-line">
                  <span>{t("startWith")}</span>
                  <Keys parts={keys} />
                  <button className="link" onClick={() => go("settings")}>
                    {t("editQuality")}
                  </button>
                </div>
              </>
            )}
            {waiting && (
              <>
                <div className="hero-title">{t("starting")}</div>
                <div className="timer">
                  <Countdown until={state.startsAt ?? Date.now()} />
                </div>
              </>
            )}
            {recording && (
              <>
                <div className="timer">
                  <span className="rec-dot" />
                  <Elapsed since={state.startedAt ?? Date.now()} />
                </div>
                <div className="hint-line">
                  <span>{t("recording")} ·</span>
                  <span>{t("stopWith")}</span>
                  <Keys parts={keys} />
                </div>
              </>
            )}
            {stopping && <div className="hero-title">{t("saving")}</div>}
          </div>

          {idle && (
            <button className="rec-btn" disabled={noSource} onClick={start}>
              <Record20Filled />
              {t("record")}
            </button>
          )}
          {waiting && (
            <button className="rec-btn ghost" onClick={stop}>
              {t("cancel")}
            </button>
          )}
          {(recording || stopping) && (
            <button className="rec-btn" disabled={stopping} onClick={stop}>
              <Stop20Filled />
              {t("stop")}
            </button>
          )}
        </div>

        {/* ---------- Messages ---------- */}
        <div className="msgs">
          {result?.ok && result.path && (
            <InfoBar
              kind="success"
              actions={
                <>
                  <button className="btn btn-sm" onClick={() => api.openFile(result.path!)}>
                    {t("play")}
                  </button>
                  <button className="btn btn-sm" onClick={() => api.showInFolder(result.path!)}>
                    {t("showInFolder")}
                  </button>
                  <button className="btn btn-sm" onClick={() => go("library")}>
                    {t("navLibrary")}
                  </button>
                  {dismiss}
                </>
              }
            >
              {t("saved")} · {formatDuration(result.durationSecs ?? 0)} · {formatSize(result.size ?? 0)}
            </InfoBar>
          )}
          {result && !result.ok && (
            <InfoBar kind="error" actions={dismiss}>
              {t(ERRORS[result.error ?? ""] ?? "errGeneric")}
            </InfoBar>
          )}
          {result?.codecFallback && <InfoBar kind="warning">{t("warnCodec")}</InfoBar>}
          {warnings.map((w) => (
            <InfoBar key={w} kind="warning">
              {t(WARNINGS[w])}
            </InfoBar>
          ))}
        </div>

        {/* ---------- Capture ---------- */}
        <Section title={t("capture")}>
          <div className="tiles">
            {(["screen", "window"] as const).map((src) => {
              const on = settings.source === src;
              return (
                <button
                  key={src}
                  className={cx("tile", on && "on")}
                  disabled={locked}
                  aria-pressed={on}
                  onClick={() => {
                    update({ source: src });
                    refreshSources().catch(() => undefined);
                  }}
                >
                  <span className="tile-ico">{src === "screen" ? <Desktop24Regular /> : <AppGeneric24Regular />}</span>
                  <span className="flex flex-col">
                    <span className="tile-title">{t(src)}</span>
                    <span className="tile-hint">{t(src === "screen" ? "screenHint" : "windowHint")}</span>
                  </span>
                  {on && <Checkmark16Filled className="tile-check" />}
                </button>
              );
            })}
          </div>
          {settings.source === "screen" ? (
            <Card title={t("chooseScreen")} icon={<Desktop20Regular />}>
              <Dropdown
                label={t("chooseScreen")}
                disabled={locked}
                value={String(settings.monitorIndex)}
                onChange={(v) => update({ monitorIndex: Number(v) })}
                options={monitors.map((m) => ({
                  value: String(m.index),
                  label: `${m.index}. ${m.name} (${m.width}×${m.height})${m.primary ? ` · ${t("primary")}` : ""}`,
                }))}
              />
              <button className="btn btn-subtle btn-icon" title={t("refresh")} aria-label={t("refresh")} disabled={locked} onClick={() => refreshSources()}>
                <ArrowClockwise20Regular />
              </button>
            </Card>
          ) : (
            <Card title={t("chooseWindow")} icon={<Window20Regular />}>
              <Dropdown
                label={t("chooseWindow")}
                disabled={locked}
                placeholder={t("noWindows")}
                value={String(windowHandle)}
                onChange={(v) => setWindowHandle(Number(v))}
                options={windows.map((w) => ({
                  value: String(w.handle),
                  label: w.title.length > 56 ? `${w.title.slice(0, 56)}…` : w.title,
                }))}
              />
              <button className="btn btn-subtle btn-icon" title={t("refresh")} aria-label={t("refresh")} disabled={locked} onClick={() => refreshSources()}>
                <ArrowClockwise20Regular />
              </button>
            </Card>
          )}
        </Section>

        {/* ---------- Audio ---------- */}
        <Section title={t("audio")}>
          <Card title={t("microphone")} icon={<Mic20Regular />}>
            {settings.mic && (
              <Dropdown
                label={t("microphone")}
                disabled={locked}
                value={settings.micDevice || "default"}
                onChange={(v) => update({ micDevice: v === "default" ? "" : v })}
                options={[{ value: "default", label: t("defaultMic") }, ...mics.map((m) => ({ value: m.id, label: m.name }))]}
              />
            )}
            <Toggle label={t("microphone")} disabled={locked} checked={settings.mic} onChange={(mic) => update({ mic })} />
          </Card>
          <Card title={t("systemSound")} icon={<Speaker220Regular />}>
            <Toggle label={t("systemSound")} disabled={locked} checked={settings.systemAudio} onChange={(systemAudio) => update({ systemAudio })} />
          </Card>
          <Card title={t("boost")} icon={<DataBarVertical20Regular />} disabled={!settings.mic && !settings.systemAudio}>
            <Range
              label={t("boost")}
              disabled={locked}
              min={100}
              max={400}
              step={25}
              value={settings.boost}
              onChange={(boost) => update({ boost })}
              format={(v) => `${v}%`}
            />
          </Card>
        </Section>

        {/* ---------- Timer ---------- */}
        <Section title={t("timer")}>
          <Card title={t("startDelay")} icon={<Timer20Regular />}>
            <Dropdown
              label={t("startDelay")}
              disabled={locked}
              value={String(settings.startDelaySecs)}
              onChange={(v) => update({ startDelaySecs: Number(v) })}
              options={[
                { value: "0", label: t("off") },
                ...[3, 5, 10, 30, 60].map((s) => ({ value: String(s), label: `${s} ${t("seconds")}` })),
              ]}
            />
          </Card>
          <Card title={t("stopAfter")} icon={<TimerOff20Regular />}>
            <Dropdown
              label={t("stopAfter")}
              disabled={locked}
              value={String(settings.stopAfterMins)}
              onChange={(v) => update({ stopAfterMins: Number(v) })}
              options={[
                { value: "0", label: t("off") },
                ...[1, 5, 10, 15, 30, 60, 120, 240].map((m) => ({ value: String(m), label: `${m} ${t("minutes")}` })),
              ]}
            />
          </Card>
        </Section>
      </div>
    </div>
  );
}
