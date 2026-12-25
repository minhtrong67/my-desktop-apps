import { Show } from "solid-js";
import { hueOf, initials } from "../../utils/format";

export function AppIcon(props: { name: string; icon: string | null; size?: number }) {
  const size = () => props.size ?? 36;
  return (
    <Show
      when={props.icon}
      fallback={
        <div
          class="grid flex-none place-items-center rounded-lg font-semibold text-white"
          style={{
            width: `${size()}px`, height: `${size()}px`, "font-size": `${size() * 0.38}px`,
            background: `linear-gradient(135deg, hsl(${hueOf(props.name)} 55% 45%), hsl(${(hueOf(props.name) + 40) % 360} 55% 38%))`,
          }}
          aria-hidden="true"
        >
          {initials(props.name)}
        </div>
      }
    >
      <img src={props.icon!} alt="" width={size()} height={size()} class="flex-none rounded-md" style={{ width: `${size()}px`, height: `${size()}px`, "object-fit": "contain" }} draggable={false} />
    </Show>
  );
}
