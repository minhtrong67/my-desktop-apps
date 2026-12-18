import { useEffect } from "react";
import { askKill, killStore, navigate, select, selStore, type Page } from "./app";
import { refresh } from "./scanner";

const PAGES: Page[] = ["overview", "ports", "developer", "exposed", "connections", "watchlist"];

export const SHORTCUTS: { keys: string; action: string }[] = [
  { keys: "Ctrl + 1 – 6", action: "Switch page" },
  { keys: "Ctrl + ,", action: "Open settings" },
  { keys: "Ctrl + F  or  /", action: "Focus search" },
  { keys: "F5  or  Ctrl + R", action: "Refresh now" },
  { keys: "↑ / ↓", action: "Move through the table" },
  { keys: "Delete", action: "Terminate selected process" },
  { keys: "Esc", action: "Close details" },
];

export function useShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      const typing = el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement;
      if (e.ctrlKey && /^[1-6]$/.test(e.key)) {
        e.preventDefault();
        navigate(PAGES[Number(e.key) - 1]);
      } else if (e.ctrlKey && e.key === ",") {
        e.preventDefault();
        navigate("settings");
      } else if ((e.ctrlKey && e.key.toLowerCase() === "f") || (e.key === "/" && !typing)) {
        const input = document.querySelector<HTMLInputElement>("[data-search]");
        if (input) {
          e.preventDefault();
          input.focus();
          input.select();
        }
      } else if (e.key === "F5" || (e.ctrlKey && e.key.toLowerCase() === "r")) {
        e.preventDefault();
        void refresh();
      } else if (e.key === "Escape" && !killStore.get().target) {
        if (typing) (el as HTMLInputElement).blur();
        else select(null);
      } else if (e.key === "Delete" && !typing && !killStore.get().target) {
        const snap = selStore.get().snapshot;
        if (snap && snap.status !== "available") askKill(snap);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}
