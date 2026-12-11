<div align="center">

<img src="src-tauri/icons/icon.png" width="120" alt="Biểu tượng Site Launcher" />

# Site Launcher

**Mở profile trình duyệt chỉ với một cú click, kèm các trang web bạn chọn.**

[English](README.md) · Tiếng Việt

<br />

![Open Source](https://img.shields.io/badge/Open%20Source-100%25-3fb950?style=for-the-badge&logo=opensourceinitiative&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-0078d4?style=for-the-badge)
![Platform](https://img.shields.io/badge/Windows-10%20%7C%2011-0078d4?style=for-the-badge&logo=windows&logoColor=white)

![Tauri](https://img.shields.io/badge/Tauri-2-24C8DB?style=flat-square&logo=tauri&logoColor=white)
![Rust](https://img.shields.io/badge/Rust-stable-000000?style=flat-square&logo=rust&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?style=flat-square&logo=vite&logoColor=white)
![pnpm](https://img.shields.io/badge/pnpm-package%20manager-F69220?style=flat-square&logo=pnpm&logoColor=white)

</div>

## Giới thiệu

Nếu bạn dùng nhiều profile trình duyệt (công việc, cá nhân, giải trí...), việc mở từng profile rồi tải lại cùng các trang web rất lặp đi lặp lại. **Site Launcher** đọc danh sách profile của các trình duyệt đã cài, rồi mở một hoặc nhiều profile cùng lúc, với các trang web bạn chọn đã nằm sẵn trong tab. App cũng đóng được profile và cho biết profile nào đang chạy.

Hỗ trợ **Google Chrome · Microsoft Edge · Brave · Vivaldi · Cốc Cốc · Mozilla Firefox**.

## Ảnh chụp màn hình

<!-- Thêm ảnh vào thư mục screenshots (image01.png, image02.png, ...) rồi hiển thị ở đây:
<img src="screenshots/image01.png" alt="Cửa sổ chính" />
-->

## Tính năng

| | |
| --- | --- |
| **Fluent Design** | Giao diện Windows 11 với thanh tiêu đề tích hợp, sáng, tối hoặc theo hệ thống |
| **Hiệu ứng nền** | Mica (mặc định), Mica Alt, Acrylic và Smoke, chọn trực quan |
| **Màu chủ đề** | Đủ màu nhấn của Windows, hoặc *Tự động* theo màu Windows (mặc định) |
| **Cỡ chữ** | Nhỏ, Vừa hoặc Lớn, dùng font hệ thống |
| **Ngôn ngữ** | Tiếng Việt, English hoặc theo hệ thống |
| **Nhiều trình duyệt** | Chỉ hiện trình duyệt đã cài, mỗi trình duyệt có danh sách profile riêng |
| **Trang web sẽ mở** | Tối đa 5 trang mỗi lần, mỗi trang một tab, chọn từ danh sách đã lưu hoặc nhập mới |
| **Trang riêng cho profile** | Dùng danh sách chung hoặc danh sách riêng cho từng profile |
| **Mở và đóng** | Một profile, nhiều profile đã chọn hoặc tất cả. Khi đóng, trình duyệt nhận yêu cầu đóng bình thường nên vẫn khôi phục được tab |
| **Trạng thái trực tiếp** | Chấm xanh và nhãn *Đang mở* cho biết profile nào đang chạy |
| **Cửa sổ** | Ghi nhớ kích thước lần trước, hoặc luôn mở phóng to |
| **Phím tắt** | `Ctrl+F` tìm kiếm · `Ctrl+A` chọn tất cả · `Esc` bỏ chọn hoặc đóng |

## Cài đặt

**Yêu cầu:** Windows 10 hoặc 11, ít nhất một trình duyệt được hỗ trợ và Microsoft Edge WebView2 Runtime (đã có sẵn trong Windows 11). Mica cần Windows 11; Mica Alt cần Windows 11 22H2 trở lên. Acrylic và Smoke chạy được trên Windows 10.

1. Build bộ cài (xem [Build](#build)) hoặc tải từ trang releases.
2. Chạy `Site Launcher_<phiên bản>_x64-setup.exe`. Bộ cài cài cho người dùng hiện tại, không cần quyền quản trị.
3. Mở **Site Launcher** từ menu Start.

> Trang cần đăng nhập sẽ mở ở trạng thái chưa đăng nhập, trừ khi profile đó đã đăng nhập sẵn.

## Phát triển

Yêu cầu: [Node.js](https://nodejs.org) 18+, [pnpm](https://pnpm.io), [Rust](https://rustup.rs) (stable) và [các yêu cầu của Tauri trên Windows](https://tauri.app/start/prerequisites/).

```bash
pnpm install   # cài thư viện
pnpm dev       # chạy app ở chế độ phát triển
```

Dự án nằm trong một Cargo workspace (`members = ["*/src-tauri"]`), nên mọi bản build Rust dùng chung một thư mục `target`.

## Build

```bash
pnpm build
```

Kết quả, tính từ thư mục gốc của workspace:

- `target/release/site-launcher.exe`: file chạy trực tiếp
- `target/release/bundle/nsis/`: bộ cài

Phiên bản lấy từ `package.json`. Hãy tăng số ở đó trước mỗi lần phát hành (và trong `src-tauri/Cargo.toml`).

## Cách hoạt động

- **Trình duyệt Chromium:** danh sách profile lấy từ file `Local State`. Lệnh mở là `<browser> --profile-directory=<dir> --new-window <urls...>`.
- **Firefox:** danh sách profile lấy từ `profiles.ini`. Lệnh mở là `firefox -no-remote -P <name> -new-window <url> -new-tab <urls...>`. Firefox không hiện tên profile trên cửa sổ, nên *Đang mở* chỉ nhận diện cửa sổ do Site Launcher mở.
- **Đóng profile** dựa trên các cửa sổ app đã mở và, với Chromium, các cửa sổ có tiêu đề chứa tên profile. Chỉ đụng tới cửa sổ của đúng trình duyệt.
- **Màu nhấn** đọc từ Registry của Windows. **Cài đặt** và các trang đã lưu được lưu cục bộ trong app.

Nếu trình duyệt cài ở vị trí khác thường, hãy chỉnh `exe_path()` trong `src-tauri/src/main.rs`.

## Cấu trúc dự án

```
site-launcher/
├── src/
│   ├── components/
│   │   ├── AccentPicker.jsx    # bảng màu nhấn và công tắc Tự động
│   │   ├── Avatar.jsx          # ảnh profile, dự phòng là chữ cái
│   │   ├── Controls.jsx        # pivot, nút phân đoạn, radio, checkbox, switch
│   │   ├── EffectPicker.jsx    # thẻ Mica, Mica Alt, Acrylic, Smoke
│   │   ├── Fav.jsx             # ô chữ cái màu cho trang web
│   │   ├── Icons.jsx           # logo app và biểu tượng
│   │   ├── Row.jsx             # một dòng profile
│   │   ├── SettingsPanel.jsx   # cài đặt và giới thiệu
│   │   ├── SitePicker.jsx      # ô chọn nhiều trang (tối đa 5)
│   │   ├── SitesCard.jsx       # thẻ trang web mặc định
│   │   ├── SitesModal.jsx      # trang riêng cho một profile
│   │   ├── TitleBar.jsx        # thanh tiêu đề tích hợp
│   │   ├── Toast.jsx           # thông báo
│   │   └── Tooltip.jsx         # tooltip luôn nằm trong cửa sổ
│   ├── App.jsx                 # màn hình chính và logic
│   ├── i18n.js                 # chuỗi tiếng Anh và tiếng Việt
│   ├── main.jsx                # điểm khởi động
│   ├── settings.js             # cài đặt được lưu
│   ├── sites.js                # xử lý địa chỉ web
│   ├── styles.js               # CSS Fluent Design
│   ├── tauri.js                # gọi Tauri và hiệu ứng nền
│   └── theme.js                # bảng màu nhấn và tính màu
├── src-tauri/
│   ├── capabilities/           # quyền cửa sổ
│   ├── icons/                  # icon app, bộ cài và Microsoft Store
│   ├── src/main.rs             # trình duyệt, profile, mở, đóng, màu nhấn
│   ├── Cargo.toml
│   └── tauri.conf.json
├── screenshots/
├── index.html
├── package.json
└── vite.config.js
```

## Đóng góp

Site Launcher là dự án mã nguồn mở hoàn toàn. Rất hoan nghênh issue và pull request.

## Ghi nhận

- **Tác giả:** [minhtrong67](https://github.com/minhtrong67)
- **Hỗ trợ AI:** Claude Sonnet 5.5

## Giấy phép

[MIT](LICENSE) © 2026 minhtrong67
