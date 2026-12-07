"""Shared local signing configuration. Never log or copy the private key."""
import os
import pathlib
import subprocess

ROOT = pathlib.Path(__file__).resolve().parents[1]


def signing_environment():
    env = os.environ.copy()
    key = pathlib.Path.home() / ".config" / "whitenoise" / "updater.key"
    if "TAURI_SIGNING_PRIVATE_KEY" not in env:
        if not key.exists():
            raise FileNotFoundError("Missing update signing key. See docs/UPDATES.md.")
        env["TAURI_SIGNING_PRIVATE_KEY"] = str(key)
    env.setdefault("TAURI_SIGNING_PRIVATE_KEY_PASSWORD", "")
    return env


def sign_file(path):
    env = signing_environment()
    key = env.get("TAURI_SIGNING_PRIVATE_KEY", "")
    # The CLI's standalone signer distinguishes key contents from file paths.
    if key and not key.startswith("RW") and len(key) < 260 and pathlib.Path(key).is_file():
        env["TAURI_SIGNING_PRIVATE_KEY_PATH"] = key
        env.pop("TAURI_SIGNING_PRIVATE_KEY", None)
    result = subprocess.run(["node", str(ROOT / "node_modules/@tauri-apps/cli/tauri.js"), "signer", "sign", str(path)],
                            cwd=ROOT, env=env, capture_output=True)
    if result.returncode:
        raise RuntimeError("Update artifact signing failed; verify your local signing configuration")
    return pathlib.Path(str(path) + ".sig").read_text(encoding="utf-8").strip()
