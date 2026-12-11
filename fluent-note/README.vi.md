<div align="center">

<img src="src-tauri/icons/icon.png" width="120" alt="Logo Fluent Note">

# Fluent Note

**Ứng dụng ghi chú nhanh, nhiều thẻ cho Windows, thiết kế theo Microsoft Fluent.**

[![Windows](https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4?logo=windows&logoColor=white)](#cài-đặt)
[![Mã nguồn mở](https://img.shields.io/badge/m%C3%A3%20ngu%E1%BB%93n%20m%E1%BB%9F-100%25-2EA44F?logo=opensourceinitiative&logoColor=white)](LICENSE)
[![Giấy phép: MIT](https://img.shields.io/badge/gi%E1%BA%A5y%20ph%C3%A9p-MIT-blue)](LICENSE)
[![Made with Tauri](https://img.shields.io/badge/Tauri-2-24C8DB?logo=tauri&logoColor=white)](https://tauri.app)

[English](README.md) · Tiếng Việt

<img src="screenshots/editor-light.png" width="860" alt="Fluent Note với chất liệu Mica">

</div>

## Điểm nổi bật

|  |  |
| --- | --- |
| 🪟 **Giao diện chuẩn Windows** | Điều khiển Fluent 2, font hệ thống, nền Mica, Mica Alt, Acrylic và Smoke. |
| ✍️ **Dành cho việc viết** | Nhiều thẻ, tìm & thay thế (regex), số dòng, xuống dòng tự động, chế độ tập trung, thu phóng. |
| 📂 **Mở nhiều loại tệp** | Hơn 60 định dạng văn bản: `.txt` `.md` `.json` `.csv` `.log` `.yaml` `.xml` `.py` `.js` `.html`... |
| 🛟 **An toàn** | Tự lưu, khôi phục nội dung chưa lưu sau khi khởi động lại, phát hiện tệp bị sửa bên ngoài. |
| 🎨 **Tuỳ chỉnh** | Tiếng Anh và Tiếng Việt, sáng / tối / theo hệ thống, 17 màu nhấn hoặc tự theo màu Windows. |
| ⚡ **Nhẹ và nhanh** | Lõi Rust gọn, chỉ dùng font hệ thống. |

## Ảnh chụp

| Sáng (Mica) | Tối (Acrylic) |
| :---: | :---: |
| <img src="screenshots/editor-light.png" alt="Giao diện sáng"> | <img src="screenshots/editor-dark.png" alt="Giao diện tối"> |
| **Giao diện** | **Hiệu ứng nền** |
| <img src="screenshots/settings-appearance.png" alt="Cài đặt giao diện"> | <img src="screenshots/settings-effects.png" alt="Chọn hiệu ứng nền"> |

<sub>Ảnh được dựng trong trình duyệt trên một hình nền mẫu để minh hoạ chất liệu; trên Windows, Mica, Acrylic và Smoke do hệ thống vẽ.</sub>

## Hiệu ứng nền

| Hiệu ứng | Diện mạo | Ghi chú |
| --- | --- | --- |
| **Mica** (mặc định) | Màu nhẹ lấy từ hình nền. | Tiết kiệm tài nguyên. Windows 11. |
| **Mica Alt** | Màu đậm hơn, tách rõ thanh tiêu đề. | Windows 11 22H2 trở lên. |
| **Acrylic** | Kính mờ, làm nhòe nội dung phía sau. | Tốn tài nguyên hơn. |
| **Smoke** | Lớp phủ đen trong mờ, cho cả giao diện sáng và tối. | Luôn dùng bảng màu tối. |

Nếu hệ thống không hỗ trợ, cửa sổ dùng nền đặc.

## Tính năng

| | |
| --- | --- |
| **Thẻ** | Thẻ ở trên hoặc bên cạnh, kéo để sắp xếp, ghim thẻ, menu chuột phải. |
| **Soạn thảo** | Tìm & thay thế với regex, đến dòng, nhân bản / xoá dòng, chèn giờ & ngày, kiểm tra chính tả. |
| **Tệp** | Tự nhận diện mã hoá (UTF-8, UTF-16, bảng mã Windows), CRLF / LF, kéo thả, tệp gần đây. Tệp nhị phân và tệp trên 200 MB bị từ chối kèm thông báo rõ ràng. |
| **Phiên làm việc** | Các thẻ đang mở và bản nháp chưa lưu được khôi phục khi mở lại. |
| **Cửa sổ** | Nhớ kích thước và vị trí, hoặc luôn mở phóng to. Thanh tiêu đề tích hợp. |
| **Cài đặt** | Ngôn ngữ, giao diện, màu nhấn (tự động theo mặc định), cỡ chữ, hiệu ứng nền. Có tìm kiếm, xuất và nhập. `Ctrl+,` |
| **Bảng lệnh** | Mọi lệnh ở một nơi: `Ctrl+Shift+P`. |

## Phím tắt

| Thao tác | Phím | Thao tác | Phím |
| --- | --- | --- | --- |
| Thẻ mới | `Ctrl+N` | Tìm / Thay thế | `Ctrl+F` / `Ctrl+H` |
| Mở | `Ctrl+O` | Tìm tiếp / lùi | `F3` / `Shift+F3` |
| Lưu / Lưu thành | `Ctrl+S` / `Ctrl+Shift+S` | Đến dòng | `Ctrl+G` |
| Đóng thẻ | `Ctrl+W` | Nhân bản / xoá dòng | `Ctrl+Shift+D` / `Ctrl+Shift+K` |
| Thẻ kế / trước | `Ctrl+Tab` / `Ctrl+Shift+Tab` | Xuống dòng tự động | `Alt+Z` |
| Bảng lệnh | `Ctrl+Shift+P` | Phóng to / thu nhỏ / đặt lại | `Ctrl++` / `Ctrl+-` / `Ctrl+0` |
| Cài đặt | `Ctrl+,` | Chế độ tập trung / Toàn màn hình | `Ctrl+Shift+Enter` / `F11` |

## Cài đặt

1. [Build bộ cài](#build) hoặc lấy từ trang releases.
2. Chạy **Fluent Note_x.y.z_x64-setup.exe**.

Cần Windows 10 hoặc 11 (64-bit) và WebView2 (Windows 11 đã có sẵn).
Để đưa lên Microsoft Store, xem [docs/MSIX.md](docs/MSIX.md).

## Build

Yêu cầu: [Node.js 20+](https://nodejs.org), [pnpm](https://pnpm.io), [Rust](https://rustup.rs) và [điều kiện cần của Tauri trên Windows](https://tauri.app/start/prerequisites/).

```bash
pnpm install        # cài thư viện
pnpm dev            # chạy app desktop với hot reload
pnpm build          # tạo bộ cài trong target/release/bundle
```

Lệnh khác: `pnpm web:dev` (chỉ giao diện, trong trình duyệt) và `pnpm icons` (tạo lại icon, asset MSIX và liên kết tệp; cần Python + Pillow).

## Công nghệ

<p>
  <a href="https://tauri.app"><img src="https://skillicons.dev/icons?i=tauri" height="48" alt="Tauri"></a>
  <a href="https://www.rust-lang.org"><img src="https://skillicons.dev/icons?i=rust" height="48" alt="Rust"></a>
  <a href="https://react.dev"><img src="https://skillicons.dev/icons?i=react" height="48" alt="React"></a>
  <a href="https://www.typescriptlang.org"><img src="https://skillicons.dev/icons?i=ts" height="48" alt="TypeScript"></a>
  <a href="https://vite.dev"><img src="https://skillicons.dev/icons?i=vite" height="48" alt="Vite"></a>
  <a href="https://tailwindcss.com"><img src="https://skillicons.dev/icons?i=tailwind" height="48" alt="Tailwind CSS"></a>
  <a href="https://pnpm.io"><img src="https://skillicons.dev/icons?i=pnpm" height="48" alt="pnpm"></a>
  <a href="https://www.python.org"><img src="https://skillicons.dev/icons?i=python" height="48" alt="Python"></a>
</p>

Ngoài ra: [Zustand](https://zustand-demo.pmnd.rs) quản lý trạng thái và [Fluent System Icons](https://github.com/microsoft/fluentui-system-icons).

## Cấu trúc dự án

```text
fluent-note
├─ app/                Giao diện React
│  └─ src/
│     ├─ components/   Trình soạn thảo, thẻ, cài đặt, hộp thoại, thành phần UI
│     ├─ lib/          Theme, hiệu ứng nền, lệnh, i18n, phiên làm việc
│     └─ store/        Trạng thái cài đặt, tài liệu và giao diện
├─ src-tauri/          Lõi Rust: tệp, mã hoá, hiệu ứng nền, phiên làm việc
│  └─ icons/           Icon ứng dụng, loại tệp, bộ cài và MSIX
├─ tools/              Công cụ tạo icon và liên kết tệp
├─ docs/               Hướng dẫn MSIX / Microsoft Store
└─ screenshots/
```

## Lưu ý

- **Dữ liệu lưu ở đâu** – cài đặt do web view giữ; kích thước cửa sổ, thẻ đang mở và bản nháp lưu thành tệp trong thư mục dữ liệu của app.
- **Acrylic có thể nặng** trên một số máy khi kéo cửa sổ. Hãy dùng Mica nếu bạn thấy giật.

## Mã nguồn mở

Fluent Note miễn phí và **mã nguồn mở 100%** theo giấy phép MIT. Hoan nghênh issue và pull request.

## Tác giả

Tạo bởi [**minhtrong67**](https://github.com/minhtrong67) với sự hỗ trợ của AI **Claude Sonnet 5.5**.
Mã nguồn: [minhtrong67/my-tauri-apps](https://github.com/minhtrong67/my-tauri-apps).

## Giấy phép

[MIT](LICENSE) © 2026 minhtrong67
