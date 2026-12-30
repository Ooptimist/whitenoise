//! Windows mixer. Built-in loops stream independently. Only impulse responses,
//! cues and non-streamable audio are transferred through the staging buffer.
use crate::audio_stream::Stream;
use serde::Deserialize;
use std::sync::Mutex;
use tauri::{Manager, State};
use web_audio_api::{
    context::{AudioContext, AudioContextLatencyCategory, AudioContextOptions, BaseAudioContext},
    node::{
        AnalyserNode, AudioBufferSourceNode, AudioNode, BiquadFilterNode, BiquadFilterType,
        GainNode, StereoPannerNode,
    },
    AudioBuffer,
};

#[derive(Default)]
pub struct Mixer(Mutex<Option<Session>>);
struct Session {
    id: u32,
    rate: u32,
    samples: usize,
    buffers: Vec<AudioBuffer>,
    engine: Option<Engine>,
    control: Option<Control>,
}

#[derive(Deserialize, Clone, Copy, Default)]
pub struct Params {
    level: f32,
    pan: f32,
    air: f32,
    space: f32,
}
#[derive(Deserialize)]
pub struct Start {
    file: Option<String>,
    cue: bool,
    offset: f64,
    gain: f32,
    params: Params,
}

struct Voice {
    stream: Option<Stream>,
    source: AudioBufferSourceNode,
    input: GainNode,
    cue_until: Option<f64>,
    level: GainNode,
    air: BiquadFilterNode,
    pan: StereoPannerNode,
    space: GainNode,
    prev: Params,
}

impl Voice {
    fn set(&mut self, p: Params, t: f64, initial: bool) {
        let last = self.prev;
        for (param, value, old, smooth) in [
            (self.level.gain(), p.level.clamp(0., 8.), last.level, 0.1),
            (self.pan.pan(), p.pan.clamp(-1., 1.), last.pan, 0.08),
            (
                self.air.frequency(),
                p.air.clamp(0., 24000.),
                last.air,
                0.12,
            ),
            (self.space.gain(), p.space.clamp(0., 1.), last.space, 0.14),
        ] {
            if initial {
                param.set_value(value);
            } else if value != old {
                param.set_target_at_time(value, t, smooth);
            }
        }
        self.prev = p;
    }
}

struct Engine {
    park: Option<Park>,
    ctx: AudioContext,
    voices: Vec<Voice>,
    master: GainNode,
    fade: GainNode,
    meter: AnalyserNode,
    started: f64,
    volume: f32,
}

impl Drop for Engine {
    fn drop(&mut self) {
        // Closing a failed device can block. Never join the backend on the UI thread.
        self.ctx.close_sync();
    }
}
fn retire(old: Option<Session>, fade: bool) {
    if let Some(s) = old {
        std::thread::spawn(move || {
            if let Some(engine) = &s.engine {
                if fade {
                    let t = engine.ctx.current_time();
                    engine
                        .fade
                        .gain()
                        .cancel_and_hold_at_time(t)
                        .linear_ramp_to_value_at_time(0., t + 0.12);
                    std::thread::sleep(std::time::Duration::from_millis(190));
                }
            }
            drop(s);
        });
    }
}

fn filter(
    ctx: &AudioContext,
    kind: BiquadFilterType,
    frequency: f32,
    q: f32,
    gain: f32,
) -> BiquadFilterNode {
    let mut f = ctx.create_biquad_filter();
    f.set_type(kind);
    f.frequency().set_value(frequency);
    f.q().set_value(q);
    f.gain().set_value(gain);
    f
}

impl Engine {
    fn open(
        rate: u32,
        tone: &str,
        impulse: AudioBuffer,
        loops: Vec<AudioBuffer>,
        folder: std::path::PathBuf,
        tracks: Vec<Start>,
        volume: f32,
    ) -> Result<Self, String> {
        let opening = std::time::Instant::now();
        use BiquadFilterType::*;
        let ctx = AudioContext::try_new(AudioContextOptions {
            latency_hint: AudioContextLatencyCategory::Playback,
            sample_rate: Some(rate as f32),
            ..Default::default()
        })
        .map_err(|e| e.to_string())?;
        if ctx.sample_rate() != rate as f32 {
            ctx.close_sync();
            return Err("Output sample rate changed".into());
        }
        let mut e = Self {
            park: None,
            voices: Vec::new(),
            master: ctx.create_gain(),
            fade: ctx.create_gain(),
            meter: ctx.create_analyser(),
            started: 0.,
            volume,
            ctx,
        };
        let ctx = &e.ctx;
        // Same signal order, tone presets, impulse response and dynamics as AE.init.
        let (bass, low, mid, presence, cut) = match tone {
            "sleep" => (145., 1.8, 2600., -2.4, 3600.),
            "warm" => (180., 2.2, 2800., -1.6, 9200.),
            _ => (180., 0., 2800., 0., 20000.),
        };
        let bus = filter(ctx, Lowshelf, bass, 1., low);
        let peak = filter(ctx, Peaking, mid, 0.85, presence);
        let lp = filter(ctx, Lowpass, cut, 0.55, 0.);
        let comp = ctx.create_dynamics_compressor();
        comp.threshold().set_value(-14.);
        comp.knee().set_value(18.);
        comp.ratio().set_value(3.);
        comp.attack().set_value(0.015);
        comp.release().set_value(0.22);
        e.master.gain().set_value(volume);
        e.fade.gain().set_value(0.);
        bus.connect(&peak);
        peak.connect(&lp);
        lp.connect(&e.master);
        e.master.connect(&comp);
        comp.connect(&e.fade);
        e.fade.connect(&e.meter);
        // Automated checks exercise the real device with a silent final gain.
        let output = ctx.create_gain();
        if std::env::var_os("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS").is_some_and(|s| {
            s.to_string_lossy()
                .split_whitespace()
                .any(|arg| arg == "--mute-audio")
        }) {
            output.gain().set_value(0.);
        }
        e.meter.connect(&output);
        output.connect(&ctx.destination());
        let verb = ctx.create_gain();
        verb.gain().set_value(0.54);
        let mut cv = ctx.create_convolver();
        cv.set_buffer(impulse);
        let hp = filter(ctx, Highpass, 140., 0.7, 0.);
        let vlp = filter(ctx, Lowpass, 4200., 0.65, 0.);
        verb.connect(&cv);
        cv.connect(&hp);
        hp.connect(&vlp);
        vlp.connect(&bus);
        let mut buffers = loops.into_iter();
        for track in &tracks {
            let stream = track
                .file
                .as_deref()
                .map(|file| Stream::new(&folder, file, rate, track.offset))
                .transpose()?;
            let mut v = Voice {
                stream,
                source: ctx.create_buffer_source(),
                input: ctx.create_gain(),
                cue_until: track.cue.then_some(0.),
                level: ctx.create_gain(),
                air: filter(ctx, Lowpass, 20000., 0.5, 0.),
                pan: ctx.create_stereo_panner(),
                space: ctx.create_gain(),
                prev: Params::default(),
            };
            if v.stream.is_none() {
                v.source.set_buffer(buffers.next().ok_or("Missing PCM")?);
            }
            v.source.set_loop(true);
            v.input.gain().set_value(track.gain.clamp(0., 64.));
            v.source.connect(&v.input);
            v.input.connect(&v.level);
            v.level.connect(&v.air);
            v.air.connect(&v.pan);
            v.pan.connect(&bus);
            v.pan.connect(&v.space);
            v.space.connect(&verb);
            v.set(track.params, 0., true);
            e.voices.push(v);
        }
        let lag = opening.elapsed().as_secs_f64();
        e.started = ctx.current_time() - lag;
        let at = ctx.current_time() + 0.12;
        for (v, track) in e.voices.iter_mut().zip(&tracks) {
            if let Some(stream) = &mut v.stream {
                stream.start(ctx, &v.input, lag + 0.12, at)?;
            } else if !track.cue {
                let duration = v.source.buffer().unwrap().duration();
                v.source
                    .start_at_with_offset(ctx.current_time(), (track.offset + lag) % duration);
            }
        }
        Ok(e)
    }

    fn update(&mut self, params: &[Params], volume: f32, activate: bool) -> Result<f64, String> {
        if params.len() != self.voices.len() {
            return Err("Scene changed".into());
        }
        let t = self.ctx.current_time();
        if activate {
            self.fade
                .gain()
                .set_value_at_time(0., t)
                .linear_ramp_to_value_at_time(1., t + 0.12);
        }
        if self.volume != volume {
            self.master.gain().set_target_at_time(volume, t, 0.05);
            self.volume = volume;
        }
        for (v, &p) in self.voices.iter_mut().zip(params) {
            v.set(p, t, false);
        }
        Ok(t - self.started)
    }
}

// Control page layout (32-bit words, aligned): sequence, playback milliseconds,
// then level/pan/air/space for each voice. The renderer never writes audio frames.
// The view belongs to this handle independently of the COM object's STA lifetime.
use std::sync::atomic::{AtomicU32, Ordering};
use windows_sys::Win32::System::Memory::{
    MapViewOfFile, UnmapViewOfFile, FILE_MAP_WRITE, MEMORY_MAPPED_VIEW_ADDRESS,
};
const SLOTS: usize = 2 + 24 * 4;
struct Control(MEMORY_MAPPED_VIEW_ADDRESS);
// The mapping is owned by a single reader. Only atomic word accesses cross processes.
unsafe impl Send for Control {}
impl Drop for Control {
    fn drop(&mut self) {
        unsafe {
            UnmapViewOfFile(self.0);
        }
    }
}
impl Control {
    fn open(buf: &ICoreWebView2SharedBuffer) -> windows_core::Result<Self> {
        unsafe {
            let mut handle = Default::default();
            buf.FileMappingHandle(&mut handle)?;
            let view = MapViewOfFile(handle.0, FILE_MAP_WRITE, 0, 0, SLOTS * 4);
            if view.Value.is_null() {
                return Err(windows_core::Error::from_thread());
            }
            Ok(Self(view))
        }
    }

    fn run(self, app: tauri::AppHandle, id: u32) {
        let mixer = app.state::<Mixer>();
        // MapViewOfFile provides an aligned mapping of exactly SLOTS * 4 bytes.
        let words = unsafe { std::slice::from_raw_parts(self.0.Value.cast::<AtomicU32>(), SLOTS) };
        let mut last_clock = 0.;
        let mut last_progress = std::time::Instant::now();
        let mut last = 0;
        let mut params = [Params::default(); 24];
        loop {
            std::thread::sleep(std::time::Duration::from_millis(90));
            let Ok(mut session) = mixer.0.lock() else {
                break;
            };
            let Some(engine) = session
                .as_mut()
                .filter(|s| s.id == id)
                .and_then(|s| s.engine.as_mut())
            else {
                break;
            };
            let now = engine.ctx.current_time();
            if now > last_clock {
                last_clock = now;
                last_progress = std::time::Instant::now();
            }
            if last_progress.elapsed().as_secs() > 3
                || engine.voices.iter_mut().any(|v| {
                    v.stream
                        .as_mut()
                        .is_some_and(|s| s.pump(&engine.ctx, &v.input).is_err())
                })
            {
                let parked = engine.park.is_some();
                drop(session);
                if parked {
                    wake(&app, false);
                }
                break;
            }
            if engine.park.is_some() {
                engine.run_parked();
                continue;
            }
            let elapsed = engine.ctx.current_time() - engine.started;
            words[1].store((elapsed * 1000.) as u32, Ordering::Release);
            let seq = words[0].load(Ordering::Acquire);
            if seq == last || seq & 1 != 0 {
                continue;
            }
            let data = &mut params[..engine.voices.len()];
            for (p, block) in data.iter_mut().zip(words[2..].chunks_exact(4)) {
                let read = |i: usize| f32::from_bits(block[i].load(Ordering::Relaxed));
                *p = Params {
                    level: read(0),
                    pan: read(1),
                    air: read(2),
                    space: read(3),
                };
            }
            std::sync::atomic::fence(Ordering::SeqCst);
            if words[0].load(Ordering::Acquire) != seq
                || data.iter().any(|p| {
                    ![p.level, p.pan, p.air, p.space]
                        .iter()
                        .all(|x| x.is_finite())
                })
            {
                continue;
            }
            last = seq;
            let _ = engine.update(data, engine.volume, false);
        }
    }
}

// The COM object never leaves the WebView's STA. JS gets one reusable writable
// staging area and awaits the copy acknowledgement before reusing it.
use webview2_com::Microsoft::Web::WebView2::Win32::{
    ICoreWebView2Environment12, ICoreWebView2SharedBuffer, ICoreWebView2_17,
    COREWEBVIEW2_SHARED_BUFFER_ACCESS_READ_WRITE,
};
use windows_core::{Interface, HSTRING};
thread_local! {
    static STAGING:std::cell::RefCell<Option<(u32,usize,ICoreWebView2SharedBuffer)>>=const{std::cell::RefCell::new(None)};
}
fn release(window: &tauri::WebviewWindow, id: u32) {
    let _ = window.with_webview(move |_| {
        STAGING.with_borrow_mut(|slot| {
            if slot.as_ref().is_some_and(|s| s.0 == id) {
                slot.take();
            }
        })
    });
}

#[tauri::command]
pub async fn loop_prepare(
    window: tauri::WebviewWindow,
    mixer: State<'_, Mixer>,
    id: u32,
    rate: u32,
    capacity: usize,
) -> Result<(), String> {
    if !(22050..=96000).contains(&rate) || !(1..=4 * 1024 * 1024).contains(&capacity) {
        return Err("Unsupported output format".into());
    }
    let old = mixer.0.lock().map_err(|_| "Busy")?.replace(Session {
        id,
        rate,
        samples: 0,
        buffers: vec![],
        engine: None,
        control: None,
    });
    retire(old, false);
    let (tx, mut rx) = tauri::async_runtime::channel(1);
    window
        .with_webview(move |view| {
            let result = (|| -> windows_core::Result<Control> {
                unsafe {
                    let core = view
                        .controller()
                        .CoreWebView2()?
                        .cast::<ICoreWebView2_17>()?;
                    let env = core.Environment()?.cast::<ICoreWebView2Environment12>()?;
                    let page = env.CreateSharedBuffer((SLOTS * 4) as u64)?;
                    let control = Control::open(&page)?;
                    let info = HSTRING::from(format!(r#"{{"audioControl":{id}}}"#));
                    core.PostSharedBufferToScript(
                        &page,
                        COREWEBVIEW2_SHARED_BUFFER_ACCESS_READ_WRITE,
                        &info,
                    )?;
                    let buf = env.CreateSharedBuffer((capacity * 4) as u64)?;
                    let info = HSTRING::from(format!(r#"{{"audioTransfer":{id}}}"#));
                    core.PostSharedBufferToScript(
                        &buf,
                        COREWEBVIEW2_SHARED_BUFFER_ACCESS_READ_WRITE,
                        &info,
                    )?;
                    STAGING.with_borrow_mut(|slot| *slot = Some((id, capacity, buf)));
                    Ok(control)
                }
            })();
            let _ = tx.try_send(result.map_err(|e| e.to_string()));
        })
        .map_err(|e| e.to_string())?;
    let control = rx.recv().await.ok_or("Window closed")??;
    let mut lock = mixer.0.lock().map_err(|_| "Busy")?;
    lock.as_mut()
        .filter(|s| s.id == id)
        .ok_or("Expired transfer")?
        .control = Some(control);
    Ok(())
}

#[tauri::command]
pub async fn loop_pcm(
    window: tauri::WebviewWindow,
    mixer: State<'_, Mixer>,
    id: u32,
    index: usize,
    ch: usize,
    n: usize,
) -> Result<(), String> {
    if !(1..=2).contains(&ch) || n == 0 || n % ch != 0 || index > 24 || n > 4 * 1024 * 1024 {
        return Err("Invalid PCM dimensions".into());
    }
    let (tx, mut rx) = tauri::async_runtime::channel(1);
    window
        .with_webview(move |_| {
            let result = STAGING.with_borrow(|slot| -> Result<Vec<Vec<f32>>, String> {
                let (_, _, shared) = slot
                    .as_ref()
                    .filter(|s| s.0 == id && s.1 >= n)
                    .ok_or("Expired upload")?;
                let mut data = std::ptr::null_mut();
                // The shared COM object owns a mapping of capacity * 4 bytes. Bounds
                // come from native state, never from data inside the mapping.
                unsafe { shared.Buffer(&mut data) }.map_err(|e| e.to_string())?;
                if data.is_null() {
                    return Err("No shared buffer".into());
                }
                let mut planes = Vec::with_capacity(ch);
                for channel in 0..ch {
                    let mut plane = vec![0f32; n / ch];
                    let bytes = plane.len() * 4;
                    unsafe {
                        std::ptr::copy_nonoverlapping(
                            data.add(channel * bytes),
                            plane.as_mut_ptr().cast::<u8>(),
                            bytes,
                        );
                    }
                    planes.push(plane);
                }
                Ok(planes)
            });
            let _ = tx.try_send(result);
        })
        .map_err(|e| e.to_string())?;
    let planes = rx.recv().await.ok_or("Window closed")??;
    if !planes
        .iter()
        .flatten()
        .all(|v| v.is_finite() && v.abs() <= 64.)
    {
        return Err("Invalid sample".into());
    }
    let mut lock = mixer.0.lock().map_err(|_| "Busy")?;
    let s = lock
        .as_mut()
        .filter(|s| s.id == id && s.engine.is_none())
        .ok_or("Expired transfer")?;
    if s.buffers.len() != index
        || s.samples + n > 24 * 1024 * 1024
        || (index == 0 && (ch != 2 || n > 4 * s.rate as usize))
    {
        return Err("Invalid recording".into());
    }
    s.buffers.push(AudioBuffer::from(planes, s.rate as f32));
    s.samples += n;
    Ok(())
}

#[tauri::command]
pub async fn loop_start(
    window: tauri::WebviewWindow,
    mixer: State<'_, Mixer>,
    id: u32,
    tone: String,
    tracks: Vec<Start>,
    volume: f32,
) -> Result<(), String> {
    release(&window, id);
    let (rate, mut data, control) = {
        let mut lock = mixer.0.lock().map_err(|_| "Busy")?;
        let s = lock
            .as_mut()
            .filter(|s| s.id == id && s.engine.is_none())
            .ok_or("Expired session")?;
        if tracks.is_empty()
            || tracks.len() > 24
            || tracks.iter().any(|t| t.cue && t.file.is_some())
            || tracks.iter().filter(|t| t.file.is_none()).count() + 1 != s.buffers.len()
            || tracks.iter().any(|v| !(0.0..=600.).contains(&v.offset))
        {
            return Err("Invalid tracks".into());
        }
        (
            s.rate,
            std::mem::take(&mut s.buffers),
            s.control.take().ok_or("No control page")?,
        )
    };
    let ir = data.remove(0);
    let folder = window
        .path()
        .resource_dir()
        .map_err(|e| e.to_string())?
        .join("audio");
    let engine = tauri::async_runtime::spawn_blocking(move || {
        Engine::open(rate, &tone, ir, data, folder, tracks, volume.clamp(0., 1.))
    })
    .await
    .map_err(|_| "Output unavailable")??;
    let mut lock = mixer.0.lock().map_err(|_| "Busy")?;
    lock.as_mut()
        .filter(|s| s.id == id)
        .ok_or("Expired session")?
        .engine = Some(engine);
    let app = window.app_handle().clone();
    std::thread::spawn(move || control.run(app, id));
    Ok(())
}

#[tauri::command]
pub fn loop_mix(
    mixer: State<'_, Mixer>,
    id: u32,
    params: Vec<Params>,
    volume: f32,
    activate: bool,
) -> Result<f64, String> {
    let mut lock = mixer.0.lock().map_err(|_| "Busy")?;
    lock.as_mut()
        .filter(|s| s.id == id)
        .and_then(|s| s.engine.as_mut())
        .ok_or("Expired mixer")?
        .update(&params, volume.clamp(0., 1.), activate)
}

#[tauri::command]
pub fn loop_cue(
    mixer: State<'_, Mixer>,
    id: u32,
    index: usize,
    offset: f64,
    delay: f64,
    single: bool,
) -> Result<(), String> {
    let mut lock = mixer.0.lock().map_err(|_| "Busy")?;
    let e = lock
        .as_mut()
        .filter(|s| s.id == id)
        .and_then(|s| s.engine.as_mut())
        .ok_or("Expired mixer")?;
    let v = e.voices.get_mut(index).ok_or("Unknown cue")?;
    play_cue(&e.ctx, v, offset, delay, single)
}

fn play_cue(
    ctx: &AudioContext,
    v: &mut Voice,
    offset: f64,
    delay: f64,
    single: bool,
) -> Result<(), String> {
    let until = v.cue_until.as_mut().ok_or("Not a cue")?;
    let start = ctx.current_time() + delay.clamp(0., 2.);
    if single && *until > start {
        return Ok(());
    }
    let buffer = v.source.buffer().ok_or("Missing cue")?;
    if offset < 0. || offset >= buffer.duration() {
        return Err("Invalid cue offset".into());
    }
    *until = start + buffer.duration() - offset;
    let mut node = ctx.create_buffer_source();
    node.set_buffer(buffer.clone());
    node.connect(&v.input);
    node.start_at_with_offset(start, offset);
    Ok(())
}

// A parked session lives in the process that owns the tray, independently of
// the WebView. The native window stays alive so taskbar/Explorer still work.
#[derive(Deserialize)]
pub struct Schedule {
    ambient: Option<u32>,
    every: f64,
    next: f64,
    offset: f64,
    steady: bool,
    single: bool,
}
struct Park {
    snapshot: serde_json::Value,
    plan: Vec<Schedule>,
    since: f64,
    phase: f64,
    seed: u32,
    muted: bool,
    waking: bool,
    shuffle: bool,
}
impl Engine {
    fn run_parked(&mut self) {
        let Some(p) = &mut self.park else { return };
        let now = self.ctx.current_time();
        let time = (p.phase + now - p.since) as f32;
        let spatial = p.snapshot["recipe"]["spatial"]
            .as_str()
            .unwrap_or("binaural");
        for (v, s) in self.voices.iter_mut().zip(&mut p.plan) {
            // Match ambient drift and air attenuation in update() / AE.setSource.
            if let Some(i) = s.ambient {
                let mut a = v.prev;
                match spatial {
                    "binaural" => {
                        a.pan = (time * 0.19 + i as f32 * 1.7).sin() * 0.2;
                        a.air = 20000. - 15800. * (0.15 * 0.78 + a.pan.abs() * 0.28 * 0.45);
                        a.space = 0.15 * 0.24 + a.pan.abs() * 0.06;
                    }
                    "stereo" => a.pan = (time * 0.14 + i as f32 * 1.9).sin() * 0.09,
                    _ => {}
                }
                v.set(a, now, false);
            }
            if s.every > 0. && now - p.since >= s.next {
                p.seed = p.seed.wrapping_mul(1664525).wrapping_add(1013904223);
                let scale = if s.steady {
                    1.
                } else {
                    0.6 + 0.8 * (p.seed as f64 / u32::MAX as f64)
                };
                s.next = now - p.since + s.every * scale;
                let _ = play_cue(&self.ctx, v, s.offset, 0.02, s.single);
            }
        }
    }
}

#[tauri::command]
pub async fn loop_park(
    window: tauri::WebviewWindow,
    id: u32,
    snapshot: serde_json::Value,
    plan: Vec<Schedule>,
    phase: f64,
) -> Result<(), String> {
    let app = window.app_handle().clone();
    let wallpaper = crate::native_wall::ready(&app) && crate::wallpaper::is_active(&app);
    if window.label() != "main"
        || (!wallpaper && crate::wallpaper::is_active(&app))
        || app.tray_by_id(crate::wallpaper::TRAY_ID).is_none()
        || (!wallpaper
            && window.is_visible().unwrap_or(true)
            && !window.is_minimized().unwrap_or(false))
    {
        return Err("Window active".into());
    }
    let mixer = app.state::<Mixer>();
    {
        let mut lock = mixer.0.lock().map_err(|_| "Busy")?;
        let e = lock
            .as_mut()
            .filter(|s| s.id == id)
            .and_then(|s| s.engine.as_mut())
            .ok_or("Session expired")?;
        if e.park.is_some() || plan.len() != e.voices.len() || !snapshot["recipe"].is_object() {
            return Err("Invalid background mix".into());
        }
        e.park = Some(Park {
            snapshot,
            plan,
            since: e.ctx.current_time(),
            phase,
            seed: id,
            muted: false,
            waking: false,
            shuffle: false,
        });
    }
    let view = app.get_webview("main").ok_or("No webview")?;
    // Check the real window again on the UI thread. A restore may race IPC.
    let (tx, mut rx) = tauri::async_runtime::channel(1);
    let handle = app.clone();
    window
        .run_on_main_thread(move || {
            let w = view.window();
            let ok = if wallpaper {
                crate::native_wall::ready(&handle) && crate::wallpaper::is_active(&handle)
            } else {
                (!w.is_visible().unwrap_or(true) || w.is_minimized().unwrap_or(false))
                    && !crate::wallpaper::is_active(&handle)
            } && view.close().is_ok();
            let _ = tx.try_send(ok);
        })
        .map_err(|err| err.to_string())?;
    if rx.recv().await != Some(true) {
        if let Ok(mut lock) = mixer.0.lock() {
            if let Some(e) = lock
                .as_mut()
                .filter(|s| s.id == id)
                .and_then(|s| s.engine.as_mut())
            {
                e.park = None;
            }
        }
        return Err("Window restored".into());
    }
    Ok(())
}

pub fn wake(app: &tauri::AppHandle, shuffle: bool) {
    if app.get_webview("main").is_some() {
        return;
    }
    let Some(window) = app.get_window("main") else {
        return;
    };
    if let Some(first) = crate::native_wall::wake_silent(app, shuffle) {
        if !first {
            return;
        }
    } else {
        let mixer = app.state::<Mixer>();
        let Ok(mut lock) = mixer.0.lock() else { return };
        let Some(p) = lock
            .as_mut()
            .and_then(|s| s.engine.as_mut())
            .and_then(|e| e.park.as_mut())
        else {
            return;
        };
        p.shuffle |= shuffle;
        if p.waking {
            return;
        }
        p.waking = true;
    }
    // WebView2 creation must not synchronously block the Windows event callback.
    let app = app.clone();
    std::thread::spawn(move || {
        let builder = tauri::WebviewBuilder::from_config(&app.config().app.windows[0])
            .initialization_script("window.__wnResume=true;")
            .auto_resize();
        let size = window
            .inner_size()
            .ok()
            .filter(|s| s.width > 0 && s.height > 0)
            .unwrap_or(tauri::PhysicalSize::new(1280, 850));
        if let Err(err) = window.add_child(builder, tauri::PhysicalPosition::new(0, 0), size) {
            eprintln!("Failed to restore view: {err}");
            crate::native_wall::wake_failed(&app);
            if let Ok(mut lock) = app.state::<Mixer>().0.lock() {
                if let Some(p) = lock
                    .as_mut()
                    .and_then(|s| s.engine.as_mut())
                    .and_then(|e| e.park.as_mut())
                {
                    p.waking = false;
                }
            }
        }
    });
}

pub fn toggle_mute(app: &tauri::AppHandle) -> bool {
    let mixer = app.state::<Mixer>();
    let muted = {
        let Ok(mut lock) = mixer.0.lock() else {
            return false;
        };
        let Some(e) = lock.as_mut().and_then(|s| s.engine.as_mut()) else {
            return false;
        };
        let Some(p) = e.park.as_mut() else {
            return false;
        };
        p.muted = !p.muted;
        e.master.gain().set_target_at_time(
            if p.muted { 0. } else { e.volume },
            e.ctx.current_time(),
            0.05,
        );
        p.muted
    };
    crate::sync_tray_state(app.clone(), muted);
    true
}

#[tauri::command]
pub fn loop_resume(app: tauri::AppHandle, mixer: State<'_, Mixer>) -> Option<serde_json::Value> {
    if let Some(mut data) = crate::native_wall::take_silent(&app) {
        crate::native_wall::resume_pose(&app, &mut data["snapshot"]);
        data["wallpaper"] = crate::wallpaper::is_active(&app).into();
        return Some(data);
    }
    let mut lock = mixer.0.lock().ok()?;
    let session = lock.as_mut()?;
    let e = session.engine.as_mut()?;
    let p = e.park.as_mut()?;
    let now = e.ctx.current_time();
    let mut signal = [0f32; 2048];
    e.meter.get_float_time_domain_data(&mut signal);
    let peak = signal.iter().fold(0f32, |m, x| m.max(x.abs()));
    p.snapshot["recipe"]["muted"] = p.muted.into();
    crate::native_wall::resume_pose(&app, &mut p.snapshot);
    Some(
        serde_json::json!({"wallpaper":crate::wallpaper::is_active(&app),"id":session.id,"elapsed":now-e.started,"time":p.phase+now-p.since,
        "snapshot":p.snapshot,"shuffle":p.shuffle,"peak":peak,"parked":now-p.since}),
    )
}

#[tauri::command]
pub fn loop_meter(mixer: State<'_, Mixer>, id: u32) -> Result<(f64, f32), String> {
    let mut lock = mixer.0.lock().map_err(|_| "Busy")?;
    let e = lock
        .as_mut()
        .filter(|s| s.id == id)
        .and_then(|s| s.engine.as_mut())
        .ok_or("Expired mixer")?;
    let mut samples = [0f32; 2048];
    e.meter.get_float_time_domain_data(&mut samples);
    Ok((
        e.ctx.current_time() - e.started,
        (samples.iter().map(|v| v * v).sum::<f32>() / 2048.).sqrt(),
    ))
}

#[tauri::command]
pub fn loop_stop(window: tauri::WebviewWindow, mixer: State<'_, Mixer>, id: u32, fade: bool) {
    release(&window, id);
    if let Ok(mut lock) = mixer.0.lock() {
        if lock.as_ref().is_some_and(|s| s.id == id) {
            retire(lock.take(), fade)
        }
    }
}

#[derive(Deserialize)]
struct WallMix {
    pose: Option<serde_json::Value>,
    params: Vec<Params>,
    cues: Vec<(usize, f64, f64, bool)>,
}

pub fn wall_mix(
    app: &tauri::AppHandle,
    bytes: &[u8],
    frames: u64,
    seconds: f64,
) -> Result<(), String> {
    let mix: WallMix = serde_json::from_slice(bytes).map_err(|e| e.to_string())?;
    if let Some(pose) = mix.pose {
        crate::native_wall::checkpoint(app, pose, frames, seconds);
    }
    if mix.params.is_empty() {
        return Ok(());
    }
    let mixer = app.state::<Mixer>();
    let mut lock = mixer.0.lock().map_err(|_| "Mixer busy")?;
    let Some(engine) = lock.as_mut().and_then(|s| s.engine.as_mut()) else {
        return Ok(());
    };
    if !engine
        .park
        .as_ref()
        .is_some_and(|p| !p.waking && p.snapshot["camera"].is_object())
    {
        return Ok(());
    }
    if mix.params.len() != engine.voices.len() {
        return Err("Mix mismatch".into());
    }
    let now = engine.ctx.current_time();
    for (voice, params) in engine.voices.iter_mut().zip(mix.params) {
        voice.set(params, now, false)
    }
    for (index, offset, delay, single) in mix.cues {
        if let Some(v) = engine.voices.get_mut(index) {
            play_cue(&engine.ctx, v, offset, delay, single)?;
        }
    }
    Ok(())
}
