"""开发辅助：用无头 Chrome 打开构建产物并截图，用于核对画面。
用法：python tools/shot.py 场景 [缩放倍数] [输出路径] [关闭的声源,逗号分隔] [开关后第几秒] [只显示的宠物] [模式 pet/free] [时间 0~24]
例：python tools/shot.py camp 4 tools/out.png rain,fire 30 豆豆 pet
    python tools/shot.py farm 4 tools/night.png "" "" "" pet 22
默认只截画布本身（逐像素等于内部画面，不含界面）；加 --ui 则连界面一起截。"""
import pathlib
import subprocess
import sys
import tempfile

ROOT = pathlib.Path(__file__).parent.parent
HTML = ROOT / "dist" / "whitenoise-demo.html"
CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
args = [a for a in sys.argv[1:] if a != "--ui"]
with_ui = "--ui" in sys.argv
scene = args[0] if len(args) > 0 else "farm"
scale = int(args[1]) if len(args) > 1 else 3
out = pathlib.Path(args[2]) if len(args) > 2 and args[2] else ROOT / "tools" / f"shot-{scene}.png"
off = args[3] if len(args) > 3 else ""
secs = args[4] if len(args) > 4 else ""
pets = args[5] if len(args) > 5 else ""
mode = args[6] if len(args) > 6 else ""
hour = args[7] if len(args) > 7 else ""
if not out.is_absolute():
    out = (pathlib.Path.cwd() / out).resolve()
url = (HTML.as_uri() + "?nogate" + ("" if with_ui else f"&raw={scale}") + (f"&off={off}" if off else "") + (f"&tt={secs}" if secs else "")
       + (f"&pets={pets}" if pets else "") + (f"&mode={mode}" if mode else "") + (f"&t={hour}" if hour else "") + "#" + scene)
size = (f"{320 * scale + 24},{180 * scale + 130}" if with_ui else f"{320 * scale},{180 * scale}")
out.parent.mkdir(parents=True, exist_ok=True)
profile = tempfile.mkdtemp(prefix="wn-shot-")
cmd = [
    CHROME, "--headless=new", f"--user-data-dir={profile}", "--hide-scrollbars",
    f"--window-size={size}", "--virtual-time-budget=12000",
    f"--screenshot={out}", url,
]
subprocess.run(cmd, check=True, capture_output=True)
assert out.exists(), f"截图没有生成：{out}"
print(out)
