use serde::{Deserialize, Serialize};

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Theme {
    Light,
    Dark,
}

impl Theme {
    pub fn as_str(self) -> &'static str {
        match self {
            Theme::Light => "light",
            Theme::Dark => "dark",
        }
    }
}

/// Đọc chế độ Sáng/Tối hiện tại của Windows (cài đặt "Choose your mode").
#[cfg(windows)]
pub fn current() -> Theme {
    use winreg::{enums::HKEY_CURRENT_USER, RegKey};

    RegKey::predef(HKEY_CURRENT_USER)
        .open_subkey(r"Software\Microsoft\Windows\CurrentVersion\Themes\Personalize")
        .and_then(|key| key.get_value::<u32, _>("AppsUseLightTheme"))
        .map(|v| if v == 0 { Theme::Dark } else { Theme::Light })
        .unwrap_or(Theme::Light)
}

/// Stub cho hệ điều hành khác (chỉ để `cargo check` chạy được khi dev).
#[cfg(not(windows))]
pub fn current() -> Theme {
    Theme::Light
}
