//! Feature `native-menu` (on by default): File Explorer's own, classic context menu for one file or folder, with every shell extension.
//! It runs on the main (UI) thread because a popup menu needs the message loop of the window that owns it.
use windows::{
    core::{HSTRING, PCSTR},
    Win32::{
        Foundation::{HWND, POINT},
        System::Com::IBindCtx,
        UI::{
            Shell::{IContextMenu, IShellItem, SHCreateItemFromParsingName, BHID_SFUIObject, CMF_NORMAL, CMINVOKECOMMANDINFO},
            WindowsAndMessaging::{CreatePopupMenu, DestroyMenu, GetCursorPos, SetForegroundWindow, TrackPopupMenuEx, SW_SHOWNORMAL, TPM_RETURNCMD, TPM_RIGHTBUTTON},
        },
    },
};

/// Shows the menu of `path` at the mouse position and runs the command the user picks.
pub fn show(hwnd: HWND, path: &str) -> Result<(), String> {
    unsafe {
        let wide = HSTRING::from(path);
        let item: IShellItem = SHCreateItemFromParsingName(&wide, None).map_err(|e| e.to_string())?;
        let ctx: IContextMenu = item.BindToHandler(None::<&IBindCtx>, &BHID_SFUIObject).map_err(|e| e.to_string())?;
        let menu = CreatePopupMenu().map_err(|e| e.to_string())?;
        let result = (|| -> Result<(), String> {
            ctx.QueryContextMenu(menu, 0, 1, 0x7FFF, CMF_NORMAL).ok().map_err(|e| e.to_string())?; // HRESULT -> Result
            let mut pt = POINT::default();
            GetCursorPos(&mut pt).map_err(|e| e.to_string())?;
            let _ = SetForegroundWindow(hwnd);
            let picked = TrackPopupMenuEx(menu, (TPM_RETURNCMD | TPM_RIGHTBUTTON).0, pt.x, pt.y, hwnd, None);
            if picked.0 > 0 {
                let mut info = CMINVOKECOMMANDINFO::default();
                info.cbSize = std::mem::size_of::<CMINVOKECOMMANDINFO>() as u32;
                info.hwnd = hwnd;
                info.lpVerb = PCSTR((picked.0 - 1) as usize as *const u8);
                info.nShow = SW_SHOWNORMAL.0;
                ctx.InvokeCommand(&info).map_err(|e| e.to_string())?;
            }
            Ok(())
        })();
        let _ = DestroyMenu(menu);
        result
    }
}
