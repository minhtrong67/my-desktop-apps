use serde::{Serialize, Serializer};
use std::fmt::Display;

/// Error type returned to the frontend as a plain string.
#[derive(Debug)]
pub struct AppError(pub String);

impl<E: Display> From<E> for AppError {
    fn from(e: E) -> Self {
        AppError(e.to_string())
    }
}

impl Serialize for AppError {
    fn serialize<S: Serializer>(&self, s: S) -> Result<S::Ok, S::Error> {
        s.serialize_str(&self.0)
    }
}

pub type Res<T> = Result<T, AppError>;

pub fn fail<T>(msg: impl Into<String>) -> Res<T> {
    Err(AppError(msg.into()))
}
