import { For, Show } from "solid-js";
import { Icon, I } from "../../lib/icons";
import { t } from "../../lib/i18n";
import type { Style, Tool } from "./engine";

const TOOLS: { id: Tool; icon: keyof typeof I; label: string }[] = [
  { id: "select", icon: "select", label: "Select" },
  { id: "pen", icon: "pen", label: "Pen" },
  { id: "highlighter", icon: "highlighter", label: "Highlighter" },
  { id: "eraser", icon: "eraser", label: "Eraser" },
  { id: "rect", icon: "rect", label: "Rectangle" },
  { id: "ellipse", icon: "ellipse", label: "Oval" },
  { id: "line", icon: "line", label: "Line" },
  { id: "arrow", icon: "arrow", label: "Arrow" },
  { id: "text", icon: "text", label: "Text" },
  { id: "blur", icon: "blur", label: "Blur" },
  { id: "pixelate", icon: "pixelate", label: "Pixelate" },
  { id: "redact", icon: "redact", label: "Redact" },
];
const COLORS = ["#ff3b30", "#ff9500", "#ffd60a", "#34c759", "#0a84ff", "#af52de", "#ffffff", "#000000"];

export interface ToolStripProps {
  tool: Tool; onTool: (t: Tool) => void;
  style: Style; onStyle: (p: Partial<Style>) => void;
  canUndo: boolean; canRedo: boolean; onUndo: () => void; onRedo: () => void; onClear: () => void;
}

export function ToolButtons(props: ToolStripProps) {
  return (
    <>
      <For each={TOOLS}>
        {(x) => (
          <button class={["icon-btn", { active: props.tool === x.id }]} title={t(x.label)} aria-label={t(x.label)} aria-pressed={props.tool === x.id ? "true" : "false"}
            onClick={() => props.onTool(x.id)}>
            <Icon n={x.icon} size={17} />
          </button>
        )}
      </For>
      <div class="tool-sep" />
      <button class="icon-btn" title={`${t("Undo")} (Ctrl+Z)`} disabled={!props.canUndo} onClick={props.onUndo}><Icon n="undo" size={17} /></button>
      <button class="icon-btn" title={`${t("Redo")} (Ctrl+Y)`} disabled={!props.canRedo} onClick={props.onRedo}><Icon n="redo" size={17} /></button>
      <button class="icon-btn" title={t("Clear annotations")} onClick={props.onClear}><Icon n="trash" size={17} /></button>
    </>
  );
}

const needsColor = (x: Tool) => !["select", "eraser", "blur", "pixelate", "redact"].includes(x);
const needsWidth = (x: Tool) => !["select", "eraser", "redact"].includes(x);

export function StyleRow(props: ToolStripProps) {
  return (
    <Show when={needsWidth(props.tool) || needsColor(props.tool)}>
      <div class="flex items-center gap-3 px-2 pt-1 pb-1.5 flex-wrap">
        <Show when={needsColor(props.tool)}>
          <div class="flex items-center gap-1">
            <For each={COLORS}>
              {(c) => (
                <button aria-label={c} title={c} onClick={() => props.onStyle({ color: c })}
                  style={{ background: c, outline: props.style.color === c ? "2px solid var(--accent)" : "1px solid var(--stroke)", "outline-offset": "1px" }}
                  class="w-[18px] h-[18px] rounded-full border-0 p-0" />
              )}
            </For>
            <input type="color" value={props.style.color} aria-label="Custom color" class="w-6 h-6 p-0 border-0 bg-transparent"
              onInput={(e) => props.onStyle({ color: e.currentTarget.value })} />
          </div>
        </Show>
        <Show when={needsWidth(props.tool)}>
          <label class="flex items-center gap-2 text-[12px] text-[var(--text2)]">
            {props.tool === "text" ? t("Size") : props.tool === "blur" || props.tool === "pixelate" ? t("Blur") : t("Thickness")}
            <input type="range" min="1" max="24" value={props.style.width} onInput={(e) => props.onStyle({ width: Number(e.currentTarget.value) })} />
          </label>
        </Show>
        <Show when={needsColor(props.tool) && props.tool !== "text"}>
          <label class="flex items-center gap-2 text-[12px] text-[var(--text2)]">
            {t("Opacity")}
            <input type="range" min="0.1" max="1" step="0.05" value={props.style.opacity} onInput={(e) => props.onStyle({ opacity: Number(e.currentTarget.value) })} />
          </label>
        </Show>
      </div>
    </Show>
  );
}
