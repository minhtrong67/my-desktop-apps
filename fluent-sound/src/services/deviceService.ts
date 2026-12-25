import { call } from "./ipc";
import type { AudioDevice, DeviceSnapshot, KnownDevice, VolumeState } from "../types";

export const deviceService = {
  all: () => call<DeviceSnapshot>("get_audio_devices"),
  playback: () => call<AudioDevice[]>("get_playback_devices"),
  recording: () => call<AudioDevice[]>("get_recording_devices"),
  status: (deviceId: string) => call<AudioDevice>("get_audio_device_status", { deviceId }),
  refresh: () => call<DeviceSnapshot>("refresh_audio_devices"),
  setVolume: (deviceId: string, volume: number) => call<VolumeState>("set_device_master_volume", { deviceId, volume }),
  setMute: (deviceId: string, muted: boolean) => call<VolumeState>("set_device_mute", { deviceId, muted }),
  setDefaultPlayback: (deviceId: string, communications = false) =>
    call<DeviceSnapshot>("set_default_playback_device", { deviceId, communications }),
  setDefaultRecording: (deviceId: string, communications = false) =>
    call<DeviceSnapshot>("set_default_recording_device", { deviceId, communications }),
  known: () => call<KnownDevice[]>("get_known_devices"),
  forget: (deviceId: string) => call<KnownDevice[]>("forget_known_device", { deviceId }),
};
