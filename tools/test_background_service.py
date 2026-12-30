"""Windows-only headless audio smoke test and process-tree comparison.

Use a release exe with adjacent audio files. The isolated browser profile
and final mute are the same as in benchmark_windows. No system mixer edits.
"""
import argparse
import ctypes as c
from pathlib import Path
import subprocess
import time
import psutil
from benchmark_windows import ROOT, MIB, launch, report


def main_window(pid):
    matches = []
    @c.WINFUNCTYPE(c.c_bool,c.c_void_p,c.c_void_p)
    def visit(hwnd, _):
        owner = c.c_ulong()
        user = c.windll.user32
        user.GetWindowThreadProcessId(hwnd, c.byref(owner))
        if owner.value == pid and user.IsWindowVisible(c.c_void_p(hwnd)) and user.GetWindowTextLengthW(c.c_void_p(hwnd)):
            matches.append(hwnd)
        return True
    c.windll.user32.EnumWindows(visit,0)
    return c.c_void_p(matches[0])


def sample(root):
    tree = {}
    for p in [root]+root.children(recursive=True):
        try:
            m = p.memory_full_info()
            tree[p.pid]=(sum(p.cpu_times()[:2]),m.private,m.uss,p.name().lower())
        except psutil.NoSuchProcess:
            pass
    return tree


def webviews(tree):
    return sum('msedgewebview2' in p[3] for p in tree.values())


def measure(root, mix, seconds):
    before = sample(root)
    t = time.monotonic()
    time.sleep(seconds)
    after = sample(root)
    dt = time.monotonic()-t
    cpu = sum(after[i][0]-before[i][0] for i in after.keys() & before.keys())
    report(mix=mix,seconds=round(dt,1),cpuMs=round(1000*cpu/dt),
           privateMiB=round(sum(p[1] for p in after.values())/MIB,1),
           ussMiB=round(sum(p[2] for p in after.values())/MIB,1),
           webviews=webviews(after))
    return webviews(after)


def exercise(page, root, gpu, started, args, attach):
    errors = []
    hwnd = main_window(root.pid)
    user = c.windll.user32
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console',lambda m:print(m.type,m.text[:200],flush=True)
            if m.type in ('warning','error') else None)
    page.locator('#enter').evaluate('el=>el.click()')
    page.evaluate("""()=>{setMode('free');state.roam=false;
        state.volume=.63;syncMasterVolume();setFpsMode('audio')}""")
    for mix in args.mixes:
        if mix=='rain':
            page.evaluate("items.filter(x=>x.def.id!=='rain').forEach(x=>setItemOn(x,false))")
        for _ in range(80):
            if page.evaluate("NativeLoops.status().phase==='playing'"):break
            page.wait_for_timeout(200)
        status=page.evaluate("NativeLoops.status()")
        report(session=status)
        assert status.get('phase')=='playing', (status,errors)
        if not args.baseline:
            assert status['streams']==status['loops']>0
        expected=page.evaluate("items.filter(x=>x.on).map(x=>x.def.id)")
        if mix=='yard':
            user.ShowWindow(hwnd,6)
        else:
            user.PostMessageW(hwnd,0x10,0,0)  # WM_CLOSE to tray
        # Allow any Web Audio cue already in flight to finish.
        deadline=time.monotonic()+28
        while time.monotonic()<deadline and webviews(sample(root)):
            time.sleep(.5)
        report(detachSeconds=round(time.monotonic()-deadline+28,1))
        if not args.baseline and webviews(sample(root)):
            print('Still attached',page.evaluate("""[window.__desktopMinimized,AE.ctx.state,
                NativeLoops.status(),items.filter(x=>x.on).map(x=>[x.def.id,x.src.acc.map(a=>a.type)])]"""),errors)
            raise AssertionError('WebView2 is still running')
        count=measure(root,mix,args.seconds)
        assert bool(count)==args.baseline
        if mix=='yard':
            user.ShowWindow(hwnd,9)
        else:
            # Exercise the actual single-instance event used by a second launch.
            subprocess.run([str(args.exe)],timeout=15,creationflags=subprocess.CREATE_NO_WINDOW,check=True)
        if not args.baseline:
            deadline=time.monotonic()+30
            while True:
                try:
                    page=attach()
                    break
                except Exception:
                    if time.monotonic()>deadline:raise
                    time.sleep(.5)
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.on('console',lambda m:print(m.type,m.text[:200],flush=True)
                    if m.type in ('warning','error') else None)
            # The new target is initially about:blank. Wait for the app document
            # before querying it to avoid evaluating against a discarded realm.
            page.wait_for_url("http://tauri.localhost/**",wait_until="domcontentloaded",timeout=25000)
            for _ in range(100):
                if page.evaluate("!!window.__wnLastWake"):break
                page.wait_for_timeout(150)
            wake=page.evaluate("window.__wnLastWake")
            report(wake=wake)
            assert wake and wake['seconds']>=args.seconds and wake['peak']>.000001, errors
        page.wait_for_timeout(1250)
        assert page.evaluate('state.volume===.63 && scene.id==="farm" && freeMode() && fpsMode==="audio"')
        assert page.evaluate("items.filter(x=>x.on).map(x=>x.def.id)")==expected
        assert user.IsWindowVisible(hwnd) and not user.IsIconic(hwnd)
        assert not errors,errors
    page.evaluate("setFpsMode('60')")
    page.wait_for_timeout(2300)
    assert page.evaluate("!NativeLoops.status().phase && AE.ctx.state==='running' && frames>3")
    print('Passed minimized and tray playback, wake and restore',flush=True)


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('exe',type=Path,nargs='?',default=ROOT/'src-tauri/target/release/pixel-whitenoise.exe')
    parser.add_argument('--seconds',type=int,default=36)
    parser.add_argument('--baseline',action='store_true')
    parser.add_argument('--mixes',nargs='+',choices=('yard','rain'),default=['yard','rain'])
    args=parser.parse_args()
    args.exe=args.exe.resolve()
    launch(args.exe,exercise,args,reconnect=True)
