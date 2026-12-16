const T = {
  title: ["Convert images", "Chuyển đổi ảnh"], add: ["Add files", "Thêm tệp"], clear: ["Clear", "Xoá hết"],
  settings: ["Settings", "Cài đặt"], go: ["Convert", "Chuyển đổi"], cancel: ["Cancel", "Huỷ"], all: ["All to…", "Tất cả sang…"],
  drop: ["Drop images here", "Thả ảnh vào đây"], or: ["or", "hoặc"],
  fxHint: ["The material behind the app window.", "Chất liệu nền phía sau cửa sổ."], defaultTag: ["Default", "Mặc định"],
  mica: ["Soft tint from your wallpaper. Light on resources.", "Màu dịu từ hình nền. Nhẹ máy."],
  alt: ["Deeper tint that sets the title bar apart.", "Màu đậm hơn, tách thanh tiêu đề."],
  acrylic: ["Frosted glass that blurs what's behind. Uses more resources.", "Kính mờ làm nhoè phía sau. Tốn tài nguyên hơn."],
  smoke: ["Dark translucent layer, in light or dark mode.", "Lớp tối trong mờ, cả chế độ sáng và tối."], wait: ["Converting…", "Đang chuyển…"], saved: ["Saved", "Đã lưu"],
  fail: ["Failed", "Lỗi"], bad: ["Unsupported file", "Tệp không hỗ trợ"], done: ["Done", "Hoàn tất"], remove: ["Remove", "Bỏ"],
  open: ["Open folder", "Mở thư mục"], admin: ["Running as administrator: drag and drop is blocked", "Đang chạy quyền admin: Windows chặn kéo thả"],
  general: ["Appearance", "Giao diện chung"], window: ["Window", "Cửa sổ"], output: ["Output", "Đầu ra"], about: ["About", "Giới thiệu"],
  lang: ["Language", "Ngôn ngữ"], system: ["System", "Hệ thống"], theme: ["Theme", "Chủ đề"], light: ["Light", "Sáng"], dark: ["Dark", "Tối"],
  color: ["Accent color", "Màu chủ đề"], auto: ["Auto", "Tự động"], size: ["Text size", "Cỡ chữ"], small: ["Small", "Nhỏ"],
  medium: ["Medium", "Vừa"], large: ["Large", "Lớn"], fx: ["Background", "Hiệu ứng nền"], remember: ["Remember size", "Nhớ kích thước"],
  max: ["Open maximized", "Mở phóng to"], quality: ["JPG / AVIF quality", "Chất lượng JPG / AVIF"], folder: ["Folder", "Thư mục"],
  same: ["Same as source", "Cạnh tệp gốc"], intro: ["A fast, open-source image converter.", "Công cụ chuyển đổi ảnh nhanh, mã nguồn mở."],
  author: ["Author", "Tác giả"], ai: ["AI support", "AI hỗ trợ"],
} as const;

export type Key = keyof typeof T;
export type Lang = "system" | "en" | "vi";
export const makeT = (lang: Lang) => {
  const vi = (lang === "system" ? navigator.language.slice(0, 2) : lang) === "vi";
  return (k: Key) => T[k][vi ? 1 : 0];
};
export type TFn = ReturnType<typeof makeT>;
