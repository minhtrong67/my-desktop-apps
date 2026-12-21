import { useCallback, useEffect, useRef, useState } from "react";
import { listFonts } from "../lib/tauri";
import { useT } from "../lib/i18n";
import { cn } from "../lib/utils";
import { Popover } from "./ui/Popover";

let cache: Promise<string[]> | null = null;

/** Combobox of the fonts installed on this computer; the list is only built while it is open. */
export function FontPicker({ value, onChange }: { value: string | null; onChange: (v: string | null) => void }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [fonts, setFonts] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const button = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);

  const q = query.trim().toLowerCase();
  const items: (string | null)[] = q ? fonts.filter((f) => f.toLowerCase().includes(q)) : [null, ...fonts];

  useEffect(() => {
    if (!open) return;
    void (cache ??= listFonts()).then(setFonts);
    const focus = window.setTimeout(() => input.current?.focus(), 30);
    // the popup is fixed on screen, so close it when the page behind it scrolls
    const scroll = (e: Event) => !(e.target as Element).closest?.("[data-combo]") && close();
    document.addEventListener("scroll", scroll, true);
    return () => {
      clearTimeout(focus);
      document.removeEventListener("scroll", scroll, true);
    };
  }, [open, close]);

  useEffect(() => {
    list.current?.children[index]?.scrollIntoView({ block: "nearest" });
  }, [index]);

  const pick = (f: string | null) => {
    onChange(f);
    close();
    button.current?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setIndex((i) => Math.max(0, Math.min(items.length - 1, i + (e.key === "ArrowDown" ? 1 : -1))));
    } else if (e.key === "Enter" && index < items.length) {
      e.preventDefault();
      pick(items[index]);
    } else if (e.key === "Tab") close();
  };

  return (
    <>
      <button
        ref={button}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-label={t("settings.font")}
        onClick={() => {
          setQuery("");
          setIndex(0);
          setOpen(!open);
        }}
        className="fl-ctl flex h-8 w-full items-center justify-between rounded px-3 text-sm"
      >
        <span className="truncate" style={{ fontFamily: value ? `"${value}"` : undefined }}>
          {value ?? t("settings.fontDefault")}
        </span>
        <span aria-hidden className="ml-2 text-xs">▾</span>
      </button>
      <Popover anchor={button.current} open={open} onClose={close} matchWidth maxHeight={320}>
        <div data-combo onKeyDown={onKeyDown}>
          <div className="fl-field mb-1 flex h-8 items-center">
            <input
              ref={input}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setIndex(0);
              }}
              placeholder={t("settings.fontSearch")}
              aria-label={t("settings.fontSearch")}
            />
          </div>
          <div ref={list} role="listbox" className="h-60 overflow-y-auto overscroll-contain">
            {items.map((f, i) => (
              <button
                key={f ?? ""}
                type="button"
                role="option"
                tabIndex={-1}
                aria-selected={f === value}
                onClick={() => pick(f)}
                // off-screen rows are not rendered, so their fonts are not loaded into memory
                style={{ fontFamily: f ? `"${f}"` : undefined, contentVisibility: "auto", containIntrinsicSize: "auto 2rem" }}
                className={cn("block h-8 hover:bg-sub-hover w-full truncate rounded px-3 text-left text-sm", f === value && "fl-selected", i === index && "bg-sub-hover")}
              >
                {f ?? t("settings.fontDefault")}
              </button>
            ))}
          </div>
        </div>
      </Popover>
    </>
  );
}
