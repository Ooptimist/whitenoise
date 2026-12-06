"""Build only the app's page; never bundle previews or local developer files."""
import pathlib
import runpy
import shutil
import json

ROOT = pathlib.Path(__file__).resolve().parents[1]
web = runpy.run_path(str(ROOT / "build.py"))
destination = ROOT / "dist" / "desktop"
destination.mkdir(parents=True, exist_ok=True)
audio = ROOT / "dist" / "desktop-audio"
audio.mkdir(parents=True, exist_ok=True)

def audio_map(keys, extension):
    result = {}
    for key in keys:
        name = key + extension
        shutil.copyfile(ROOT / "src" / "audio" / name, audio / name)
        result[key] = {"url": "http://sound.localhost/" + name}
    return result

recordings = audio_map(web["recordings"], ".mp3")
murmurs = audio_map(web["shop_murmurs"], ".m4a")
scripts = "\n".join(p.read_text(encoding="utf-8") for p in sorted((ROOT / "src").glob("*.js")))
scripts = ("const scenePreviews = " + json.dumps(web["thumbnails"]) + ";\n"
           + "const recordings = " + json.dumps(recordings) + ";\n"
           + "const shopMurmurs = " + json.dumps(murmurs) + ";\n" + scripts)
html = (ROOT / "src" / "index.html").read_text(encoding="utf-8")
html = html.replace("/*@@style*/", web["css"]).replace("/*@@scripts*/", scripts)
(destination / "index.html").write_text(html, encoding="utf-8")
print(f"desktop frontend: {destination}")
