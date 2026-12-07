"""Export the real 豆豆 sprite as a rounded Windows icon (Pillow + Playwright)."""
import io
import pathlib
import re
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
ICONS = ROOT / "src-tauri" / "icons"


def icon_svg():
    sprites = (ROOT / "src" / "10_sprites.js").read_text(encoding="utf-8")
    palette = (ROOT / "src" / "00_util.js").read_text(encoding="utf-8")
    pose = re.search(r"  petA: \[\s*sprite\(\[(.*?)\]\)", sprites, re.S).group(1)
    rows = re.findall(r"'([^']+)'", pose)
    colors = {key: re.search(r"\b" + key + r":\s*'(#[0-9a-fA-F]{6})'", palette).group(1)
              for key in set("".join(rows)) - {"."}}
    pixels = "\n".join(
        f'<rect x="{192 + x * 64}" y="{176 + y * 64}" width="64" height="64" fill="{colors[key]}"/>'
        for y, row in enumerate(rows) for x, key in enumerate(row) if key != "."
    )
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <title>像素白噪音 · 豆豆</title>
  <defs>
    <linearGradient id="mint" x1="0" y1="0" x2="0.8" y2="1">
      <stop stop-color="#82b6a0"/><stop offset="1" stop-color="#397c69"/>
    </linearGradient>
    <radialGradient id="light" cx="0.35" cy="0.18" r="0.9">
      <stop stop-color="#e6f4d7" stop-opacity="0.18"/><stop offset="1" stop-color="#e6f4d7" stop-opacity="0"/>
    </radialGradient>
    <filter id="lift" x="-20%" y="-20%" width="140%" height="150%">
      <feDropShadow dx="0" dy="12" stdDeviation="8" flood-color="#173c36" flood-opacity="0.18"/>
    </filter>
  </defs>
  <rect x="32" y="32" width="960" height="960" rx="212" fill="url(#mint)"/>
  <rect x="32" y="32" width="960" height="960" rx="212" fill="url(#light)"/>
  <rect x="35" y="35" width="954" height="954" rx="209" fill="none" stroke="#e8f4e5" stroke-opacity="0.16" stroke-width="6"/>
  <ellipse cx="512" cy="812" rx="213" ry="30" fill="#214f43" opacity="0.16"/>
  <g shape-rendering="crispEdges" filter="url(#lift)">
{pixels}
  </g>
</svg>'''


def build():
    svg = icon_svg()
    (ICONS / "icon.svg").write_text(svg, encoding="utf-8")
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="msedge", headless=True)
        page = browser.new_page(viewport={"width": 1024, "height": 1024}, device_scale_factor=1)
        page.set_content('<style>html,body{margin:0;background:transparent}</style>' + svg)
        png = page.locator("svg").screenshot(omit_background=True)
        browser.close()
    master = Image.open(io.BytesIO(png)).convert("RGBA")
    master.save(ICONS / "icon.png")
    master.save(ICONS / "icon.ico", sizes=[(s, s) for s in (16, 20, 24, 32, 40, 48, 64, 128, 256)])
    print("Built 豆豆 icon: transparent rounded corners, 9 Windows sizes")


if __name__ == "__main__":
    build()
