import { useEffect, useState, type ReactNode } from "react";
import * as Select from "@radix-ui/react-select";
import * as Switch from "@radix-ui/react-switch";
import * as Slider from "@radix-ui/react-slider";
import {
  CheckmarkCircle20Filled,
  ChevronDown12Regular,
  ChevronDown16Regular,
  DismissCircle20Filled,
  Warning20Filled,
} from "@fluentui/react-icons";

export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" ");

/** Settings-style card: icon, title (+hint) on the left, control on the right. */
export function Card(props: {
  title: ReactNode;
  hint?: ReactNode;
  icon?: ReactNode;
  disabled?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className={cx("card", props.disabled && "disabled")}>
      {props.icon && <span className="card-icon">{props.icon}</span>}
      <div className="card-text">
        <span className="card-title">{props.title}</span>
        {props.hint && <span className="card-hint">{props.hint}</span>}
      </div>
      {props.children && <div className="card-ctl">{props.children}</div>}
    </div>
  );
}

export function Section(props: { title?: string; children: ReactNode }) {
  return (
    <section className="section">
      {props.title && <h2 className="section-title">{props.title}</h2>}
      <div className="group">{props.children}</div>
    </section>
  );
}

/** Collapsible card. */
export function Expander(props: {
  title: ReactNode;
  hint?: ReactNode;
  icon?: ReactNode;
  summary?: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(props.defaultOpen ?? false);
  return (
    <div className={cx("exp", open && "open")}>
      <button className="exp-head" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Card title={props.title} hint={props.hint} icon={props.icon}>
          {props.summary}
          <ChevronDown16Regular className="exp-chev" />
        </Card>
      </button>
      <div className="exp-body">
        <div>
          <div className="exp-pad">{props.children}</div>
        </div>
      </div>
    </div>
  );
}

export function Toggle(props: {
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
  label: string;
}) {
  return (
    <Switch.Root
      className="sw"
      checked={props.checked}
      disabled={props.disabled}
      aria-label={props.label}
      onCheckedChange={props.onChange}
    >
      <Switch.Thumb className="sw-thumb" />
    </Switch.Root>
  );
}

/** Slider that updates smoothly while dragging and saves once on release. */
export function Range(props: {
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  disabled?: boolean;
  label: string;
  format?: (v: number) => string;
}) {
  const [local, setLocal] = useState(props.value);
  useEffect(() => setLocal(props.value), [props.value]);
  return (
    <>
      <Slider.Root
        className="sl"
        min={props.min}
        max={props.max}
        step={props.step}
        value={[local]}
        disabled={props.disabled}
        onValueChange={(v) => setLocal(v[0])}
        onValueCommit={(v) => props.onChange(v[0])}
      >
        <Slider.Track className="sl-track">
          <Slider.Range className="sl-range" />
        </Slider.Track>
        <Slider.Thumb className="sl-thumb" aria-label={props.label} />
      </Slider.Root>
      <span className="val">{props.format ? props.format(local) : local}</span>
    </>
  );
}

export function Dropdown(props: {
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
  disabled?: boolean;
  label: string;
  placeholder?: string;
}) {
  const current = props.options.find((o) => o.value === props.value);
  return (
    <Select.Root value={current ? props.value : undefined} onValueChange={props.onChange} disabled={props.disabled}>
      <Select.Trigger className="sel" aria-label={props.label}>
        <span>
          <Select.Value placeholder={props.placeholder ?? ""}>{current?.label}</Select.Value>
        </span>
        <Select.Icon>
          <ChevronDown12Regular />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content className="sel-content" position="popper" sideOffset={4} collisionPadding={8}>
          <Select.Viewport>
            {props.options.map((o) => (
              <Select.Item key={o.value} value={o.value} className="sel-item">
                <Select.ItemText>{o.label}</Select.ItemText>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}

export function Segmented<T extends string | number>(props: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  disabled?: boolean;
}) {
  return (
    <div className="seg" role="radiogroup">
      {props.options.map((o) => (
        <button
          key={String(o.value)}
          role="radio"
          aria-checked={o.value === props.value}
          className={cx("seg-btn", o.value === props.value && "on")}
          disabled={props.disabled}
          onClick={() => props.onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Keys({ parts }: { parts: string[] }) {
  return (
    <span className="keys">
      {parts.map((p, i) => (
        <kbd className="kbd" key={i}>
          {p}
        </kbd>
      ))}
    </span>
  );
}

export function InfoBar(props: {
  kind: "success" | "error" | "warning";
  children: ReactNode;
  actions?: ReactNode;
}) {
  const Icon =
    props.kind === "success" ? CheckmarkCircle20Filled : props.kind === "error" ? DismissCircle20Filled : Warning20Filled;
  return (
    <div className={cx("info", `info-${props.kind}`)} role="status">
      <Icon />
      <div className="grow">{props.children}</div>
      {props.actions && <div className="info-actions">{props.actions}</div>}
    </div>
  );
}
