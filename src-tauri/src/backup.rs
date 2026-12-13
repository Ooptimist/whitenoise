use serde::{Deserialize, Serialize};
use std::{
    fs,
    io::Read,
    path::{Path, PathBuf},
};
use tauri::{AppHandle, Manager, WebviewWindow};

const MAX_BACKUP_BYTES: u64 = 64 * 1024 * 1024;

fn check_backup_size(size: u64) -> Result<(), String> {
    if size > MAX_BACKUP_BYTES {
        return Err("备份文件超过 64 MB 上限".into());
    }
    Ok(())
}

fn validate_backup_content(content: &str) -> Result<(), String> {
    check_backup_size(content.len() as u64)?;
    let data: serde_json::Value = serde_json::from_str(content)
        .map_err(|_| "备份文件格式无效，请选择像素白噪音导出的 JSON 文件")?;
    if data["app"] != "pixel-whitenoise" || data["schema"] != 1 || !data["storage"].is_object() {
        return Err("备份文件格式无效，请选择像素白噪音导出的 JSON 文件".into());
    }
    Ok(())
}

fn read_backup_content(path: &Path) -> Result<String, String> {
    let file = fs::File::open(path).map_err(|e| format!("无法读取备份文件：{e}"))?;
    let metadata = file.metadata().map_err(|e| format!("无法读取备份文件：{e}"))?;
    check_backup_size(metadata.len())?;
    let mut content = String::new();
    file.take(MAX_BACKUP_BYTES + 1).read_to_string(&mut content)
        .map_err(|e| format!("无法读取备份文件内容：{e}"))?;
    validate_backup_content(&content)?;
    Ok(content)
}

#[derive(Default, Serialize, Deserialize)]
struct BackupMeta {
    last_path: Option<String>,
    last_dir: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BackupInfo {
    pub default_dir: String,
    pub last_path: Option<String>,
    pub last_dir: String,
    pub last_exists: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BackupExportResult {
    pub path: String,
    pub dir: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BackupImportResult {
    pub path: String,
    pub dir: String,
    pub content: String,
}

fn meta_path(app: &AppHandle) -> Option<PathBuf> {
    app.path()
        .app_local_data_dir()
        .ok()
        .map(|d| d.join("backup-meta.json"))
}

fn read_meta(app: &AppHandle) -> BackupMeta {
    meta_path(app)
        .and_then(|p| fs::read_to_string(p).ok())
        .and_then(|raw| serde_json::from_str(&raw).ok())
        .unwrap_or_default()
}

fn write_meta(app: &AppHandle, file_path: &Path) {
    let Some(path) = meta_path(app) else {
        return;
    };
    if let Some(parent) = path.parent() {
        let _ = fs::create_dir_all(parent);
    }
    let meta = BackupMeta {
        last_path: Some(file_path.to_string_lossy().into_owned()),
        last_dir: file_path
            .parent()
            .map(|p| p.to_string_lossy().into_owned()),
    };
    if let Ok(json) = serde_json::to_string_pretty(&meta) {
        let _ = fs::write(path, json);
    }
}

fn default_backup_dir(app: &AppHandle) -> PathBuf {
    if let Ok(docs) = app.path().document_dir() {
        return docs.join("像素白噪音备份");
    }
    if let Ok(local) = app.path().app_local_data_dir() {
        return local.join("backups");
    }
    PathBuf::from("backups")
}

fn preferred_backup_dir(app: &AppHandle, meta: &BackupMeta) -> PathBuf {
    if let Some(dir) = meta.last_dir.as_deref() {
        let candidate = PathBuf::from(dir);
        if candidate.is_dir() {
            return candidate;
        }
    }
    if let Some(last) = meta.last_path.as_deref() {
        if let Some(parent) = Path::new(last).parent() {
            if parent.is_dir() {
                return parent.to_path_buf();
            }
        }
    }
    default_backup_dir(app)
}

#[cfg(windows)]
mod win_dialog {
    use std::ffi::c_void;
    use std::ffi::OsStr;
    use std::os::windows::ffi::{OsStrExt, OsStringExt};
    use std::path::{Path, PathBuf};
    use windows_sys::Win32::UI::Controls::Dialogs::{
        GetOpenFileNameW, GetSaveFileNameW, OFN_EXPLORER, OFN_FILEMUSTEXIST, OFN_NOCHANGEDIR,
        OFN_OVERWRITEPROMPT, OFN_PATHMUSTEXIST, OPENFILENAMEW,
    };

    fn to_wide_null(s: &OsStr) -> Vec<u16> {
        s.encode_wide().chain(std::iter::once(0)).collect()
    }

    fn backup_filter_wide() -> Vec<u16> {
        let mut out: Vec<u16> = Vec::new();
        for part in ["像素白噪音备份 (*.json)", "*.json", "所有文件 (*.*)", "*.*"] {
            out.extend(OsStr::new(part).encode_wide());
            out.push(0);
        }
        out.push(0);
        out
    }

    fn extract_path(buf: &[u16]) -> Option<PathBuf> {
        let end = buf.iter().position(|&c| c == 0).unwrap_or(buf.len());
        if end == 0 {
            return None;
        }
        Some(PathBuf::from(std::ffi::OsString::from_wide(&buf[..end])))
    }

    pub fn save_dialog(hwnd_raw: isize, initial_dir: &Path, suggested_name: &str) -> Option<PathBuf> {
        let filter = backup_filter_wide();
        let dir_wide = to_wide_null(initial_dir.as_os_str());
        let title_wide = to_wide_null(OsStr::new("导出像素白噪音备份"));
        let ext_wide = to_wide_null(OsStr::new("json"));
        let mut file_buf = vec![0u16; 4096];
        for (i, ch) in OsStr::new(suggested_name).encode_wide().take(240).enumerate() {
            file_buf[i] = ch;
        }

        let mut ofn: OPENFILENAMEW = unsafe { std::mem::zeroed() };
        ofn.lStructSize = std::mem::size_of::<OPENFILENAMEW>() as u32;
        ofn.hwndOwner = hwnd_raw as *mut c_void;
        ofn.lpstrFilter = filter.as_ptr();
        ofn.nFilterIndex = 1;
        ofn.lpstrFile = file_buf.as_mut_ptr();
        ofn.nMaxFile = file_buf.len() as u32;
        ofn.lpstrInitialDir = dir_wide.as_ptr();
        ofn.lpstrTitle = title_wide.as_ptr();
        ofn.lpstrDefExt = ext_wide.as_ptr();
        ofn.Flags = OFN_EXPLORER | OFN_OVERWRITEPROMPT | OFN_PATHMUSTEXIST | OFN_NOCHANGEDIR;

        let ok = unsafe { GetSaveFileNameW(&mut ofn) };
        if ok == 0 {
            None
        } else {
            extract_path(&file_buf)
        }
    }

    pub fn open_dialog(hwnd_raw: isize, initial_dir: &Path, suggested_file: Option<&str>) -> Option<PathBuf> {
        let filter = backup_filter_wide();
        let dir_wide = to_wide_null(initial_dir.as_os_str());
        let title_wide = to_wide_null(OsStr::new("选择像素白噪音备份文件"));
        let mut file_buf = vec![0u16; 4096];
        if let Some(name) = suggested_file {
            for (i, ch) in OsStr::new(name).encode_wide().take(240).enumerate() {
                file_buf[i] = ch;
            }
        }

        let mut ofn: OPENFILENAMEW = unsafe { std::mem::zeroed() };
        ofn.lStructSize = std::mem::size_of::<OPENFILENAMEW>() as u32;
        ofn.hwndOwner = hwnd_raw as *mut c_void;
        ofn.lpstrFilter = filter.as_ptr();
        ofn.nFilterIndex = 1;
        ofn.lpstrFile = file_buf.as_mut_ptr();
        ofn.nMaxFile = file_buf.len() as u32;
        ofn.lpstrInitialDir = dir_wide.as_ptr();
        ofn.lpstrTitle = title_wide.as_ptr();
        ofn.Flags = OFN_EXPLORER | OFN_FILEMUSTEXIST | OFN_PATHMUSTEXIST | OFN_NOCHANGEDIR;

        let ok = unsafe { GetOpenFileNameW(&mut ofn) };
        if ok == 0 {
            None
        } else {
            extract_path(&file_buf)
        }
    }
}

#[tauri::command]
pub fn get_backup_info(app: AppHandle) -> BackupInfo {
    let meta = read_meta(&app);
    let default_dir = default_backup_dir(&app);
    let last_dir = preferred_backup_dir(&app, &meta);
    let last_exists = meta
        .last_path
        .as_deref()
        .map(|p| Path::new(p).is_file())
        .unwrap_or(false);
    BackupInfo {
        default_dir: default_dir.to_string_lossy().into_owned(),
        last_path: meta.last_path,
        last_dir: last_dir.to_string_lossy().into_owned(),
        last_exists,
    }
}

#[tauri::command]
pub async fn export_backup_file(
    app: AppHandle,
    window: WebviewWindow,
    suggested_name: String,
    content: String,
) -> Result<Option<BackupExportResult>, String> {
    validate_backup_content(&content)?;
    let meta = read_meta(&app);
    let initial_dir = preferred_backup_dir(&app, &meta);
    let _ = fs::create_dir_all(&initial_dir);

    #[cfg(windows)]
    let chosen = {
        let hwnd_raw = window.hwnd().map(|h| h.0 as isize).unwrap_or(0);
        let dir = initial_dir.clone();
        let name = suggested_name.clone();
        tauri::async_runtime::spawn_blocking(move || win_dialog::save_dialog(hwnd_raw, &dir, &name))
            .await
            .map_err(|e| e.to_string())?
    };
    #[cfg(not(windows))]
    let chosen: Option<PathBuf> = {
        let _ = window;
        Some(initial_dir.join(suggested_name))
    };

    let Some(path) = chosen else {
        return Ok(None);
    };
    if let Some(parent) = path.parent() {
        let _ = fs::create_dir_all(parent);
    }
    fs::write(&path, content.as_bytes()).map_err(|e| format!("写入备份文件失败：{e}"))?;
    write_meta(&app, &path);
    let dir = path
        .parent()
        .unwrap_or(&initial_dir)
        .to_string_lossy()
        .into_owned();
    Ok(Some(BackupExportResult {
        path: path.to_string_lossy().into_owned(),
        dir,
    }))
}

#[tauri::command]
pub async fn import_backup_file(
    app: AppHandle,
    window: WebviewWindow,
) -> Result<Option<BackupImportResult>, String> {
    let meta = read_meta(&app);
    let initial_dir = preferred_backup_dir(&app, &meta);
    let _ = fs::create_dir_all(&initial_dir);
    let suggested_file = meta
        .last_path
        .as_deref()
        .filter(|p| Path::new(p).is_file())
        .and_then(|p| Path::new(p).file_name())
        .map(|n| n.to_string_lossy().into_owned());

    #[cfg(windows)]
    let chosen = {
        let hwnd_raw = window.hwnd().map(|h| h.0 as isize).unwrap_or(0);
        let dir = initial_dir.clone();
        tauri::async_runtime::spawn_blocking(move || {
            win_dialog::open_dialog(hwnd_raw, &dir, suggested_file.as_deref())
        })
        .await
        .map_err(|e| e.to_string())?
    };
    #[cfg(not(windows))]
    let chosen: Option<PathBuf> = {
        let _ = (window, suggested_file);
        None
    };

    let Some(path) = chosen else {
        return Ok(None);
    };
    let content = read_backup_content(&path)?;
    write_meta(&app, &path);
    let dir = path
        .parent()
        .unwrap_or(&initial_dir)
        .to_string_lossy()
        .into_owned();
    Ok(Some(BackupImportResult {
        path: path.to_string_lossy().into_owned(),
        dir,
        content,
    }))
}

#[tauri::command]
pub fn reveal_backup_location(app: AppHandle, path: Option<String>) -> Result<(), String> {
    let meta = read_meta(&app);
    let target = path
        .or(meta.last_path.clone())
        .map(PathBuf::from);

    #[cfg(windows)]
    {
        if let Some(ref p) = target {
            if p.is_file() {
                std::process::Command::new("explorer.exe")
                    .arg(format!("/select,{}", p.display()))
                    .spawn()
                    .map_err(|e| format!("无法打开资源管理器：{e}"))?;
                return Ok(());
            }
            if p.is_dir() {
                std::process::Command::new("explorer.exe")
                    .arg(p)
                    .spawn()
                    .map_err(|e| format!("无法打开文件夹：{e}"))?;
                return Ok(());
            }
        }
        let dir = preferred_backup_dir(&app, &meta);
        let _ = fs::create_dir_all(&dir);
        std::process::Command::new("explorer.exe")
            .arg(&dir)
            .spawn()
            .map_err(|e| format!("无法打开备份文件夹：{e}"))?;
        Ok(())
    }
    #[cfg(not(windows))]
    {
        let _ = target;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn validates_backup_format_and_consistent_size_limits() {
        assert!(check_backup_size(MAX_BACKUP_BYTES).is_ok());
        assert!(check_backup_size(MAX_BACKUP_BYTES + 1).is_err());
        assert!(validate_backup_content(r#"{"app":"pixel-whitenoise","schema":1,"storage":{"wn-tone":"warm"}}"#).is_ok());
        for invalid in ["{", r#"{"app":"other","schema":1,"storage":{}}"#,
            r#"{"app":"pixel-whitenoise","schema":2,"storage":{}}"#,
            r#"{"app":"pixel-whitenoise","schema":1,"storage":[]}"#] {
            assert!(validate_backup_content(invalid).is_err());
        }
    }

    #[test]
    fn reads_exact_unicode_backup_and_rejects_unreadable_or_oversized_files() {
        let unique = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos();
        let folder = std::env::temp_dir().join(format!("whitenoise-backup-test-{}-{unique}", std::process::id()));
        fs::create_dir(&folder).unwrap();
        let path = folder.join("录音与设置.json");
        let content = r#"{"app":"pixel-whitenoise","schema":1,"storage":{"wn-test":"雨声与场景"}}"#;
        fs::write(&path, content).unwrap();
        assert_eq!(read_backup_content(&path).unwrap(), content);
        fs::write(&path, [0xff]).unwrap();
        assert!(read_backup_content(&path).is_err());
        let file = fs::File::create(&path).unwrap();
        file.set_len(MAX_BACKUP_BYTES + 1).unwrap();
        drop(file);
        assert!(read_backup_content(&path).unwrap_err().contains("64 MB"));
        fs::remove_file(path).unwrap();
        fs::remove_dir(folder).unwrap();
    }
}
