import { createMemo } from "solid-js";
import { settings } from "./app";

// Keys are the English strings; only Vietnamese needs a table.
const vi: Record<string, string> = {
  "Home": "Trang chủ", "Capture History": "Lịch sử chụp", "Editor": "Trình chỉnh sửa", "Recordings": "Bản ghi", "Settings": "Cài đặt",
  "Capture anything. Instantly.": "Chụp mọi thứ. Tức thì.", "Quick capture": "Chụp nhanh",
  "Screenshot": "Chụp màn hình", "Text extractor": "Trích xuất văn bản", "Color picker": "Chọn màu", "Screen recording": "Quay màn hình",
  "Capture an area, a window or the screen": "Chụp vùng chọn, cửa sổ hoặc toàn màn hình", "Copy text from anywhere on screen": "Sao chép văn bản từ bất kỳ đâu trên màn hình",
  "Pick any pixel as HEX or RGB": "Lấy màu của bất kỳ điểm ảnh nào (HEX/RGB)", "Not available in this build yet": "Chưa có trong bản này",
  "Capture mode": "Chế độ chụp", "Rectangle": "Hình chữ nhật", "Window": "Cửa sổ", "Full screen": "Toàn màn hình", "Freeform": "Tự do",
  "Delay": "Hẹn giờ", "No delay": "Không", "seconds": "giây", "Shortcuts": "Phím tắt", "Open editor": "Mở trình chỉnh sửa", "Open image…": "Mở ảnh…",
  "Edit an image": "Chỉnh sửa ảnh", "Open an image to crop, annotate, blur or resize it.": "Mở ảnh để cắt, chú thích, làm mờ hoặc đổi kích thước.",
  "Search captures": "Tìm kiếm", "All": "Tất cả", "Images": "Ảnh", "Videos": "Video", "Newest": "Mới nhất", "Oldest": "Cũ nhất",
  "Open in editor": "Mở trong trình chỉnh sửa", "Show in folder": "Mở thư mục chứa", "Copy": "Sao chép", "Delete": "Xóa", "Save as…": "Lưu thành…",
  "Nothing here yet": "Chưa có gì", "Screenshots you save appear here.": "Ảnh chụp đã lưu sẽ hiển thị ở đây.",
  "Move to the Recycle Bin?": "Chuyển vào Thùng rác?", "The file will be moved to the Recycle Bin.": "Tệp sẽ được chuyển vào Thùng rác.", "Cancel": "Hủy",
  "Recording folder": "Thư mục ghi hình", "Open folder": "Mở thư mục",
  "Screen recording is planned for the next release. This build focuses on a fast, reliable screenshot experience.": "Quay màn hình sẽ có ở bản tiếp theo. Bản này tập trung vào trải nghiệm chụp ảnh nhanh và ổn định.",
  "General": "Chung", "Theme": "Giao diện", "System": "Hệ thống", "Light": "Sáng", "Dark": "Tối", "Language": "Ngôn ngữ",
  "Start with Windows": "Khởi động cùng Windows", "Show tray icon": "Hiện biểu tượng khay", "Close to tray": "Đóng xuống khay hệ thống",
  "Pause all shortcuts": "Tạm dừng mọi phím tắt", "Restore defaults": "Khôi phục mặc định", "Enabled": "Bật",
  "Quick Markup": "Chú thích nhanh", "Automatically copy": "Tự động sao chép", "Automatically save": "Tự động lưu", "Save folder": "Thư mục lưu",
  "Image format": "Định dạng ảnh", "JPEG quality": "Chất lượng JPEG", "Notifications": "Thông báo", "Magnetic border snapping": "Hít viền vào cửa sổ",
  "Default capture mode": "Chế độ chụp mặc định", "Capture delay": "Thời gian chờ chụp", "Change…": "Đổi…", "Screenshot options": "Tùy chọn chụp",
  "Text recognition (OCR)": "Nhận dạng văn bản (OCR)", "Recognition language": "Ngôn ngữ nhận dạng", "Automatic (user languages)": "Tự động (ngôn ngữ người dùng)",
  "Copy text automatically": "Tự động sao chép văn bản", "Keep line breaks": "Giữ xuống dòng", "Detect emails and phone numbers": "Phát hiện email và số điện thoại",
  "Privacy": "Quyền riêng tư", "Everything is processed locally. There is no telemetry, no cloud upload, no account and no update check.": "Mọi thứ được xử lý cục bộ. Không có telemetry, không tải lên đám mây, không cần tài khoản và không tự kiểm tra cập nhật.",
  "Temporary files": "Tệp tạm", "Thumbnail cache": "Bộ nhớ đệm ảnh thu nhỏ", "Clear cache": "Xóa bộ nhớ đệm", "Clear capture history": "Xóa lịch sử chụp",
  "Moves captures created by this app to the Recycle Bin.": "Chuyển các ảnh chụp do ứng dụng tạo vào Thùng rác.",
  "About": "Giới thiệu", "Version": "Phiên bản", "License": "Giấy phép", "Credits": "Ghi công", "Source code": "Mã nguồn",
  "Quit": "Thoát", "Saved": "Đã lưu", "Copied": "Đã sao chép", "Copy all": "Sao chép tất cả", "Copy without line breaks": "Sao chép không xuống dòng",
  "Copy selected": "Sao chép phần chọn", "Close": "Đóng", "Save": "Lưu", "Pin": "Ghim", "Extract text": "Trích xuất văn bản", "Record": "Quay",
  "Undo": "Hoàn tác", "Redo": "Làm lại", "Discard": "Bỏ", "Select": "Chọn", "Pen": "Bút", "Highlighter": "Bút dạ", "Eraser": "Tẩy", "Oval": "Elip", "Line": "Đường thẳng",
  "Arrow": "Mũi tên", "Text": "Văn bản", "Blur": "Làm mờ", "Pixelate": "Pixel hóa", "Redact": "Che đen", "Crop": "Cắt", "Rotate": "Xoay", "Flip": "Lật",
  "Zoom in": "Phóng to", "Zoom out": "Thu nhỏ", "Fit": "Vừa khung", "Clear annotations": "Xóa chú thích", "Size": "Kích thước", "Thickness": "Độ dày", "Opacity": "Độ mờ",
  "Reselect": "Chọn lại", "Click to copy · Ctrl+click RGB · Shift+click keeps picking": "Nhấn để chép HEX · Ctrl+nhấn chép RGB · Shift+nhấn để chọn tiếp",
  "Recognizing text…": "Đang nhận dạng văn bản…", "No text found": "Không tìm thấy văn bản", "QR code": "Mã QR", "Sensitive information": "Thông tin nhạy cảm",
  "Redact sensitive information": "Che thông tin nhạy cảm", "Nothing sensitive found": "Không thấy thông tin nhạy cảm", "Open": "Mở", "Resize": "Đổi kích thước", "Width": "Rộng", "Height": "Cao",
  "Apply": "Áp dụng", "Copy image": "Sao chép ảnh", "Pin to screen": "Ghim lên màn hình", "Close pin": "Đóng ghim", "Windows 11 22H2 or later required for Mica": "Cần Windows 11 22H2 trở lên để dùng Mica",
  "Shortcut conflict": "Xung đột phím tắt", "Shortcuts are paused": "Phím tắt đang tạm dừng", "Key": "Phím", "Screenshot (Win+Shift+S)": "Chụp màn hình",
  "Screenshot (PrtScn)": "Chụp màn hình (PrtScn)", "Screen recording ": "Quay màn hình", "Active window (Alt+PrtScn)": "Cửa sổ đang hoạt động (Alt+PrtScn)",
  "Instant capture": "Chụp tức thì", "Releasing the mouse copies or saves right away, without the toolbar or markup.": "Thả chuột là sao chép/lưu ngay, không hiện thanh công cụ hay chú thích.", "Record the screen to MP4": "Quay màn hình ra MP4",
  "Author": "Tác giả", "AI support": "Hỗ trợ AI", "Free and open source": "Miễn phí và mã nguồn mở",
  "A fast, private screenshot tool for Windows 11. Everything runs on your PC: no accounts, no telemetry, no cloud.": "Công cụ chụp màn hình nhanh, riêng tư cho Windows 11. Mọi thứ chạy trên máy bạn: không tài khoản, không telemetry, không đám mây.",
  "More": "Thêm", "Windows notification after capture": "Thông báo Windows sau khi chụp", "Show a Windows notification when a capture is copied or saved.": "Hiện thông báo Windows khi ảnh chụp được sao chép hoặc lưu.",
  "Save resources in the tray": "Tiết kiệm tài nguyên khi thu xuống khay", "Trims memory and uses efficiency mode while only the tray icon is active. The first capture after a long idle can take a moment longer.": "Giảm bộ nhớ và dùng chế độ tiết kiệm khi chỉ còn biểu tượng khay. Lần chụp đầu sau thời gian dài không dùng có thể chậm hơn một chút.",
  "Open image": "Mở ảnh", "Save as": "Lưu thành", "Image size": "Kích thước ảnh", "No image loaded": "Chưa có ảnh", "Pick a color": "Chọn màu",
};

export const lang = createMemo<"en" | "vi">(() => {
  const l = settings().language;
  if (l === "vi" || l === "en") return l;
  return navigator.language.toLowerCase().startsWith("vi") ? "vi" : "en";
});

/** Reactive translation: call inside JSX or memos. */
export const t = (key: string): string => (lang() === "vi" ? vi[key] ?? key : key);
