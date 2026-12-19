import type { CSSProperties } from "react";
import { CAT_COLOR, catOf, hueOf, type Cat } from "../lib/format";
import { Archive, Code, Cube, File, Folder, ImageIcon, Music, Video } from "./icons";

const ICONS: Record<Cat, (p: React.SVGProps<SVGSVGElement>) => React.ReactElement> = {
  video: Video,
  audio: Music,
  image: ImageIcon,
  doc: File,
  archive: Archive,
  code: Code,
  app: Cube,
  data: File,
  other: File,
};

/** Coloured tile showing the kind of a file, or a folder. */
export function FileTile({ ext, dir }: { ext?: string; dir?: boolean }) {
  if (dir) {
    return (
      <span className="ftile" style={{ "--c": "#e8a317" } as CSSProperties}>
        <Folder />
      </span>
    );
  }
  const cat = catOf(ext ?? "");
  const Icon = ICONS[cat];
  return (
    <span className="ftile" style={{ "--c": CAT_COLOR[cat] } as CSSProperties}>
      <Icon />
    </span>
  );
}

/** App icon from the exe, or a coloured letter when none was found. */
export function AppIcon({ name, src }: { name: string; src?: string | null }) {
  if (src) return <img className="appicon" src={src} alt="" draggable={false} />;
  const ch = (name.trim()[0] ?? "?").toUpperCase();
  return (
    <span className="letter" style={{ background: `hsl(${hueOf(name)} 45% 42%)` }}>
      {ch}
    </span>
  );
}
