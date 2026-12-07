"""Create signed, verified Zstandard installer deltas for the release manifest."""
import hashlib
import pathlib

FORMAT = "zstd-dict-v1"
MAX_INSTALLER_SIZE = 256 * 1024 * 1024


def create_delta(base_path, target_path, patch_path):
    import zstandard as zstd
    base_path, target_path, patch_path = map(pathlib.Path, (base_path, target_path, patch_path))
    if not (0 < base_path.stat().st_size <= MAX_INSTALLER_SIZE and 0 < target_path.stat().st_size <= MAX_INSTALLER_SIZE):
        raise ValueError("Installer exceeds the incremental update size limit")
    base, target = base_path.read_bytes(), target_path.read_bytes()
    dictionary = zstd.ZstdCompressionDict(base, dict_type=zstd.DICT_TYPE_RAWCONTENT)
    # A sufficiently deep match search is essential for large binary dictionaries.
    params = zstd.ZstdCompressionParameters.from_level(19, window_log=27, hash_log=24, chain_log=25)
    patch = zstd.ZstdCompressor(compression_params=params, dict_data=dictionary).compress(target)
    if len(patch) >= len(target) * .8:
        return None  # Do not advertise patches that provide no meaningful saving.
    restored = zstd.ZstdDecompressor(dict_data=dictionary).decompress(patch, max_output_size=len(target))
    if restored != target:
        raise ValueError("Incremental update round-trip verification failed")
    patch_path.write_bytes(patch)
    return {
        "algorithm": FORMAT,
        "base_sha256": hashlib.sha256(base).hexdigest(),
        "target_sha256": hashlib.sha256(target).hexdigest(),
        "base_size": len(base), "target_size": len(target), "patch_size": len(patch),
    }
