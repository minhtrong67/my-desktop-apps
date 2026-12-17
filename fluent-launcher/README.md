# Fluent Launcher
Đặt thư mục vào `Desktop` (cạnh Cargo.toml của workspace), rồi:

    cd fluent-launcher
    pnpm install
    pnpm tauri dev
    pnpm tauri build   # file cài đặt: ../target/release/bundle/nsis

Chỉ hỗ trợ Windows. Alt+Space (nếu bị app khác chiếm thì dùng Ctrl+Space). Thoát ở khay hệ thống.
Lịch sử clipboard (50 mục văn bản) lưu dạng chữ thường trong AppData, kể cả mật khẩu đã sao chép.
