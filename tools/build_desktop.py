"""Build only the app's page; never bundle previews or local developer files."""
import json
import pathlib
import shutil
import subprocess
import hashlib
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from build import RETIRED_SCENERY, SRC, audio_files, model_files

LAZY_MODULES = {
    "58_farm3d.js": "farm3d.js",
    "55e_scene_festival_decor.js": "festival-decor.js",
}

_REGEX_PREV_KEYWORDS = {
    "return", "case", "throw", "in", "of", "typeof", "void",
    "delete", "do", "else", "yield", "await", "new",
}


def _can_start_regex(prev_token):
    if not prev_token:
        return True
    if prev_token in _REGEX_PREV_KEYWORDS:
        return True
    last = prev_token[-1]
    if last in ")]}" or last.isalnum() or last in "_$":
        return False
    return True


def compact_js(source):
    """Lossless JS compactor: strips comments & excess indentation while preserving strings, templates, regexes, and newlines."""
    out = []
    n = len(source)
    i = 0
    prev_token = ""
    tpl_expr_depth = []

    while i < n:
        ch = source[i]

        # String literal
        if ch in ("'", '"'):
            quote = ch
            start = i
            i += 1
            while i < n:
                c = source[i]
                if c == "\\":
                    i += 2
                    continue
                if c == quote:
                    i += 1
                    break
                i += 1
            out.append(source[start:i])
            prev_token = quote
            continue

        # Template literal (preserve contents verbatim; handle nested ${...})
        if ch == "`":
            start = i
            i += 1
            while i < n:
                c = source[i]
                if c == "\\":
                    i += 2
                    continue
                if c == "`":
                    i += 1
                    out.append(source[start:i])
                    prev_token = "`"
                    break
                if c == "$" and i + 1 < n and source[i + 1] == "{":
                    i += 2
                    out.append(source[start:i])
                    tpl_expr_depth.append(1)
                    prev_token = "{"
                    break
                i += 1
            else:
                out.append(source[start:i])
            continue

        # Resume template literal after closing brace of ${...}
        if tpl_expr_depth:
            if ch == "{":
                tpl_expr_depth[-1] += 1
                out.append(ch)
                prev_token = ch
                i += 1
                continue
            if ch == "}":
                tpl_expr_depth[-1] -= 1
                if tpl_expr_depth[-1] == 0:
                    tpl_expr_depth.pop()
                    out.append("}")
                    i += 1
                    start = i
                    while i < n:
                        c = source[i]
                        if c == "\\":
                            i += 2
                            continue
                        if c == "`":
                            i += 1
                            out.append(source[start:i])
                            prev_token = "`"
                            break
                        if c == "$" and i + 1 < n and source[i + 1] == "{":
                            i += 2
                            out.append(source[start:i])
                            tpl_expr_depth.append(1)
                            prev_token = "{"
                            break
                        i += 1
                    else:
                        out.append(source[start:i])
                    continue
                out.append(ch)
                prev_token = ch
                i += 1
                continue

        # Comments & regex
        if ch == "/":
            nxt = source[i + 1] if i + 1 < n else ""
            if nxt == "/":
                i += 2
                while i < n and source[i] != "\n":
                    i += 1
                continue
            if nxt == "*":
                i += 2
                has_nl = False
                while i + 1 < n and not (source[i] == "*" and source[i + 1] == "/"):
                    if source[i] == "\n":
                        has_nl = True
                    i += 1
                i = min(n, i + 2)
                out.append("\n" if has_nl else " ")
                continue
            if _can_start_regex(prev_token):
                start = i
                i += 1
                in_class = False
                while i < n:
                    c = source[i]
                    if c == "\\":
                        i += 2
                        continue
                    if c == "[":
                        in_class = True
                    elif c == "]":
                        in_class = False
                    elif c == "/" and not in_class:
                        i += 1
                        while i < n and source[i].isalpha():
                            i += 1
                        break
                    elif c == "\n":
                        break
                    i += 1
                out.append(source[start:i])
                prev_token = "/"
                continue

        # Whitespace
        if ch in " \t\r":
            # Collapse horizontal whitespace outside strings/templates
            while i < n and source[i] in " \t\r":
                i += 1
            if i < n and source[i] != "\n" and out and out[-1] not in ("\n", " "):
                prev_ch = out[-1][-1]
                next_ch = source[i]
                prev_word = prev_ch.isalnum() or prev_ch in "_$"
                next_word = next_ch.isalnum() or next_ch in "_$"
                # Only keep a space when needed to avoid token merging (word/word, + +, - -, / /, 1 .foo)
                if (prev_word and next_word) or (prev_ch in "+-/" and next_ch == prev_ch) or (prev_ch == "/" and next_ch == "*") or (prev_ch.isdigit() and next_ch == "."):
                    out.append(" ")
            continue
        if ch == "\n":
            while out and out[-1] == " ":
                out.pop()
            if out and out[-1] != "\n":
                out.append("\n")
            i += 1
            continue

        # Identifier / number
        if ch.isalnum() or ch in "_$":
            start = i
            i += 1
            while i < n and (source[i].isalnum() or source[i] in "_$"):
                i += 1
            tok = source[start:i]
            out.append(tok)
            prev_token = tok
            continue

        # Operators / punctuation
        if ch in "+-" and i + 1 < n and source[i + 1] == ch:
            tok = source[i:i + 2]
            out.append(tok)
            prev_token = tok
            i += 2
            continue
        out.append(ch)
        prev_token = ch
        i += 1

    return "".join(out).strip() + "\n"


def compact_css(source):
    """Lossless CSS compactor: strips /*...*/ comments and excess line indentation while preserving strings & calc()."""
    out = []
    n = len(source)
    i = 0
    while i < n:
        ch = source[i]
        if ch in ("'", '"'):
            quote = ch
            start = i
            i += 1
            while i < n:
                c = source[i]
                if c == "\\":
                    i += 2
                    continue
                if c == quote:
                    i += 1
                    break
                i += 1
            out.append(source[start:i])
            continue
        if ch == "/" and i + 1 < n and source[i + 1] == "*":
            i += 2
            while i + 1 < n and not (source[i] == "*" and source[i + 1] == "/"):
                i += 1
            i = min(n, i + 2)
            continue
        if ch in " \t\r\n":
            saw_nl = ch == "\n"
            while i < n and source[i] in " \t\r\n":
                if source[i] == "\n":
                    saw_nl = True
                i += 1
            if out and out[-1] not in ("\n", " "):
                out.append("\n" if saw_nl else " ")
            continue
        out.append(ch)
        i += 1
    lines = [line.strip() for line in "".join(out).splitlines() if line.strip()]
    # Safe CSS punctuation spacing compaction (outside strings/calc)
    compacted_lines = []
    for line in lines:
        if "calc(" in line or '"' in line or "'" in line:
            compacted_lines.append(line)
            continue
        s = line
        for sym in ("{", "}", ";", ",", ">"):
            s = s.replace(" " + sym, sym).replace(sym + " ", sym)
        s = s.replace(": ", ":")
        compacted_lines.append(s)
    return "\n".join(compacted_lines) + "\n"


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

all_js = sorted((ROOT / "src").glob("*.js"))
core_parts = []
lazy_sizes = {}
# Previous builds copied these scenery panels into the Tauri resource directory.
for obsolete in RETIRED_SCENERY:
    (destination / obsolete).unlink(missing_ok=True)
# Keep Blender originals for editing and the standalone page. The desktop
# archive ships full-resolution WebP only for photographic RGB sheets.
mesh_files = []
texture_names = {}
for name,path in model_files().items():
    if name.endswith(('.bin', '.dio')):
        mesh_files.extend([str(path),name])
    elif name in {'print-proofs.png','karst-limestone.png','alpine-ground.png',
                  'cinema-films.png','cinema-posters.png'}:
        from PIL import Image
        key = hashlib.sha256(path.read_bytes()).hexdigest()
        cached = ROOT/'tools/out/mesh-pack'/f'{key}-q93.webp'
        if not cached.is_file():
            cached.parent.mkdir(exist_ok=True, parents=True)
            with Image.open(path) as image:
                if image.mode != 'RGB':
                    raise ValueError(f'Unexpected texture channels: {name}')
                image.save(cached, quality=93, method=5)
        texture_names[name] = path.with_suffix('.webp').name
        shutil.copyfile(cached, destination / texture_names[name])
        (destination / name).unlink(missing_ok=True)
    else:
        shutil.copyfile(path, destination / name)
subprocess.run(['node',str(ROOT/'tools/pack_desktop_meshes.cjs'),str(destination),*mesh_files],check=True)
yard_scripts = ('58_mesh_codec.js', '58_art_direction.js', '58_blender_farm.js', '58_photo_farm.js', '58_dioramas.js')
for p in all_js:
    if p.name in yard_scripts:
        continue
    raw = p.read_text(encoding="utf-8")
    if p.name == "58_farm3d.js":
        raw = "\n".join((SRC / name).read_text(encoding="utf-8") for name in yard_scripts) + "\n" + raw
        for old,new in texture_names.items():
            raw = raw.replace(old,new)
    if p.name in LAZY_MODULES:
        out_name = LAZY_MODULES[p.name]
        compacted = compact_js(raw)
        (destination / out_name).write_text(compacted, encoding="utf-8")
        lazy_sizes[out_name] = (len(raw.encode("utf-8")), len(compacted.encode("utf-8")))
    else:
        core_parts.append(raw)

from native_logic import simulation
(destination / 'native-logic.js').write_text(compact_js(simulation()), encoding='utf8')

core_raw = (
    "const scenePreviews = " + json.dumps(thumbnails) + ";\n"
    + "const recordings = " + json.dumps(recordings) + ";\n"
    + "const shopMurmurs = " + json.dumps(murmurs) + ";\n"
    + "\n".join(core_parts)
)
core_compacted = compact_js(core_raw)
(destination / "app.js").write_text(core_compacted, encoding="utf-8")

css_raw = (SRC / "style.css").read_text(encoding="utf-8")
css_compacted = compact_css(css_raw)
(destination / "style.css").write_text(css_compacted, encoding="utf-8")

html = (ROOT / "src" / "index.html").read_text(encoding="utf-8")
html = html.replace("<style>\n/*@@style*/\n</style>", '<link rel="stylesheet" href="style.css">')
html = html.replace("<script>\n/*@@scripts*/\n</script>", '<script src="app.js" defer></script>')
assert "/*@@" not in html, "unresolved desktop template"
(destination / "index.html").write_text(html, encoding="utf-8")

app_kb = len(core_compacted.encode("utf-8")) / 1024
css_kb = len(css_compacted.encode("utf-8")) / 1024
lazy_info = ", ".join(f"{k}: {v[1]/1024:.1f} KB (from {v[0]/1024:.1f} KB)" for k, v in lazy_sizes.items())
print(f"desktop frontend: {destination} (app.js {app_kb:.1f} KB, style.css {css_kb:.1f} KB, lazy: {lazy_info})")
