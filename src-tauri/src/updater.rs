use serde::Serialize;
use std::{sync::Mutex, time::Duration};
use tauri::{ipc::Channel, AppHandle, Manager, State};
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
    phase: &'static str,
    method: &'static str,
}

async fn fetch(update: &Update, progress: &Channel<DownloadProgress>, method: &'static str) -> Result<Vec<u8>, String> {
    let mut downloaded = 0;
    let mut last_notification = std::time::Instant::now() - Duration::from_secs(1);
    let _ = progress.send(DownloadProgress { downloaded: 0, total: None, phase: "download", method });
    update.download(|chunk, total| {
        downloaded += chunk as u64;
        if last_notification.elapsed() >= Duration::from_millis(100) || total == Some(downloaded) {
            let _ = progress.send(DownloadProgress { downloaded, total, phase: "download", method });
            last_notification = std::time::Instant::now();
        }
    }, || {}).await.map_err(|e| e.to_string())
}

async fn try_incremental(cache: Option<std::path::PathBuf>, update: &Update, progress: &Channel<DownloadProgress>) -> Result<Option<Vec<u8>>, String> {
    let Some(spec) = crate::delta::select(&update.raw_json, &update.current_version) else { return Ok(None); };
    let Some(cache) = cache else { return Ok(None); };
    let version = update.current_version.clone();
    let base_spec = spec.clone();
    let base = tauri::async_runtime::spawn_blocking(move || crate::delta::read_base(&cache, &version, &base_spec))
        .await.map_err(|e| e.to_string())?;
    let Ok(base) = base else { return Ok(None); }; // No matching base: do not download a patch.
    let mut patch_update = update.clone();
    patch_update.download_url = spec.url.parse().map_err(|_| "Invalid patch URL")?;
    if patch_update.download_url.scheme() != "https" { return Err("Incremental updates require HTTPS".into()); }
    patch_update.signature = spec.signature.clone();
    patch_update.timeout = Some(Duration::from_secs(120));
    // The ordinary updater verifies the patch's signature before we decode it.
    let patch = fetch(&patch_update, progress, "incremental").await?;
    let _ = progress.send(DownloadProgress { downloaded: patch.len() as u64, total: Some(patch.len() as u64), phase: "preparing", method: "incremental" });
    let target = tauri::async_runtime::spawn_blocking(move || crate::delta::reconstruct(&base, &patch, &spec))
        .await.map_err(|e| e.to_string())??;
    // A second signature check authenticates the exact full installer that will run.
    update.verify(&target).map_err(|e| e.to_string())?;
    Ok(Some(target))
}

async fn download_verified(cache: Option<std::path::PathBuf>, update: &Update, progress: &Channel<DownloadProgress>) -> Result<Vec<u8>, String> {
    match try_incremental(cache, update, progress).await {
        Ok(Some(bytes)) => return Ok(bytes),
        Ok(None) => {},
        Err(error) => {
            eprintln!("Incremental update failed; using full installer: {error}");
            let _ = progress.send(DownloadProgress { downloaded: 0, total: None, phase: "fallback", method: "full" });
        }
    }
    fetch(update, progress, "full").await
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
pub async fn download_app_update(app: AppHandle, state: State<'_, UpdateState>, on_progress: Channel<DownloadProgress>) -> Result<(), String> {
    let update = {
        let mut session = state.lock().map_err(|_| "更新状态不可用")?;
        if session.busy { return Err("正在处理更新，请稍候".into()); }
        if session.downloaded.is_some() { return Ok(()); }
        let update = session.update.clone().ok_or("请先检查更新")?;
        session.busy = true;
        update
    };
    let cache = app.path().app_local_data_dir().ok().map(|dir| dir.join("updater").join("installers"));
    let bytes = download_verified(cache, &update, &on_progress).await;
    let mut session = state.lock().map_err(|_| "更新状态不可用")?;
    session.busy = false;
    // 插件验证签名成功后才会返回 bytes，失败时不会缓存可安装的文件。
    session.downloaded = Some(bytes?);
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

#[cfg(test)]
mod transport_tests {
    use super::*;
    use std::{fs, path::PathBuf, sync::Arc};

    #[test]
    #[ignore = "run python tools/test_delta_transport.py to provide isolated HTTPS fixtures"]
    fn signed_https_incremental_and_fallback() {
        let root = PathBuf::from(std::env::var("WHITENOISE_DELTA_FIXTURES").expect("Missing HTTPS fixtures"));
        let settings: serde_json::Value = serde_json::from_slice(&fs::read(root.join("server.json")).unwrap()).unwrap();
        let pubkey = fs::read_to_string(root.join("test-signing.key.pub")).unwrap();
        let mut context = tauri::test::mock_context(tauri::test::noop_assets());
        context.package_info_mut().version = "0.3.0".parse().unwrap();
        context.config_mut().plugins = serde_json::from_value(serde_json::json!({"updater":{"pubkey":pubkey}})).unwrap();
        let app = tauri::test::mock_builder().plugin(tauri_plugin_updater::Builder::new().build()).build(context).unwrap();
        let certificate = reqwest::Certificate::from_pem(&fs::read(root.join("test-ca.pem")).unwrap()).unwrap();
        let base = fs::read(root.join("base.exe")).unwrap();
        let target = fs::read(root.join("target.exe")).unwrap();
        let cache = root.join("cache"); fs::create_dir_all(&cache).unwrap();
        tauri::async_runtime::block_on(async {
            for case in ["normal", "wrong-base", "missing-base", "corrupt-patch", "missing-patch", "wrong-target-hash", "bad-target-signature", "legacy"] {
                let base_path = cache.join("0.3.0.exe");
                let mut expected_base = base.clone();
                if case == "wrong-base" { expected_base[0] ^= 1; }
                fs::write(&base_path, &expected_base).unwrap();
                if case == "missing-base" { fs::remove_file(&base_path).unwrap(); }
                let endpoint = format!("{}/manifest/{case}", settings["endpoint"].as_str().unwrap());
                let cert = certificate.clone();
                let updater = app.updater_builder().target("windows-x86_64")
                    .no_proxy().timeout(Duration::from_secs(10))
                    .configure_client(move |client| client.add_root_certificate(cert.clone()))
                    .endpoints(vec![endpoint.parse().unwrap()]).unwrap().build().unwrap();
                let update = updater.check().await.unwrap().expect("Fixture update");
                let events = Arc::new(Mutex::new(Vec::new())); let messages = events.clone();
                let channel = Channel::new(move |body| {
                    if let tauri::ipc::InvokeResponseBody::Json(json) = body {
                        messages.lock().unwrap().push(serde_json::from_str::<serde_json::Value>(&json).unwrap());
                    }
                    Ok(())
                });
                let result = download_verified(Some(cache.clone()), &update, &channel).await;
                if case == "bad-target-signature" { assert!(result.is_err()); }
                else { assert_eq!(result.unwrap(), target, "{case}"); }
                let events = events.lock().unwrap();
                let incremental = events.iter().any(|e| e["method"] == "incremental");
                let full = events.iter().any(|e| e["method"] == "full");
                if case == "normal" { assert!(incremental && !full); }
                else { assert!(full, "{case}"); }
                if ["wrong-base", "missing-base", "legacy"].contains(&case) { assert!(!incremental, "{case}"); }
                if case == "missing-base" { assert!(!base_path.exists()); }
                else { assert_eq!(fs::read(&base_path).unwrap(), expected_base, "Base cache must never be patched in place"); }
                println!("HTTPS update case passed: {case}");
            }
        });
    }
}
