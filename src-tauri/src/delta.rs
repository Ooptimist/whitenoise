//! Rebuild a signed full installer in memory. Never patch the running installation.
use serde::Deserialize;
use sha2::{Digest, Sha256};
use std::{fs, io::{Cursor, Read}, path::Path};

pub const MAX_INSTALLER_SIZE: u64 = 256 * 1024 * 1024;
pub const FORMAT: &str = "zstd-dict-v1";

#[derive(Clone, Debug, Deserialize)]
pub struct DeltaSpec {
    pub algorithm: String,
    pub url: String,
    pub signature: String,
    pub base_sha256: String,
    pub target_sha256: String,
    pub base_size: u64,
    pub target_size: u64,
    pub patch_size: u64,
}

pub fn sha256(bytes: &[u8]) -> String {
    Sha256::digest(bytes).iter().map(|byte| format!("{byte:02x}")).collect()
}

impl DeltaSpec {
    pub fn valid(&self) -> bool {
        let hash = |value: &str| value.len() == 64 && value.bytes().all(|b| b.is_ascii_hexdigit());
        self.algorithm == FORMAT && self.url.starts_with("https://") && !self.signature.is_empty()
            && self.base_size > 0 && self.base_size <= MAX_INSTALLER_SIZE
            && self.target_size > 0 && self.target_size <= MAX_INSTALLER_SIZE
            && self.patch_size > 0 && self.patch_size < self.target_size * 8 / 10
            && hash(&self.base_sha256) && hash(&self.target_sha256)
    }
}

pub fn select(metadata: &serde_json::Value, current_version: &str) -> Option<DeltaSpec> {
    let value = metadata.get("platforms")?.get("windows-x86_64")?.get("deltas")?.get(current_version)?;
    let spec: DeltaSpec = serde_json::from_value(value.clone()).ok()?;
    spec.valid().then_some(spec)
}

pub fn has_matching_base(cache_dir: &Path, version: &str, spec: &DeltaSpec) -> bool {
    if version.is_empty() || version.contains("..") || !version.bytes().all(|b| b.is_ascii_alphanumeric() || b".-+".contains(&b)) {
        return false;
    }
    let path = cache_dir.join(format!("{version}.exe"));
    let Ok(info) = fs::symlink_metadata(&path) else { return false; };
    if !info.is_file() || info.len() != spec.base_size || info.len() > MAX_INSTALLER_SIZE {
        return false;
    }
    let Ok(file) = fs::File::open(path) else { return false; };
    let mut reader = file.take(spec.base_size + 1);
    let mut hasher = Sha256::new();
    let mut buf = [0u8; 64 * 1024];
    let mut total = 0u64;
    loop {
        let Ok(n) = reader.read(&mut buf) else { return false; };
        if n == 0 { break; }
        total += n as u64;
        if total > spec.base_size { return false; }
        hasher.update(&buf[..n]);
    }
    if total != spec.base_size { return false; }
    let digest: String = hasher.finalize().iter().map(|byte| format!("{byte:02x}")).collect();
    digest == spec.base_sha256
}

pub fn read_base(cache_dir: &Path, version: &str, spec: &DeltaSpec) -> Result<Vec<u8>, String> {
    if version.is_empty() || version.contains("..") || !version.bytes().all(|b| b.is_ascii_alphanumeric() || b".-+".contains(&b)) {
        return Err("Invalid cached version".into());
    }
    let path = cache_dir.join(format!("{version}.exe"));
    let info = fs::symlink_metadata(&path).map_err(|_| "No cached base installer")?;
    if !info.is_file() || info.len() != spec.base_size || info.len() > MAX_INSTALLER_SIZE {
        return Err("Cached base installer size mismatch".into());
    }
    // Bound the read even if a different local process changes this file concurrently.
    let file = fs::File::open(path).map_err(|e| e.to_string())?;
    let mut bytes = Vec::new();
    file.take(spec.base_size + 1).read_to_end(&mut bytes).map_err(|e| e.to_string())?;
    if bytes.len() as u64 != spec.base_size || sha256(&bytes) != spec.base_sha256 {
        return Err("Cached base installer hash mismatch".into());
    }
    Ok(bytes)
}

pub fn reconstruct(base: &[u8], patch: &[u8], spec: &DeltaSpec) -> Result<Vec<u8>, String> {
    if !spec.valid() || base.len() as u64 != spec.base_size || patch.len() as u64 != spec.patch_size
        || sha256(base) != spec.base_sha256 {
        return Err("Invalid incremental update inputs".into());
    }
    let mut decoder = zstd::stream::read::Decoder::with_dictionary(Cursor::new(patch), base).map_err(|e| e.to_string())?;
    decoder.window_log_max(27).map_err(|e| e.to_string())?;
    let mut target = Vec::new();
    decoder.take(spec.target_size + 1).read_to_end(&mut target).map_err(|e| e.to_string())?;
    if target.len() as u64 != spec.target_size || sha256(&target) != spec.target_sha256 {
        return Err("Reconstructed installer hash mismatch".into());
    }
    Ok(target)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    fn fixture() -> (Vec<u8>, Vec<u8>, Vec<u8>, DeltaSpec) {
        let base: Vec<u8> = (0..32768).map(|n| (n % 251) as u8).collect();
        let mut target = base.clone();
        target[100..110].copy_from_slice(b"newversion");
        let mut encoder = zstd::stream::Encoder::with_dictionary(Vec::new(), 9, &base).unwrap();
        encoder.write_all(&target).unwrap();
        let patch = encoder.finish().unwrap();
        let spec = DeltaSpec { algorithm: FORMAT.into(), url: "https://example.com/patch.zst".into(), signature: "signed".into(),
            base_sha256: sha256(&base), target_sha256: sha256(&target), base_size: base.len() as u64,
            target_size: target.len() as u64, patch_size: patch.len() as u64 };
        (base, target, patch, spec)
    }

    #[test]
    fn reconstructs_exact_installer() {
        let (base, target, patch, spec) = fixture();
        assert_eq!(reconstruct(&base, &patch, &spec).unwrap(), target);
    }

    #[test]
    fn rejects_changed_base_and_corrupt_patch() {
        let (mut base, _, patch, spec) = fixture();
        base[0] ^= 1;
        assert!(reconstruct(&base, &patch, &spec).is_err());
        base[0] ^= 1;
        let mut corrupt = patch.clone(); corrupt[patch.len()/2] ^= 1;
        assert!(reconstruct(&base, &corrupt, &spec).is_err());
        assert!(reconstruct(&base, &patch[..patch.len()-1], &spec).is_err());
    }

    #[test]
    fn rejects_wrong_target_and_bounds_output() {
        let (base, _, patch, mut spec) = fixture();
        spec.target_sha256 = "0".repeat(64);
        assert!(reconstruct(&base, &patch, &spec).is_err());
        spec.target_size = MAX_INSTALLER_SIZE + 1;
        assert!(reconstruct(&base, &patch, &spec).is_err());
        spec.target_size = 1000;
        assert!(reconstruct(&base, &patch, &spec).is_err());
    }

    #[test]
    fn old_manifests_and_unsupported_deltas_choose_full_update() {
        assert!(select(&serde_json::json!({"version":"1.0.0"}), "0.3.0").is_none());
        let (_, _, _, mut spec) = fixture();
        spec.algorithm = "unknown".into(); assert!(!spec.valid());
        spec.algorithm = FORMAT.into(); spec.url = "http://example.com/patch".into(); assert!(!spec.valid());
        spec.url = "https://example.com/patch".into(); spec.patch_size = spec.target_size; assert!(!spec.valid());
    }
}
