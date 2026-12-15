import type { ComponentType, CSSProperties } from 'react';
import { UI_ICONS } from './uiIcons.generated';

/** App icons: Material Symbols Rounded, the icon family of Material 3 Expressive. One style only - outlined by default, filled
 *  (`solid`) for selected / active states. Names stay lucide-style so call sites are unchanged; size / className / style work as before. */
interface IconProps { size?: number | string; strokeWidth?: number; className?: string; style?: CSSProperties; fill?: string; color?: string; 'aria-hidden'?: boolean; title?: string; /** the filled glyph (selected / active) */ solid?: boolean }
export type IconType = ComponentType<IconProps>;
export type LucideIcon = IconType;

function make(key: string): IconType {
  const [outline, filled] = UI_ICONS[key];
  return function Icon({ size, strokeWidth: _s, fill: _f, color, className, style, solid, title: _t, ...rest }: IconProps) {
    const st = color ? { color, ...style } : style;
    return (
      <svg viewBox="0 -960 960 960" width={size ?? 24} height={size ?? 24} fill="currentColor" className={className} style={st} aria-hidden focusable="false" {...rest}>
        <path d={solid ? filled : outline} />
      </svg>
    );
  };
}

export const AlertCircle = make('AlertCircle'); export const AlertTriangle = make('AlertTriangle'); export const AppWindow = make('AppWindow'); export const AppWindowMac = make('AppWindowMac');
export const ArrowDownUp = make('ArrowDownUp'); export const ArrowLeft = make('ArrowLeft'); export const ArrowLeftRight = make('ArrowLeftRight'); export const ArrowRight = make('ArrowRight');
export const ArrowUp = make('ArrowUp'); export const Ban = make('Ban'); export const Bookmark = make('Bookmark'); export const BookmarkPlus = make('BookmarkPlus');
export const Check = make('Check'); export const CheckCircle2 = make('CheckCircle2'); export const CheckSquare = make('CheckSquare'); export const ChevronDown = make('ChevronDown');
export const ChevronLeft = make('ChevronLeft'); export const ChevronRight = make('ChevronRight'); export const ChevronUp = make('ChevronUp'); export const ClipboardCopy = make('ClipboardCopy');
export const ClipboardPaste = make('ClipboardPaste'); export const Clock = make('Clock'); export const Code2 = make('Code2'); export const Columns2 = make('Columns2'); export const Command = make('Command');
export const Copy = make('Copy'); export const Download = make('Download'); export const ExternalLink = make('ExternalLink'); export const Eye = make('Eye'); export const EyeOff = make('EyeOff');
export const File = make('File'); export const FileArchive = make('FileArchive'); export const FileAudio = make('FileAudio'); export const FileCode2 = make('FileCode2'); export const FileImage = make('FileImage');
export const FilePlus = make('FilePlus'); export const FileQuestion = make('FileQuestion'); export const FileSearch = make('FileSearch'); export const FileSpreadsheet = make('FileSpreadsheet');
export const FileText = make('FileText'); export const FileVideo = make('FileVideo'); export const Filter = make('Filter'); export const Folder = make('Folder'); export const FolderClosed = make('FolderClosed');
export const FolderInput = make('FolderInput'); export const FolderOpen = make('FolderOpen'); export const FolderOutput = make('FolderOutput'); export const FolderPlus = make('FolderPlus');
export const FolderSearch = make('FolderSearch'); export const FolderTree = make('FolderTree'); export const FolderUp = make('FolderUp'); export const Globe = make('Globe'); export const HardDrive = make('HardDrive');
export const HelpCircle = make('HelpCircle'); export const History = make('History'); export const Home = make('Home'); export const Image = make('Image'); export const ImageIcon = make('ImageIcon');
export const Info = make('Info'); export const Keyboard = make('Keyboard'); export const Languages = make('Languages'); export const LayoutGrid = make('LayoutGrid'); export const List = make('List');
export const ListChecks = make('ListChecks'); export const Maximize2 = make('Maximize2'); export const Minus = make('Minus'); export const Monitor = make('Monitor'); export const Moon = make('Moon');
export const MoreHorizontal = make('MoreHorizontal'); export const MoveHorizontal = make('MoveHorizontal'); export const Music = make('Music'); export const Palette = make('Palette');
export const PanelLeft = make('PanelLeft'); export const PanelRight = make('PanelRight'); export const PanelRightClose = make('PanelRightClose'); export const Pencil = make('Pencil'); export const Pin = make('Pin');
export const PinOff = make('PinOff'); export const Pipette = make('Pipette'); export const Plus = make('Plus'); export const Presentation = make('Presentation'); export const RefreshCw = make('RefreshCw');
export const Regex = make('Regex'); export const Replace = make('Replace'); export const RotateCcw = make('RotateCcw'); export const Rows3 = make('Rows3'); export const Rows4 = make('Rows4');
export const Ruler = make('Ruler'); export const Save = make('Save'); export const Scissors = make('Scissors'); export const Search = make('Search'); export const Settings = make('Settings');
export const SkipForward = make('SkipForward'); export const Sparkles = make('Sparkles'); export const SquareArrowOutUpRight = make('SquareArrowOutUpRight'); export const Star = make('Star'); export const Sun = make('Sun');
export const Tag = make('Tag'); export const Terminal = make('Terminal'); export const TextCursorInput = make('TextCursorInput'); export const Trash2 = make('Trash2'); export const Type = make('Type');
export const Undo2 = make('Undo2'); export const Video = make('Video'); export const Wrench = make('Wrench'); export const X = make('X'); export const XCircle = make('XCircle'); export const Toolbox = make('Toolbox');
export const Shuffle = make('Shuffle'); export const Menu = make('Menu'); export const CropSquare = make('CropSquare'); export const FilterNone = make('FilterNone'); export const Minimize = make('Minimize');
export const DockBottom = make('DockBottom'); export const RotateLeft = make('RotateLeft'); export const RotateRight = make('RotateRight'); export const Flip = make('Flip'); export const Crop = make('Crop'); export const Tune = make('Tune'); export const Play = make('Play'); export const Pause = make('Pause'); export const Replay10 = make('Replay10'); export const Forward10 = make('Forward10'); export const VolumeUp = make('VolumeUp'); export const VolumeOff = make('VolumeOff'); export const VolumeDown = make('VolumeDown'); export const Fullscreen = make('Fullscreen'); export const FullscreenExit = make('FullscreenExit'); export const Speed = make('Speed'); export const Loop = make('Loop'); export const Undo = make('Undo'); export const ZoomIn = make('ZoomIn'); export const ZoomOut = make('ZoomOut'); export const FitScreen = make('FitScreen'); export const BrokenImage = make('BrokenImage'); export const InboxIn = make('InboxIn'); export const Sliders = make('Sliders'); export const Contrast = make('Contrast'); export const Photo = make('Photo'); export const MovieIcon = make('MovieIcon'); export const Edit2 = make('Edit2'); export const Upload = make('Upload'); export const FolderZip = make('FolderZip');
