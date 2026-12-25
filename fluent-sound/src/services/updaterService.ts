import { call } from "./ipc";
import type { UpdateInfo } from "../types";

export const updaterService = {
  check: () => call<UpdateInfo>("check_for_updates"),
  install: () => call<void>("install_update"),
};
