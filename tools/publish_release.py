"""Prepare, then optionally publish signed installers and the Tauri update manifest."""
import argparse
import datetime
import json
import pathlib
import shutil
import subprocess
import tomllib

ROOT = pathlib.Path(__file__).resolve().parents[1]
REPO = "Ooptimist/whitenoise"


def prepare(notes_file):
    config = json.loads((ROOT / "src-tauri/tauri.conf.json").read_text(encoding="utf-8"))
    version = config["version"]
    package = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
    cargo = tomllib.loads((ROOT / "src-tauri/Cargo.toml").read_text(encoding="utf-8"))
    if package["version"] != version or cargo["package"]["version"] != version:
        raise ValueError("Version numbers in package.json, Cargo.toml and tauri.conf.json must match")
    installer = ROOT / "src-tauri/target/release/bundle/nsis" / f"{config['productName']}_{version}_x64-setup.exe"
    signature_file = pathlib.Path(str(installer) + ".sig")
    if not installer.is_file() or not signature_file.is_file():
        raise FileNotFoundError("Build the signed release first: npm run desktop:build")
    signature = signature_file.read_text(encoding="utf-8").strip()
    if not signature:
        raise ValueError("Empty update signature")
    output = ROOT / "dist" / "windows" / version
    output.mkdir(parents=True, exist_ok=True)
    asset = output / f"pixel-whitenoise_{version}_x64-setup.exe"
    shutil.copyfile(installer, asset)
    sig = pathlib.Path(str(asset) + ".sig")
    shutil.copyfile(signature_file, sig)
    manifest = output / "latest.json"
    manifest.write_text(json.dumps({
        "version": version,
        "notes": notes_file.read_text(encoding="utf-8").strip(),
        "pub_date": datetime.datetime.now(datetime.timezone.utc).isoformat(),
        "platforms": {"windows-x86_64": {
            "url": f"https://github.com/{REPO}/releases/download/v{version}/{asset.name}",
            "signature": signature,
        }},
    }, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return version, (asset, sig, manifest)


def publish(version, assets, notes_file):
    metadata = json.loads(subprocess.check_output(["gh", "api", f"repos/{REPO}"], cwd=ROOT))
    if metadata["private"]:
        raise ValueError("The update repository must be publicly accessible")
    tag = "v" + version
    existing = subprocess.run(["gh", "release", "view", tag, "--repo", REPO], capture_output=True)
    if existing.returncode == 0:
        raise ValueError("Release already exists; do not replace signed published files. Use a new version.")
    commit = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT).decode().strip()
    subprocess.run(["gh", "release", "create", tag, "--repo", REPO, "--draft", "--target", commit,
                    "--title", f"像素白噪音 {version}", "--notes-file", str(notes_file)], check=True, cwd=ROOT)
    subprocess.run(["gh", "release", "upload", tag, "--repo", REPO, *map(str, assets)], check=True, cwd=ROOT)
    # The live endpoint changes only after every asset has uploaded successfully.
    subprocess.run(["gh", "release", "edit", tag, "--repo", REPO, "--draft=false", "--latest"], check=True, cwd=ROOT)
    print(f"Published https://github.com/{REPO}/releases/tag/{tag}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--notes-file", type=pathlib.Path, required=True)
    parser.add_argument("--publish", action="store_true", help="Upload and publish the prepared release")
    args = parser.parse_args()
    version, assets = prepare(args.notes_file.resolve())
    print(f"Prepared {version}: {assets[0].parent}")
    if args.publish:
        publish(version, assets, args.notes_file.resolve())
