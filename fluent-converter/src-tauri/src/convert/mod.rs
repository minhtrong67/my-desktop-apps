pub mod data;
pub mod image;
pub mod media;
pub mod office;

use crate::error::{AppError, Result};
use crate::models::{Category, Options};
use std::path::PathBuf;
use std::sync::Arc;
use tokio::sync::watch;

/// Everything a converter needs. `out` is the temporary output path.
#[derive(Clone)]
pub struct Job {
    pub source: PathBuf,
    pub out: PathBuf,
    pub target: String,
    pub options: Options,
    pub ffmpeg: Option<PathBuf>,
    pub office: Option<PathBuf>,
}

/// Progress + cancellation handle shared with converters.
#[derive(Clone)]
pub struct Reporter {
    on_progress: Arc<dyn Fn(f32, &str) + Send + Sync>,
    cancel: watch::Receiver<bool>,
}

impl Reporter {
    pub fn new(on_progress: Arc<dyn Fn(f32, &str) + Send + Sync>, cancel: watch::Receiver<bool>) -> Self {
        Reporter { on_progress, cancel }
    }
    pub fn report(&self, pct: f32, stage: &str) {
        (self.on_progress)(pct, stage);
    }
    pub fn is_cancelled(&self) -> bool {
        *self.cancel.borrow()
    }
    pub fn check(&self) -> Result<()> {
        if self.is_cancelled() {
            Err(AppError::Cancelled)
        } else {
            Ok(())
        }
    }
    pub async fn cancelled(&self) {
        let mut rx = self.cancel.clone();
        loop {
            if *rx.borrow() {
                return;
            }
            if rx.changed().await.is_err() {
                std::future::pending::<()>().await;
            }
        }
    }
}

pub async fn run(category: Category, job: Job, rep: Reporter) -> Result<()> {
    match category {
        Category::Image => blocking(move || image::convert(&job, &rep)).await,
        Category::Data => blocking(move || data::convert(&job, &rep)).await,
        Category::Document => office::convert(&job, &rep).await,
        Category::Video | Category::Audio => media::convert(category, &job, &rep).await,
    }
}

async fn blocking<F: FnOnce() -> Result<()> + Send + 'static>(f: F) -> Result<()> {
    tokio::task::spawn_blocking(f)
        .await
        .map_err(|e| AppError::Convert(format!("worker crashed: {e}")))?
}

pub fn ext_of(p: &std::path::Path) -> String {
    p.extension().map(|e| e.to_string_lossy().to_lowercase()).unwrap_or_default()
}
