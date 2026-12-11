use std::ffi::c_void;
use std::ptr::{null, null_mut};
use std::sync::Mutex;
use std::time::Duration;
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    App, AppHandle, Manager, WebviewWindow,
};
use windows_sys::core::w;
use windows_sys::Win32::{
    Foundation::{GetLastError, SetLastError, HWND, LPARAM, POINT, RECT},
    Graphics::Gdi::{
        GetMonitorInfoW, MonitorFromWindow, ScreenToClient, MONITORINFO, MONITOR_DEFAULTTONEAREST,
    },
    UI::WindowsAndMessaging::*,
};

const TRAY_ID: &str = "desktop-wallpaper";
const RETURN_ID: &str = "wallpaper-return";
const RESTORE_ID: &str = "wallpaper-restore";

#[derive(Default)]
pub struct WallpaperState(Mutex<Option<Wallpaper>>);

// Handles are only used on the event-loop thread. Storing them as integers lets
// the background health check schedule a callback without taking ownership of a HWND.
struct Wallpaper {
    window: isize,
    parent: isize,
    icons: isize,
    worker: isize,
    monitor: isize,
    style: u32,
    extended_style: u32,
    placement: WINDOWPLACEMENT,
}

fn handle(value: isize) -> HWND {
    value as *mut c_void
}

fn window_error(action: &str) -> String {
    format!("{action}（{}）", std::io::Error::last_os_error())
}

unsafe fn set_window_style(window: HWND, index: i32, style: u32) -> Result<(), String> {
    SetLastError(0);
    if SetWindowLongW(window, index, style as i32) == 0 && GetLastError() != 0 {
        return Err(window_error("无法设置壁纸窗口样式"));
    }
    Ok(())
}

unsafe fn parent_window(window: HWND, parent: HWND) -> Result<(), String> {
    SetLastError(0);
    let previous = SetParent(window, parent);
    if previous.is_null() && GetLastError() != 0 {
        return Err(window_error("无法切换桌面背景窗口"));
    }
    Ok(())
}

unsafe fn follows(above: HWND, below: HWND) -> bool {
    let mut next = above;
    // Limit the walk if Explorer is changing its windows during this check.
    for _ in 0..256 {
        next = GetWindow(next, GW_HWNDNEXT);
        if next.is_null() {
            return false;
        }
        if next == below {
            return true;
        }
    }
    false
}

unsafe extern "system" fn find_classic_host(top: HWND, data: LPARAM) -> i32 {
    let Some(worker) = classic_worker_below_icons(top) else {
        return 1;
    };
    *(data as *mut HWND) = worker;
    0
}

unsafe fn classic_worker_below_icons(top: HWND) -> Option<HWND> {
    if FindWindowExW(top, null_mut(), w!("SHELLDLL_DefView"), null()).is_null() {
        return None;
    }
    let worker = FindWindowExW(null_mut(), top, w!("WorkerW"), null());
    if worker.is_null()
        || !FindWindowExW(worker, null_mut(), w!("SHELLDLL_DefView"), null()).is_null()
    {
        return None;
    }
    let mut shell_pid = 0;
    let mut worker_pid = 0;
    GetWindowThreadProcessId(top, &mut shell_pid);
    GetWindowThreadProcessId(worker, &mut worker_pid);
    (shell_pid != 0 && shell_pid == worker_pid).then_some(worker)
}

unsafe fn desktop_layer() -> Result<(HWND, HWND, HWND), String> {
    let desktop = FindWindowW(w!("Progman"), null());
    if desktop.is_null() {
        return Err("Windows 桌面暂时不可用，请稍后再试。".into());
    }
    // Ask Explorer to expose its wallpaper host, including the raised desktop layout.
    SendMessageTimeoutW(
        desktop,
        0x052C,
        0xD,
        1,
        SMTO_ABORTIFHUNG | SMTO_BLOCK,
        900,
        null_mut(),
    );
    if GetWindowLongW(desktop, GWL_EXSTYLE) as u32 & WS_EX_NOREDIRECTIONBITMAP != 0 {
        let icons = FindWindowExW(desktop, null_mut(), w!("SHELLDLL_DefView"), null());
        let worker = FindWindowExW(desktop, icons, w!("WorkerW"), null());
        if !icons.is_null() && !worker.is_null() && follows(icons, worker) {
            return Ok((desktop, icons, worker));
        }
    } else {
        let mut worker: HWND = null_mut();
        EnumWindows(Some(find_classic_host), &mut worker as *mut HWND as LPARAM);
        if !worker.is_null() {
            return Ok((worker, null_mut(), worker));
        }
    }
    Err("找不到可用的桌面背景层，已保留当前窗口。".into())
}

impl Wallpaper {
    unsafe fn capture(window: HWND) -> Result<Self, String> {
        if !GetParent(window).is_null() || IsIconic(window) != 0 {
            return Err("请从当前应用窗口开启动态壁纸。".into());
        }
        let mut placement = WINDOWPLACEMENT::default();
        placement.length = std::mem::size_of::<WINDOWPLACEMENT>() as u32;
        if GetWindowPlacement(window, &mut placement) == 0 {
            return Err(window_error("无法保存应用窗口位置"));
        }
        let monitor = MonitorFromWindow(window, MONITOR_DEFAULTTONEAREST);
        let (parent, icons, worker) = desktop_layer()?;
        Ok(Self {
            window: window as isize,
            parent: parent as isize,
            icons: icons as isize,
            worker: worker as isize,
            monitor: monitor as isize,
            style: GetWindowLongW(window, GWL_STYLE) as u32,
            extended_style: GetWindowLongW(window, GWL_EXSTYLE) as u32,
            placement,
        })
    }

    unsafe fn monitor_bounds(&self) -> Result<RECT, String> {
        let mut monitor = MONITORINFO::default();
        monitor.cbSize = std::mem::size_of::<MONITORINFO>() as u32;
        if GetMonitorInfoW(handle(self.monitor), &mut monitor) == 0 {
            return Err(window_error("无法读取壁纸所在显示器"));
        }
        Ok(monitor.rcMonitor)
    }

    unsafe fn position(&self, show: bool) -> Result<(), String> {
        let rect = self.monitor_bounds()?;
        let mut origin = POINT {
            x: rect.left,
            y: rect.top,
        };
        if ScreenToClient(handle(self.parent), &mut origin) == 0 {
            return Err(window_error("无法定位桌面背景窗口"));
        }
        let flags = SWP_NOACTIVATE
            | if show {
                SWP_FRAMECHANGED | SWP_SHOWWINDOW
            } else {
                0
            };
        if SetWindowPos(
            handle(self.window),
            handle(self.icons),
            origin.x,
            origin.y,
            rect.right - rect.left,
            rect.bottom - rect.top,
            flags,
        ) == 0
        {
            return Err(window_error("无法调整壁纸窗口位置"));
        }
        if self.icons != 0
            && (!follows(handle(self.icons), handle(self.window))
                || !follows(handle(self.window), handle(self.worker)))
        {
            return Err("Windows 未能把壁纸放到桌面图标后方。".into());
        }
        Ok(())
    }

    unsafe fn attach(&self) -> Result<(), String> {
        let window = handle(self.window);
        ShowWindow(window, SW_HIDE);
        let border = WS_POPUP
            | WS_CAPTION
            | WS_THICKFRAME
            | WS_SYSMENU
            | WS_MINIMIZEBOX
            | WS_MAXIMIZEBOX
            | WS_MAXIMIZE
            | WS_MINIMIZE
            | WS_VISIBLE;
        set_window_style(window, GWL_STYLE, (self.style & !border) | WS_CHILD)?;
        let extended = (self.extended_style
            & !(WS_EX_APPWINDOW | WS_EX_TOPMOST | WS_EX_NOREDIRECTIONBITMAP))
            | WS_EX_NOACTIVATE
            | WS_EX_TOOLWINDOW
            | WS_EX_TRANSPARENT
            | WS_EX_LAYERED;
        set_window_style(window, GWL_EXSTYLE, extended)?;
        if SetLayeredWindowAttributes(window, 0, 255, LWA_ALPHA) == 0 {
            return Err(window_error("无法设置壁纸合成层"));
        }
        parent_window(window, handle(self.parent))?;
        self.position(true)
    }

    unsafe fn restore(&self, foreground: bool) -> Result<(), String> {
        let window = handle(self.window);
        ShowWindow(window, SW_HIDE);
        if !GetParent(window).is_null() {
            parent_window(window, null_mut())?;
        }
        set_window_style(window, GWL_STYLE, self.style & !WS_VISIBLE)?;
        set_window_style(window, GWL_EXSTYLE, self.extended_style)?;
        if SetWindowPos(
            window,
            null_mut(),
            0,
            0,
            0,
            0,
            SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_FRAMECHANGED | SWP_NOACTIVATE,
        ) == 0
        {
            return Err(window_error("无法恢复应用窗口边框"));
        }
        let mut placement = self.placement;
        if !foreground {
            placement.showCmd = SW_SHOWMINNOACTIVE as u32;
        }
        if SetWindowPlacement(window, &placement) == 0 {
            ShowWindow(
                window,
                if foreground {
                    SW_SHOWNORMAL
                } else {
                    SW_SHOWMINNOACTIVE
                },
            );
        }
        if foreground {
            SetForegroundWindow(window);
        }
        Ok(())
    }

    unsafe fn check(&self) -> Result<(), String> {
        if IsWindow(handle(self.window)) == 0
            || GetParent(handle(self.window)) != handle(self.parent)
            || IsWindow(handle(self.worker)) == 0
            || (self.icons != 0 && IsWindow(handle(self.icons)) == 0)
        {
            return Err("桌面背景层已改变。".into());
        }
        let expected = self.monitor_bounds()?;
        let mut actual = RECT::default();
        GetWindowRect(handle(self.window), &mut actual);
        if (actual.left, actual.top, actual.right, actual.bottom)
            != (expected.left, expected.top, expected.right, expected.bottom)
            || (self.icons != 0
                && (!follows(handle(self.icons), handle(self.window))
                    || !follows(handle(self.window), handle(self.worker))))
        {
            self.position(false)?;
        }
        Ok(())
    }
}

fn notify(window: &WebviewWindow, active: bool, interrupted: bool) {
    let _ = window.eval(format!("window.dispatchEvent(new CustomEvent('desktopwallpaperchange', {{detail: {{active: {active}, interrupted: {interrupted}}}}}));"));
}

fn restore_wallpaper(app: &AppHandle, foreground: bool, interrupted: bool) -> Result<bool, String> {
    let state = app.state::<WallpaperState>();
    let mut active = state.0.lock().map_err(|_| "无法读取动态壁纸状态")?;
    if let Some(wallpaper) = active.as_ref() {
        if unsafe { IsWindow(handle(wallpaper.window)) } != 0 {
            unsafe {
                wallpaper.restore(foreground)?;
            }
        }
        *active = None;
        if let Some(tray) = app.tray_by_id(TRAY_ID) {
            let _ = tray.set_visible(false);
        }
        if let Some(window) = app.get_webview_window("main") {
            notify(&window, false, interrupted);
        }
    }
    Ok(false)
}

#[tauri::command]
pub fn set_desktop_wallpaper(window: WebviewWindow, enabled: bool) -> Result<bool, String> {
    let app = window.app_handle();
    if !enabled {
        return restore_wallpaper(app, true, false);
    }
    let state = app.state::<WallpaperState>();
    let mut active = state.0.lock().map_err(|_| "无法读取动态壁纸状态")?;
    if active.is_some() {
        return Ok(true);
    }
    let tray = app
        .tray_by_id(TRAY_ID)
        .ok_or("托盘未准备好，无法安全退出动态壁纸。")?;
    let hwnd = window.hwnd().map_err(|error| error.to_string())?.0;
    let wallpaper = unsafe { Wallpaper::capture(hwnd)? };
    tray.set_visible(true).map_err(|error| error.to_string())?;
    if let Err(error) = unsafe { wallpaper.attach() } {
        if unsafe { wallpaper.restore(true) }.is_err() {
            // Keep the tray available so the user can retry restoring the window.
            *active = Some(wallpaper);
            return Err(format!("{error} 请从托盘点「返回应用」恢复窗口。"));
        }
        let _ = tray.set_visible(false);
        return Err(error);
    }
    *active = Some(wallpaper);
    notify(&window, true, false);
    Ok(true)
}

pub fn setup(app: &mut App) -> Result<(), Box<dyn std::error::Error>> {
    let return_item = MenuItem::with_id(app, RETURN_ID, "返回应用", true, None::<&str>)?;
    let restore_item = MenuItem::with_id(app, RESTORE_ID, "恢复原来的壁纸", true, None::<&str>)?;
    let menu = Menu::with_items(app, &[&return_item, &restore_item])?;
    let mut builder = TrayIconBuilder::with_id(TRAY_ID)
        .menu(&menu)
        .show_menu_on_left_click(false)
        .tooltip("像素白噪音 · 动态壁纸")
        .on_menu_event(|app, event| {
            if event.id() == RETURN_ID || event.id() == RESTORE_ID {
                if let Err(error) = restore_wallpaper(app, event.id() == RETURN_ID, false) {
                    eprintln!("{error}");
                }
            }
        })
        .on_tray_icon_event(|tray, event| {
            if matches!(
                event,
                TrayIconEvent::Click {
                    button: MouseButton::Left,
                    button_state: MouseButtonState::Up,
                    ..
                }
            ) {
                if let Err(error) = restore_wallpaper(tray.app_handle(), true, false) {
                    eprintln!("{error}");
                }
            }
        });
    if let Some(icon) = app.default_window_icon() {
        builder = builder.icon(icon.clone());
    }
    builder.build(app)?.set_visible(false)?;
    let app = app.handle().clone();
    std::thread::spawn(move || loop {
        std::thread::sleep(Duration::from_secs(2));
        if !app
            .state::<WallpaperState>()
            .0
            .lock()
            .is_ok_and(|state| state.is_some())
        {
            continue;
        }
        let app_for_check = app.clone();
        if app
            .run_on_main_thread(move || {
                let invalid = app_for_check
                    .state::<WallpaperState>()
                    .0
                    .lock()
                    .is_ok_and(|state| {
                        state
                            .as_ref()
                            .is_some_and(|wallpaper| unsafe { wallpaper.check().is_err() })
                    });
                if invalid {
                    let _ = restore_wallpaper(&app_for_check, true, true);
                }
            })
            .is_err()
        {
            break;
        }
    });
    Ok(())
}
