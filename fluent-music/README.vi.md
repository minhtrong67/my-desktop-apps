<div align="center">

<img src="src-tauri/icons/icon.png" width="128" alt="Fluent Music" />

# Fluent Music

**Trình phát nhạc offline nhanh cho Windows, giao diện Fluent 2.**

[![License: MIT](https://img.shields.io/badge/license-MIT-0078D4?style=flat-square)](LICENSE)
![Open source](https://img.shields.io/badge/open%20source-100%25-107C10?style=flat-square)
![Windows 10 | 11](https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4?style=flat-square&logo=windows11&logoColor=white)
![Version](https://img.shields.io/badge/version-2.3.1-8764B8?style=flat-square)
![Microsoft Store](https://img.shields.io/badge/Microsoft%20Store-ready-0078D4?style=flat-square&logo=microsoftstore&logoColor=white)

[English](README.md)

<img src="screenshots/01-home.png" width="840" alt="Fluent Music home" />

</div>

## Giới thiệu

Phát nhạc có sẵn trên máy. Không tài khoản, không streaming, không quảng cáo, không theo dõi. Dùng hiệu ứng Windows 11 (Mica, Acrylic), theo màu và giao diện hệ thống, tốn ít RAM.

## Công nghệ

<div align="center">

<img src="https://skillicons.dev/icons?i=rust,tauri,react,ts,vite,tailwind,pnpm,vitest,githubactions&perline=9" alt="Rust, Tauri, React, TypeScript, Vite, Tailwind CSS, pnpm, Vitest, GitHub Actions" />

</div>

| Lớp | Công nghệ |
| --- | --- |
| Vỏ và backend | [Tauri 2](https://tauri.app) + Rust (quét nhạc, tag, lời bài hát, khay hệ thống, hiệu ứng cửa sổ) |
| Giao diện | React 18, TypeScript, Vite 5, Tailwind CSS 3 |
| Trạng thái | Zustand |
| Biểu tượng | Fluent UI System Icons |
| Kiểm thử và CI | Vitest, ESLint, GitHub Actions |
| Đóng gói | Bộ cài NSIS, bản portable, MSIX (Microsoft Store) |

## Tính năng

**Thư viện**
- MP3, FLAC, WAV, OGG, Opus, M4A, AAC.
- Album, nghệ sĩ, playlist, playlist thông minh, yêu thích, lịch sử, thống kê.
- Tự theo dõi thư mục, kéo thả, tìm bài trùng, sao lưu và khôi phục.

**Phát nhạc**
- Phát liền mạch, crossfade, ReplayGain, equalizer 10 băng tần, hẹn giờ tắt, chọn thiết bị xuất.
- Lời đồng bộ từ file `.lrc`, tag nhúng hoặc [LRCLIB](https://lrclib.net) (chỉ khi bạn bấm tìm).
- Màn hình đang phát có visualizer, mini player, phím media, phím tắt toàn cục, khay hệ thống.
- Scrobble [ListenBrainz](https://listenbrainz.org) (tùy chọn).

**Thống kê**
- Xem theo ngày, tuần, tháng, năm với biểu đồ tròn và cột.
- Xuất báo cáo nghe nhạc thành ảnh PNG.

**Giao diện Fluent**
- Thanh tiêu đề tích hợp, thanh bên đổi kích thước được, chuyển động mượt, skeleton khi tải.
- Giao diện: Hệ thống, Sáng, Tối. Màu chủ đề: **Tự động** (theo Windows, bật sẵn), bảng màu Microsoft hoặc màu tùy chọn.
- Hiệu ứng nền: **Mica** (mặc định), **Mica Alt**, **Acrylic**, **Smoke**.
- Cỡ chữ: Nhỏ, Vừa, Lớn. Luôn dùng font hệ thống.
- Ngôn ngữ: Hệ thống, English, Tiếng Việt.
- Nhớ kích thước và vị trí cửa sổ, hoặc luôn mở phóng to.

## Ảnh màn hình

<table>
  <tr>
    <td><img src="screenshots/02-now-playing.png" alt="Now playing" /></td>
    <td><img src="screenshots/04-statistics.png" alt="Statistics" /></td>
  </tr>
  <tr>
    <td colspan="2" align="center"><img src="screenshots/03-settings.png" width="620" alt="Cài đặt: hiệu ứng nền" /></td>
  </tr>
</table>

## Yêu cầu

- Windows 10 1809+ hoặc Windows 11 (64-bit), có Microsoft Edge WebView2 runtime.
- Mica cần Windows 11, Mica Alt cần Windows 11 22H2+, Acrylic chạy trên Windows 10 1809+. Hiệu ứng không hỗ trợ sẽ dùng màu đặc.

## Build từ mã nguồn

Cần Node 20+, [pnpm](https://pnpm.io) 10, Rust stable và [yêu cầu của Tauri](https://tauri.app/start/prerequisites/).

```powershell
pnpm install
pnpm dev                 # chạy chế độ dev
pnpm build --no-bundle   # chỉ build file exe (dùng cho MSIX)
pnpm dist                # bộ cài NSIS, chép vào download/
pnpm portable            # zip portable trong download/
```

Kiểm tra chất lượng: `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm check:i18n`. Chạy `pnpm icons` để tạo lại toàn bộ icon và ảnh Store từ `public/icon.svg`.

## Đóng gói Microsoft Store (MSIX)

Cần Windows SDK (`makeappx`, `signtool`).

```powershell
pnpm install
pnpm build --no-bundle

# chạy 1 lần (PowerShell quyền Admin): tạo chữ ký test
Unblock-File .\msix\build-msix.ps1
Unblock-File .\msix\new-test-cert.ps1

# 1. đóng gói bản test có ký, rồi cài thử
.\msix\build-msix.ps1 -Version 2.3.1.0 -SkipBuild -Pfx .\msix\test-cert.pfx -PfxPassword test1234
Add-AppxPackage .\msix\out\FluentMusic_2.3.1.0_x64.msix

# 2. gỡ bản test
Get-AppxPackage minhtrong67.FluentMusic-OfflinePlayer | Remove-AppxPackage

# 3. bản chính thức để up Store (không cần ký)
.\msix\build-msix.ps1 -Version 2.3.1.0 -SkipBuild
```

Logo, tile, poster và box art cho Store được tạo trong `msix/Assets` và `msix/store-assets`.

## Cấu trúc dự án

```
fluent-music/
├─ src/              Ứng dụng React: component, màn hình, store, audio, theme, i18n
├─ src-tauri/        Backend Rust và cấu hình Tauri
├─ msix/             Manifest Store, script build, logo và tile
├─ public/           Icon ứng dụng (SVG gốc)
├─ scripts/          Tạo icon, đóng gói bộ cài và portable, kiểm tra i18n
├─ tests/            Unit test Vitest
├─ tools/preview/    Backend giả để chụp giao diện trên trình duyệt
└─ screenshots/      Ảnh cho README
```

## Mã nguồn mở

Fluent Music là dự án **mã nguồn mở hoàn toàn**, giấy phép [MIT](LICENSE). Hoan nghênh đóng góp, xem [CONTRIBUTING.md](CONTRIBUTING.md).

## Tác giả

Tạo bởi **minhtrong67**, với sự hỗ trợ của AI: **Claude Sonnet 5.5**.
