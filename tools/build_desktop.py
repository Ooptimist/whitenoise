"""Build only the app's page; never bundle previews or local developer files."""
import pathlib
import shutil
import json
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from build import SRC, audio_files
destination = ROOT / "dist" / "desktop"
destination.mkdir(parents=True, exist_ok=True)
audio = ROOT / "dist" / "desktop-audio"
audio.mkdir(parents=True, exist_ok=True)

def audio_map(paths):
    result = {}
    for path in paths:
        shutil.copyfile(path, audio / path.name)
        result[path.stem] = {"url": "http://sound.localhost/" + path.name}
    return result

recordings = audio_map(audio_files().values())
murmurs = audio_map(sorted((SRC / "audio").glob("*.m4a")))
# Remove obsolete audio from this generated directory only.
expected = {value["url"].rsplit("/", 1)[1] for value in [*recordings.values(), *murmurs.values()]}
for path in audio.iterdir():
    if path.is_file() and path.name not in expected:
        path.unlink()
thumbnails = {}
(destination / "thumbnails").mkdir(exist_ok=True)
for path in sorted((SRC / "thumbnails").glob("*.webp")):
    shutil.copyfile(path, destination / "thumbnails" / path.name)
    thumbnails[path.stem] = "thumbnails/" + path.name
scripts = "\n".join(p.read_text(encoding="utf-8") for p in sorted((ROOT / "src").glob("*.js")))
scripts = ("const scenePreviews = " + json.dumps(thumbnails) + ";\n"
           + "const recordings = " + json.dumps(recordings) + ";\n"
           + "const shopMurmurs = " + json.dumps(murmurs) + ";\n" + scripts)
html = (ROOT / "src" / "index.html").read_text(encoding="utf-8")
html = html.replace("<style>\n/*@@style*/\n</style>", '<link rel="stylesheet" href="style.css">')
html = html.replace("<script>\n/*@@scripts*/\n</script>", '<script src="app.js" defer></script>')
assert "/*@@" not in html, "unresolved desktop template"
(destination / "app.js").write_text(scripts, encoding="utf-8")
shutil.copyfile(SRC / "style.css", destination / "style.css")
(destination / "index.html").write_text(html, encoding="utf-8")
print(f"desktop frontend: {destination}")
