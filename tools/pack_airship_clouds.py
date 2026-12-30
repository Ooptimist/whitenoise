"""Bake the sunlight, skylight and transmittance channels used by the airship shader."""
from pathlib import Path
import subprocess
import sys
from PIL import Image

root = Path(__file__).resolve().parents[1]
out = root / 'tools/out'
out.mkdir(parents=True, exist_ok=True)
exe = out / ('clouds.exe' if sys.platform == 'win32' else 'clouds')
subprocess.run(['rustc','-C','opt-level=3','-C','target-cpu=native',
                str(root/'tools/bake_airship_clouds.rs'),'-o',str(exe)],check=True)
width = 4096
rgb = subprocess.check_output([str(exe),str(width)])
Image.frombytes('RGB',(width,width*3//8),rgb).save(root/'src/models/airship-clouds.webp', lossless=True)
