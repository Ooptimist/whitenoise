"""把 src/ 下的模块内联成一个可双击打开的单文件。用法：python build.py"""
import base64
import json
import pathlib
import re

ROOT = pathlib.Path(__file__).parent
SRC = ROOT / "src"
DIST = ROOT / "dist" / "whitenoise-demo.html"

DIORAMA_SCENES = (
    "study", "pond", "train", "space", "airship", "laundry", "bamboo", "desert",
    "nightferry", "greenhouse", "hotspring", "deep", "printshop", "karst", "projection",
    "weatherstation", "watermill", "aurora", "glowgrove", "clocktower", "glasshall", "kiteroof",
)


RETIRED_SCENERY = (
    "print-town.png", "print-evening.png", "wharf-day.png", "wharf-blue.png",
    "greenhouse-garden.png", "desert-erg.png", "onsen-valley.png", "onsen-leaves.png",
    "deep-canyon.png", "karst-depth.png", "karst-side.png", "alpine-range.png",
)


def model_files():
    """Map the runtime paths to the same compressed assets in both builds."""
    files = {"photo.materials": SRC / "models/photo.materials"}
    for game, photo in (("courtyard","photo"),("town","town-photo"),("camp","camp-photo"),("sea","sea-photo"),("cabin","cabin-photo"),("garden","garden-photo")):
        for mesh in (game,photo):
            files[mesh+".bin"] = SRC / "models" / (mesh+".mesh.gz")
        files[photo+".light"] = SRC / "models" / (photo+".light.gz")
    files["garden-sakura.webp"] = SRC / "models/garden-sakura.webp"
    files["kiteroof-sky.webp"] = SRC / "models/kiteroof-sky.webp"
    files["airship-clouds.webp"] = SRC / "models/airship-clouds.webp"
    for name in ("print-proofs.png", "karst-limestone.png", "cinema-films.png",
                 "cinema-posters.png", "alpine-ground.png", "glasshall-lancets.png"):
        files[name] = SRC / "models" / name
    files["train-valley.webp"] = SRC / "models/train-valley.webp"
    for image in sorted((SRC / 'models').glob('space-*')):
        if image.suffix in ('.png', '.jpg'):
            files[image.name] = image
    for scene in DIORAMA_SCENES:
        files[scene+".dio"] = SRC / "models" / (scene+".diorama.gz")
    return files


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
    models = {name: base64.b64encode(p.read_bytes()).decode("ascii") for name,p in model_files().items()}
    scripts = "const embeddedSceneModels=" + json.dumps(models) + ";\n" + scripts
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
