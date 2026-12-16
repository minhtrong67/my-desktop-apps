export type Lang = "en" | "vi";

const en = {
  appName: "Fluent Recorder",
  navRecord: "Record",
  navLibrary: "Library",
  navSettings: "Settings",

  // Window
  minimize: "Minimize",
  maximize: "Maximize",
  restore: "Restore",
  close: "Close",

  // Record
  capture: "Capture",
  screen: "Screen",
  window: "Window",
  screenHint: "Whole display",
  windowHint: "One app",
  chooseScreen: "Screen",
  chooseWindow: "Window",
  refresh: "Refresh",
  noWindows: "No windows found",
  primary: "Primary",
  audio: "Audio",
  microphone: "Microphone",
  defaultMic: "Default microphone",
  systemSound: "System sound",
  boost: "Volume boost",
  timer: "Timer",
  startDelay: "Start after",
  stopAfter: "Stop after",
  off: "Off",
  seconds: "s",
  minutes: "min",
  record: "Record",
  stop: "Stop",
  cancel: "Cancel",
  starting: "Starting in",
  recording: "Recording",
  saving: "Saving…",
  stopWith: "Stop with",
  startWith: "Start with",
  ready: "Ready to record",
  play: "Play",
  showInFolder: "Show in folder",
  saved: "Video saved",
  dismiss: "Dismiss",
  editQuality: "Change quality",

  // Messages
  errBusy: "Already recording.",
  errSource: "That screen or window is gone.",
  errFolder: "Can't use that folder.",
  errNoFrames: "Nothing was captured.",
  errSmall: "Source is too small.",
  errGeneric: "Recording failed.",
  warnAudio: "Audio unavailable. Recording without sound.",
  warnMic: "Microphone unavailable.",
  warnSystem: "System sound unavailable.",
  warnPartial: "Stopped early. Video was saved.",
  warnCodec: "H.265 unavailable. Used H.264.",

  // Library
  libraryEmpty: "No videos yet",
  libraryEmptyHint: "Your recordings show up here.",
  delete: "Delete",
  deleteConfirm: "Move to Recycle Bin?",
  deleteYes: "Delete",
  deleteNo: "Keep",
  videos: "videos",
  openFolder: "Open folder",

  // Settings: general
  general: "General",
  language: "Language",
  langSystem: "System",
  langEn: "English",
  langVi: "Tiếng Việt",

  // Settings: recording
  recordingSection: "Recording",
  frameRate: "Frame rate",
  codec: "Format",
  bitrate: "Bitrate",
  bitrateHint: "Higher is sharper and larger",
  showCursor: "Show cursor",
  showBorder: "Yellow border",
  showBorderHint: "Windows draws it around the source",
  hideApp: "Hide this app",
  hideAppHint: "Keeps this window out of videos",
  minimizeOnStart: "Minimize on start",
  minimizeHint: "Use the shortcut to stop",

  // Settings: files
  files: "Files",
  output: "Save to",
  browse: "Browse",
  filePrefix: "File name",
  filePrefixHint: "Date and time are added",
  shortcut: "Shortcut",
  shortcutHint: "Start or stop from anywhere",
  shortcutPress: "Press keys…",
  shortcutBusy: "Shortcut unavailable",
  shortcutNeedMod: "Add Ctrl, Alt or Shift",

  // Settings: appearance
  appearance: "Appearance",
  theme: "Theme",
  themeSystem: "System",
  themeLight: "Light",
  themeDark: "Dark",
  accent: "Accent color",
  accentAuto: "Automatic",
  accentAutoHint: "Matches your wallpaper",
  textSize: "Text size",
  sizeSmall: "Small",
  sizeMedium: "Medium",
  sizeLarge: "Large",
  background: "Background",
  backgroundHint: "Window material",
  mica: "Mica",
  micaDesc: "Soft, tinted by your wallpaper",
  micaAlt: "Mica Alt",
  micaAltDesc: "Stronger tint, darker base",
  acrylic: "Acrylic",
  acrylicDesc: "Frosted glass, see-through",
  smoke: "Smoke",
  smokeDesc: "Frosted glass with dark haze",
  noBackdrop: "Not supported here. Using solid color.",

  // Settings: window
  windowSection: "Window",
  rememberSize: "Remember window size",
  rememberSizeHint: "Reopen at the last size",
  startMaximized: "Always open maximized",
  startMaximizedHint: "Fill the screen on launch",

  // Settings: about
  about: "About",
  version: "Version",
  author: "Author",
  aiSupport: "AI support",
  github: "GitHub",
  openSettingsFolder: "Open settings folder",
  reset: "Reset settings",
  resetDone: "Settings reset",
} as const;

export type Key = keyof typeof en;

const vi: Record<Key, string> = {
  appName: "Fluent Recorder",
  navRecord: "Quay phim",
  navLibrary: "Thư viện",
  navSettings: "Cài đặt",

  minimize: "Thu nhỏ",
  maximize: "Phóng to",
  restore: "Khôi phục",
  close: "Đóng",

  capture: "Nguồn quay",
  screen: "Màn hình",
  window: "Cửa sổ",
  screenHint: "Toàn bộ màn hình",
  windowHint: "Một ứng dụng",
  chooseScreen: "Màn hình",
  chooseWindow: "Cửa sổ",
  refresh: "Làm mới",
  noWindows: "Không có cửa sổ nào",
  primary: "Chính",
  audio: "Âm thanh",
  microphone: "Micro",
  defaultMic: "Micro mặc định",
  systemSound: "Âm thanh hệ thống",
  boost: "Tăng âm lượng",
  timer: "Hẹn giờ",
  startDelay: "Bắt đầu sau",
  stopAfter: "Dừng sau",
  off: "Tắt",
  seconds: "giây",
  minutes: "phút",
  record: "Quay",
  stop: "Dừng",
  cancel: "Hủy",
  starting: "Bắt đầu sau",
  recording: "Đang quay",
  saving: "Đang lưu…",
  stopWith: "Dừng bằng",
  startWith: "Bắt đầu bằng",
  ready: "Sẵn sàng quay",
  play: "Phát",
  showInFolder: "Mở vị trí",
  saved: "Đã lưu video",
  dismiss: "Đóng",
  editQuality: "Đổi chất lượng",

  errBusy: "Đang quay rồi.",
  errSource: "Không còn màn hình hoặc cửa sổ này.",
  errFolder: "Không dùng được thư mục này.",
  errNoFrames: "Chưa quay được gì.",
  errSmall: "Vùng quay quá nhỏ.",
  errGeneric: "Quay không thành công.",
  warnAudio: "Không có âm thanh. Đang quay không tiếng.",
  warnMic: "Không dùng được micro.",
  warnSystem: "Không lấy được âm thanh hệ thống.",
  warnPartial: "Dừng sớm. Video đã được lưu.",
  warnCodec: "Không có H.265. Đã dùng H.264.",

  libraryEmpty: "Chưa có video",
  libraryEmptyHint: "Video đã quay sẽ hiện ở đây.",
  delete: "Xóa",
  deleteConfirm: "Chuyển vào Thùng rác?",
  deleteYes: "Xóa",
  deleteNo: "Giữ lại",
  videos: "video",
  openFolder: "Mở thư mục",

  general: "Chung",
  language: "Ngôn ngữ",
  langSystem: "Theo hệ thống",
  langEn: "English",
  langVi: "Tiếng Việt",

  recordingSection: "Quay phim",
  frameRate: "Tốc độ khung hình",
  codec: "Định dạng",
  bitrate: "Bitrate",
  bitrateHint: "Cao hơn: nét hơn, file nặng hơn",
  showCursor: "Hiện con trỏ",
  showBorder: "Viền vàng",
  showBorderHint: "Windows vẽ quanh vùng quay",
  hideApp: "Ẩn app này",
  hideAppHint: "Không đưa cửa sổ này vào video",
  minimizeOnStart: "Thu nhỏ khi quay",
  minimizeHint: "Dùng phím tắt để dừng",

  files: "Tệp",
  output: "Lưu vào",
  browse: "Chọn",
  filePrefix: "Tên tệp",
  filePrefixHint: "Tự thêm ngày giờ",
  shortcut: "Phím tắt",
  shortcutHint: "Bắt đầu hoặc dừng ở mọi nơi",
  shortcutPress: "Nhấn phím…",
  shortcutBusy: "Không dùng được phím này",
  shortcutNeedMod: "Thêm Ctrl, Alt hoặc Shift",

  appearance: "Giao diện",
  theme: "Chủ đề",
  themeSystem: "Theo hệ thống",
  themeLight: "Sáng",
  themeDark: "Tối",
  accent: "Màu chủ đề",
  accentAuto: "Tự động",
  accentAutoHint: "Lấy theo hình nền",
  textSize: "Cỡ chữ",
  sizeSmall: "Nhỏ",
  sizeMedium: "Vừa",
  sizeLarge: "Lớn",
  background: "Hiệu ứng nền",
  backgroundHint: "Chất liệu cửa sổ",
  mica: "Mica",
  micaDesc: "Mềm, nhuốm màu hình nền",
  micaAlt: "Mica Alt",
  micaAltDesc: "Đậm hơn, nền tối hơn",
  acrylic: "Acrylic",
  acrylicDesc: "Kính mờ, nhìn xuyên qua",
  smoke: "Smoke",
  smokeDesc: "Kính mờ phủ khói tối",
  noBackdrop: "Máy không hỗ trợ. Dùng màu đặc.",

  windowSection: "Cửa sổ",
  rememberSize: "Nhớ kích thước cửa sổ",
  rememberSizeHint: "Mở lại đúng kích thước cũ",
  startMaximized: "Luôn mở phóng to",
  startMaximizedHint: "Mở là phủ kín màn hình",

  about: "Giới thiệu",
  version: "Phiên bản",
  author: "Tác giả",
  aiSupport: "Hỗ trợ AI",
  github: "GitHub",
  openSettingsFolder: "Mở thư mục cài đặt",
  reset: "Đặt lại cài đặt",
  resetDone: "Đã đặt lại cài đặt",
};

const dict: Record<Lang, Record<Key, string>> = { en: en as unknown as Record<Key, string>, vi };

export function resolveLang(pref: string): Lang {
  if (pref === "en" || pref === "vi") return pref;
  return navigator.language?.toLowerCase().startsWith("vi") ? "vi" : "en";
}

export function translator(lang: Lang) {
  return (key: Key) => dict[lang][key] ?? dict.en[key] ?? key;
}

export function formatDuration(secs: number): string {
  const s = Math.max(0, Math.floor(secs));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(sec).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

/** "Control+Shift+KeyR" -> ["Ctrl", "Shift", "R"] */
export function shortcutParts(accel: string): string[] {
  return accel.split("+").map((p) => {
    if (p === "Control" || p === "CommandOrControl") return "Ctrl";
    if (p === "Super") return "Win";
    if (p.startsWith("Key")) return p.slice(3);
    if (p.startsWith("Digit")) return p.slice(5);
    return p;
  });
}
