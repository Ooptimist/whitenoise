"""Encode the CC0 Alps Field panorama for the offline train material."""
import base64
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'tools/out/rail/alps_field.jpg'
TARGET = ROOT / 'src/models/train-valley.webp'

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='msedge', headless=True)
    page = browser.new_page(viewport={'width':1280,'height':640})
    page.goto(SOURCE.as_uri())
    data = page.evaluate("""async () => {
      const image=document.images[0];
      await image.decode();
      const c=Object.assign(document.createElement('canvas'),{width:4096,height:2048});
      const ctx=c.getContext('2d');
      ctx.imageSmoothingQuality='high';
      ctx.drawImage(image,0,0,c.width,c.height);
      return c.toDataURL('image/webp',.94).split(',')[1];
    }""")
    TARGET.write_bytes(base64.b64decode(data))
    print(TARGET, TARGET.stat().st_size)
    browser.close()
