use serde::Serialize;
use std::{sync::Mutex, time::Duration};
use tauri::{ipc::Channel, AppHandle, State};
use tauri_plugin_updater::{Update, UpdaterExt};

#[derive(Default)]
pub struct UpdateSession {
    busy: bool,
    update: Option<Update>,
    downloaded: Option<Vec<u8>>,
}

pub type UpdateState = Mutex<UpdateSession>;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateInfo {
    version: String,
    notes: String,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DownloadProgress {
    downloaded: u64,
    total: Option<u64>,
}

#[tauri::command]
pub fn app_version(app: AppHandle) -> String {
    app.package_info().version.to_string()
}

#[tauri::command]
pub async fn check_app_update(app: AppHandle, state: State<'_, UpdateState>) -> Result<Option<UpdateInfo>, String> {
    {
        let mut session = state.lock().map_err(|_| "更新状态不可用")?;
        if session.busy { return Err("正在处理更新，请稍候".into()); }
        session.busy = true;
        session.update = None;
        session.downloaded = None;
    }
    let result = match app.updater_builder().timeout(Duration::from_secs(20)).build() {
        Ok(updater) => updater.check().await.map_err(|e| e.to_string()),
        Err(error) => Err(error.to_string()),
    };
    let mut session = state.lock().map_err(|_| "更新状态不可用")?;
    session.busy = false;
    let mut update = result?;
    if let Some(update) = update.as_mut() {
        // 版本检查与大文件下载使用不同的超时。
        update.timeout = Some(Duration::from_secs(600));
    }
    let info = update.as_ref().map(|update| UpdateInfo {
        version: update.version.clone(),
        notes: update.body.clone().unwrap_or_default(),
    });
    session.update = update;
    Ok(info)
}

#[tauri::command]
pub async fn download_app_update(state: State<'_, UpdateState>, on_progress: Channel<DownloadProgress>) -> Result<(), String> {
    let update = {
        let mut session = state.lock().map_err(|_| "更新状态不可用")?;
        if session.busy { return Err("正在处理更新，请稍候".into()); }
        if session.downloaded.is_some() { return Ok(()); }
        let update = session.update.clone().ok_or("请先检查更新")?;
        session.busy = true;
        update
    };
    let mut downloaded = 0;
    let mut last_notification = std::time::Instant::now() - Duration::from_secs(1);
    let bytes = update.download(|chunk, total| {
        downloaded += chunk as u64;
        if last_notification.elapsed() >= Duration::from_millis(100) || total == Some(downloaded) {
            let _ = on_progress.send(DownloadProgress { downloaded, total });
            last_notification = std::time::Instant::now();
        }
    }, || {}).await;
    let mut session = state.lock().map_err(|_| "更新状态不可用")?;
    session.busy = false;
    // 插件验证签名成功后才会返回 bytes，失败时不会缓存可安装的文件。
    session.downloaded = Some(bytes.map_err(|e| e.to_string())?);
    Ok(())
}

#[tauri::command]
pub fn install_app_update(state: State<'_, UpdateState>) -> Result<(), String> {
    let (update, bytes) = {
        let mut session = state.lock().map_err(|_| "更新状态不可用")?;
        if session.busy { return Err("正在处理更新，请稍候".into()); }
        let update = session.update.clone().ok_or("请先检查更新")?;
        let bytes = session.downloaded.take().ok_or("请先下载更新")?;
        session.busy = true;
        (update, bytes)
    };
    // Windows 上插件会在启动升级安装程序后退出当前应用。
    let result = update.install(&bytes).map_err(|e| e.to_string());
    let mut session = state.lock().map_err(|_| "更新状态不可用")?;
    session.busy = false;
    if result.is_err() { session.downloaded = Some(bytes); }
    result
}
