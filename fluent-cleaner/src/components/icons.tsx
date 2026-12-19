import type { ReactNode, SVGProps } from "react";

function I({ children, ...p }: SVGProps<SVGSVGElement> & { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden {...p}>
      {children}
    </svg>
  );
}

type P = SVGProps<SVGSVGElement>;

export const Home = (p: P) => <I {...p}><path d="M3 11l9-8 9 8" /><path d="M5 10v10h5v-6h4v6h5V10" /></I>;
export const PieIcon = (p: P) => <I {...p}><path d="M12 3a9 9 0 1 0 9 9h-9z" /><path d="M15 3.5A9 9 0 0 1 20.5 9H15z" /></I>;
export const Clock = (p: P) => <I {...p}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></I>;
export const Search = (p: P) => <I {...p}><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></I>;
export const Broom = (p: P) => <I {...p}><path d="M14 4l6 6" /><path d="M12.5 7.5l4 4-6 6a3 3 0 0 1-4.2 0l-1.8-1.8a3 3 0 0 1 0-4.2z" /><path d="M7 13l4 4" /></I>;
export const Apps = (p: P) => <I {...p}><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /></I>;
export const Bolt = (p: P) => <I {...p}><path d="M13 2L4 14h7l-1 8 9-12h-7z" /></I>;
export const Gear = (p: P) => <I {...p}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></I>;
export const Folder = (p: P) => <I {...p} fill="currentColor" fillOpacity=".25"><path d="M3 6.5A1.5 1.5 0 0 1 4.5 5H9l2 2.5h8.5A1.5 1.5 0 0 1 21 9v9a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18z" /></I>;
export const File = (p: P) => <I {...p}><path d="M6 3h8l5 5v13H6z" /><path d="M14 3v5h5" /></I>;
export const Disk = (p: P) => <I {...p}><rect x="3" y="7" width="18" height="10" rx="2" /><circle cx="17" cy="12" r="1" fill="currentColor" /><path d="M7 12h5" /></I>;
export const Play = (p: P) => <I {...p}><path d="M7 4l13 8-13 8z" fill="currentColor" fillOpacity=".2" /></I>;
export const Stop = (p: P) => <I {...p}><rect x="6" y="6" width="12" height="12" rx="2" /></I>;
export const Chevron = (p: P) => <I {...p}><path d="M9 6l6 6-6 6" /></I>;
export const ChevronDown = (p: P) => <I {...p}><path d="M6 9l6 6 6-6" /></I>;
export const Refresh = (p: P) => <I {...p}><path d="M20 11a8 8 0 0 0-14.9-3M4 5v3.5h3.5" /><path d="M4 13a8 8 0 0 0 14.9 3M20 19v-3.5h-3.5" /></I>;
export const Trash = (p: P) => <I {...p}><path d="M4 7h16M10 11v6M14 11v6" /><path d="M6 7l1 13h10l1-13M9 7V4h6v3" /></I>;
export const External = (p: P) => <I {...p}><path d="M14 4h6v6M20 4l-9 9" /><path d="M18 14v5H5V6h5" /></I>;
export const FolderOpen = (p: P) => <I {...p}><path d="M3 7a1.5 1.5 0 0 1 1.5-1.5H9L11 8h7.5A1.5 1.5 0 0 1 20 9.5V11" /><path d="M3.5 19l2.2-7.5h15.3L18.8 19z" /></I>;
export const Download = (p: P) => <I {...p}><path d="M12 4v11M7 11l5 5 5-5M5 20h14" /></I>;
export const Plus = (p: P) => <I {...p}><path d="M12 5v14M5 12h14" /></I>;
export const Check = (p: P) => <I {...p}><path d="M5 12.5l4.5 4.5L19 7.5" /></I>;
export const Shield = (p: P) => <I {...p}><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" /></I>;
export const Info = (p: P) => <I {...p}><circle cx="12" cy="12" r="9" /><path d="M12 11v6M12 7.5v.5" /></I>;
export const Copy = (p: P) => <I {...p}><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></I>;
export const Undo = (p: P) => <I {...p}><path d="M9 7L4 12l5 5" /><path d="M4 12h10a6 6 0 0 1 0 12" transform="translate(0 -4)" /></I>;
export const Recycle = (p: P) => <I {...p}><path d="M5 7h14l-1.2 13H6.2zM3 7h18M9 7V4h6v3" /></I>;
export const ImageIcon = (p: P) => <I {...p}><rect x="3.5" y="4.5" width="17" height="15" rx="2" /><circle cx="9" cy="10" r="1.6" /><path d="M4 17l5-4.5 4 3.5 3-2.5 4 3.5" /></I>;
export const Video = (p: P) => <I {...p}><rect x="3" y="6" width="13" height="12" rx="2" /><path d="M16 10.5l5-3v9l-5-3z" /></I>;
export const Music = (p: P) => <I {...p}><path d="M9 18V6l10-2v12" /><circle cx="6.5" cy="18" r="2.5" /><circle cx="16.5" cy="16" r="2.5" /></I>;
export const Archive = (p: P) => <I {...p}><rect x="3.5" y="4" width="17" height="5" rx="1.5" /><path d="M5 9v9.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V9" /><path d="M10 13h4" /></I>;
export const Code = (p: P) => <I {...p}><path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 5l-4 14" /></I>;
export const Cube = (p: P) => <I {...p}><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" /><path d="M4 7.5l8 4.5 8-4.5M12 12v9" /></I>;
export const Palette = (p: P) => <I {...p}><path d="M12 3a9 9 0 1 0 0 18c1.4 0 2-1 1.6-2.1-.5-1.3.3-2.4 1.6-2.4H17a4 4 0 0 0 4-4C21 6.8 17 3 12 3z" /><circle cx="7.5" cy="11" r="1" fill="currentColor" /><circle cx="10" cy="7.5" r="1" fill="currentColor" /><circle cx="14.5" cy="7.5" r="1" fill="currentColor" /></I>;
export const Globe = (p: P) => <I {...p}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.8 3 2.8 15 0 18M12 3c-2.8 3-2.8 15 0 18" /></I>;
export const Layers = (p: P) => <I {...p}><path d="M12 3l9 5-9 5-9-5z" /><path d="M3 12.5l9 5 9-5M3 16.5l9 5 9-5" /></I>;
export const WindowIcon = (p: P) => <I {...p}><rect x="3" y="4.5" width="18" height="15" rx="2" /><path d="M3 9h18" /></I>;
export const ArrowUp = (p: P) => <I {...p}><path d="M12 19V5M6 11l6-6 6 6" /></I>;
export const ArrowDown = (p: P) => <I {...p}><path d="M12 5v14M6 13l6 6 6-6" /></I>;
export const Minus = (p: P) => <I {...p}><path d="M5 12h14" /></I>;
export const Rocket = (p: P) => <I {...p}><path d="M5 15c-1.5 1-2 4-2 6 2 0 5-.5 6-2" /><path d="M14 4c3-1.5 6-1 7-1 0 1 .5 4-1 7l-6 6-6-6z" /><circle cx="15.5" cy="8.5" r="1.4" /></I>;
export const Cpu = (p: P) => <I {...p}><rect x="6" y="6" width="12" height="12" rx="2" /><rect x="9.5" y="9.5" width="5" height="5" rx="1" /><path d="M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3" /></I>;
export const Sparkle = (p: P) => <I {...p}><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" /><path d="M19 16l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z" /></I>;
export const Hash = (p: P) => <I {...p}><path d="M5 9h14M5 15h14M10 4L8 20M16 4l-2 16" /></I>;
export const Eraser = (p: P) => <I {...p}><path d="M8 20h12M5.2 14.8l8.6-8.6a2 2 0 0 1 2.8 0l2.2 2.2a2 2 0 0 1 0 2.8L12 19H8.4a2 2 0 0 1-1.4-.6l-1.8-1.8a2 2 0 0 1 0-2.8z" /><path d="M10 9l5 5" /></I>;
