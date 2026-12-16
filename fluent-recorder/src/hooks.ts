import { useEffect, useState } from "react";

/**
 * Current time, refreshed every `ms` while `active`.
 * Pauses when the window is hidden or minimized, so recording in the background costs nothing.
 */
export function useNow(active: boolean, ms = 1000): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return;
    let id: number | undefined;
    const run = () => {
      setNow(Date.now());
      window.clearInterval(id);
      id = window.setInterval(() => setNow(Date.now()), ms);
    };
    const onVisibility = () => {
      if (document.hidden) window.clearInterval(id);
      else run();
    };
    if (!document.hidden) run();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [active, ms]);
  return now;
}
