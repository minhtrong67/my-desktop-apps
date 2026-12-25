import { invoke } from "@tauri-apps/api/core";
import type { BackendError } from "../types";

export class AppError extends Error {
  code: string;
  constructor(e: BackendError) {
    super(e.message);
    this.code = e.code;
  }
}

function normalize(e: unknown): AppError {
  if (e && typeof e === "object" && "message" in e && "code" in e) return new AppError(e as BackendError);
  return new AppError({ code: "ERROR", message: typeof e === "string" ? e : String(e) });
}

/** Typed wrapper around Tauri `invoke`: every failure becomes an `AppError`. */
export async function call<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
  try {
    return await invoke<T>(cmd, args);
  } catch (e) {
    throw normalize(e);
  }
}

export function errorMessage(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
