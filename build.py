"""把 src/ 下的模块内联成一个可双击打开的单文件。用法：python build.py"""
import base64
import json
import pathlib
import re

ROOT = pathlib.Path(__file__).parent
SRC = ROOT / "src"
DIST = ROOT / "dist" / "whitenoise-demo.html"

def audio_files():
    return {
        p.stem: p
        for p in sorted((SRC / "audio").glob("*.mp3"))
        if p.stem.startswith((
            "rain-", "campfire-", "chicken-coop-", "doghouse-", "farm-", "town-",
            "camp-", "sea-", "cabin-", "garden-", "study-", "pond-", "train-",
            "space-", "airship-", "laundry-", "bamboo-", "greenhouse-", "hotspring-",
            "nightferry-", "deep-", "printshop-", "karst-", "projection-", "weatherstation-",
            "watermill-", "aurora-", "glowgrove-", "clocktower-", "glasshall-", "kiteroof-",
        ))
    }


def build():
    html = (SRC / "index.html").read_text(encoding="utf-8")
    css = (SRC / "style.css").read_text(encoding="utf-8")
    scripts = "\n".join(p.read_text(encoding="utf-8") for p in sorted(SRC.glob("*.js")))
    model = base64.b64encode((SRC / "models/courtyard.mesh.gz").read_bytes()).decode("ascii")
    photo = base64.b64encode((SRC / "models/photo.mesh.gz").read_bytes()).decode("ascii")
    textures = base64.b64encode((SRC / "models/photo.materials").read_bytes()).decode("ascii")
    scripts = (f'const courtyardData="{model}",photoData="{photo}",photoTextures="{textures}";\n' + scripts)
    thumbnails = {
        p.stem: "data:image/webp;base64," + base64.b64encode(p.read_bytes()).decode("ascii")
        for p in sorted((SRC / "thumbnails").glob("*.webp"))
    }
    shop_murmurs = {
        p.stem: base64.b64encode(p.read_bytes()).decode("ascii")
        for p in sorted((SRC / "audio").glob("*.m4a"))
    }

    recordings = {key: base64.b64encode(path.read_bytes()).decode("ascii")
                  for key, path in audio_files().items()}

    html = html.replace("/*@@style*/", css)
    html = html.replace("/*@@scripts*/", "const scenePreviews = " + json.dumps(thumbnails) + ";\n"
                        + "const recordings = " + json.dumps(recordings) + ";\n"
                        + "const shopMurmurs = " + json.dumps(shop_murmurs) + ";\n" + scripts)
    assert not re.search(r"/\*@@", html), "still has placeholders"

    DIST.parent.mkdir(exist_ok=True)
    DIST.write_text(html, encoding="utf-8")
    print(f"built {DIST} ({DIST.stat().st_size / 1024:.1f} KB)")


if __name__ == "__main__":
    build()
