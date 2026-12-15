// Builds the Material Symbols (Rounded) data the app needs from @material-symbols/svg-400.
//   node tools/gen-symbols.mjs
// 1) src/lib/uiIcons.generated.ts  - the ~110 glyphs used by the interface (outline + filled path each)
// 2) src/lib/symbols.generated.json - every Material Symbol name -> filled path, loaded on demand by the folder icon picker
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dir = resolve(root, 'node_modules/@material-symbols/svg-400/rounded');
const path = (f) => { const s = readFileSync(resolve(dir, f), 'utf8'); const m = s.match(/<path d="([^"]+)"/); return m ? m[1] : ''; };
const pair = (n) => [path(n + '.svg'), existsSync(resolve(dir, n + '-fill.svg')) ? path(n + '-fill.svg') : path(n + '.svg')];

/* exported component name -> Material Symbol (first candidate that exists wins) */
const MAP = {
  AlertCircle: ['error'], AlertTriangle: ['warning'], AppWindow: ['web_asset'], AppWindowMac: ['web_asset'], ArrowDownUp: ['swap_vert'], ArrowLeft: ['arrow_back'],
  ArrowLeftRight: ['swap_horiz'], ArrowRight: ['arrow_forward'], ArrowUp: ['arrow_upward'], Ban: ['block'], Bookmark: ['bookmark'], BookmarkPlus: ['bookmark_add'],
  Check: ['check'], CheckCircle2: ['check_circle'], CheckSquare: ['check_box'], ChevronDown: ['keyboard_arrow_down', 'expand_more'], ChevronLeft: ['chevron_left'],
  ChevronRight: ['chevron_right'], ChevronUp: ['keyboard_arrow_up', 'expand_less'], ClipboardCopy: ['copy_all', 'content_copy'], ClipboardPaste: ['content_paste'],
  Clock: ['schedule'], Code2: ['code'], Columns2: ['view_column_2', 'view_column'], Command: ['keyboard_command_key', 'search'], Copy: ['content_copy'], Download: ['download'],
  ExternalLink: ['open_in_new'], Eye: ['visibility'], EyeOff: ['visibility_off'], File: ['draft', 'description'], FileArchive: ['inventory_2', 'folder_zip'], FileAudio: ['audio_file'],
  FileCode2: ['code_blocks', 'code'], FileImage: ['image'], FilePlus: ['note_add'], FileQuestion: ['help'], FileSearch: ['find_in_page'], FileSpreadsheet: ['table_chart'],
  FileText: ['description'], FileVideo: ['video_file'], Filter: ['filter_list'], Folder: ['folder'], FolderClosed: ['folder'], FolderInput: ['drive_file_move'],
  FolderOpen: ['folder_open'], FolderOutput: ['drive_file_move'], FolderPlus: ['create_new_folder'], FolderSearch: ['folder_managed', 'search'], FolderTree: ['account_tree'],
  FolderUp: ['drive_folder_upload', 'folder_open'], Globe: ['language'], HardDrive: ['hard_drive', 'storage'], HelpCircle: ['help'], History: ['history'], Home: ['home'],
  Image: ['image'], ImageIcon: ['image'], Info: ['info'], Keyboard: ['keyboard'], Languages: ['translate'], LayoutGrid: ['grid_view'], List: ['view_list', 'list'],
  ListChecks: ['checklist'], Maximize2: ['open_in_full'], Minus: ['remove'], Monitor: ['computer', 'desktop_windows'], Moon: ['dark_mode'], MoreHorizontal: ['more_horiz'],
  MoveHorizontal: ['fit_width', 'swap_horiz'], Music: ['music_note'], Palette: ['palette'], PanelLeft: ['left_panel_open', 'dock_to_right'], PanelRight: ['right_panel_open'],
  PanelRightClose: ['right_panel_close'], Pencil: ['edit'], Pin: ['keep', 'pin'], PinOff: ['keep_off'], Pipette: ['colorize'], Plus: ['add'],
  Presentation: ['slideshow', 'co_present'], RefreshCw: ['refresh'], Regex: ['regular_expression', 'code'], Replace: ['find_replace'], RotateCcw: ['restart_alt', 'replay'],
  Rows3: ['table_rows'], Rows4: ['table_rows_narrow', 'view_agenda'], Ruler: ['straighten'], Save: ['save'], Scissors: ['content_cut'], Search: ['search'], Settings: ['settings'],
  SkipForward: ['skip_next'], Sparkles: ['star_shine', 'wand_stars', 'auto_awesome_mosaic'], SquareArrowOutUpRight: ['open_in_new'], Star: ['star'], Sun: ['light_mode'],
  Tag: ['label'], Terminal: ['terminal'], TextCursorInput: ['input', 'text_fields'], Trash2: ['delete'], Type: ['title', 'text_fields'], Undo2: ['undo'], Video: ['videocam'],
  Wrench: ['build'], X: ['close'], XCircle: ['cancel'], Toolbox: ['handyman', 'home_repair_service'], Shuffle: ['shuffle'],
  Menu: ['menu'], CropSquare: ['crop_square'], FilterNone: ['filter_none'], Minimize: ['minimize', 'remove'], Upload: ['upload'], FolderZip: ['folder_zip'], DockBottom: ['dock_to_bottom', 'bottom_panel_open'], RotateLeft: ['rotate_left'], RotateRight: ['rotate_right'], Flip: ['flip'], Crop: ['crop'], Tune: ['tune'], Play: ['play_arrow'], Pause: ['pause'], Replay10: ['replay_10'], Forward10: ['forward_10'], VolumeUp: ['volume_up'], VolumeOff: ['volume_off'], VolumeDown: ['volume_down'], Fullscreen: ['fullscreen'], FullscreenExit: ['fullscreen_exit'], Speed: ['speed'], Loop: ['repeat'], Undo: ['undo'], ZoomIn: ['zoom_in'], ZoomOut: ['zoom_out'], FitScreen: ['fit_screen'], BrokenImage: ['broken_image'], InboxIn: ['move_to_inbox', 'inbox'], Sliders: ['instant_mix', 'tune'], Contrast: ['contrast'], Photo: ['photo_library', 'image'], MovieIcon: ['movie'], Edit2: ['edit']
};
let out = '/* generated by tools/gen-symbols.mjs from Material Symbols Rounded (weight 400): [outline path, filled path], viewBox 0 -960 960 960 */\nexport const UI_ICONS: Record<string, [string, string]> = {\n';
for (const [k, cands] of Object.entries(MAP)) {
  const n = cands.find((c) => existsSync(resolve(dir, c + '.svg')));
  if (!n) throw new Error('no Material Symbol for ' + k + ' (' + cands + ')');
  const [a, b] = pair(n); out += `  ${k}: ['${a}', '${b}'],\n`;
}
out += '};\n';
writeFileSync(resolve(root, 'src/lib/uiIcons.generated.ts'), out);

const all = {};
for (const f of readdirSync(dir)) { if (!f.endsWith('.svg') || f.endsWith('-fill.svg')) continue; const n = f.slice(0, -4); all[n] = pair(n)[1]; }
writeFileSync(resolve(root, 'src/lib/symbols.generated.json'), JSON.stringify(all));
console.log('ui icons:', Object.keys(MAP).length, ' all symbols:', Object.keys(all).length);
