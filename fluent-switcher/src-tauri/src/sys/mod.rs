//! The only place that talks to the operating system.
//!
//! Everything Windows-specific is behind these functions so the rest of the app stays portable
//! and can be type-checked on any platform.

#[cfg(windows)]
mod win;
#[cfg(windows)]
mod winrt;
#[cfg(windows)]
pub use win::*;

#[cfg(not(windows))]
mod other;
#[cfg(not(windows))]
pub use other::*;
