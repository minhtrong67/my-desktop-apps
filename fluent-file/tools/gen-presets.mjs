// Generates src/lib/presets.generated.ts: ready-made folder looks with their Fluent icon paths inlined (so previews need no icon library).
//   node tools/gen-presets.mjs      (needs @fluentui/svg-icons and simple-icons; FSI=<icons folder> / SI_BASE=<folder> override their location)
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const si = createRequire(path.join(process.env.SI_BASE || process.cwd(), 'package.json'))('simple-icons');

const GR = {
  Aqua: ['#00C6FF', '#0072FF'], Sky: ['#56CCF2', '#2F80ED'], Lush: ['#A8E063', '#56AB2F'], Grape: ['#8E2DE2', '#4A00E0'], Rose: ['#FF9A9E', '#FF5C8D'],
  PurpleLove: ['#CC2B5E', '#753A88'], Sunset: ['#FF512F', '#F09819'], Royal: ['#536976', '#292E49'], Ocean: ['#6DD5ED', '#2193B0'], Gold: ['#FFD200', '#F7971E'],
  Mojito: ['#93F9B9', '#1D976C'], Cherry: ['#EB3349', '#F45C43'], Peach: ['#ED4264', '#FFB88C'], Midnight: ['#414345', '#232526'], Instagram: ['#FD1D1D', '#833AB4'],
  Mint: ['#96C93D', '#00B09B'], Flare: ['#F12711', '#F5AF19'], Windows: ['#FFE9A6', '#FFC83D']
};
const g = (name, extra = {}) => ({ style: 'win11', fill: 'linear', angle: 90, color: GR[name][0], color2: GR[name][1], ...extra });
const flat = (c, extra = {}) => ({ style: 'flat', fill: 'solid', color: c, color2: c, iconColor: '#FFFFFF', ...extra });
const win = (c, extra = {}) => ({ style: 'win11', color: c, iconColor: '#FFFFFF', ...extra });

// [id, en, vi, design, icon]   icon: "fluent:snake_case_name" | "logo:siName" | "emoji:😀"
const P = [
  ['work', 'Work', 'Công việc', g('Aqua'), 'fluent:briefcase'], ['docs', 'Documents', 'Tài liệu', g('Sky'), 'fluent:document'], ['down', 'Downloads', 'Tải xuống', g('Lush'), 'fluent:arrow_download'],
  ['pics', 'Pictures', 'Hình ảnh', g('Grape'), 'fluent:image'], ['music', 'Music', 'Âm nhạc', g('Rose'), 'fluent:music_note_1'], ['video', 'Videos', 'Video', g('PurpleLove'), 'fluent:video'],
  ['games', 'Games', 'Trò chơi', g('Sunset'), 'fluent:games'], ['code', 'Code', 'Mã nguồn', g('Royal'), 'fluent:braces'], ['projects', 'Projects', 'Dự án', g('Ocean'), 'fluent:rocket'],
  ['study', 'Study', 'Học tập', g('Gold'), 'fluent:hat_graduation'], ['finance', 'Finance', 'Tài chính', g('Mojito'), 'fluent:money'], ['travel', 'Travel', 'Du lịch', g('Sky'), 'fluent:airplane'],
  ['health', 'Health', 'Sức khỏe', g('Cherry'), 'fluent:heart_pulse'], ['photos', 'Photos', 'Ảnh chụp', g('Peach'), 'fluent:camera'], ['backup', 'Backup', 'Sao lưu', g('Midnight'), 'fluent:arrow_counterclockwise'],
  ['archive', 'Archive', 'Lưu trữ', g('Royal'), 'fluent:archive'], ['private', 'Private', 'Riêng tư', g('Midnight'), 'fluent:lock_closed'], ['fav', 'Favorites', 'Yêu thích', g('Gold'), 'fluent:star'],
  ['design', 'Design', 'Thiết kế', g('Instagram'), 'fluent:color'], ['books', 'Books', 'Sách', g('Peach'), 'fluent:book_open'], ['shop', 'Shopping', 'Mua sắm', g('Flare'), 'fluent:cart'],
  ['mail', 'Mail', 'Thư', g('Aqua'), 'fluent:mail'], ['tasks', 'Tasks', 'Nhiệm vụ', g('Mint'), 'fluent:checkmark_circle'], ['cloud', 'Cloud', 'Đám mây', g('Sky'), 'fluent:cloud'],
  ['tools', 'Tools', 'Công cụ', g('Royal'), 'fluent:wrench'], ['ai', 'AI', 'AI', g('Grape'), 'fluent:bot'], ['temp', 'Temp', 'Tạm', g('Midnight'), 'fluent:hourglass'],
  ['recipes', 'Recipes', 'Công thức', g('Sunset'), 'fluent:food'], ['home', 'Home', 'Nhà', g('Lush'), 'fluent:home'], ['fonts', 'Fonts', 'Phông chữ', g('Cherry'), 'fluent:text_font'],
  ['neon-star', 'Neon star', 'Sao neon', { style: 'neon', fill: 'solid', color: '#00E5FF', color2: '#00E5FF', iconColor: '#00E5FF' }, 'fluent:star'],
  ['neon-game', 'Neon game', 'Game neon', { style: 'neon', fill: 'solid', color: '#FF2BD6', color2: '#FF2BD6', iconColor: '#FF2BD6' }, 'fluent:games'],
  ['glass-heart', 'Glass heart', 'Tim kính', { style: 'glass', fill: 'linear', angle: 90, color: '#FF9A9E', color2: '#FF5C8D', iconColor: '#FFFFFF' }, 'fluent:heart'],
  ['glass-cloud', 'Glass cloud', 'Mây kính', { style: 'glass', fill: 'linear', angle: 90, color: '#7FD3FF', color2: '#2F80ED', iconColor: '#FFFFFF' }, 'fluent:cloud'],
  ['outline', 'Outline', 'Viền', { style: 'outline', fill: 'solid', color: '#3E63DD', color2: '#3E63DD', iconColor: '#3E63DD' }, 'fluent:folder'],
  ['minimal', 'Minimal', 'Tối giản', { style: 'minimal', fill: 'linear', angle: 90, color: '#B7C4D6', color2: '#6C7A8F', iconColor: '#FFFFFF' }, 'fluent:folder_open'],
  ['classic', 'Classic', 'Cổ điển', { style: 'classic', fill: 'linear', angle: 90, color: '#FFE9A6', color2: '#F2B33D' }, 'fluent:document_copy'],
  ['win10', 'Windows 10', 'Windows 10', { style: 'win10', fill: 'solid', color: '#F5C84B', color2: '#F5C84B' }, ''],
  ['e-game', 'Game', 'Game', flat('#5B5BD6'), 'emoji:🎮'], ['e-music', 'Music', 'Nhạc', flat('#E93D82'), 'emoji:🎵'], ['e-photo', 'Camera', 'Máy ảnh', flat('#12A594'), 'emoji:📷'],
  ['e-work', 'Briefcase', 'Cặp', flat('#3E63DD'), 'emoji:💼'], ['e-books', 'Books', 'Sách', flat('#F76B15'), 'emoji:📚'], ['e-home', 'House', 'Nhà', flat('#30A46C'), 'emoji:🏠'],
  ['e-heart', 'Heart', 'Trái tim', flat('#E5484D'), 'emoji:❤️'], ['e-star', 'Star', 'Ngôi sao', flat('#FFB224'), 'emoji:⭐'], ['e-lock', 'Lock', 'Khóa', flat('#33363D'), 'emoji:🔒'],
  ['e-fire', 'Hot', 'Nóng', flat('#CE2C4B'), 'emoji:🔥'], ['e-idea', 'Ideas', 'Ý tưởng', flat('#8B8D98'), 'emoji:💡'], ['e-rocket', 'Launch', 'Phóng', flat('#8E4EC6'), 'emoji:🚀'],
  ['github', 'GitHub', 'GitHub', win('#24292F'), 'logo:siGithub'], ['gitlab', 'GitLab', 'GitLab', win('#FC6D26'), 'logo:siGitlab'], ['tiktok', 'TikTok', 'TikTok', win('#111111'), 'logo:siTiktok'],
  ['facebook', 'Facebook', 'Facebook', win('#1877F2'), 'logo:siFacebook'], ['instagram', 'Instagram', 'Instagram', g('Instagram', { iconColor: '#FFFFFF' }), 'logo:siInstagram'], ['youtube', 'YouTube', 'YouTube', win('#E5252A'), 'logo:siYoutube'],
  ['discord', 'Discord', 'Discord', win('#5865F2'), 'logo:siDiscord'], ['telegram', 'Telegram', 'Telegram', win('#27A7E7'), 'logo:siTelegram'], ['whatsapp', 'WhatsApp', 'WhatsApp', win('#25D366'), 'logo:siWhatsapp'],
  ['spotify', 'Spotify', 'Spotify', win('#1DB954'), 'logo:siSpotify'], ['steam', 'Steam', 'Steam', win('#1B2838'), 'logo:siSteam'], ['notion', 'Notion', 'Notion', win('#2B2B2B'), 'logo:siNotion'],
  ['figma', 'Figma', 'Figma', win('#A259FF'), 'logo:siFigma'], ['gdrive', 'Google Drive', 'Google Drive', win('#1FA463'), 'logo:siGoogledrive'], ['dropbox', 'Dropbox', 'Dropbox', win('#0061FF'), 'logo:siDropbox'],
  ['x', 'X', 'X', win('#000000'), 'logo:siX'], ['netflix', 'Netflix', 'Netflix', win('#E50914'), 'logo:siNetflix'], ['twitch', 'Twitch', 'Twitch', win('#9146FF'), 'logo:siTwitch'],
  ['reddit', 'Reddit', 'Reddit', win('#FF4500'), 'logo:siReddit'], ['claude', 'Claude', 'Claude', win('#D97757'), 'logo:siClaude'],
];

const DIR = process.env.FSI || path.join('node_modules', '@fluentui', 'svg-icons', 'icons');
const pascal = (n) => n.split('_').map((w) => w[0].toUpperCase() + w.slice(1)).join('');
const glyph = (n) => { const f = path.join(DIR, `${n}_24_regular.svg`); if (!fs.existsSync(f)) return null; const ds = [...fs.readFileSync(f, 'utf8').matchAll(/<path[^>]*\sd="([^"]+)"/g)].map((m) => m[1]); return ds.length ? ds.join(' ') : null; };
const out = [];
for (const [id, en, vi, design, icon] of P) {
  const d = { ...design };
  if (icon.startsWith('fluent:')) { const n = icon.slice(7); const p = glyph(n); if (!p) { console.warn('missing', icon); continue; } d.icon = 'fluent:' + pascal(n); d.vec = { p, w: 24, h: 24 }; }
  else if (icon.startsWith('logo:')) { const l = si[icon.slice(5)]; if (!l) { console.warn('missing', icon); continue; } d.icon = icon; d.vec = { p: l.path, w: 24, h: 24, hex: '#' + l.hex }; }
  else if (icon.startsWith('emoji:')) { d.icon = icon; d.emoji = icon.slice(6); }
  out.push({ id, en, vi, design: d });
}
fs.writeFileSync('src/lib/presets.generated.ts', `/* generated by tools/gen-presets.mjs - do not edit */\nimport type { Preset } from './folderDesign';\nexport const PRESETS: Preset[] = ${JSON.stringify(out)};\n`);
console.log('presets:', out.length);
