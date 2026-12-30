#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Mutex;
use tauri::menu::MenuItem;
use tauri::{AppHandle, Manager, PhysicalPosition, PhysicalSize, Wry};

#[cfg(windows)]
mod audio_stream;
mod backup;
mod delta;
#[cfg(windows)]
mod native_audio;
#[cfg(windows)]
mod scene_gpu;
#[cfg(windows)]
mod native_wall;
mod updater;
#[cfg(windows)]
mod wallpaper;
#[cfg(windows)]
use wallpaper::set_desktop_wallpaper;

#[cfg(not(windows))]
#[tauri::command]
fn set_desktop_wallpaper() -> Result<bool, String> {
    Err("动态壁纸仅支持 Windows 版".into())
}

#[derive(Serialize, Deserialize, Clone, Copy, PartialEq, Eq)]
struct WindowBounds {
    x: i32,
    y: i32,
    width: u32,
    height: u32,
    maximized: bool,
}

pub struct DesktopState {
    close_to_tray: AtomicBool,
    quitting: AtomicBool,
    tray_mute: Mutex<Option<MenuItem<Wry>>>,
    tray_wp_return: Mutex<Option<MenuItem<Wry>>>,
    tray_wp_restore: Mutex<Option<MenuItem<Wry>>>,
    bounds: Mutex<Option<WindowBounds>>,
}

impl Default for DesktopState {
    fn default() -> Self {
        Self {
            close_to_tray: AtomicBool::new(true),
            quitting: AtomicBool::new(false),
            tray_mute: Mutex::new(None),
            tray_wp_return: Mutex::new(None),
            tray_wp_restore: Mutex::new(None),
            bounds: Mutex::new(None),
        }
    }
}

pub fn register_tray_items(
    app: &AppHandle,
    mute: MenuItem<Wry>,
    wp_return: MenuItem<Wry>,
    wp_restore: MenuItem<Wry>,
) {
    let state = app.state::<DesktopState>();
    if let Ok(mut guard) = state.tray_mute.lock() {
        *guard = Some(mute);
    }
    if let Ok(mut guard) = state.tray_wp_return.lock() {
        *guard = Some(wp_return);
    }
    if let Ok(mut guard) = state.tray_wp_restore.lock() {
        *guard = Some(wp_restore);
    };
}

pub fn sync_tray_wallpaper_items(app: &AppHandle, active: bool) {
    let state = app.state::<DesktopState>();
    if let Ok(guard) = state.tray_wp_return.lock() {
        if let Some(item) = guard.as_ref() {
            let _ = item.set_enabled(active);
        }
    }
    if let Ok(guard) = state.tray_wp_restore.lock() {
        if let Some(item) = guard.as_ref() {
            let _ = item.set_enabled(active);
        }
    };
}

pub fn dispatch_tray_action(app: &AppHandle, action: &str) {
    #[cfg(windows)]
    {
        if action == "toggleMute" && (native_wall::unmute(app)||native_audio::toggle_mute(app)) {
            return;
        }
        if action == "shuffle" && app.get_webview("main").is_none() {
            native_audio::wake(app, true);
            return;
        }
    }
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.eval(format!(
            "window.dispatchEvent(new CustomEvent('desktoptrayaction', {{detail: {{action: '{action}'}}}}));"
        ));
    }
}

pub fn show_main_window(app: &AppHandle) {
    #[cfg(windows)]
    if wallpaper::is_active(app) {
        if let Err(error) = wallpaper::restore_if_active(app, true) {
            eprintln!("{error}");
        }
        return;
    }
    #[cfg(windows)]
    if app.get_webview("main").is_none() {
        if let Some(window) = app.get_window("main") {
            let _ = window.unminimize();
            let _ = window.show();
            let _ = window.set_focus();
            native_audio::wake(app, false);
        }
    }
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
        let _ = window.eval(
            "window.__desktopMinimized=false;window.dispatchEvent(new Event('desktopvisibilitychange'));",
        );
    }
    #[cfg(windows)]
    if let Some(tray) = app.tray_by_id(wallpaper::TRAY_ID) {
        let _ = tray.set_tooltip(Some("像素白噪音"));
    }
}

pub fn quit_app(app: &AppHandle) {
    app.state::<DesktopState>()
        .quitting
        .store(true, Ordering::SeqCst);
    save_window_state_to_disk(app);
    #[cfg(windows)]
    if wallpaper::is_active(app) {
        let _ = wallpaper::restore_if_active(app, false);
    }
    app.exit(0);
}

fn window_state_path(app: &AppHandle) -> Option<PathBuf> {
    app.path()
        .app_local_data_dir()
        .ok()
        .map(|dir| dir.join("window-state.json"))
}

fn capture_window_bounds(window: &tauri::WebviewWindow) {
    let app = window.app_handle();
    #[cfg(windows)]
    if wallpaper::is_active(app) {
        return;
    }
    if !window.is_visible().unwrap_or(false)
        || window.is_minimized().unwrap_or(false)
        || window.is_fullscreen().unwrap_or(false)
    {
        return;
    }
    let maximized = window.is_maximized().unwrap_or(false);
    let Ok(pos) = window.outer_position() else {
        return;
    };
    let Ok(size) = window.inner_size() else {
        return;
    };
    if size.width < 640 || size.height < 420 {
        return;
    }
    let state = app.state::<DesktopState>();
    if let Ok(mut guard) = state.bounds.lock() {
        let next = if maximized {
            if let Some(prev) = *guard {
                WindowBounds {
                    maximized: true,
                    ..prev
                }
            } else {
                WindowBounds {
                    x: pos.x,
                    y: pos.y,
                    width: size.width,
                    height: size.height,
                    maximized: true,
                }
            }
        } else {
            WindowBounds {
                x: pos.x,
                y: pos.y,
                width: size.width,
                height: size.height,
                maximized: false,
            }
        };
        *guard = Some(next);
    };
}

fn save_window_state_to_disk(app: &AppHandle) {
    let bounds = app
        .state::<DesktopState>()
        .bounds
        .lock()
        .ok()
        .and_then(|guard| *guard);
    let (Some(bounds), Some(path)) = (bounds, window_state_path(app)) else {
        return;
    };
    if let Some(parent) = path.parent() {
        let _ = std::fs::create_dir_all(parent);
    }
    if let Ok(json) = serde_json::to_string(&bounds) {
        let _ = std::fs::write(path, json);
    }
}

fn restore_window_state(app: &AppHandle) {
    let Some(path) = window_state_path(app) else {
        return;
    };
    let Ok(raw) = std::fs::read_to_string(path) else {
        return;
    };
    let Ok(bounds) = serde_json::from_str::<WindowBounds>(&raw) else {
        return;
    };
    if bounds.width < 800 || bounds.height < 600 || bounds.width > 7680 || bounds.height > 4320 {
        return;
    }
    let Some(window) = app.get_webview_window("main") else {
        return;
    };
    let on_screen = window.available_monitors().ok().is_some_and(|monitors| {
        let cx = bounds.x + (bounds.width as i32) / 2;
        let cy = bounds.y + (bounds.height as i32) / 2;
        monitors.iter().any(|m| {
            let p = m.position();
            let s = m.size();
            cx >= p.x && cx <= p.x + s.width as i32 && cy >= p.y && cy <= p.y + s.height as i32
        })
    });
    if !on_screen {
        return;
    }
    let _ = window.set_size(PhysicalSize::new(bounds.width, bounds.height));
    let _ = window.set_position(PhysicalPosition::new(bounds.x, bounds.y));
    if bounds.maximized {
        let _ = window.maximize();
    }
    if let Ok(mut guard) = app.state::<DesktopState>().bounds.lock() {
        *guard = Some(bounds);
    }
}

#[cfg(windows)]
mod single_instance {
    use std::fs::OpenOptions;
    use std::io::Write;
    use std::ptr::{null, null_mut};
    use std::time::Duration;
    use tauri::AppHandle;
    use windows_sys::core::w;
    use windows_sys::Win32::Foundation::{
        CloseHandle, GetLastError, ERROR_ALREADY_EXISTS, ERROR_PIPE_CONNECTED, HANDLE,
        INVALID_HANDLE_VALUE,
    };
    use windows_sys::Win32::Storage::FileSystem::{ReadFile, PIPE_ACCESS_INBOUND};
    use windows_sys::Win32::System::Pipes::{
        ConnectNamedPipe, CreateNamedPipeW, DisconnectNamedPipe, PIPE_TYPE_BYTE, PIPE_WAIT,
    };
    use windows_sys::Win32::System::Threading::CreateMutexW;

    const PIPE_STR: &str = r"\\.\pipe\com.ooptimist.whitenoise.wake.v1";

    pub struct Guard(HANDLE);

    impl Drop for Guard {
        fn drop(&mut self) {
            if !self.0.is_null() && self.0 != INVALID_HANDLE_VALUE {
                unsafe {
                    CloseHandle(self.0);
                }
            }
        }
    }

    pub fn acquire_or_wake() -> Option<Guard> {
        unsafe {
            let handle = CreateMutexW(null(), 0, w!("Local\\com.ooptimist.whitenoise.single.v1"));
            if handle.is_null() {
                return Some(Guard(null_mut()));
            }
            if GetLastError() == ERROR_ALREADY_EXISTS {
                CloseHandle(handle);
                for _ in 0..6 {
                    if let Ok(mut pipe) = OpenOptions::new().write(true).open(PIPE_STR) {
                        let _ = pipe.write_all(b"show");
                        let _ = pipe.flush();
                        break;
                    }
                    std::thread::sleep(Duration::from_millis(45));
                }
                return None;
            }
            Some(Guard(handle))
        }
    }

    pub fn start_listener(app: AppHandle) {
        std::thread::spawn(move || loop {
            let pipe = unsafe {
                CreateNamedPipeW(
                    w!(r"\\.\pipe\com.ooptimist.whitenoise.wake.v1"),
                    PIPE_ACCESS_INBOUND,
                    PIPE_TYPE_BYTE | PIPE_WAIT,
                    4,
                    64,
                    64,
                    0,
                    null(),
                )
            };
            if pipe == INVALID_HANDLE_VALUE || pipe.is_null() {
                std::thread::sleep(Duration::from_millis(500));
                continue;
            }
            let connected = unsafe {
                ConnectNamedPipe(pipe, null_mut()) != 0 || GetLastError() == ERROR_PIPE_CONNECTED
            };
            if connected {
                let mut buf = [0u8; 16];
                let mut read = 0u32;
                unsafe {
                    ReadFile(
                        pipe,
                        buf.as_mut_ptr(),
                        buf.len() as u32,
                        &mut read,
                        null_mut(),
                    );
                    DisconnectNamedPipe(pipe);
                }
                let app_for_wake = app.clone();
                let _ = app.run_on_main_thread(move || {
                    crate::show_main_window(&app_for_wake);
                });
            }
            unsafe {
                CloseHandle(pipe);
            }
        });
    }
}

#[tauri::command]
fn set_window_theme(window: tauri::WebviewWindow, mode: String) -> Result<String, String> {
    let target = match mode.as_str() {
        "dark" => Some(tauri::Theme::Dark),
        "light" => Some(tauri::Theme::Light),
        _ => None,
    };
    window.set_theme(target).map_err(|e| e.to_string())?;
    let effective = match window.theme().unwrap_or(tauri::Theme::Light) {
        tauri::Theme::Dark => "dark",
        _ => "light",
    };
    Ok(effective.to_string())
}

#[tauri::command]
fn set_desktop_prefs(app: AppHandle, close_to_tray: bool) {
    app.state::<DesktopState>()
        .close_to_tray
        .store(close_to_tray, Ordering::SeqCst);
}

#[tauri::command]
fn sync_tray_state(app: AppHandle, muted: bool) {
    if let Ok(guard) = app.state::<DesktopState>().tray_mute.lock() {
        if let Some(item) = guard.as_ref() {
            let _ = item.set_text(if muted { "恢复声音" } else { "静音" });
        }
    }
}

#[tauri::command]
fn set_tray_tooltip(app: AppHandle, text: Option<String>) {
    #[cfg(windows)]
    if let Some(tray) = app.tray_by_id(wallpaper::TRAY_ID) {
        let fallback = if wallpaper::is_active(&app) {
            "像素白噪音（动态壁纸运行中）"
        } else if app
            .get_webview_window("main")
            .and_then(|w| w.is_visible().ok())
            == Some(false)
        {
            "像素白噪音（后台播放中）"
        } else {
            "像素白噪音"
        };
        let tip = text.as_deref().unwrap_or(fallback);
        let _ = tray.set_tooltip(Some(tip));
    }
    #[cfg(not(windows))]
    let _ = (app, text);
}

// Ask WebView2 to reclaim renderer caches without suspending Web Audio.
#[tauri::command]
fn set_memory_target(window: tauri::WebviewWindow, low: bool) {
    #[cfg(windows)]
    {
        use webview2_com::Microsoft::Web::WebView2::Win32::{
            ICoreWebView2_19, COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW,
            COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL,
        };
        use windows_core::Interface;
        let _ = window.with_webview(move |view| unsafe {
            if let Ok(core) = view.controller().CoreWebView2() {
                if let Ok(core) = core.cast::<ICoreWebView2_19>() {
                    let level = if low {
                        COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_LOW
                    } else {
                        COREWEBVIEW2_MEMORY_USAGE_TARGET_LEVEL_NORMAL
                    };
                    let _ = core.SetMemoryUsageTargetLevel(level);
                }
            }
        });
    }
    #[cfg(not(windows))]
    let _ = (window, low);
}

fn main() {
    #[cfg(windows)]
    let _single_instance_guard = match single_instance::acquire_or_wake() {
        Some(guard) => guard,
        None => return,
    };

    let builder = tauri::Builder::default();
    #[cfg(windows)]
    let builder = builder.manage(native_audio::Mixer::default());
    let builder = builder
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(updater::UpdateState::default())
        .manage(DesktopState::default())
        .invoke_handler(tauri::generate_handler![
            #[cfg(windows)]
            scene_gpu::prepare_scene_gpu,
            #[cfg(windows)]
            native_wall::start_native_wall,
            #[cfg(windows)]
            native_wall::native_wall_image,
            #[cfg(windows)]
            native_wall::present_native_wall,
            #[cfg(windows)]
            native_wall::detach_native_wall,
            #[cfg(windows)]
            native_wall::update_native_wall,
            #[cfg(windows)]
            native_audio::loop_park,
            #[cfg(windows)]
            native_audio::loop_resume,
            #[cfg(windows)]
            native_audio::loop_prepare,
            #[cfg(windows)]
            native_audio::loop_pcm,
            #[cfg(windows)]
            native_audio::loop_start,
            #[cfg(windows)]
            native_audio::loop_mix,
            #[cfg(windows)]
            native_audio::loop_cue,
            #[cfg(windows)]
            native_audio::loop_meter,
            #[cfg(windows)]
            native_audio::loop_stop,
            set_memory_target,
            set_window_theme,
            set_desktop_prefs,
            sync_tray_state,
            set_tray_tooltip,
            backup::get_backup_info,
            backup::export_backup_file,
            backup::import_backup_file,
            backup::reveal_backup_location,
            updater::app_version,
            updater::check_app_update,
            updater::download_app_update,
            updater::cancel_app_update,
            updater::install_app_update,
            set_desktop_wallpaper
        ])
        .on_window_event(|window, event| match event {
            // WebView2 的 document.hidden 不一定随原生窗口最小化改变。
            tauri::WindowEvent::Resized(_)
            | tauri::WindowEvent::Moved(_)
            | tauri::WindowEvent::Focused(_) => {
                #[cfg(windows)]
                if window.is_visible().unwrap_or(false) && !window.is_minimized().unwrap_or(true)
                    && window.app_handle().get_webview("main").is_none(){
                    native_audio::wake(window.app_handle(),false);
                }
                if let Some(view) = window.app_handle().get_webview_window(window.label()) {
                    capture_window_bounds(&view);
                    let minimized =
                        window.is_minimized().unwrap_or(false) || !window.is_visible().unwrap_or(true);
                    let _ = view.eval(&format!(
                        "window.__desktopMinimized={minimized};window.dispatchEvent(new Event('desktopvisibilitychange'));"
                    ));
                }
            }
            tauri::WindowEvent::CloseRequested { api, .. } => {
                let app = window.app_handle();
                if let Some(view) = app.get_webview_window(window.label()) {
                    capture_window_bounds(&view);
                }
                save_window_state_to_disk(app);
                let state = app.state::<DesktopState>();
                let quitting = state.quitting.load(Ordering::SeqCst);
                let close_to_tray = state.close_to_tray.load(Ordering::SeqCst);
                if !quitting && close_to_tray {
                    api.prevent_close();
                    let _ = window.hide();
                    if let Some(view) = app.get_webview_window(window.label()) {
                        let _ = view.eval(
                            "window.__desktopMinimized=true;window.dispatchEvent(new Event('desktopvisibilitychange'));",
                        );
                    }
                    #[cfg(windows)]
                    if let Some(tray) = app.tray_by_id(wallpaper::TRAY_ID) {
                        let _ = tray.set_tooltip(Some("像素白噪音 · 后台播放中（点击打开）"));
                    }
                } else {
                    #[cfg(windows)]
                    if wallpaper::is_active(app) {
                        let _ = wallpaper::restore_if_active(app, false);
                    }
                }
            }
            _ => {}
        })
        .register_uri_scheme_protocol("sound", |context, request| {
            let name = request.uri().path().trim_start_matches('/');
            // 仅允许安装目录下的音频文件，拒绝目录穿越及任意文件访问。
            let valid = !name.is_empty()
                && name
                    .bytes()
                    .all(|c| c.is_ascii_alphanumeric() || b"-_.".contains(&c))
                && (name.ends_with(".mp3") || name.ends_with(".m4a"))
                && !name.contains("..");
            let bytes = if valid {
                context
                    .app_handle()
                    .path()
                    .resource_dir()
                    .ok()
                    .and_then(|dir| std::fs::read(dir.join("audio").join(name)).ok())
            } else {
                None
            };
            let status = if bytes.is_some() { 200 } else { 404 };
            tauri::http::Response::builder()
                .status(status)
                .header("Access-Control-Allow-Origin", "*")
                .header(
                    "Content-Type",
                    if name.ends_with(".m4a") {
                        "audio/mp4"
                    } else {
                        "audio/mpeg"
                    },
                )
                .body(bytes.unwrap_or_default())
                .unwrap()
        });
    #[cfg(windows)]
    let builder = builder
        .manage(wallpaper::WallpaperState::default())
        .manage(native_wall::NativeWall::default())
        .manage(native_wall::Sleeping::default())
        .manage(native_wall::Checkpoint::default())
        .setup(|app| {
            restore_window_state(app.handle());
            if let Err(error) = wallpaper::setup(app) {
                eprintln!("托盘与动态壁纸初始化失败：{error}");
            }
            single_instance::start_listener(app.handle().clone());
            Ok(())
        });
    builder
        .run(tauri::generate_context!())
        .expect("无法启动像素白噪音");
}
