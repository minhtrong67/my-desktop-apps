import {
  Camera, House, History, Pencil, Video, Settings, ScanText, Pipette, SquareDashed, AppWindow, Monitor, Lasso, Copy, Save, Pin,
  Undo2, Redo2, X, Check, Trash2, FolderOpen, ExternalLink, Pen, Highlighter, Eraser, Circle, Minus, ArrowUpRight, Type, Droplet,
  Grid3x3, EyeOff, MousePointer2, Crop, RotateCw, RotateCcw, FlipHorizontal2, FlipVertical2, ZoomIn, ZoomOut, Search, Image, Film,
  Sun, Moon, Laptop, Keyboard, Shield, Info, QrCode, Square, FileText, Timer, Download, Maximize, Plus, Eye, Zap, Images, Ellipsis,
} from "lucide";

type IconNode = ReadonlyArray<readonly [string, Record<string, string | number | undefined>]>;

export const I = {
  camera: Camera, home: House, history: History, edit: Pencil, video: Video, settings: Settings, scanText: ScanText,
  pipette: Pipette, rect: SquareDashed, window: AppWindow, screen: Monitor, lasso: Lasso, copy: Copy, save: Save, pin: Pin,
  undo: Undo2, redo: Redo2, close: X, check: Check, trash: Trash2, folder: FolderOpen, external: ExternalLink, pen: Pen,
  highlighter: Highlighter, eraser: Eraser, ellipse: Circle, line: Minus, arrow: ArrowUpRight, text: Type, blur: Droplet,
  pixelate: Grid3x3, redact: EyeOff, select: MousePointer2, crop: Crop, rotateR: RotateCw, rotateL: RotateCcw,
  flipH: FlipHorizontal2, flipV: FlipVertical2, zoomIn: ZoomIn, zoomOut: ZoomOut, search: Search, image: Image, film: Film,
  sun: Sun, moon: Moon, laptop: Laptop, keyboard: Keyboard, shield: Shield, info: Info, qr: QrCode, square: Square,
  file: FileText, images: Images, more: Ellipsis, timer: Timer, download: Download, fit: Maximize, plus: Plus, eye: Eye, zap: Zap,
} as unknown as Record<string, IconNode>;

export function Icon(props: { n: keyof typeof I; size?: number; class?: string; stroke?: number }) {
  const html = () =>
    I[props.n]
      .map(([tag, attrs]) => `<${tag} ${Object.entries(attrs).map(([k, v]) => `${k}="${v}"`).join(" ")}/>`)
      .join("");
  return (
    <svg
      width={props.size ?? 18}
      height={props.size ?? 18}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width={props.stroke ?? 1.75}
      stroke-linecap="round"
      stroke-linejoin="round"
      class={props.class}
      aria-hidden="true"
      innerHTML={html()}
    />
  );
}
