"""开发辅助：把 tools/shot.py 截的图（默认只含画布、逐像素对齐）还原成 320x180 的内部画面，可裁剪、可放大。
用法：python tools/extract.py 截图 输出 [放大倍数] [x0 y0 x1 y1（内部像素坐标）]
例：python tools/extract.py tools/out.png tools/zoom.png 8 0 80 130 140"""
import sys
from PIL import Image

src, out = sys.argv[1], sys.argv[2]
scale = int(sys.argv[3]) if len(sys.argv) > 3 else 1
box = [int(v) for v in sys.argv[4:8]] if len(sys.argv) >= 8 else None
im = Image.open(src).convert("RGB")
W, H = 320, 180
s = im.width // W
assert im.width == W * s and im.height == H * s, f"截图不是 {W}x{H} 的整数倍：{im.size}（用 tools/shot.py 不带 --ui 截图）"
stage = im.resize((W, H), Image.NEAREST)
if box:
    stage = stage.crop(tuple(box))
stage = stage.resize((stage.width * scale, stage.height * scale), Image.NEAREST)
stage.save(out)
print(out, stage.size)
