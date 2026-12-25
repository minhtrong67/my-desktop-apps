import type { JSX } from "@solidjs/web";
import { omit } from "solid-js";

type Props = Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, "class"> & {
  variant?: "standard" | "primary" | "subtle" | "danger";
  size?: "md" | "sm";
  icon?: boolean;
  tip?: string;
  class?: string;
};

export function Button(props: Props) {
  const rest = omit(props, "variant", "size", "icon", "tip", "class", "children");
  return (
    <button
      type="button"
      {...rest}
      data-tip={props.tip}
      aria-label={props["aria-label"] ?? props.tip}
      class={[
        "btn",
        {
          "btn-primary": props.variant === "primary",
          "btn-subtle": props.variant === "subtle",
          "btn-danger": props.variant === "danger",
          "btn-sm": props.size === "sm",
          "btn-icon": props.icon,
          tip: !!props.tip,
        },
        props.class,
      ]}
    >
      {props.children}
    </button>
  );
}
