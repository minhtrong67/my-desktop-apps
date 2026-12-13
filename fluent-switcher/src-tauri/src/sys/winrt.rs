//! WinRT calls. They only work for an installed (packaged) app, so callers check `is_packaged()`.
//!
//! Kept apart from `win.rs` on purpose: it is a few lines that talk to the `StartupTask` declared
//! in `msix/AppxManifest.xml`.

use windows::{
    core::HSTRING,
    ApplicationModel::{Activation::ActivationKind, AppInstance, StartupTask, StartupTaskState},
};

/// Must match `TaskId` in `msix/AppxManifest.xml`.
const STARTUP_TASK_ID: &str = "FluentSwitcherStartup";

fn task() -> windows::core::Result<StartupTask> {
    StartupTask::GetAsync(&HSTRING::from(STARTUP_TASK_ID))?.join()
}

fn is_on(state: StartupTaskState) -> bool {
    state == StartupTaskState::Enabled || state == StartupTaskState::EnabledByPolicy
}

/// Windows launched this process because the user enabled the startup task.
pub fn launched_by_startup_task() -> bool {
    AppInstance::GetActivatedEventArgs()
        .and_then(|args| args.Kind())
        .map(|kind| kind == ActivationKind::StartupTask)
        .unwrap_or(false)
}

pub fn startup_enabled() -> Result<bool, String> {
    task()
        .and_then(|t| t.State())
        .map(is_on)
        .map_err(|_| "E_STARTUP_FAILED".to_string())
}

pub fn set_startup(enabled: bool) -> Result<(), String> {
    let task = task().map_err(|_| "E_STARTUP_FAILED".to_string())?;
    if !enabled {
        return task.Disable().map_err(|_| "E_STARTUP_FAILED".to_string());
    }
    let state = task
        .RequestEnableAsync()
        .and_then(|op| op.join())
        .map_err(|_| "E_STARTUP_FAILED".to_string())?;
    if is_on(state) {
        Ok(())
    } else {
        // Switched off in Task Manager or by policy: only the user can turn it back on.
        Err("E_STARTUP_BLOCKED".into())
    }
}
