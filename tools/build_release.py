"""Build signed Windows installers without putting private keys in the repo."""
import pathlib
import subprocess
import sys
import json
import tomllib
from release_signing import signing_environment

ROOT = pathlib.Path(__file__).resolve().parents[1]
config = json.loads((ROOT / "src-tauri/tauri.conf.json").read_text(encoding="utf-8"))
package = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
cargo = tomllib.loads((ROOT / "src-tauri/Cargo.toml").read_text(encoding="utf-8"))
if len({config["version"], package["version"], cargo["package"]["version"]}) != 1:
    sys.exit("Version numbers in package.json, Cargo.toml and tauri.conf.json must match.")
env = signing_environment()
subprocess.run(["node", str(ROOT / "node_modules/@tauri-apps/cli/tauri.js"), "build", *sys.argv[1:]],
               cwd=ROOT, env=env, check=True)
