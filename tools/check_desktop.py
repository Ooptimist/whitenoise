"""Windows/WebView2 integration check, including real minimization and a playback soak.

Requires Playwright. Run after desktop:build, when the installer has finished.
"""
import argparse
import ctypes
import json
import os
import pathlib
import subprocess
import tempfile
import time
import urllib.request
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("--seconds", type=int, default=180)
parser.add_argument("--skip-matrix", action="store_true")
parser.add_argument("--exe",type=pathlib.Path,help="Use a copy with its own audio directory.")
args = parser.parse_args()
root = pathlib.Path(__file__).resolve().parents[1]
out = root / "tools" / "out"
out.mkdir(exist_ok=True)
env = os.environ.copy()
env["WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS"] = "--remote-debugging-port=9337 --mute-audio"
profile = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
env["WEBVIEW2_USER_DATA_FOLDER"] = profile.name
start = time.perf_counter()
exe=args.exe.resolve() if args.exe else root/"src-tauri/target/release/pixel-whitenoise.exe"
proc = subprocess.Popen([str(exe)], env=env)
errors = []
report = {}
try:
    for _ in range(60):
        try:
            with urllib.request.build_opener(urllib.request.ProxyHandler({})).open(
                    "http://127.0.0.1:9337/json/version", timeout=1):
                pass
            break
        except OSError:
            if proc.poll() is not None:
                raise RuntimeError(f"App exited: {proc.returncode}")
            time.sleep(1)
    with sync_playwright() as p:
        browser = p.chromium.connect_over_cdp("http://127.0.0.1:9337")
        page = browser.contexts[0].pages[0]
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("console", lambda message: errors.append(message.text) if message.type == "error" else None)
        page.locator("#enter").wait_for()
        report["readyMs"] = round((time.perf_counter() - start) * 1000)
        report["navigation"] = page.evaluate("performance.getEntriesByType('navigation')[0].toJSON()")
        page.locator("#enter").evaluate("el => el.click()")
        page.evaluate("state.volume=0.02; AE.setVolume(state.volume,false)")
        if not args.skip_matrix:
            report["scenes"] = page.evaluate("""async () => {
              const rows=[];
              for (const s of SCENES) {
                const t=performance.now(); loadScene(s.id); const switchMs=performance.now()-t;
                await Promise.all([...recordingBuffers.values()]);
                if (items.some(it=>it.on!==!!it.src)) throw Error('Unexpected source allocation: '+s.id);
                const disabled=items.filter(it=>!it.on);
                for(const it of disabled) {
                  setItemOn(it,true);
                  if(!it.src)throw Error('Missing lazy source: '+s.id+'/'+it.def.id);
                  setItemOn(it,false);
                  setItemOn(it,true);
                  if(!it.src || it.src._destroyed)throw Error('Toggle failed: '+it.def.id);
                  setItemOn(it,false);
                }
                await Promise.all([...recordingBuffers.values()]);
                for (let season=0;season<4;season++) {
                  state.season=seasonTarget=season;
                  for (const hour of [3,12,21]) { setClock(hour);update(.05);render(); }
                }
                rows.push({id:s.id,switchMs,sources:items.length});
              }
              return rows;
            }""")
            report["cache"] = page.evaluate("""async () => {
              let total=0;
              for (const id of Object.keys(recordings)) {
                const b=await loadRecordingBuffer(AE.ctx,id);
                total+=b.length*b.numberOfChannels*4;
              }
              if(recordingCacheBytes>RECORDING_CACHE_LIMIT) throw Error('Cache exceeded limit');
              if([...recordingBufferSizes.values()].reduce((a,b)=>a+b,0)!==recordingCacheBytes) throw Error('Cache accounting');
              return {totalDecodedBytes:total,cachedBytes:recordingCacheBytes,entries:recordingBuffers.size};
            }""")
        # Make sure the first eviction did not silence live sources, and that re-entry still works.
        page.evaluate("loadScene('farm');state.mode='free'")
        page.wait_for_timeout(1500)
        page.screenshot(path=str(out / "desktop-2d.png"))
        assert page.evaluate("!window.Farm3D?.isInitialized()"), "2D-only startup allocated WebGL"
        page.locator("#view3dToggle").evaluate("el=>el.click()")
        for _ in range(300):
            if page.evaluate("window.Farm3D?.isEnabled()"):
                break
            page.wait_for_timeout(100)
        else:
            raise AssertionError("3D did not start")
        page.evaluate("""async () => {
          await Farm3D.loadCourtyard('photo');
          Farm3D.setConfig({mode:'photo',cam:'persp'});
          window.__audioBeforeHide=AE.ctx;
        }""")
        page.evaluate("""() => { window.__renders2d=0; const savedRender=render;
          render=function(){window.__renders2d++;return savedRender()};
          window.__draws3d=0;const savedDraw=WebGL2RenderingContext.prototype.drawArrays;
          WebGL2RenderingContext.prototype.drawArrays=function(...a){window.__draws3d++;return savedDraw.apply(this,a)};
          }
        """)
        page.wait_for_timeout(1000)
        assert page.evaluate("window.__renders2d") == 0, "Duplicate 2D rendering in 3D mode"
        assert page.evaluate("window.__draws3d") > 0, "3D is not drawing"
        page.screenshot(path=str(out / "desktop-3d.png"))
        # Simulate an unexpected audio pause; the recovery listener must restart it.
        page.evaluate("AE.ctx.suspend()")
        page.wait_for_timeout(3000)
        assert page.evaluate("AE.ctx.state") == "running", "Audio recovery failed"
        cdp = page.context.new_cdp_session(page)
        cdp.send("Performance.enable")
        metrics = lambda: {m['name']: m['value'] for m in cdp.send('Performance.getMetrics')['metrics']}
        t = metrics()
        page.wait_for_timeout(5000)
        report["visibleTaskSeconds"] = metrics()['TaskDuration'] - t['TaskDuration']
        handles = []
        callback_type = ctypes.WINFUNCTYPE(ctypes.c_bool, ctypes.c_void_p, ctypes.c_void_p)
        def find_window(hwnd, _):
            pid = ctypes.c_ulong()
            ctypes.windll.user32.GetWindowThreadProcessId(hwnd, ctypes.byref(pid))
            if (pid.value == proc.pid and ctypes.windll.user32.IsWindowVisible(hwnd)
                    and ctypes.windll.user32.GetWindowTextLengthW(hwnd) > 0):
                handles.append(hwnd)
            return True
        callback = callback_type(find_window)
        ctypes.windll.user32.EnumWindows(callback, 0)
        assert handles, "No native window"
        page.evaluate("""() => {window.__visibilityEvents=[];window.addEventListener('desktopvisibilitychange',()=>window.__visibilityEvents.push({min:window.__desktopMinimized,t:performance.now()}));}""")
        ctypes.windll.user32.ShowWindow(ctypes.c_void_p(handles[0]), 6)
        page.wait_for_timeout(1500)
        assert ctypes.windll.user32.IsIconic(ctypes.c_void_p(handles[0])), 'Native window did not minimize'
        assert page.evaluate("playbackHidden()"), "Native minimization did not pause graphics"
        page.evaluate("window.__analyser=AE.ctx.createAnalyser();AE.bus.connect(window.__analyser)")
        snapshot = lambda: page.evaluate("""(async () => {
          const n=NativeLoops.status();
          const meter=n.phase==='playing'?await __TAURI__.core.invoke('loop_meter',{id:n.id}):null;
          const data=new Float32Array(window.__analyser.fftSize);
          window.__analyser.getFloatTimeDomainData(data);
          return {frames,draws3d:window.__draws3d,audio:AE.ctx.state,audioTime:AE.ctx.currentTime,meter,
            nativeMinimized:window.__desktopMinimized,docHidden:document.hidden,events:window.__visibilityEvents,
            rms:Math.sqrt(data.reduce((s,v)=>s+v*v,0)/data.length),cacheBytes:recordingCacheBytes};
        })()""")
        initial = snapshot()
        t = metrics()
        report["soak"] = []
        for elapsed in range(0, args.seconds, 30):
            page.wait_for_timeout(min(30, args.seconds-elapsed)*1000)
            sample = snapshot()
            sample['iconic'] = bool(ctypes.windll.user32.IsIconic(ctypes.c_void_p(handles[0])))
            report["soak"].append(sample)
            print('Window:',sample['iconic'],sample['nativeMinimized'],sample['events'],flush=True)
            if sample['meter']:
                assert sample['meter'][1] > 0.00001, sample
                if initial['meter']:
                    assert sample['meter'][0]>initial['meter'][0], sample
            else:
                assert sample['audio'] == 'running', sample
                assert sample['audioTime'] > initial['audioTime'], 'Audio clock stopped'
                assert sample['rms'] > 0.00001, 'No audio signal'
            assert sample['frames'] == initial['frames'], 'Hidden 2D loop still running'
            assert sample['draws3d'] == initial['draws3d'], 'Hidden 3D loop still running'
            initial=sample
            if elapsed == 0:
                page.evaluate('AE.ctx.suspend()')
            print('Background playback OK:', elapsed+min(30,args.seconds-elapsed), 'seconds', flush=True)
        report["hiddenTaskSeconds"] = metrics()['TaskDuration'] - t['TaskDuration']
        ctypes.windll.user32.ShowWindow(ctypes.c_void_p(handles[0]), 9)
        for _ in range(150):
            if page.evaluate('window.__draws3d') > initial['draws3d']:
                break
            page.wait_for_timeout(100)
        else:
            raise AssertionError('3D did not redraw after restore')
        assert page.evaluate("""()=>{
            const gl=document.querySelector('#view3d').getContext('webgl2');
            return Farm3D.getConfig().mode==='photo' && !gl.isContextLost() &&
                gl.getError()===0 && AE.ctx===window.__audioBeforeHide && AE.ctx.state==='running';
        }"""), errors
        assert not page.evaluate('playbackHidden()')
        assert page.evaluate('frames') > initial['frames'], 'Foreground loop did not recover'
        page.locator('#view3dToggle').evaluate('el=>el.click()')
        page.wait_for_timeout(500)
        assert page.evaluate('window.__renders2d') > 0, '2D did not recover'
        report['errors'] = errors
        assert not errors, errors
        print('Native validation passed', flush=True)
finally:
    (out / 'desktop-validation.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
    if proc.poll() is None:
        proc.terminate()
        proc.wait(timeout=20)
    profile.cleanup()
