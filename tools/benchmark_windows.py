"""Measure the real Windows process tree. Requires psutil and Playwright.

Run with the desktop app closed. Optional argument: path to the release exe.
CPU time is in core-ms/second (one busy logical processor = 1000).
Private commit and GPU allocation are separate counters, never add them.
GPU percentage is for the busiest engine, summed across this app's PIDs.
"""
import argparse
import ctypes as c
import json
import os
from pathlib import Path
import re
import socket
import subprocess
import tempfile
import time
import urllib.request

import psutil
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
MIB = 1024**2


class CounterValue(c.Structure):
    _fields_ = [('status', c.c_ulong), ('value', c.c_double)]


class CounterItem(c.Structure):
    _fields_ = [('name', c.c_wchar_p), ('fmt', CounterValue)]


class GpuCounters:
    def __init__(self):
        pdh = self.pdh = c.windll.pdh
        self.query = c.c_void_p()
        self.handles = {}
        if pdh.PdhOpenQueryW(None, 0, c.byref(self.query)):
            return
        for key, path in {
            'enginePct': r'\GPU Engine(*)\Utilization Percentage',
            'dedicatedMiB': r'\GPU Process Memory(*)\Dedicated Usage',
            'sharedMiB': r'\GPU Process Memory(*)\Shared Usage',
        }.items():
            handle = c.c_void_p()
            if pdh.PdhAddEnglishCounterW(self.query, path, 0, c.byref(handle)) == 0:
                self.handles[key] = handle

    def collect(self, pids=None):
        result = {}
        if not self.handles or self.pdh.PdhCollectQueryData(self.query) or not pids:
            return result
        for key, handle in self.handles.items():
            size, count = c.c_ulong(), c.c_ulong()
            args = (handle, 0x200, c.byref(size), c.byref(count))  # PDH_FMT_DOUBLE
            read = self.pdh.PdhGetFormattedCounterArrayW
            read(*args, None)
            buf = c.create_string_buffer(size.value)
            if read(*args, buf):
                continue  # counter set changed mid-read
            values = {}
            for item in c.cast(buf, c.POINTER(CounterItem))[:count.value]:
                match = re.match(r'pid_(\d+)_(.+)', item.name)
                if match and int(match[1]) in pids and item.fmt.status <= 1:
                    engine = match[2]
                    values[engine] = values.get(engine, 0) + item.fmt.value
            if values:
                result[key] = (round(max(values.values()), 2) if key == 'enginePct'
                               else round(sum(values.values()) / MIB))
        return result

    def close(self):
        if self.query.value:
            self.pdh.PdhCloseQuery(self.query)


def report(**values):
    print(json.dumps(values, ensure_ascii=False), flush=True)


def run(page, root, gpu, started, audio_only=False, wallpaper_only=False, steady_3d=False):
    errors = []
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    page.locator('#enter').evaluate('el=>el.click()')
    report(startupSeconds=round(time.perf_counter() - started, 2))
    session = page.context.new_cdp_session(page)
    session.send('Performance.enable')
    session.send('Emulation.setDeviceMetricsOverride', {
        'width': 1280, 'height': 850, 'deviceScaleFactor': 1, 'mobile': False,
    })
    # Keep incidental pointer movement from changing the mode mid-sample.
    page.evaluate("""()=>{
        for(const name of ['pointermove','pointerdown','keydown','wheel','touchstart'])
            window.removeEventListener(name, noteUserInteraction);
    }""")

    def wait_for_scene(condition):
        # WebView2 blocks wait_for_function's eval under the production CSP.
        deadline = time.monotonic() + 60
        while not page.evaluate(condition):
            if time.monotonic() > deadline:
                raise TimeoutError((condition, errors))
            page.wait_for_timeout(100)

    def snapshot():
        procs = {}
        for p in [root] + root.children(recursive=True):
            try:
                procs[p.pid] = (sum(p.cpu_times()[:2]), p.memory_info().private)
            except psutil.NoSuchProcess:
                continue
        metrics = {m['name']: m['value'] for m in session.send('Performance.getMetrics')['metrics']}
        return time.perf_counter(), procs, metrics

    def measure(scene, mode='active'):
        # Exercise the wallpaper visibility policy without changing Explorer.
        page.bring_to_front()
        wake = page.evaluate("playbackHidden()") and mode in ('wall', 'active') and scene=='3d'
        started_wake = time.perf_counter()
        page.evaluate("""mode=>{
            window.idx=0;
            window.__desktopMinimized=false;
            window.__desktopWallpaperOccluded=mode==='covered';
            desktopWallpaperActive=mode==='wall'||mode==='covered';
            fpsMode=mode==='audio'?'audio':'60';
            idleThrottleEnabled=isIdleThrottled=mode!=='active';
            idleRate=mode==='audio'?0:12;
            syncPlaybackVisibility();
        }""", mode)
        if wake:
            # The animation scheduler resumes before the first real draw.
            # Wait for geometry, then force readback so that shader compilation
            # and re-upload costs are counted separately from steady-state FPS.
            wait_for_scene('window.idx>0')
            page.evaluate("document.querySelector('#view3d').toDataURL().length")
            report(resume=mode, firstDrawSeconds=round(time.perf_counter()-started_wake, 2))
        asleep = mode in ('audio', 'covered')
        page.wait_for_timeout(9000 if steady_3d else 12000 if asleep else 2200 if mode == 'wall' else 1400)
        gpu.collect()
        t, before, start = snapshot()
        native=page.evaluate("""async()=>{
            window.startFrames=frames;window.idx=0;
            const n=typeof NativeLoops==='undefined'?null:NativeLoops.status();
            window.testMixer=n?.phase==='playing'?n.id:null;
            window.startAudio=window.testMixer ?
                (await window.__TAURI__.core.invoke('loop_meter',{id:testMixer}))[0] : AE.ctx.currentTime;
            return testMixer?n.loops:0;
        }""")
        page.wait_for_timeout(20000 if steady_3d else 3500)
        frames, indices, audio, hidden = page.evaluate(
            """async()=>[frames-startFrames,idx,(testMixer ?
                (await window.__TAURI__.core.invoke('loop_meter',{id:testMixer}))[0] :
                 AE.ctx.currentTime)-startAudio,document.hidden]""")
        end, after, stop = snapshot()
        dt = end - t
        cpu = sum(after[k][0] - before[k][0] for k in before.keys() & after.keys())
        resident = 0
        for pid in after:
            try:
                resident += psutil.Process(pid).memory_full_info().uss
            except psutil.NoSuchProcess:
                continue
        report(scene=scene, mode=mode, nativeLoops=native, ussMiB=round(resident/MIB), fps=round(frames/dt, 1), cpuMs=round(cpu*1000/dt),
               taskMs=round((stop['TaskDuration']-start['TaskDuration'])*1000/dt),
               privateMiB=round(sum(mem for _, mem in after.values())/MIB),
               heapMiB=round(stop['JSHeapUsedSize']/MIB), audioSeconds=round(audio, 2),
               indicesPerFrame=round(indices/max(1, frames)), **gpu.collect(after))
        assert not hidden and audio > 3 and (frames == 0) == asleep, errors
        if scene=='3d':
            assert (indices == 0) == asleep, (mode, indices, errors)

    if audio_only:
        page.evaluate("setFpsMode('audio')")
        measure('2d', 'audio')
        assert page.evaluate('!window.Farm3D?.isInitialized() && (AE.ctx.state==="running" || window.testMixer)')
        assert not errors, errors
        return

    if wallpaper_only or steady_3d:
        page.evaluate("""()=>{
            loadScene('hotspring');
            const cv=document.querySelector('#view3d');
            cv.style.width='1920px';
            cv.style.height='1080px';
        }""")
    else:
        for mode in ('active', 'idle', 'audio'):
            measure('2d', mode)
        switches = page.evaluate("""async()=>{
            fpsMode="60";
            idleThrottleEnabled=isIdleThrottled=false;
            syncPlaybackVisibility();
            const durations={};
            for (const s of SCENES) {
                const t=performance.now();
                loadScene(s.id);
                durations[s.id]=Math.round(performance.now()-t);
                await Promise.all([...recordingBuffers.values()]);
            }
            return durations;
        }""")
        report(switchMs=switches)
        page.evaluate("loadScene('desert')")
    page.locator('#view3dToggle').evaluate('el=>el.click()')
    wait_for_scene('window.Farm3D?.isEnabled()')
    panel = page.locator('#view3dPanelToggle')
    panel.evaluate('el=>el.click()')
    page.locator('[data-val="photo"]').evaluate('el=>el.click()')
    wait_for_scene('Farm3D.getConfig().mode==="photo"')
    panel.evaluate('el=>el.click()')
    report(view=page.evaluate("""()=>{
        const cv=document.querySelector('#view3d'), gl=cv.getContext('webgl2');
        const draw=gl.drawElements;
        gl.drawElements=function(...args){window.idx+=args[1];return draw.apply(this,args)};
        const info=gl.getExtension('WEBGL_debug_renderer_info');
        return [cv.width,cv.height,info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL)];
    }"""))
    if wallpaper_only or steady_3d:
        page.evaluate("Farm3D.setConfig({tod:'day'})")
        report(renderer=page.evaluate('Farm3D.rendererInfo?.() ?? null'))
        modes = ('active', 'wall') if steady_3d else ('wall', 'wall', 'covered', 'wall', 'wall')
        for mode in modes:
            measure('3d', mode)
            report(canvas=page.evaluate("()=>[view3d.width,view3d.height]"))
        assert page.evaluate("""()=>{
            const gl=view3d.getContext('webgl2');
            return Farm3D.getConfig().mode==='photo' && !gl.isContextLost() &&
                   !gl.getError() && window.idx>0;
        }"""), errors
        assert not errors, errors
        return

    for scene in 'desert weatherstation hotspring karst printshop space hotspring'.split():
        start = time.perf_counter()
        page.evaluate("""async id=>{
            idleThrottleEnabled=isIdleThrottled=false;
            syncPlaybackVisibility();
            loadScene(id);
            await Farm3D.loadCourtyard("photo");
        }""", scene)
        wait_for_scene('Farm3D.getConfig().mode==="photo"')
        # Drain driver compilation before the steady-state sampling window.
        page.evaluate("""()=>{
            Farm3D.setConfig({tod:'day'});
            Farm3D.renderOnce();
            const cv=document.querySelector('#view3d'), gl=cv.getContext('webgl2');
            cv.toDataURL();
            if(gl.isContextLost() || gl.getError()) throw Error('WebGL error');
        }""")
        report(scene=scene, loadAndReadbackSeconds=round(time.perf_counter()-start, 2))
        measure(scene)
        if scene == 'hotspring':
            measure(scene, 'idle')
    for mode in ('wall', 'covered', 'wall', 'audio', 'active'):
        measure('3d', mode)
    assert page.evaluate("""()=>{
        const gl=document.querySelector('#view3d').getContext('webgl2');
        return Farm3D.getConfig().mode==='photo' && !gl.isContextLost() &&
            !gl.getError() && window.idx>0 && AE.ctx.state==='running';
    }"""), errors
    assert not errors, errors


def compare_audio(page, root, gpu, started, long_sample=False):
    """Test the same manually mixed loops in releases with or without native audio."""
    errors = []
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    page.locator('#enter').evaluate('el=>el.click()')
    session = page.context.new_cdp_session(page)
    session.send('Emulation.setDeviceMetricsOverride', {
        'width': 1280, 'height': 850, 'deviceScaleFactor': 1, 'mobile': False,
    })
    page.evaluate("""()=>{state.roam=false;state.mode='free';setFpsMode('audio')}""")

    def sample():
        result = {}
        for proc in [root]+root.children(recursive=True):
            try:
                mem = proc.memory_full_info()
                result[proc.pid] = (sum(proc.cpu_times()[:2]), mem.private, mem.uss)
            except psutil.NoSuchProcess:
                continue
        return result

    for mix in ('yard', 'rain'):
        if mix == 'rain':
            page.evaluate("items.filter(it=>it.def.id!=='rain').forEach(it=>setItemOn(it,false))")
        # Allow start-up, handoff, and any web one-shots already in flight to finish.
        page.wait_for_timeout(36000 if long_sample else 19000)
        gpu.collect()
        before = sample()
        start = time.perf_counter()
        page.wait_for_timeout(15000 if long_sample else 11500)
        after = sample()
        dt = time.perf_counter()-start
        cpu = sum(after[k][0]-before[k][0] for k in after.keys() & before.keys())
        status = page.evaluate("""async()=>{
            const n=typeof NativeLoops==='undefined'?null:NativeLoops.status();
            const meter=n?.phase==='playing'?await __TAURI__.core.invoke('loop_meter',{id:n.id}):null;
            return {native:n,meter,web:AE.ctx.state,cache:recordingCacheBytes,frames};
        }""")
        report(mix=mix, cpuMs=round(cpu*1000/dt),
               privateMiB=round(sum(m[1] for m in after.values())/MIB),
               ussMiB=round(sum(m[2] for m in after.values())/MIB),
               **status, **gpu.collect(after))
        assert not errors, errors
        if status['native']:
            assert status['meter'] and status['meter'][1] > .00001, status
            if mix == 'rain':
                assert status['web'] == 'suspended', status
        else:
            assert status['web'] == 'running', status


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('exe', type=Path, nargs='?',
                        default=ROOT/'src-tauri/target/release/pixel-whitenoise.exe')
    parser.add_argument('--steady-3d', action='store_true',
                        help='Compare active and wallpaper drawing after 9 s warmup, sampling 20 s each.')
    parser.add_argument('--wallpaper-only', action='store_true',
                        help='Exercise a 1920x1080 wallpaper surface, including deep park and wake.')
    parser.add_argument('--audio-only', action='store_true',
                        help='Start directly in audio mode, with no 3D prewarm.')
    parser.add_argument('--audio-mixes', action='store_true',
                        help='Measure the courtyard mix followed by rain only in audio mode.')
    parser.add_argument('--long-sample', action='store_true',
                        help='Use a 36 s warmup and a 15 s sample with --audio-mixes.')
    args = parser.parse_args()
    if args.audio_mixes:
        launch(args.exe.resolve(), compare_audio, args.long_sample)
    else:
        launch(args.exe.resolve(), run, args.audio_only, args.wallpaper_only, args.steady_3d)


def launch(exe,runner,*options,reconnect=False):
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        port = sock.getsockname()[1]
    endpoint = f'http://127.0.0.1:{port}'
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}))
    gpu = GpuCounters()
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as profile:
        env = dict(os.environ, WEBVIEW2_USER_DATA_FOLDER=profile,
                   WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=f'--remote-debugging-port={port} --mute-audio')
        started = time.perf_counter()
        proc = subprocess.Popen([str(exe)], env=env, creationflags=subprocess.CREATE_NO_WINDOW)
        try:
            for _ in range(45):
                if proc.poll() is not None:
                    raise RuntimeError('App exited. Close the running instance before testing.')
                try:
                    with opener.open(endpoint + '/json/version', timeout=.3):
                        break
                except OSError:
                    time.sleep(1)
            with sync_playwright() as pw:
                browser = pw.chromium.connect_over_cdp(endpoint)
                if reconnect:
                    def attach():
                        with opener.open(endpoint+'/json/version', timeout=.5):
                            pass
                        return pw.chromium.connect_over_cdp(endpoint,timeout=6000).contexts[0].pages[0]
                    options=(*options,attach)
                runner(browser.contexts[0].pages[0], psutil.Process(proc.pid), gpu, started, *options)
        finally:
            gpu.close()
            if proc.poll() is None:
                proc.terminate()
                proc.wait(15)


if __name__ == '__main__':
    main()

