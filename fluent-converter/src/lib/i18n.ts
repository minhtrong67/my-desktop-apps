import { createSignal } from "solid-js";

type Dict = Record<string, string>;

const en: Dict = {
  "nav.overview": "Overview", "nav.all": "All converters", "nav.image": "Image", "nav.video": "Video", "nav.audio": "Audio",
  "nav.document": "Office documents", "nav.data": "Data (CSV, JSON…)",
  "nav.utilities": "Utilities", "nav.queue": "Queue", "nav.history": "History", "nav.presets": "Presets", "nav.settings": "Settings",
  "nav.about": "About", "nav.workspace": "Workspace", "nav.library": "Library", "nav.app": "Application",
  "common.add": "Add files", "common.addFolder": "Add folder", "common.convert": "Convert", "common.cancel": "Cancel",
  "common.remove": "Remove", "common.removeAll": "Remove all", "common.retry": "Retry", "common.save": "Save", "common.delete": "Delete",
  "common.open": "Open", "common.reveal": "Show in folder", "common.close": "Close", "common.search": "Search", "common.clear": "Clear",
  "common.browse": "Browse", "common.reset": "Reset", "common.copy": "Copy", "common.format": "Format", "common.none": "None",
  "common.yes": "Yes", "common.no": "No", "common.all": "All", "common.name": "Name", "common.size": "Size", "common.status": "Status",
  "conv.drop": "Drop files here or browse", "conv.dropHint": "Files are processed locally — nothing leaves your computer.",
  "conv.outputFormat": "Output format", "conv.options": "Options", "conv.outputFolder": "Output folder", "conv.sameFolder": "Same as source",
  "conv.custom": "Custom folder", "conv.start": "Start conversion", "conv.unsupported": "Not supported", "conv.files": "Files",
  "conv.empty": "No files yet", "conv.limits": "Format notes", "conv.needsFfmpeg": "FFmpeg is required for this converter.", "conv.needsOffice": "LibreOffice is required for this converter.", "conv.cannot": "Cannot convert to",
  "conv.queued": "Added to the queue", "conv.pickPreset": "Preset", "conv.savePreset": "Save as preset", "conv.noPreset": "No preset",
  "status.pending": "Pending", "status.validating": "Validating", "status.processing": "Processing", "status.completed": "Completed",
  "status.failed": "Failed", "status.cancelled": "Cancelled",
  "queue.title": "Conversion queue", "queue.empty": "The queue is empty", "queue.cancelAll": "Cancel all", "queue.retryFailed": "Retry failed",
  "queue.removeDone": "Remove finished", "queue.clear": "Clear queue", "queue.overall": "Overall progress",
  "hist.title": "Conversion history", "hist.empty": "No conversions yet", "hist.clear": "Clear history", "hist.newest": "Newest first", "hist.oldest": "Oldest first",
  "ov.welcome": "Welcome to Fluent Converter", "ov.sub": "Convert images, video, Office files, audio and data — offline, private and fast.",
  "ov.total": "Converted files", "ov.ok": "Successful", "ov.failed": "Failed", "ov.saved": "Space saved", "ov.recent": "Recent conversions",
  "ov.quick": "Quick actions", "ov.favorites": "Favorite presets", "ov.noFav": "Star a preset to pin it here.", "ov.top": "Most used",
  "preset.title": "Presets", "preset.new": "New preset", "preset.name": "Preset name", "preset.export": "Export", "preset.import": "Import",
  "preset.default": "Default", "preset.favorite": "Favorite", "preset.duplicate": "Duplicate", "preset.use": "Use",
  "set.appearance": "Appearance", "set.general": "General", "set.conversion": "Conversion", "set.storage": "Storage", "set.advanced": "Advanced",
  "set.language": "Language", "set.theme": "Theme", "set.accent": "Accent color", "set.autoAccent": "Use Windows accent color",
  "set.textSize": "Text size", "set.compact": "Compact mode", "set.animations": "Animations",
  "set.maximized": "Start maximized", "set.outDir": "Default output folder", "set.existing": "When the output file exists",
  "set.openFolder": "Open output folder when done", "set.concurrent": "Parallel conversions", "set.naming": "Output file name",
  "set.imageQ": "Default image quality", "set.videoCrf": "Default video quality (CRF)", "set.audioBr": "Default audio bitrate (kbps)",
  "set.level": "Default PNG compression level", "set.retention": "Keep history for", "set.ffmpeg": "FFmpeg location", "set.office": "LibreOffice location",
  "set.reset": "Reset all settings", "set.light": "Light", "set.dark": "Dark", "set.system": "System", "set.small": "Small", "set.medium": "Medium", "set.large": "Large",
  "set.rename": "Keep both (rename)", "set.overwrite": "Replace", "set.skip": "Skip", "set.forever": "Forever", "set.days": "days",
  "util.title": "Utilities", "util.dev": "Developer", "util.text": "Text", "util.files": "Files",
  "about.title": "About", "about.desc": "A fast, offline file converter for images, video, Office documents, audio and data — with a native Windows 11 look. Everything runs on your PC.", "about.author": "Author", "about.ai": "AI support", "about.license": "Open source · MIT license", "about.stack": "Built with", "about.paths": "Data locations",
  
  "set.components": "Components", "cmp.install": "Install", "cmp.remove": "Remove", "cmp.rescan": "Re-scan", "cmp.openPage": "Open download page",
  "cmp.installed": "Installed", "cmp.notInstalled": "Not installed", "cmp.ready": "Ready", "cmp.notReady": "Needs install", "cmp.in": "Input", "cmp.out": "Output",
  "cmp.without": "Without it", "cmp.with": "With it", "cmp.whatWorks": "What you can convert",
  "cmp.intro": "Images and data files work out of the box. Add FFmpeg for video & audio and LibreOffice for Office files — optional, free, and only downloaded when you click Install.",
  "cmp.builtin": "Built in", "cmp.builtinSub": "Always available, no download", "cmp.utilities": "Plus all Utilities (JSON, Base64, hashes, file metadata…).",
  "cmp.tierFf": "With FFmpeg", "cmp.tierFfSub": "Adds video and audio", "cmp.tierLo": "With LibreOffice", "cmp.tierLoSub": "Adds Word, Excel, PowerPoint",
  "cmp.summary": "Without them: Image, Data and Utilities only. With both: every converter is unlocked.",
  "cmp.allReady": "Everything is installed — every converter is available.",
  "cmp.ffSize": "≈ 100 MB download", "cmp.loSize": "≈ 350 MB install",
  "cmp.ffWhat": "Video & audio engine", "cmp.loWhat": "Word, Excel & PowerPoint engine",
  "cmp.ffWithout": "Video & Audio converters stay off.", "cmp.ffWith": "All video & audio formats, GIF, trim, extract audio.",
  "cmp.loWithout": "Office converter stays off.", "cmp.loWith": "Word, Excel & PowerPoint to PDF and each other.",
  "cmp.ffNote": "SHA-256 verified · GPL",
  "cmp.loNote": "Installed with winget · MPL",
  "cmp.winOnly": "One-click install works on Windows only.",
  "cmp.src.managed": "installed by Fluent Converter", "cmp.src.custom": "path from Settings", "cmp.src.bundled": "bundled with the app", "cmp.src.system": "found on this PC",
  "cmp.bannerTitle": "Unlock more converters", "cmp.bannerText": "Images and data work now. Add FFmpeg (video & audio) or LibreOffice (Word, Excel, PowerPoint) — optional and free.",
  "cmp.manage": "See what each one adds", "cmp.later": "Not now",
};

const vi: Dict = {
  "nav.overview": "Tổng quan", "nav.all": "Tất cả bộ chuyển đổi", "nav.image": "Hình ảnh", "nav.video": "Video", "nav.audio": "Âm thanh",
  "nav.document": "Tài liệu Office", "nav.data": "Dữ liệu (CSV, JSON…)",
  "nav.utilities": "Tiện ích", "nav.queue": "Hàng đợi", "nav.history": "Lịch sử", "nav.presets": "Cấu hình mẫu", "nav.settings": "Cài đặt",
  "nav.about": "Giới thiệu", "nav.workspace": "Không gian làm việc", "nav.library": "Thư viện", "nav.app": "Ứng dụng",
  "common.add": "Thêm tệp", "common.addFolder": "Thêm thư mục", "common.convert": "Chuyển đổi", "common.cancel": "Hủy",
  "common.remove": "Xóa", "common.removeAll": "Xóa tất cả", "common.retry": "Thử lại", "common.save": "Lưu", "common.delete": "Xóa",
  "common.open": "Mở", "common.reveal": "Hiện trong thư mục", "common.close": "Đóng", "common.search": "Tìm kiếm", "common.clear": "Xóa sạch",
  "common.browse": "Chọn", "common.reset": "Đặt lại", "common.copy": "Sao chép", "common.format": "Định dạng", "common.none": "Không",
  "common.yes": "Có", "common.no": "Không", "common.all": "Tất cả", "common.name": "Tên", "common.size": "Kích thước", "common.status": "Trạng thái",
  "conv.drop": "Thả tệp vào đây hoặc chọn tệp", "conv.dropHint": "Tệp được xử lý ngay trên máy — không gửi đi đâu cả.",
  "conv.outputFormat": "Định dạng đầu ra", "conv.options": "Tùy chọn", "conv.outputFolder": "Thư mục đầu ra", "conv.sameFolder": "Cùng thư mục với tệp gốc",
  "conv.custom": "Thư mục tùy chọn", "conv.start": "Bắt đầu chuyển đổi", "conv.unsupported": "Không hỗ trợ", "conv.files": "Tệp",
  "conv.empty": "Chưa có tệp nào", "conv.limits": "Lưu ý về định dạng", "conv.needsFfmpeg": "Bộ chuyển đổi này cần FFmpeg.", "conv.needsOffice": "Bộ chuyển đổi này cần LibreOffice.", "conv.cannot": "Không thể chuyển sang",
  "conv.queued": "Đã thêm vào hàng đợi", "conv.pickPreset": "Cấu hình mẫu", "conv.savePreset": "Lưu thành cấu hình mẫu", "conv.noPreset": "Không dùng mẫu",
  "status.pending": "Đang chờ", "status.validating": "Đang kiểm tra", "status.processing": "Đang xử lý", "status.completed": "Hoàn tất",
  "status.failed": "Thất bại", "status.cancelled": "Đã hủy",
  "queue.title": "Hàng đợi chuyển đổi", "queue.empty": "Hàng đợi đang trống", "queue.cancelAll": "Hủy tất cả", "queue.retryFailed": "Thử lại tác vụ lỗi",
  "queue.removeDone": "Xóa tác vụ đã xong", "queue.clear": "Xóa hàng đợi", "queue.overall": "Tiến độ chung",
  "hist.title": "Lịch sử chuyển đổi", "hist.empty": "Chưa có lượt chuyển đổi nào", "hist.clear": "Xóa lịch sử", "hist.newest": "Mới nhất trước", "hist.oldest": "Cũ nhất trước",
  "ov.welcome": "Chào mừng đến với Fluent Converter", "ov.sub": "Chuyển đổi ảnh, video, tệp Office, âm thanh và dữ liệu — ngoại tuyến, riêng tư và nhanh.",
  "ov.total": "Tệp đã chuyển đổi", "ov.ok": "Thành công", "ov.failed": "Thất bại", "ov.saved": "Dung lượng tiết kiệm", "ov.recent": "Chuyển đổi gần đây",
  "ov.quick": "Thao tác nhanh", "ov.favorites": "Mẫu yêu thích", "ov.noFav": "Gắn sao cho một mẫu để ghim tại đây.", "ov.top": "Dùng nhiều nhất",
  "preset.title": "Cấu hình mẫu", "preset.new": "Tạo mẫu mới", "preset.name": "Tên mẫu", "preset.export": "Xuất", "preset.import": "Nhập",
  "preset.default": "Mặc định", "preset.favorite": "Yêu thích", "preset.duplicate": "Nhân bản", "preset.use": "Dùng",
  "set.appearance": "Giao diện", "set.general": "Chung", "set.conversion": "Chuyển đổi", "set.storage": "Lưu trữ", "set.advanced": "Nâng cao",
  "set.language": "Ngôn ngữ", "set.theme": "Chủ đề", "set.accent": "Màu nhấn", "set.autoAccent": "Dùng màu nhấn của Windows",
  "set.textSize": "Cỡ chữ", "set.compact": "Chế độ gọn", "set.animations": "Hiệu ứng chuyển động",
  "set.maximized": "Mở ở chế độ phóng to", "set.outDir": "Thư mục đầu ra mặc định", "set.existing": "Khi tệp đầu ra đã tồn tại",
  "set.openFolder": "Mở thư mục đầu ra khi xong", "set.concurrent": "Số tác vụ chạy song song", "set.naming": "Tên tệp đầu ra",
  "set.imageQ": "Chất lượng ảnh mặc định", "set.videoCrf": "Chất lượng video mặc định (CRF)", "set.audioBr": "Bitrate âm thanh mặc định (kbps)",
  "set.level": "Mức nén PNG mặc định", "set.retention": "Giữ lịch sử trong", "set.ffmpeg": "Vị trí FFmpeg", "set.office": "Vị trí LibreOffice",
  "set.reset": "Đặt lại toàn bộ cài đặt", "set.light": "Sáng", "set.dark": "Tối", "set.system": "Theo hệ thống", "set.small": "Nhỏ", "set.medium": "Vừa", "set.large": "Lớn",
  "set.rename": "Giữ cả hai (đổi tên)", "set.overwrite": "Ghi đè", "set.skip": "Bỏ qua", "set.forever": "Mãi mãi", "set.days": "ngày",
  "util.title": "Tiện ích", "util.dev": "Lập trình", "util.text": "Văn bản", "util.files": "Tệp",
  "about.title": "Giới thiệu", "about.desc": "Bộ chuyển đổi tệp nhanh, ngoại tuyến cho ảnh, video, tài liệu Office, âm thanh và dữ liệu — giao diện chuẩn Windows 11. Mọi thứ chạy ngay trên máy của bạn.", "about.author": "Tác giả", "about.ai": "Hỗ trợ bởi AI", "about.license": "Mã nguồn mở · Giấy phép MIT", "about.stack": "Xây dựng với", "about.paths": "Vị trí dữ liệu",

  "set.components": "Thành phần", "cmp.install": "Cài đặt", "cmp.remove": "Gỡ", "cmp.rescan": "Quét lại", "cmp.openPage": "Mở trang tải về",
  "cmp.installed": "Đã cài", "cmp.notInstalled": "Chưa cài", "cmp.ready": "Sẵn sàng", "cmp.notReady": "Cần cài", "cmp.in": "Đầu vào", "cmp.out": "Đầu ra",
  "cmp.without": "Nếu không cài", "cmp.with": "Nếu cài", "cmp.whatWorks": "Bạn có thể chuyển đổi những gì",
  "cmp.intro": "Ảnh và tệp dữ liệu dùng được ngay. Thêm FFmpeg cho video & âm thanh và LibreOffice cho tệp Office — tùy chọn, miễn phí, chỉ tải khi bạn bấm Cài đặt.",
  "cmp.builtin": "Tích hợp sẵn", "cmp.builtinSub": "Luôn dùng được, không cần tải", "cmp.utilities": "Cùng toàn bộ Tiện ích (JSON, Base64, mã băm, thông tin tệp…).",
  "cmp.tierFf": "Khi có FFmpeg", "cmp.tierFfSub": "Thêm video và âm thanh", "cmp.tierLo": "Khi có LibreOffice", "cmp.tierLoSub": "Thêm Word, Excel, PowerPoint",
  "cmp.summary": "Không cài: chỉ có Hình ảnh, Dữ liệu và Tiện ích. Cài cả hai: mở khóa mọi bộ chuyển đổi.",
  "cmp.allReady": "Đã cài đầy đủ — mọi bộ chuyển đổi đều dùng được.",
  "cmp.ffSize": "tải ≈ 100 MB", "cmp.loSize": "cài ≈ 350 MB",
  "cmp.ffWhat": "Bộ máy video & âm thanh", "cmp.loWhat": "Bộ máy Word, Excel & PowerPoint",
  "cmp.ffWithout": "Bộ chuyển đổi Video & Âm thanh bị tắt.", "cmp.ffWith": "Mọi định dạng video & âm thanh, GIF, cắt, tách âm thanh.",
  "cmp.loWithout": "Bộ chuyển đổi Office bị tắt.", "cmp.loWith": "Word, Excel & PowerPoint sang PDF và qua lại.",
  "cmp.ffNote": "Xác minh SHA-256 · GPL",
  "cmp.loNote": "Cài bằng winget · MPL",
  "cmp.winOnly": "Cài một chạm chỉ hoạt động trên Windows.",
  "cmp.src.managed": "do Fluent Converter cài", "cmp.src.custom": "đường dẫn trong Cài đặt", "cmp.src.bundled": "đi kèm ứng dụng", "cmp.src.system": "tìm thấy trên máy này",
  "cmp.bannerTitle": "Mở khóa thêm bộ chuyển đổi", "cmp.bannerText": "Ảnh và dữ liệu dùng được ngay. Thêm FFmpeg (video & âm thanh) hoặc LibreOffice (Word, Excel, PowerPoint) — tùy chọn, miễn phí.",
  "cmp.manage": "Xem mỗi thành phần thêm gì", "cmp.later": "Để sau",
};

const [lang, setLangSignal] = createSignal<"en" | "vi">("en");

export function resolveLang(pref: string): "en" | "vi" {
  if (pref === "vi" || pref === "en") return pref;
  return navigator.language.toLowerCase().startsWith("vi") ? "vi" : "en";
}
export function setLanguage(pref: string) {
  setLangSignal(resolveLang(pref));
  document.documentElement.lang = lang();
}
export const language = lang;
export function t(key: string): string {
  return (lang() === "vi" ? vi[key] : en[key]) ?? en[key] ?? key;
}
