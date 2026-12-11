#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

use tauri::Manager;
mod updater;
mod delta;
#[cfg(windows)]
mod wallpaper;
#[cfg(windows)]
use wallpaper::set_desktop_wallpaper;

#[cfg(not(windows))]
#[tauri::command]
fn set_desktop_wallpaper() -> Result<bool, String> {
    Err("动态壁纸仅支持 Windows 版".into())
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

fn main() {
    let builder = tauri::Builder::default()
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(updater::UpdateState::default())
        .invoke_handler(tauri::generate_handler![
            set_window_theme,
            updater::app_version, updater::check_app_update,
            updater::download_app_update, updater::install_app_update,
            set_desktop_wallpaper
        ])
        .on_window_event(|window, event| {
            // WebView2 的 document.hidden 不一定随原生窗口最小化改变。
            if matches!(event, tauri::WindowEvent::Resized(_) | tauri::WindowEvent::Focused(_)) {
                if let Some(view) = window.app_handle().get_webview_window(window.label()) {
                    let minimized = window.is_minimized().unwrap_or(false);
                    let _ = view.eval(&format!(
                        "window.__desktopMinimized={minimized};window.dispatchEvent(new Event('desktopvisibilitychange'));"
                    ));
                }
            }
        })
        .register_uri_scheme_protocol("sound", |context, request| {
            let name = request.uri().path().trim_start_matches('/');
            // 仅允许安装目录下的音频文件，拒绝目录穿越及任意文件访问。
            let valid = !name.is_empty()
                && name.bytes().all(|c| c.is_ascii_alphanumeric() || b"-_.".contains(&c))
                && (name.ends_with(".mp3") || name.ends_with(".m4a"))
                && !name.contains("..");
            let bytes = if valid {
                context.app_handle().path().resource_dir().ok()
                    .and_then(|dir| std::fs::read(dir.join("audio").join(name)).ok())
            } else {
                None
            };
            let status = if bytes.is_some() { 200 } else { 404 };
            tauri::http::Response::builder()
                .status(status)
                .header("Access-Control-Allow-Origin", "*")
                .header("Content-Type", if name.ends_with(".m4a") { "audio/mp4" } else { "audio/mpeg" })
                .body(bytes.unwrap_or_default())
                .unwrap()
        });
    #[cfg(windows)]
    let builder = builder
        .manage(wallpaper::WallpaperState::default())
        .setup(|app| {
            if let Err(error) = wallpaper::setup(app) {
                eprintln!("动态壁纸托盘初始化失败：{error}");
            }
            Ok(())
        });
    builder
        .run(tauri::generate_context!())
        .expect("无法启动像素白噪音");
}
