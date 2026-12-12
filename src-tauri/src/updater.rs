use serde::Serialize;
use std::{sync::Mutex, time::Duration};
use tauri::{ipc::Channel, AppHandle, Manager, State};
use tauri_plugin_updater::{Update, UpdaterExt};

#[derive(Default)]
pub struct UpdateSession {
    busy: bool,
    cancelled: bool,
    cancel_trigger: Option<Box<dyn FnOnce() + Send>>,
    update: Option<Update>,
    downloaded: Option<Vec<u8>>,
}

pub type UpdateState = Mutex<UpdateSession>;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateInfo {
    version: String,
    notes: String,
    download_size: Option<u64>,
    full_size: Option<u64>,
    is_incremental: bool,
}

fn manifest_full_size(raw_json: &serde_json::Value, target: &str) -> Option<u64> {
    let platforms = raw_json.get("platforms")?;
    let platform = platforms.get(target).or_else(|| platforms.get("windows-x86_64"))?;
    if let Some(size) = platform.get("size").and_then(|v| v.as_u64()) {
        if size > 0 && size <= crate::delta::MAX_INSTALLER_SIZE {
            return Some(size);
        }
    }
    if let Some(deltas) = platform.get("deltas").and_then(|v| v.as_object()) {
        for entry in deltas.values() {
            if let Some(size) = entry.get("target_size").and_then(|v| v.as_u64()) {
                if size > 0 && size <= crate::delta::MAX_INSTALLER_SIZE {
                    return Some(size);
                }
            }
        }
    }
    None
}

async fn probe_remote_content_length(url: &str) -> Option<u64> {
    if !url.starts_with("https://") {
        return None;
    }
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(5))
        .build()
        .ok()?;
    let resp = client.head(url).send().await.ok()?;
    if !resp.status().is_success() {
        return None;
    }
    let len = resp.content_length().or_else(|| {
        resp.headers()
            .get(reqwest::header::CONTENT_LENGTH)
            .and_then(|v| v.to_str().ok())
            .and_then(|s| s.parse::<u64>().ok())
    })?;
    (len > 0 && len <= crate::delta::MAX_INSTALLER_SIZE).then_some(len)
}

async fn resolve_update_sizes(cache: Option<std::path::PathBuf>, update: &Update) -> (Option<u64>, Option<u64>, bool) {
    if let (Some(spec), Some(cache_dir)) = (crate::delta::select(&update.raw_json, &update.current_version), cache) {
        let version = update.current_version.clone();
        let spec_check = spec.clone();
        let matched = tauri::async_runtime::spawn_blocking(move || {
            crate::delta::has_matching_base(&cache_dir, &version, &spec_check)
        })
        .await
        .unwrap_or(false);
        if matched {
            return (Some(spec.patch_size), Some(spec.target_size), true);
        }
    }
    let full_size = match manifest_full_size(&update.raw_json, &update.target) {
        Some(size) => Some(size),
        None => probe_remote_content_length(update.download_url.as_str()).await,
    };
    (full_size, full_size, false)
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
    let mut update = match result {
        Ok(update) => update,
        Err(error) => {
            if let Ok(mut session) = state.lock() {
                session.busy = false;
            }
            return Err(error);
        }
    };
    if let Some(update) = update.as_mut() {
        // 版本检查与大文件下载使用不同的超时。
        update.timeout = Some(Duration::from_secs(600));
    }
    let cache = app.path().app_local_data_dir().ok().map(|dir| dir.join("updater").join("installers"));
    let info = if let Some(ref found) = update {
        let (download_size, full_size, is_incremental) = resolve_update_sizes(cache, found).await;
        Some(UpdateInfo {
            version: found.version.clone(),
            notes: found.body.clone().unwrap_or_default(),
            download_size,
            full_size,
            is_incremental,
        })
    } else {
        None
    };
    let mut session = state.lock().map_err(|_| "更新状态不可用")?;
    session.busy = false;
    session.update = update;
    Ok(info)
}

#[tauri::command]
pub async fn download_app_update(app: AppHandle, state: State<'_, UpdateState>, on_progress: Channel<DownloadProgress>) -> Result<(), String> {
    let cache = app.path().app_local_data_dir().ok().map(|dir| dir.join("updater").join("installers"));
    download_to_session(cache, state, on_progress).await
}

async fn download_to_session(cache: Option<std::path::PathBuf>, state: State<'_, UpdateState>, on_progress: Channel<DownloadProgress>) -> Result<(), String> {
    let update = {
        let mut session = state.lock().map_err(|_| "更新状态不可用")?;
        if session.busy { return Err("正在处理更新，请稍候".into()); }
        if session.downloaded.is_some() { return Ok(()); }
        let update = session.update.clone().ok_or("请先检查更新")?;
        session.busy = true;
        session.cancelled = false;
        session.cancel_trigger = None;
        update
    };
    let handle = tauri::async_runtime::spawn(async move {
        download_verified(cache, &update, &on_progress).await
    });
    let abort = handle.inner().abort_handle();
    {
        let mut session = state.lock().map_err(|_| "更新状态不可用")?;
        if session.cancelled {
            abort.abort();
            session.busy = false;
            return Err("CANCELLED".into());
        }
        session.cancel_trigger = Some(Box::new(move || abort.abort()));
    }
    let joined = handle.await;
    let mut session = state.lock().map_err(|_| "更新状态不可用")?;
    session.busy = false;
    session.cancel_trigger = None;
    if session.cancelled {
        session.cancelled = false;
        session.downloaded = None;
        return Err("CANCELLED".into());
    }
    let bytes = match joined {
        Ok(res) => res?,
        Err(_) => return Err("CANCELLED".into()),
    };
    // 插件验证签名成功后才会返回 bytes，失败时不会缓存可安装的文件。
    session.downloaded = Some(bytes);
    Ok(())
}

#[tauri::command]
pub fn cancel_app_update(state: State<'_, UpdateState>) -> Result<bool, String> {
    let mut session = state.lock().map_err(|_| "更新状态不可用")?;
    if !session.busy {
        return Ok(false);
    }
    session.cancelled = true;
    if let Some(trigger) = session.cancel_trigger.take() {
        trigger();
        return Ok(true);
    }
    Ok(false)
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
mod size_tests {
    use super::*;

    #[test]
    fn manifest_full_size_prefers_platform_size_and_falls_back_to_deltas() {
        let with_size = serde_json::json!({
            "platforms": {
                "windows-x86_64": {
                    "size": 45_678_901u64,
                    "deltas": { "0.3.6": { "target_size": 40_000_000u64 } }
                }
            }
        });
        assert_eq!(manifest_full_size(&with_size, "windows-x86_64"), Some(45_678_901));

        let delta_only = serde_json::json!({
            "platforms": {
                "windows-x86_64": {
                    "deltas": { "0.3.6": { "target_size": 44_123_456u64 } }
                }
            }
        });
        assert_eq!(manifest_full_size(&delta_only, "windows-x86_64"), Some(44_123_456));

        let legacy = serde_json::json!({
            "platforms": { "windows-x86_64": { "url": "https://example.com/setup.exe" } }
        });
        assert_eq!(manifest_full_size(&legacy, "windows-x86_64"), None);
    }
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
        context.config_mut().identifier = format!("com.ooptimist.whitenoise.transport-test-{}", std::process::id());
        context.config_mut().plugins = serde_json::from_value(serde_json::json!({"updater":{"pubkey":pubkey}})).unwrap();
        let app = tauri::test::mock_builder().plugin(tauri_plugin_updater::Builder::new().build())
            .manage(UpdateState::default()).build(context).unwrap();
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
                let (download_size, full_size, incremental_size) = resolve_update_sizes(Some(cache.clone()), &update).await;
                let matches_base = !["wrong-base", "missing-base", "legacy"].contains(&case);
                assert_eq!(incremental_size, matches_base, "{case}");
                if case != "legacy" {
                    assert_eq!(full_size, Some(target.len() as u64));
                    assert_eq!(download_size, Some(if matches_base {
                        crate::delta::select(&update.raw_json, &update.current_version).unwrap().patch_size
                    } else { target.len() as u64 }));
                }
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
            let cert = certificate.clone();
            let endpoint = format!("{}/manifest/cancel", settings["endpoint"].as_str().unwrap());
            let update = app.updater_builder().target("windows-x86_64").no_proxy()
                .timeout(Duration::from_secs(30))
                .configure_client(move |client| client.add_root_certificate(cert.clone()))
                .endpoints(vec![endpoint.parse().unwrap()]).unwrap().build().unwrap()
                .check().await.unwrap().unwrap();
            app.state::<UpdateState>().lock().unwrap().update = Some(update);
            let cancel_app = app.handle().clone();
            let channel = Channel::new(move |body| {
                if let tauri::ipc::InvokeResponseBody::Json(json) = body {
                    let progress: serde_json::Value = serde_json::from_str(&json).unwrap();
                    if progress["downloaded"].as_u64().unwrap_or(0) > 0 {
                        cancel_app_update(cancel_app.state::<UpdateState>()).unwrap();
                    }
                }
                Ok(())
            });
            let result = download_to_session(Some(root.join("cancel-cache")), app.state::<UpdateState>(), channel).await;
            assert_eq!(result.unwrap_err(), "CANCELLED");
            {
                let state = app.state::<UpdateState>();
                let session = state.lock().unwrap();
                assert!(!session.busy && session.downloaded.is_none() && session.cancel_trigger.is_none());
            }
            download_to_session(Some(root.join("cancel-cache")), app.state::<UpdateState>(), Channel::new(|_| Ok(()))).await.unwrap();
            assert_eq!(app.state::<UpdateState>().lock().unwrap().downloaded.as_ref().unwrap(), &target);
            println!("HTTPS update case passed: active cancellation and verified retry");
        });
    }
}
