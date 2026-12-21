import { memo, useCallback, useEffect, useRef, useState } from "react";
import { Search, Command, Settings, FileText } from "./ui/icons";
import { IconButton } from "./ui/Button";
import { Popover, MenuList, type MenuEntry } from "./ui/Popover";
import { useT } from "../lib/i18n";
import { byId } from "../lib/commands";
import { useSettings } from "../store/settings";
import { useDocs, clearRecent } from "../store/docs";
import { useUi } from "../store/ui";
import { openPaths } from "../lib/actions";
import { openFind } from "../lib/find";
import { baseName, cn } from "../lib/utils";
import { isTauri } from "../lib/tauri";
import { WindowControls } from "./WindowControls";

/** The app icon itself (public/logo.svg), so the mark never changes with the accent color. */
export function Logo({ size = 32 }: { size?: number }) {
  return <img src="/logo.svg" width={size} height={size} alt="" draggable={false} className="shrink-0" />;
}

const MenuBar = memo(function MenuBar() {
  const t = useT();
  const recent = useDocs((s) => s.recent);
  const [open, setOpen] = useState<"file" | "edit" | "view" | null>(null);
  const refs = {
    file: useRef<HTMLButtonElement>(null),
    edit: useRef<HTMLButtonElement>(null),
    view: useRef<HTMLButtonElement>(null),
  };
  const close = useCallback(() => setOpen(null), []);
  // checked states depend on settings: subscribe so the menu re-renders
  useSettings((s) => s.wrap);
  useSettings((s) => s.statusBar);
  useSettings((s) => s.lineNumbers);
  useSettings((s) => s.tabLayout);
  useUi((s) => s.zen);

  const cmd = (id: string): MenuEntry => {
    const c = byId(id);
    return {
      label: t(c.label),
      icon: c.icon,
      kbd: c.kbd,
      checked: c.checked ? c.checked() : undefined,
      disabled: c.enabled ? !c.enabled() : false,
      onClick: c.run,
    };
  };
  const div: MenuEntry = { type: "divider" };

  const menus: Record<"file" | "edit" | "view", MenuEntry[]> = {
    file: [
      cmd("new"), cmd("open"), div, cmd("save"), cmd("saveAs"), cmd("reload"), div,
      { type: "header", label: t("file.recent") },
      ...(recent.length
        ? recent.slice(0, 6).map<MenuEntry>((p) => ({ label: baseName(p), icon: FileText, onClick: () => void openPaths([p]) }))
        : [{ label: t("file.recentEmpty"), disabled: true, onClick: () => {} } as MenuEntry]),
      ...(recent.length ? [{ label: t("file.clearRecent"), onClick: clearRecent } as MenuEntry] : []),
      div, cmd("print"), cmd("close"), cmd("exit"),
    ],
    edit: [
      cmd("undo"), cmd("redo"), div, cmd("cut"), cmd("copy"), cmd("paste"), cmd("delete"), div,
      cmd("find"), cmd("findNext"), cmd("findPrev"), cmd("replace"), cmd("goto"), div,
      cmd("selectAll"), cmd("timeDate"), cmd("dupLine"), cmd("delLine"), cmd("upper"), cmd("lower"),
    ],
    view: [
      cmd("zoomIn"), cmd("zoomOut"), cmd("zoomReset"), div,
      cmd("wrap"), cmd("lineNumbers"), cmd("statusBar"), cmd("vTabs"), div,
      cmd("zen"), cmd("fullscreen"), div, cmd("nextTab"), cmd("prevTab"),
    ],
  };
  const labels = { file: t("menu.file"), edit: t("menu.edit"), view: t("menu.view") };

  // Alt (pressed and released on its own) opens the first menu, like a Windows menu bar
  useEffect(() => {
    let pending = false;
    const down = (e: KeyboardEvent) => {
      pending = e.key === "Alt" && !e.repeat && !e.ctrlKey && !e.shiftKey && !e.metaKey;
    };
    const up = (e: KeyboardEvent) => {
      if (e.key !== "Alt" || !pending) return;
      pending = false;
      e.preventDefault();
      const ui = useUi.getState();
      if (ui.settingsOpen || ui.gotoOpen || ui.paletteOpen || ui.confirm || ui.zen) return;
      setOpen((o) => (o ? null : "file"));
    };
    window.addEventListener("keydown", down, true);
    window.addEventListener("keyup", up, true);
    return () => {
      window.removeEventListener("keydown", down, true);
      window.removeEventListener("keyup", up, true);
    };
  }, []);

  const order = ["file", "edit", "view"] as const;
  const onNavKey = (e: React.KeyboardEvent) => {
    if (!open || (e.key !== "ArrowLeft" && e.key !== "ArrowRight")) return;
    e.preventDefault();
    const i = order.indexOf(open);
    setOpen(order[(i + (e.key === "ArrowRight" ? 1 : order.length - 1)) % order.length]);
  };

  return (
    <nav className="flex items-center" aria-label="Menu" onKeyDown={onNavKey}>
      {(["file", "edit", "view"] as const).map((k) => (
        <div key={k}>
          <button
            ref={refs[k]}
            type="button"
            aria-haspopup="menu"
            aria-expanded={open === k}
            onClick={() => setOpen(open === k ? null : k)}
            onPointerEnter={() => open && setOpen(k)}
            className="fl-subtle h-8 rounded px-3 text-sm"
          >
            {labels[k]}
          </button>
          <Popover anchor={refs[k].current} open={open === k} onClose={close} maxHeight={560}>
            <MenuList entries={menus[k]} onDone={close} />
          </Popover>
        </div>
      ))}
    </nav>
  );
});

export const AppBar = memo(function AppBar() {
  const t = useT();
  const openSettings = useUi((s) => s.openSettings);
  const integrated = isTauri;

  return (
    <header data-tauri-drag-region={integrated || undefined} className={cn("fl-header flex h-11 flex-none items-center gap-1 pl-2", integrated ? "pr-0" : "pr-2")}>
      <div data-tauri-drag-region={integrated || undefined} className="flex items-center gap-2 pl-1.5 pr-3">
        <span className="pointer-events-none flex items-center gap-2">
          <Logo size={20} />
          <span className="hidden text-xs sm:block">{t("app.name")}</span>
        </span>
      </div>
      <MenuBar />
      <div data-tauri-drag-region={integrated || undefined} className="h-full min-w-6 flex-1" />
      <IconButton icon={Search} label={t("edit.find")} kbd="Ctrl+F" onClick={() => openFind(false)} />
      <IconButton icon={Command} label={t("toolbar.palette")} kbd="Ctrl+Shift+P" onClick={() => useUi.setState({ paletteOpen: true })} />
      <IconButton icon={Settings} label={t("toolbar.settings")} kbd="Ctrl+," onClick={() => openSettings()} />
      {integrated && <WindowControls className="ml-1" />}
    </header>
  );
});
