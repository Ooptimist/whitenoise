//! A single presentation thread owns the entire ES3/D3D11 pipeline. The UI
//! sends the initial material atlas once. There is no frame readback or video.
use serde_json::Value;
use std::{
    ffi::{c_void, CStr, CString},
    io::Read,
    os::windows::ffi::OsStrExt,
    ptr,
    sync::{
        atomic::{AtomicBool, Ordering},
        mpsc, Arc, Mutex,
    },
    time::{Duration, Instant},
};
use tauri::{AppHandle, Manager, WebviewWindow};
use windows_sys::Win32::{Foundation::HWND, UI::WindowsAndMessaging::*};

extern "C" {
    fn wn_open(
        path: *const u16,
        hwnd: HWND,
        w: i32,
        h: i32,
        src: *const i8,
        error: *mut i8,
    ) -> *mut c_void;
    fn wn_mix(ptr: *mut c_void, data: *mut u8, size: usize) -> i32;
    fn wn_close(ptr: *mut c_void);
    fn wn_frame(
        ptr: *mut c_void,
        name: *const i8,
        data: *const u8,
        size: usize,
        time: f64,
        pixels: *mut u8,
        error: *mut i8,
    ) -> i32;
}
type Result<T> = std::result::Result<T, String>;
struct Driver(*mut c_void);
impl Drop for Driver {
    fn drop(&mut self) {
        unsafe { wn_close(self.0) }
    }
}
impl Driver {
    fn open(app: &AppHandle, hwnd: isize, w: i32, h: i32) -> Result<Self> {
        let assets = app.asset_resolver();
        let renderer = assets
            .get("farm3d.js".to_owned())
            .ok_or("Missing packaged renderer")?;
        let logic = assets
            .get("native-logic.js".to_owned())
            .ok_or("Missing scene simulation")?;
        let mut js = String::new();
        for src in [
            include_str!("../../tools/out/gles/constants.js"),
            include_str!("../../tools/out/gles/festival.js"),
            include_str!("native_runtime.js"),
            std::str::from_utf8(renderer.bytes()).map_err(|_| "Renderer UTF8")?,
            std::str::from_utf8(logic.bytes()).map_err(|_| "Simulation UTF8")?,
        ] {
            js.push_str(src);
            js.push('\n');
        }
        let js = CString::new(js).map_err(|_| "Invalid renderer")?;
        let path = app
            .path()
            .resource_dir()
            .map_err(|e| e.to_string())?
            .join("native/av_libglesv2.dll");
        let wide = path
            .as_os_str()
            .encode_wide()
            .chain(Some(0))
            .collect::<Vec<_>>();
        let mut err = [0i8; 2048];
        let p = unsafe {
            wn_open(
                wide.as_ptr(),
                hwnd as HWND,
                w,
                h,
                js.as_ptr(),
                err.as_mut_ptr(),
            )
        };
        if p.is_null() {
            return Err(unsafe { CStr::from_ptr(err.as_ptr()) }
                .to_string_lossy()
                .into_owned());
        }
        Ok(Self(p))
    }
    fn call(&self, name: &CStr, bytes: Option<&[u8]>, t: f64) -> Result<()> {
        let mut err = [0i8; 2048];
        let (data, len) = bytes.map_or((ptr::null(), 0), |b| (b.as_ptr(), b.len()));
        if unsafe {
            wn_frame(
                self.0,
                name.as_ptr(),
                data,
                len,
                t,
                ptr::null_mut(),
                err.as_mut_ptr(),
            )
        } == 0
        {
            return Err(unsafe { CStr::from_ptr(err.as_ptr()) }
                .to_string_lossy()
                .into_owned());
        }
        Ok(())
    }
    fn json(&self, name: &CStr, value: &Value) -> Result<()> {
        let data = CString::new(value.to_string()).map_err(|_| "Bad state")?;
        self.call(name, Some(data.as_bytes()), 0.)
    }
    fn geometry(&self, app: &AppHandle, id: &str, style: &str) -> Result<()> {
        if !matches!(style, "photo" | "blender") {
            return Ok(());
        }
        let assets = app.asset_resolver();
        if crate::scene_gpu::SCENES.contains(&id) {
            let data = assets.get(format!("{id}.dio")).ok_or("Missing DIO")?;
            let mesh = crate::scene_gpu::decode(data.bytes())?;
            let bytes = unsafe { std::slice::from_raw_parts(mesh.as_ptr().cast(), mesh.len() * 4) };
            return self.call(c"modelBytes", Some(bytes), 0.);
        }
        if !matches!(id, "farm" | "sea" | "town" | "camp" | "cabin" | "garden") {
            return Err("Unknown scene".into());
        }
        let base = match (id, style) {
            ("farm", "photo") => "photo".into(),
            ("farm", _) => "courtyard".into(),
            (_, "photo") => format!("{id}-photo"),
            _ => id.to_string(),
        };
        for ext in ["bin", "light"] {
            if ext == "light" && style != "photo" {
                break;
            }
            let data = assets.get(format!("{base}.{ext}")).ok_or("Missing yard")?;
            let mut buf = vec![];
            flate2::read::GzDecoder::new(data.bytes())
                .take(128 << 20)
                .read_to_end(&mut buf)
                .map_err(|e| e.to_string())?;
            self.call(c"modelBytes", Some(&buf), 0.)?;
        }
        Ok(())
    }
}

type Reply = tauri::async_runtime::Sender<Result<()>>;
enum Message {
    Image(Vec<u8>),
    Present(Reply),
    Detach(Value, Reply),
    Signal,
}
#[derive(Default)]
struct Shared {
    quit: AtomicBool,
    covered: AtomicBool,
    ready: AtomicBool,
    pending: Mutex<Option<Value>>,
}
struct Session {
    state: Arc<Shared>,
    sender: mpsc::SyncSender<Message>,
    hwnd: isize,
}
#[derive(Default)]
pub struct NativeWall(Mutex<Option<Session>>);

// Keep only the last pose on the host. Never keep geometry or texture bytes
// alive after the rendering thread exits.
#[derive(Default)]
pub struct Checkpoint(Mutex<Option<Value>>);
pub fn resume_pose(app: &AppHandle, snapshot: &mut Value) {
    if !snapshot["camera"].is_object() {
        return;
    }
    if let Ok(mut pose) = app.state::<Checkpoint>().0.lock() {
        if let Some(p) = pose
            .take()
            .filter(|p| p["scene"] == snapshot["recipe"]["scene"])
        {
            snapshot["recipe"]["clock"] = p["clock"].clone();
            snapshot["recipe"]["pets"] = p["pets"].clone();
            if p["yaw"].is_number() {
                snapshot["camera"]["yaw"] = p["yaw"].clone();
            }
            snapshot["renderStats"] = p["stats"].clone();
        }
    }
}
pub fn checkpoint(app: &AppHandle, mut pose: Value, frames: u64, seconds: f64) {
    pose["stats"] = serde_json::json!({"frames":frames,"seconds":seconds});
    if let Ok(mut lock) = app.state::<Checkpoint>().0.lock() {
        *lock = Some(pose);
    }
}
fn is_current(app: &AppHandle, s: &Arc<Shared>) -> bool {
    app.state::<NativeWall>()
        .0
        .lock()
        .is_ok_and(|guard| guard.as_ref().is_some_and(|r| Arc::ptr_eq(&r.state, s)))
}
pub fn ready(app: &AppHandle) -> bool {
    app.state::<NativeWall>().0.lock().is_ok_and(|guard| {
        guard
            .as_ref()
            .is_some_and(|r| r.state.ready.load(Ordering::Acquire))
    })
}
pub fn stop(app: &AppHandle) {
    if let Ok(mut guard) = app.state::<NativeWall>().0.lock() {
        if let Some(s) = guard.take() {
            s.state.quit.store(true, Ordering::Release);
            let _ = s.sender.try_send(Message::Signal);
            unsafe {
                ShowWindow(s.hwnd as HWND, SW_HIDE);
            }
        }
    }
}
pub fn covered(app: &AppHandle, value: bool) {
    if let Ok(guard) = app.state::<NativeWall>().0.lock() {
        if let Some(s) = guard.as_ref() {
            s.state.covered.store(value, Ordering::Release);
            let _ = s.sender.try_send(Message::Signal);
        }
    }
}
fn run(
    app: &AppHandle,
    state: &Arc<Shared>,
    hwnd: isize,
    config: Value,
    rx: mpsc::Receiver<Message>,
) -> Result<()> {
    let w = config["width"].as_i64().unwrap_or_default() as i32;
    let h = config["height"].as_i64().unwrap_or_default() as i32;
    let fps = config["fps"].as_u64().unwrap_or(12).clamp(1, 240);
    let frame = Duration::from_secs_f64(1. / fps as f64);
    if !(1..=8192).contains(&w) || !(1..=8192).contains(&h) || w * h > 16777216 {
        return Err("Invalid dimensions".into());
    }
    let gpu = Driver::open(app, hwnd, w, h)?;
    gpu.json(c"setup", &config)?;
    let reply = loop {
        if state.quit.load(Ordering::Acquire) {
            return Ok(());
        }
        match rx
            .recv_timeout(Duration::from_secs(30))
            .map_err(|_| "Interrupted upload")?
        {
            Message::Image(bytes) => gpu.call(c"supply", Some(&bytes), 0.)?,
            Message::Present(tx) => break tx,
            Message::Signal => {}
            Message::Detach(..) => return Err("Premature detach".into()),
        }
    };
    gpu.geometry(
        app,
        config["scene"].as_str().ok_or("Scene")?,
        config["style"].as_str().ok_or("Style")?,
    )?;
    gpu.call(c"begin", None, 0.)?;
    gpu.call(c"frame", None, 0.)?;
    let handle = app.clone();
    let active = state.clone();
    app.run_on_main_thread(move || {
        if is_current(&handle, &active) {
            if unsafe {
                SetWindowPos(
                    hwnd as HWND,
                    HWND_TOP,
                    0,
                    0,
                    0,
                    0,
                    SWP_NOACTIVATE | SWP_NOMOVE | SWP_NOSIZE | SWP_SHOWWINDOW,
                )
            } != 0
            {
                active.ready.store(true, Ordering::Release);
                let _ = reply.try_send(Ok(()));
                return;
            }
            stop(&handle);
        }
        let _ = reply.try_send(Err("Wallpaper cancelled".into()));
    })
    .map_err(|e| e.to_string())?;
    let mut detached = None;
    let mut frames = 0u64;
    let mut audio = false;
    let mut mix = vec![0u8; 16384];
    let start = Instant::now();
    let mut deadline = start + frame;
    loop {
        if state.quit.load(Ordering::Acquire) {
            return Ok(());
        }
        let hidden = state.covered.load(Ordering::Acquire);
        let wait = if hidden && audio {
            Duration::from_millis(100)
        } else if hidden {
            Duration::from_secs(3600)
        } else {
            deadline.saturating_duration_since(Instant::now())
        };
        match rx.recv_timeout(wait) {
            Ok(Message::Signal) => continue,
            Ok(Message::Detach(motion, tx)) => {
                let result = gpu.json(c"detach", &motion);
                if result.is_ok() {
                    detached = Some(Instant::now());
                    if let Ok(mut p) = app.state::<Checkpoint>().0.lock() {
                        p.take();
                    }
                }
                audio = result.is_ok() && motion["controls"].is_array();
                let _ = tx.try_send(result);
                continue;
            }
            Err(mpsc::RecvTimeoutError::Timeout) => {}
            _ => return Ok(()),
        }
        let hidden = state.covered.load(Ordering::Acquire);
        if hidden && !audio {
            continue;
        }
        if let Some(live) = state.pending.lock().map_err(|_| "State")?.take() {
            gpu.json(c"updateLive", &live)?;
        }
        gpu.call(
            if hidden { c"advanceOnly" } else { c"frame" },
            None,
            start.elapsed().as_secs_f64() * 1000.,
        )?;
        if let Some(since) = detached {
            if !hidden {
                frames += 1;
            }
            let len = unsafe { wn_mix(gpu.0, mix.as_mut_ptr(), mix.len()) };
            if len < 0 {
                return Err("Mix control failed".into());
            }
            if len > 0 {
                crate::native_audio::wall_mix(
                    app,
                    &mix[..len as usize],
                    frames,
                    since.elapsed().as_secs_f64(),
                )?;
            }
        }
        deadline += frame;
        if deadline < Instant::now() {
            deadline = Instant::now() + frame;
        }
    }
}

#[tauri::command]
pub fn start_native_wall(window: WebviewWindow, config: Value) -> Result<()> {
    let app = window.app_handle().clone();
    if window.label() != "main" || !crate::wallpaper::is_active(&app) {
        return Err("Wallpaper inactive".into());
    }
    let parent = window.hwnd().map_err(|e| e.to_string())?.0;
    let rect = &config["bounds"];
    let val = |i: usize| rect[i].as_i64().unwrap_or_default().clamp(-16384, 16384) as i32;
    let state = app.state::<NativeWall>();
    let mut guard = state.0.lock().map_err(|_| "State")?;
    if guard.is_some() {
        return Err("Already active".into());
    }
    let hwnd = unsafe {
        CreateWindowExW(
            WS_EX_NOACTIVATE,
            windows_sys::w!("STATIC"),
            ptr::null(),
            WS_CHILD | WS_CLIPSIBLINGS,
            val(0),
            val(1),
            val(2),
            val(3),
            parent,
            ptr::null_mut(),
            ptr::null_mut(),
            ptr::null(),
        )
    } as isize;
    if hwnd == 0 {
        return Err("No surface".into());
    }
    let (sender, rx) = mpsc::sync_channel(2);
    let shared = Arc::new(Shared::default());
    shared
        .covered
        .store(crate::wallpaper::covered(&app), Ordering::Release);
    *guard = Some(Session {
        state: shared.clone(),
        sender,
        hwnd,
    });
    drop(guard);
    let handle = app.clone();
    let result=std::thread::Builder::new().name("native-scene".into()).stack_size(8<<20).spawn(move||{
        let result=run(&handle,&shared,hwnd,config,rx);
        let app=handle.clone();
        let _=handle.run_on_main_thread(move||{
            if is_current(&app,&shared){
                stop(&app);
                if let Err(error)=result{
                    eprintln!("Native renderer: {error}");
                    if let Some(view)=app.get_webview_window("main"){
                        let _=view.eval(format!("window.dispatchEvent(new CustomEvent('nativewallfailed',{{detail:{}}}))",Value::String(error)));
                    }else{
                        let _=crate::wallpaper::restore_if_active(&app,true);
                    }
                }
            }
            unsafe{DestroyWindow(hwnd as HWND);}
        });
    });
    if let Err(e) = result {
        stop(&app);
        unsafe {
            DestroyWindow(hwnd as HWND);
        }
        return Err(e.to_string());
    }
    Ok(())
}

#[tauri::command]
pub async fn native_wall_image(
    window: WebviewWindow,
    request: tauri::ipc::Request<'_>,
) -> Result<()> {
    let tauri::ipc::InvokeBody::Raw(bytes) = request.body() else {
        return Err("Missing pixels".into());
    };
    if bytes.len() > 64 << 20 {
        return Err("Texture size".into());
    }
    let sender = window
        .state::<NativeWall>()
        .0
        .lock()
        .map_err(|_| "State")?
        .as_ref()
        .ok_or("Closed")?
        .sender
        .clone();
    let bytes = bytes.clone();
    tauri::async_runtime::spawn_blocking(move || sender.send(Message::Image(bytes)))
        .await
        .map_err(|e| e.to_string())?
        .map_err(|_| "Cancelled".into())
}
#[tauri::command]
pub async fn present_native_wall(window: WebviewWindow) -> Result<()> {
    let sender = window
        .state::<NativeWall>()
        .0
        .lock()
        .map_err(|_| "State")?
        .as_ref()
        .ok_or("Closed")?
        .sender
        .clone();
    let (tx, mut rx) = tauri::async_runtime::channel(1);
    tauri::async_runtime::spawn_blocking(move || sender.send(Message::Present(tx)))
        .await
        .map_err(|e| e.to_string())?
        .map_err(|_| "Cancelled")?;
    rx.recv().await.ok_or("Renderer failed")?
}
#[tauri::command]
pub fn update_native_wall(window: WebviewWindow, live: Option<Value>) -> Result<()> {
    if let Some(live) = live {
        let state = window.state::<NativeWall>();
        let lock = state.0.lock().map_err(|_| "State")?;
        *lock
            .as_ref()
            .ok_or("Inactive")?
            .state
            .pending
            .lock()
            .map_err(|_| "Update")? = Some(live);
    } else {
        stop(window.app_handle());
    }
    Ok(())
}

// Muted wallpaper does not need to keep an audio device open. Its resume
// state must outlive the native surface, including an Explorer restart.
struct Silent {
    snapshot: Value,
    phase: f64,
    since: Instant,
    waking: bool,
    shuffle: bool,
}
#[derive(Default)]
pub struct Sleeping(Mutex<Option<Silent>>);

pub fn wake_silent(app: &AppHandle, shuffle: bool) -> Option<bool> {
    let state = app.state::<Sleeping>();
    let mut lock = state.0.lock().ok()?;
    let s = lock.as_mut()?;
    s.shuffle |= shuffle;
    Some(!std::mem::replace(&mut s.waking, true))
}
pub fn wake_failed(app: &AppHandle) {
    if let Ok(mut lock) = app.state::<Sleeping>().0.lock() {
        if let Some(s) = lock.as_mut() {
            s.waking = false;
        }
    }
}
pub fn unmute(app: &AppHandle) -> bool {
    if let Ok(mut lock) = app.state::<Sleeping>().0.lock() {
        if let Some(s) = lock.as_mut() {
            let muted = !s.snapshot["recipe"]["muted"].as_bool().unwrap_or_default();
            s.snapshot["recipe"]["muted"] = Value::Bool(muted);
            drop(lock);
            crate::sync_tray_state(app.clone(), muted);
            crate::native_audio::wake(app, false);
            return true;
        }
    }
    false
}
pub fn take_silent(app: &AppHandle) -> Option<Value> {
    let s = app.state::<Sleeping>().0.lock().ok()?.take()?;
    let elapsed = s.since.elapsed().as_secs_f64();
    Some(
        serde_json::json!({"id":0,"elapsed":elapsed,"time":s.phase+elapsed,"snapshot":s.snapshot,"shuffle":s.shuffle,"parked":elapsed,"peak":0.}),
    )
}

#[tauri::command]
pub async fn detach_native_wall(
    window: WebviewWindow,
    motion: Value,
    silent: Option<Value>,
    phase: f64,
) -> Result<()> {
    let app = window.app_handle().clone();
    if !ready(&app) || window.label() != "main" || !crate::wallpaper::is_active(&app) {
        return Err("Wallpaper inactive".into());
    }
    let sender = window
        .state::<NativeWall>()
        .0
        .lock()
        .map_err(|_| "State")?
        .as_ref()
        .ok_or("Closed")?
        .sender
        .clone();
    let (tx, mut rx) = tauri::async_runtime::channel(1);
    sender
        .try_send(Message::Detach(motion, tx))
        .map_err(|_| "Renderer busy")?;
    rx.recv().await.ok_or("Renderer failed")??;
    if let Some(snapshot) = silent {
        let view = app.get_webview("main").ok_or("Missing UI")?;
        let (tx, mut rx) = tauri::async_runtime::channel(1);
        window
            .run_on_main_thread(move || {
                if !ready(&app) || !crate::wallpaper::is_active(&app) {
                    return;
                }
                if let Ok(mut lock) = app.state::<Sleeping>().0.lock() {
                    *lock = Some(Silent {
                        snapshot,
                        phase,
                        since: Instant::now(),
                        waking: false,
                        shuffle: false,
                    });
                    if view.close().is_err() {
                        *lock = None;
                        return;
                    }
                    let _ = tx.try_send(());
                }
            })
            .map_err(|e| e.to_string())?;
        rx.recv().await.ok_or("Can't close UI")?;
    }
    Ok(())
}
