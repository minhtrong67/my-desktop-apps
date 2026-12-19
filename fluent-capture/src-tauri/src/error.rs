use serde::Serialize;

/// Structured error returned to the frontend by every command.
#[derive(Debug, Serialize, Clone)]
pub struct AppError {
    pub code: String,
    pub message: String,
}

pub type R<T> = Result<T, AppError>;

impl AppError {
    pub fn new(code: &str, message: impl Into<String>) -> Self {
        Self { code: code.into(), message: message.into() }
    }
}

macro_rules! from_err {
    ($t:ty, $code:expr) => {
        impl From<$t> for AppError {
            fn from(e: $t) -> Self {
                AppError::new($code, e.to_string())
            }
        }
    };
}

from_err!(std::io::Error, "io");
from_err!(image::ImageError, "image");
from_err!(tauri::Error, "tauri");
from_err!(serde_json::Error, "json");
from_err!(windows::core::Error, "windows");
from_err!(arboard::Error, "clipboard");

impl From<String> for AppError {
    fn from(s: String) -> Self {
        AppError::new("error", s)
    }
}
