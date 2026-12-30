"""Pack the lower sky hemisphere for Kiteroof with Blender in background mode.

Source: Poly Haven, Kloofendal 48d Partly Cloudy (Pure Sky), CC0.
blender -b --factory-startup --python-exit-code 1 -P tools/pack_kiteroof_sky.py -- path/to/kloofendal_48d_partly_cloudy_puresky_4k.hdr
"""
import sys
from pathlib import Path

import bpy
import numpy as np


def bake(source, target):
    sky = bpy.data.images.load(str(source.resolve()))
    w, h = sky.size
    if (w, h) != (4096, 2048):
        raise ValueError("Expected a 4K equirectangular HDR sky")
    data = np.empty(w * h * 4, dtype='f4')
    sky.pixels.foreach_get(data)
    # Blender stores the south pole first. Keep the horizon through +45 deg.
    band = data.reshape(h, w, 4)[h//2:3*h//4]
    rgb = band[:, :, :3]
    rgb *= (1.25, 1.37, 1.27)
    # Compress solar highlights with a continuous shoulder so whites keep detail.
    rgb[:] = np.minimum(rgb, .65) + .35 * (1 - np.exp(-np.maximum(rgb - .65, 0) / .35))
    image = bpy.data.images.new('Kiteroof daylight', width=w, height=h//4, float_buffer=True)
    image.pixels.foreach_set(band.ravel())
    scene = bpy.context.scene
    scene.view_settings.view_transform = 'Standard'
    settings = scene.render.image_settings
    settings.file_format = 'WEBP'
    settings.color_mode = 'RGB'
    settings.quality = 96
    image.save_render(str(target), scene=scene)
    print(target, target.stat().st_size)


if __name__ == '__main__':
    bake(Path(sys.argv[sys.argv.index('--') + 1]),
         Path(__file__).resolve().parents[1] / 'src/models/kiteroof-sky.webp')
