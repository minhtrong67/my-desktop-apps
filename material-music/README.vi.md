<div align="center">

<img src="src-tauri/icons/icon.png" width="160" alt="Material Music" />

# Material Music

**Trình phát nhạc offline nhanh gọn cho thư viện trên máy, thiết kế theo Material 3 Expressive.**

[![Open Source](https://img.shields.io/badge/Open%20Source-100%25-E61A61?style=for-the-badge&logo=opensourceinitiative&logoColor=white)](LICENSE)
[![License: MIT](https://img.shields.io/badge/License-MIT-green?style=for-the-badge)](LICENSE)
[![Windows](https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4?style=for-the-badge&logo=windows&logoColor=white)](#cài-đặt)
[![Offline](https://img.shields.io/badge/100%25-Offline-4CAF50?style=for-the-badge)](#)
[![PRs welcome](https://img.shields.io/badge/PRs-welcome-FF9800?style=for-the-badge)](CONTRIBUTING.md)

[English](README.md) · Tiếng Việt

<br/>

<img src="screenshots/image01.png" alt="Material Music" width="860" />

</div>

---

## ✨ Điểm nổi bật

| | |
|---|---|
| 🎨 **Material 3 Expressive** | Roboto Flex, 3 cỡ chữ, nút đổi hình, chuyển động lò xo thật, bề mặt tonal và biểu tượng hình cookie. |
| 💿 **Ảnh bìa đổi hình** | Hình bo vuông khi dừng; thành chiếc đĩa hình cookie xoay khi đang phát. |
| 🌈 **Material You** | Theo màu hệ thống, 15 màu có sẵn, màu tuỳ chọn hoặc màu từ ảnh bìa. |
| 🪟 **Kính mờ** | Bề mặt trong suốt, làm mờ nền (tuỳ chọn), lấy cảm hứng từ Android mới. |
| 📊 **Visualizer cột sóng** | Cột theo tần số log, có chấm đỉnh và phản chiếu, đồng bộ theo độ trễ đầu ra. |
| 🔒 **Riêng tư** | Không tài khoản, không streaming, không theo dõi. Nhạc ở lại trên máy bạn. |
| ⚡ **Nhanh và nhẹ** | Khởi động nhanh, tải trễ các màn hình nặng, danh sách ảo hoá, CPU và RAM nhàn rỗi thấp. |

## 🖼️ Ảnh chụp màn hình

| Bài hát | Album | Đang phát |
|:---:|:---:|:---:|
| <img src="screenshots/image02.png" /> | <img src="screenshots/image03.png" /> | <img src="screenshots/image04.png" /> |

## 🛠️ Công nghệ

<p align="center">
  <img src="https://skillicons.dev/icons?i=tauri,rust,react,ts,vite,tailwind,nodejs,python&perline=8" alt="Tauri, Rust, React, TypeScript, Vite, Tailwind CSS, Node.js, Python" />
</p>

| | Dùng cho |
|---|---|
| <img src="https://skillicons.dev/icons?i=tauri" width="28" /> **Tauri 2** | Cửa sổ native, khay hệ thống, trình cài đặt, dung lượng nhỏ |
| <img src="https://skillicons.dev/icons?i=rust" width="28" /> **Rust** | Quét thư viện, thẻ nhạc (lofty), theo dõi thư mục, lời bài hát, trạng thái cửa sổ |
| <img src="https://skillicons.dev/icons?i=react" width="28" /> **React 18** | Giao diện, store Zustand, danh sách ảo hoá |
| <img src="https://skillicons.dev/icons?i=ts" width="28" /> **TypeScript** | Frontend an toàn kiểu và bộ máy âm thanh (Web Audio) |
| <img src="https://skillicons.dev/icons?i=vite" width="28" /> **Vite** | Dev server nhanh và build chia nhỏ mã |
| <img src="https://skillicons.dev/icons?i=tailwind" width="28" /> **Tailwind CSS** | Token Material 3 dưới dạng biến CSS |
| <img src="https://skillicons.dev/icons?i=python" width="28" /> **Python (Pillow)** | Tạo icon: app, trình cài đặt và asset Microsoft Store |

## 🎵 Tính năng

<table>
<tr>
<td width="33%" valign="top">

**📚 Thư viện**
- Thêm thư mục, tệp hoặc kéo thả
- Tự quét và theo dõi thư mục
- Bài hát, Album, Nghệ sĩ, Playlist, Yêu thích, Gần đây, Thống kê
- Tìm kiếm không phân biệt dấu (`Ctrl+F`)
- Sửa thẻ, tìm bài trùng, playlist thông minh, M3U
- Lưu an toàn, sao lưu hằng ngày, khôi phục

</td>
<td width="33%" valign="top">

**▶️ Phát nhạc**
- Gapless, crossfade, ReplayGain
- Equalizer 10 băng, đổi tốc độ
- Hàng chờ kéo thả sắp xếp
- Hẹn giờ tắt có giảm âm dần
- Mini player, chọn thiết bị đầu ra
- Lời đồng bộ (`.lrc`, thẻ nhạc, tuỳ chọn [LRCLIB](https://lrclib.net))

</td>
<td width="33%" valign="top">

**🖥️ Máy tính**
- Thanh bên đổi kích thước, thu gọn được
- Nhớ kích thước cửa sổ, hoặc mở toàn màn hình
- Đóng xuống khay, luôn trên cùng
- Phím media, phím tắt toàn cục, tuỳ chỉnh phím
- Tiếng Anh, Tiếng Việt hoặc theo hệ thống
- Scrobble [ListenBrainz](https://listenbrainz.org) tuỳ chọn (mặc định tắt)

</td>
</tr>
</table>

**Định dạng hỗ trợ:** `MP3` `FLAC` `WAV` `OGG` `Opus` `M4A` `AAC`

<details>
<summary><b>⌨️ Phím tắt</b></summary>

| Phím | Chức năng | Phím | Chức năng |
|---|---|---|---|
| `Space` | Phát / tạm dừng | `M` | Tắt tiếng |
| `Ctrl+←` `Ctrl+→` | Trước / sau | `S` | Trộn bài |
| `←` `→` | Tua 5 giây | `R` | Lặp |
| `↑` `↓` | Âm lượng | `L` | Yêu thích |
| `Q` | Hàng chờ | `N` | Đang phát |
| `Ctrl+F` | Tìm kiếm | `F5` | Quét lại thư viện |

Mọi phím tắt đều đổi được trong *Cài đặt → Giới thiệu → Phím tắt*.

</details>

## 📥 Cài đặt

1. Tải `Material-Music_<version>_x64-setup.exe` ở trang **Releases**.
2. Chạy tệp. Cài theo từng người dùng, không cần quyền quản trị. Nếu SmartScreen hiện ra (trình cài chưa ký số), chọn **More info → Run anyway**.
3. Mở **Material Music**. Thư mục Music của bạn được quét tự động.

Yêu cầu: Windows 10 (1809+) hoặc Windows 11, 64-bit, Microsoft Edge WebView2 (đã có sẵn trên Windows hiện nay).

Dữ liệu app: `%APPDATA%\com.minhtrong67.material-music`. Cache ảnh bìa: `%LOCALAPPDATA%\com.minhtrong67.material-music`.

## 🧑‍💻 Build từ mã nguồn

Cần: [Node.js](https://nodejs.org) 20+, [Rust](https://rustup.rs) stable và [điều kiện của Tauri](https://tauri.app/start/prerequisites/).

```bash
npm install
npm run dev        # chạy app có hot reload
npm run build      # trình cài đặt Windows (chép vào download/)
```

| Lệnh | Công dụng |
|---|---|
| `npm run typecheck` · `npm run lint` · `npm test` | Kiểm tra chất lượng |
| `npm run check:i18n` | Tiếng Anh và Tiếng Việt phải khớp |
| `npm run icons` | Tạo lại icon app, installer, uninstaller và Store (`pip install pillow`) |
| `npm run portable` | Bản portable sau khi build |

> Các gói npm `@tauri-apps/*` và crate Rust `tauri*` được ghim cùng phiên bản minor. Hãy nâng cấp cùng lúc.

## 🏪 Microsoft Store (MSIX)

`msix/` chứa manifest mẫu và mọi kích thước logo mà Store cần (tile, taskbar, splash, badge, ảnh listing). Xem [`msix/README.md`](msix/README.md).

## 🗂️ Cấu trúc dự án

```
src/                React + TypeScript UI
  components/       UI dùng chung (điều hướng, player, hộp thoại, điều khiển M3E)
  views/            Các màn hình thư viện, Cài đặt, Thống kê, Bài trùng
  lib/              Bộ máy âm thanh, store (Zustand), theme, i18n, hình dạng
src-tauri/          Backend Rust: quét, thẻ nhạc, lời, trạng thái cửa sổ, khay
  icons/            Bộ icon (ico, icns, png, tile, ảnh installer)
msix/               Asset và manifest Microsoft Store
scripts/            Tạo icon, kiểm tra i18n, tiện ích phát hành
```

## 🤝 Mã nguồn mở

Material Music là **phần mềm mã nguồn mở hoàn toàn** theo [giấy phép MIT](LICENSE): bạn có thể dùng, nghiên cứu, chỉnh sửa và chia sẻ. Rất hoan nghênh đóng góp, xem [CONTRIBUTING.md](CONTRIBUTING.md).

## 👤 Tác giả

| | |
|---|---|
| **Tác giả** | `minhtrong67` |
| **AI hỗ trợ** | `Claude Sonnet 5.5` (Anthropic) |

<div align="center">

Làm với ♥ cho những ai vẫn yêu những tệp nhạc của mình.

</div>
