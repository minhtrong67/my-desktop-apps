// Generates src/lib/presets.generated.ts: ready-made folder looks with their icon paths inlined (so previews need no icon library).
//   node tools/gen-presets.mjs      (needs simple-icons; SI_BASE=<folder> overrides its location)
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

// [id, en, vi, design, icon]   icon: "lucide:PascalName" | "logo:siName" | "emoji:😀"
const P = [
  ['work', 'Work', 'Công việc', g('Aqua'), 'lucide:Briefcase'], ['docs', 'Documents', 'Tài liệu', g('Sky'), 'lucide:FileText'], ['down', 'Downloads', 'Tải xuống', g('Lush'), 'lucide:Download'],
  ['pics', 'Pictures', 'Hình ảnh', g('Grape'), 'lucide:Image'], ['music', 'Music', 'Âm nhạc', g('Rose'), 'lucide:Music'], ['video', 'Videos', 'Video', g('PurpleLove'), 'lucide:Video'],
  ['games', 'Games', 'Trò chơi', g('Sunset'), 'lucide:Gamepad2'], ['code', 'Code', 'Mã nguồn', g('Royal'), 'lucide:Braces'], ['projects', 'Projects', 'Dự án', g('Ocean'), 'lucide:Rocket'],
  ['study', 'Study', 'Học tập', g('Gold'), 'lucide:GraduationCap'], ['finance', 'Finance', 'Tài chính', g('Mojito'), 'lucide:Banknote'], ['travel', 'Travel', 'Du lịch', g('Sky'), 'lucide:Plane'],
  ['health', 'Health', 'Sức khỏe', g('Cherry'), 'lucide:HeartPulse'], ['photos', 'Photos', 'Ảnh chụp', g('Peach'), 'lucide:Camera'], ['backup', 'Backup', 'Sao lưu', g('Midnight'), 'lucide:History'],
  ['archive', 'Archive', 'Lưu trữ', g('Royal'), 'lucide:Archive'], ['private', 'Private', 'Riêng tư', g('Midnight'), 'lucide:Lock'], ['fav', 'Favorites', 'Yêu thích', g('Gold'), 'lucide:Star'],
  ['design', 'Design', 'Thiết kế', g('Instagram'), 'lucide:Palette'], ['books', 'Books', 'Sách', g('Peach'), 'lucide:BookOpen'], ['shop', 'Shopping', 'Mua sắm', g('Flare'), 'lucide:ShoppingCart'],
  ['mail', 'Mail', 'Thư', g('Aqua'), 'lucide:Mail'], ['tasks', 'Tasks', 'Nhiệm vụ', g('Mint'), 'lucide:CircleCheck'], ['cloud', 'Cloud', 'Đám mây', g('Sky'), 'lucide:Cloud'],
  ['tools', 'Tools', 'Công cụ', g('Royal'), 'lucide:Wrench'], ['ai', 'AI', 'AI', g('Grape'), 'lucide:Bot'], ['temp', 'Temp', 'Tạm', g('Midnight'), 'lucide:Hourglass'],
  ['recipes', 'Recipes', 'Công thức', g('Sunset'), 'lucide:Utensils'], ['home', 'Home', 'Nhà', g('Lush'), 'lucide:House'], ['fonts', 'Fonts', 'Phông chữ', g('Cherry'), 'lucide:Type'],
  ['neon-star', 'Neon star', 'Sao neon', { style: 'neon', fill: 'solid', color: '#00E5FF', color2: '#00E5FF', iconColor: '#00E5FF' }, 'lucide:Star'],
  ['neon-game', 'Neon game', 'Game neon', { style: 'neon', fill: 'solid', color: '#FF2BD6', color2: '#FF2BD6', iconColor: '#FF2BD6' }, 'lucide:Gamepad2'],
  ['glass-heart', 'Glass heart', 'Tim kính', { style: 'glass', fill: 'linear', angle: 90, color: '#FF9A9E', color2: '#FF5C8D', iconColor: '#FFFFFF' }, 'lucide:Heart'],
  ['glass-cloud', 'Glass cloud', 'Mây kính', { style: 'glass', fill: 'linear', angle: 90, color: '#7FD3FF', color2: '#2F80ED', iconColor: '#FFFFFF' }, 'lucide:Cloud'],
  ['outline', 'Outline', 'Viền', { style: 'outline', fill: 'solid', color: '#3E63DD', color2: '#3E63DD', iconColor: '#3E63DD' }, 'lucide:Folder'],
  ['minimal', 'Minimal', 'Tối giản', { style: 'minimal', fill: 'linear', angle: 90, color: '#B7C4D6', color2: '#6C7A8F', iconColor: '#FFFFFF' }, 'lucide:FolderOpen'],
  ['classic', 'Classic', 'Cổ điển', { style: 'classic', fill: 'linear', angle: 90, color: '#FFE9A6', color2: '#F2B33D' }, 'lucide:Files'],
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

// Lucide path data comes from the generated table (run tools/gen-icons.mjs first)
const LUCIDE = JSON.parse(fs.readFileSync('src/lib/lucideGlyphs.generated.ts', 'utf8').replace(/^[\s\S]*?= /, '').replace(/;\s*$/, ''));
const out = [];
for (const [id, en, vi, design, icon] of P) {
  const d = { ...design };
  if (icon.startsWith('lucide:')) { const p = LUCIDE[icon.slice(7)]; if (!p) { console.warn('missing', icon); continue; } d.icon = icon; d.vec = { p, w: 24, h: 24, s: true }; }
  else if (icon.startsWith('logo:')) { const l = si[icon.slice(5)]; if (!l) { console.warn('missing', icon); continue; } d.icon = icon; d.vec = { p: l.path, w: 24, h: 24, hex: '#' + l.hex }; }
  else if (icon.startsWith('emoji:')) { d.icon = icon; d.emoji = icon.slice(6); }
  out.push({ id, en, vi, design: d });
}
fs.writeFileSync('src/lib/presets.generated.ts', `/* generated by tools/gen-presets.mjs - do not edit */\nimport type { Preset } from './folderDesign';\nexport const PRESETS: Preset[] = ${JSON.stringify(out)};\n`);
console.log('presets:', out.length);
