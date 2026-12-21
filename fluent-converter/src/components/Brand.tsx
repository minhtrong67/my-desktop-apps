import { siFfmpeg, siLibreoffice, siTauri, siSolid, siTypescript, siRust, siTailwindcss, siVite, siSqlite, siGithub, siLucide } from "simple-icons";

export interface BrandData { title: string; path: string; hex: string }

export const brands = {
  ffmpeg: siFfmpeg, libreoffice: siLibreoffice, tauri: siTauri, solid: siSolid, typescript: siTypescript, rust: siRust,
  tailwind: siTailwindcss, vite: siVite, sqlite: siSqlite, github: siGithub, lucide: siLucide,
} satisfies Record<string, BrandData>;

const luminance = (hex: string) => {
  const n = parseInt(hex, 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
};

/** Official brand logo (Simple Icons). Very dark logos switch to the text colour in dark mode. */
export function Brand(props: { icon: BrandData; size?: number; mono?: boolean; class?: string }) {
  return (
    <svg
      role="img"
      aria-label={props.icon.title}
      viewBox="0 0 24 24"
      width={props.size ?? 20}
      height={props.size ?? 20}
      class={["shrink-0", props.mono ? undefined : "brand", !props.mono && luminance(props.icon.hex) < 0.3 ? "brand-dim" : undefined, props.class]}
      style={props.mono ? { fill: "currentColor" } : { "--brand": `#${props.icon.hex}` }}
    >
      <path d={props.icon.path} />
    </svg>
  );
}

/** A logo on a soft rounded tile, used for component cards and tiers. */
export function BrandTile(props: { icon: BrandData; size?: number }) {
  const s = props.size ?? 44;
  return (
    <div class="grid shrink-0 place-items-center rounded-xl border border-line bg-subtle" style={{ width: `${s}px`, height: `${s}px` }}>
      <Brand icon={props.icon} size={Math.round(s * 0.55)} />
    </div>
  );
}
