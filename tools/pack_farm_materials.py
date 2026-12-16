"""Pack the Poly Haven scans for the offline WebGL2 texture arrays.
Run with Python Playwright and Edge. See src/models/README.md for input files.
"""
from pathlib import Path
import base64
import struct

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / 'tools/out/photo'
SOLIDS = ('rough_wood', 'lichen_rock', 'grass_ground', 'white_plaster_rough_01',
          'forest_ground_04', 'pine_bark', 'roof_slates_02')
FOLIAGE = [('tree_small_02_leaves_diff', 'tree_small_02_leaves_alpha'),
           ('fir_tree_01_twig_diff', 'fir_tree_01_twig_alpha'),
           ('grass_medium_01_Diffuse', 'grass_medium_01_Alpha')]

# Interleave albedo x cavity and tangent normal XY + roughness. The shader
# reconstructs normal Z. Opacity uses a separate lossless WebP alpha channel.
PACK = """async ({files,mode}) => {
  const planes=[];
  const w=mode==='sky'?4096:1024, h=mode==='sky'?2048:1024;
  const canvas=Object.assign(document.createElement('canvas'),{width:w,height:h});
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  for(const file of files) {
    const image=new Image();
    image.src='data:image/jpeg;base64,'+file;
    await image.decode();
    ctx.drawImage(image,0,0,w,h);
    planes.push(ctx.getImageData(0,0,w,h));
  }
  const [color,aux,arm]=planes, result=[];
  if(mode==='solid') {
    for(let j=0;j<color.data.length;j+=4) {
      for(let c=0;c<3;c++) color.data[j+c]*=.4+.6*arm.data[j]/255;
      aux.data[j+2]=arm.data[j+1];
    }
  } else if(mode==='plant') {
    for(let j=0;j<color.data.length;j+=4) color.data[j+3]=aux.data[j];
  }
  for(const layer of mode==='solid'?[color,aux]:[color]) {
    ctx.putImageData(layer,0,0);
    result.push(canvas.toDataURL('image/webp',layer===aux?.94:.89).split(',')[1]);
  }
  return result;
}"""


def pack(page, mode, names):
    files = [base64.b64encode((SRC / (name + '.jpg')).read_bytes()).decode() for name in names]
    return [base64.b64decode(item) for item in page.evaluate(PACK, dict(files=files, mode=mode))]


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='msedge', headless=True)
        page = browser.new_page()
        layers = []
        for name in SOLIDS:
            layers.extend(pack(page, 'solid', [name + x for x in ('_Diffuse','_nor_gl','_arm')]))
        for pair in FOLIAGE:
            layers.extend(pack(page, 'plant', pair))
        layers.extend(pack(page, 'sky', ['misty_pines']))
        browser.close()
    assert all(image[8:12] == b'WEBP' for image in layers)
    asset = ROOT / 'src/models/photo.materials'
    with asset.open('wb') as f:
        f.write(b'PBR1')
        for image in layers:
            f.write(struct.pack('<I', len(image)))
            f.write(image)
    print(len(layers), 'texture layers, bytes:', asset.stat().st_size)
