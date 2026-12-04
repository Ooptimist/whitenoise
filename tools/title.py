"""开发辅助：用无头 Chrome 打开构建产物，读出 document.title 里的自检结果。
用法：python tools/title.py [场景] [附加参数，如 "off=rain&t=15"]"""
import pathlib, re, subprocess, sys, tempfile
ROOT = pathlib.Path(__file__).parent.parent
CHROME = r"C:/Program Files/Google/Chrome/Application/chrome.exe"
scene = sys.argv[1] if len(sys.argv) > 1 else "farm"
extra = sys.argv[2] if len(sys.argv) > 2 else ""
url = (ROOT / "dist" / "whitenoise-demo.html").as_uri() + "?nogate&" + extra + "#" + scene
profile = tempfile.mkdtemp(prefix="wn-title-")
dom = subprocess.run([CHROME, "--headless=new", f"--user-data-dir={profile}", "--virtual-time-budget=12000", "--dump-dom", url], capture_output=True).stdout.decode("utf-8", "ignore")
print(scene, extra, "=>", re.search(r"<title>(.*?)</title>", dom, re.S).group(1)[-int((__import__("os").environ.get("TAIL") or "3000")):])
