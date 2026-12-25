import { call } from "./ipc";
import type { AppAudio, EqStatus, SessionSnapshot } from "../types";

export const audioService = {
  sessions: () => call<SessionSnapshot>("get_active_audio_sessions"),
  details: (appId: string) => call<AppAudio>("get_audio_session_details", { appId }),
  /** Resolves with the volume read back from Windows. */
  setVolume: (sessionIds: string[], exeKey: string | null, volume: number) =>
    call<number>("set_audio_session_volume", { sessionIds, exeKey, volume }),
  /** Resolves with the mute state read back from Windows. */
  setMute: (sessionIds: string[], exeKey: string | null, muted: boolean) =>
    call<boolean>("set_audio_session_mute", { sessionIds, exeKey, muted }),
  meter: (deviceId: string) => call<number>("get_audio_meter", { deviceId }),
  startMic: (deviceId: string | null) => call<void>("start_microphone_monitoring", { deviceId }),
  stopMic: () => call<void>("stop_microphone_monitoring"),
  eqStatus: () => call<EqStatus>("get_equalizer_status"),
  eqStart: (sourceId: string, targetId: string) => call<EqStatus>("start_equalizer", { sourceId, targetId }),
  eqStop: () => call<void>("stop_equalizer"),
  eqSet: (gains: number[], enabled: boolean, preset: string) =>
    call<void>("set_equalizer", { gains, enabled, preset }),
};
