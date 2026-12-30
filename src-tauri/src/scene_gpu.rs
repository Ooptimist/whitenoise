//! One immutable upload per Blender scene. The web layer retains the dynamic
//! material and animation passes. No per-frame host IPC.
use std::io::{BufReader, Read};
use tauri::Manager;
use webview2_com::Microsoft::Web::WebView2::Win32::{
    ICoreWebView2Environment12, ICoreWebView2_17, COREWEBVIEW2_SHARED_BUFFER_ACCESS_READ_ONLY,
};
use windows_core::{Interface, HSTRING};

const SIDE: usize = 1536;
const MAX_BYTES: usize = 64 << 20;
pub(crate) const SCENES: &[&str] = &[
    "pond",
    "bamboo",
    "glowgrove",
    "aurora",
    "watermill",
    "weatherstation",
    "nightferry",
    "hotspring",
    "desert",
    "kiteroof",
    "train",
    "study",
    "space",
    "airship",
    "laundry",
    "greenhouse",
    "deep",
    "printshop",
    "karst",
    "projection",
    "clocktower",
    "glasshall",
];

extern "C" {
    fn scene_depth(
        vertices: *const u32,
        bytes: u32,
        indices: *const u32,
        count: u32,
        light: *const f32,
        mask: u32,
        side: u32,
        output: *mut u32,
        adapter: u32,
    ) -> i32;
}

pub(crate) fn decode(compressed: &[u8]) -> Result<Vec<u32>, String> {
    let mut stream = BufReader::with_capacity(
        64 * 1024,
        flate2::read::GzDecoder::new(compressed).take(MAX_BYTES as u64 + 1),
    );
    let mut src = [0; 28];
    stream.read_exact(&mut src).map_err(|e| e.to_string())?;
    if &src[..4] != b"WPK1" || &src[8..12] != b"DIO1" {
        return Err("Invalid GPU archive".into());
    }
    let word = |i: usize| u32::from_le_bytes(src[i..i + 4].try_into().unwrap()) as usize;
    let (n, count, fixed, sheets) = (word(12), word(16), word(20), word(24));
    let end = 5 + n * 8;
    if n == 0
        || fixed == 0
        || fixed + sheets > count
        || [fixed, count, sheets].iter().any(|x| x % 3 != 0)
        || end + count > MAX_BYTES / 4
    {
        return Err("Invalid GPU geometry".into());
    }
    let mut out = vec![0u32; end + count];
    out[..5].copy_from_slice(&[
        0x314f4944,
        n as u32,
        count as u32,
        fixed as u32,
        sheets as u32,
    ]);
    // Interleave the word planes into D3D input registers. Four-component
    // SHORT and HALF attributes avoid ANGLE's per-attribute expansion buffers.
    // XYZ + pad, normal + AO, UV, tile + tag, pivot + part.
    let mut plane = vec![0; 2 * n];
    for dst in [0, 1, 2, 4, 5, 6, 8, 9, 10, 11, 15, 12, 13, 14, 7, 3] {
        stream.read_exact(&mut plane).map_err(|e| e.to_string())?;
        let mut value = 0u16;
        for (i, v) in out[5..end].chunks_exact_mut(8).enumerate() {
            let z = u16::from_le_bytes([plane[i], plane[n + i]]);
            value = value.wrapping_add((z >> 1) ^ 0u16.wrapping_sub(z & 1));
            v[dst / 2] |= (value as u32) << ((dst % 2) * 16);
        }
    }
    drop(plane);
    let mut delta = stream.bytes();
    let mut prev = 0u32;
    for index in &mut out[end..] {
        let mut z = 0;
        let mut shift = 0;
        loop {
            let b = delta
                .next()
                .ok_or("Truncated GPU index")?
                .map_err(|e| e.to_string())? as u32;
            if shift == 28 && b > 15 {
                return Err("Invalid GPU index".into());
            }
            z |= (b & 127) << shift;
            if b < 128 {
                break;
            }
            shift += 7;
        }
        prev = prev.wrapping_add((z >> 1) ^ 0u32.wrapping_sub(z & 1));
        if prev as usize >= n {
            return Err("GPU index out of bounds".into());
        }
        *index = prev;
    }
    if delta.next().is_some() {
        return Err("Unexpected GPU data".into());
    }
    Ok(out)
}

fn shadow(mesh: &[u32], scene: usize, light: &[f32; 16], adapter: u32) -> Option<Vec<u32>> {
    let end = 5 + mesh[1] as usize * 8;
    let count = if SCENES[scene] == "desert" {
        mesh[2]
    } else {
        mesh[3]
    };
    let mut pixels = vec![0; SIDE * SIDE];
    let mask = if scene < 10 { 1 << scene } else { 0 };
    // decode checked every index and both spans. The C++ side owns the
    // graphics device only for this call and writes exactly SIDE^2 words.
    let result = unsafe {
        scene_depth(
            mesh[5..end].as_ptr(),
            ((end - 5) * 4) as u32,
            mesh[end..].as_ptr(),
            count,
            light.as_ptr(),
            mask,
            SIDE as u32,
            pixels.as_mut_ptr(),
            adapter,
        )
    };
    if result < 0 || pixels.iter().all(|p| *p == u32::MAX) {
        return None;
    }
    Some(pixels)
}

#[tauri::command]
pub async fn prepare_scene_gpu(
    window: tauri::WebviewWindow,
    id: u32,
    scene: String,
    light: Option<[f32; 16]>,
    adapter: u32,
) -> Result<(), String> {
    let index = SCENES
        .iter()
        .position(|s| *s == scene)
        .ok_or("Unknown GPU scene")?;
    let assets = window.app_handle().asset_resolver();
    let (mesh, depth) = tauri::async_runtime::spawn_blocking(move || {
        // Do not duplicate large staging allocations on rapid scene changes.
        static UPLOAD: std::sync::Mutex<()> = std::sync::Mutex::new(());
        let _guard = UPLOAD.lock().map_err(|_| "GPU worker busy")?;
        let asset = assets
            .get(format!("{scene}.dio"))
            .ok_or("Missing GPU mesh")?;
        let mesh = decode(asset.bytes())?;
        drop(asset);
        let depth = light.and_then(|matrix| shadow(&mesh, index, &matrix, adapter));
        Ok::<_, String>((mesh, depth))
    })
    .await
    .map_err(|e| e.to_string())??;
    let (tx, mut rx) = tauri::async_runtime::channel(1);
    window
        .with_webview(move |view| {
            let result = (|| -> windows_core::Result<()> {
                unsafe {
                    let core = view
                        .controller()
                        .CoreWebView2()?
                        .cast::<ICoreWebView2_17>()?;
                    let env = core.Environment()?.cast::<ICoreWebView2Environment12>()?;
                    let len = mesh.len() + depth.as_ref().map_or(0, Vec::len);
                    let buf = env.CreateSharedBuffer((len * 4) as u64)?;
                    let mut dst = std::ptr::null_mut();
                    buf.Buffer(&mut dst)?;
                    std::ptr::copy_nonoverlapping(mesh.as_ptr().cast::<u8>(), dst, mesh.len() * 4);
                    if let Some(depth) = depth {
                        std::ptr::copy_nonoverlapping(
                            depth.as_ptr().cast::<u8>(),
                            dst.add(mesh.len() * 4),
                            depth.len() * 4,
                        );
                    }
                    let info = HSTRING::from(format!(r#"{{"sceneUpload":{id}}}"#));
                    core.PostSharedBufferToScript(
                        &buf,
                        COREWEBVIEW2_SHARED_BUFFER_ACCESS_READ_ONLY,
                        &info,
                    )?;
                }
                Ok(())
            })();
            let _ = tx.try_send(result.map_err(|e| e.to_string()));
        })
        .map_err(|e| e.to_string())?;
    rx.recv().await.ok_or("Window closed")?
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn rejects_short_and_invalid_archives() {
        assert!(decode(&[]).is_err());
        assert!(decode(&[0; 32]).is_err());
    }
    #[test]
    #[ignore = "Requires desktop assets and a hardware D3D11 adapter"]
    fn hardware_shadow_and_mesh() {
        let path =
            std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("../dist/desktop/hotspring.dio");
        let mesh = decode(&std::fs::read(path).unwrap()).unwrap();
        let mut light = [0.; 16];
        light[0] = 0.05;
        light[9] = 0.05;
        light[6] = 0.025;
        light[15] = 1.;
        let pixels = shadow(&mesh, 7, &light, 0).expect("D3D11 hardware depth");
        assert!(pixels.iter().any(|&v| v == u32::MAX));
        assert!(pixels.iter().any(|&v| v != u32::MAX));
    }
}
