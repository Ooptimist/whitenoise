"""Explicit Windows desktop integration check. Attaches the trial app temporarily
behind the desktop icons. No permanent change to the wallpaper or settings."""
import argparse
import os
from pathlib import Path
import subprocess
import time
from benchmark_windows import launch

def run(page,root,gpu,started,args,attach):
    page.on('pageerror',lambda e: print('page error',str(e),flush=True))
    page.on('console',lambda m: print(m.type,m.text[:600],flush=True) if m.type in ('error','warning') else None)
    page.locator('#enter').evaluate('el=>el.click()')
    page.evaluate("""async ([id,audio])=>{
        loadScene(id);
        state.muted=!audio;syncMasterVolume(true);
        await prepareCurrent3d();
        setView3dEnabled(true,true,true);
        await select3dStyle('photo');
        Farm3D.setConfig({tod:'day'});
        setImmersive(true,false);
    }""",[args.scene,args.audio])
    print('render',page.evaluate('[Farm3D.rendererInfo(),Farm3D.getConfig(),scene.id]'),flush=True)
    def webviews():
        return [p for p in root.children(recursive=True)
                if p.is_running() and p.name().lower() == 'msedgewebview2.exe']
    def snapshot():
        procs=[root]+webviews()
        return {p.pid:(sum(p.cpu_times()[:2]),p.memory_full_info().uss,p.memory_info().private) for p in procs if p.is_running()}
    def bench(label):
        web=label=='WebGL'
        if web:
            initial=page.evaluate('[frames,performance.now(),view3d.width,view3d.height,window.__desktopWallpaperOccluded]')
            print('reference canvas and coverage',initial[2:],flush=True)
        gpu.collect()
        first=snapshot()
        t=time.monotonic()
        time.sleep(args.seconds)
        last=snapshot()
        dt=time.monotonic()-t
        counters=gpu.collect(last)
        if web:
            end=page.evaluate('[frames,performance.now()]')
            print('reference fps',round((end[0]-initial[0])*1000/(end[1]-initial[1]),2),flush=True)
        print(label,len(last),'processes',dict(cpuMs=round(1000*sum(v[0]-first[k][0] for k,v in last.items() if k in first)/dt),ussMiB=round(sum(v[1] for v in last.values())/2**20),commitMiB=round(sum(v[2] for v in last.values())/2**20),**counters),flush=True)
    page.wait_for_timeout(550)
    if args.compare:
        page.evaluate("()=>{window.__holdNative=NativeWall.request;NativeWall.request=()=>{};}")
    page.evaluate("async()=>{const ok=await __TAURI__.core.invoke('set_desktop_wallpaper',{enabled:true});syncDesktopWallpaper(ok);}")
    if args.compare:
        page.wait_for_timeout(3600)
        bench('WebGL')
        page.evaluate("""async ()=>{
            Farm3D.renderOnce();
            await Farm3D.loadCourtyard('photo');
            await new Promise(r=>setTimeout(r,300));
            NativeWall.request=window.__holdNative;
            NativeWall.request();
        }""")
    deadline=time.monotonic()+110
    while webviews() and time.monotonic()<deadline:
        if not page.is_closed():
            try:
                page.wait_for_timeout(750)
                if int(time.monotonic())%5==0: print('progress',page.evaluate('[desktopWallpaperActive,window.__desktopWallpaperOccluded,NativeWall.active(),NativeWall.canDetach(),NativeLoops.status(),view3d.width,view3d.height]'),flush=True)
            except Exception:
                time.sleep(.4)
        else:time.sleep(.5)
    assert not webviews(), 'WebView2 still active'
    time.sleep(2)
    bench('native')
    assert not webviews(), 'WebView2 unexpectedly restored'
    second=subprocess.Popen([str(args.exe.resolve())],creationflags=subprocess.CREATE_NO_WINDOW)
    second.wait(timeout=8)
    deadline=time.monotonic()+60
    while True:
        try:
            p=attach()
            if p.evaluate("!window.__wnResume && window.Farm3D?.isEnabled() && Farm3D.getConfig().mode==='photo'"):
                print('restored',p.evaluate('[scene.id,desktopWallpaperActive,Farm3D.rendererInfo(),state.muted,window.__wnLastWake]'),flush=True)
                if args.visible:
                    stats=p.evaluate('window.__wnLastWake.renderStats')
                    assert stats and stats['frames']>0
                    print('native fps',round(stats['frames']/stats['seconds'],2),flush=True)
                if args.audio and not args.visible:
                    print('native frame statistics',p.evaluate('window.__wnLastWake.renderStats'),flush=True)
                if args.audio:
                    assert p.evaluate('window.__wnLastWake.peak>0 && window.__wnLastWake.seconds>1')
                assert p.evaluate('!desktopWallpaperActive && scene.id')==args.scene
                assert p.evaluate('state.muted')== (not args.audio)
                break
        except (IndexError,OSError):pass
        if time.monotonic()>deadline:raise RuntimeError('Missing scene after tray restore')
        time.sleep(.65)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('exe',type=Path)
    parser.add_argument('--scene',default='hotspring')
    parser.add_argument('--seconds',type=int,default=10)
    parser.add_argument('--visible',action='store_true',help='Simulate no covering windows without touching other applications')
    parser.add_argument('--audio',action='store_true',help='Run active mixer with muted device sink')
    parser.add_argument('--compare',action='store_true')
    parser.add_argument('--temporary-desktop',action='store_true',required=True)
    args=parser.parse_args()
    if args.visible:os.environ['WN_TEST_VISIBLE_WALL']='1'
    launch(args.exe.resolve(),run,args,reconnect=True)
