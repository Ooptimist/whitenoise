"""Exercise real Tauri IPC and device playback. The final output gain is muted.
Run on Windows after a release build, with the regular app closed.
"""
from benchmark_windows import ROOT, launch
from pathlib import Path
import sys
import time


def exercise(page, root, gpu, started, all_scenes=False):
    errors = []
    page.on('pageerror',lambda exc:errors.append(str(exc)))
    page.on('console',lambda msg:print(msg.type,msg.text[:200],flush=True)
            if msg.type in ('warning','error') else None)
    page.locator('#enter').evaluate('el=>el.click()')
    status='[NativeLoops.status(),AE.ctx.state,recordingCacheBytes,frames]'
    def wait(expr,seconds=45):
        limit=time.monotonic()+seconds
        while not page.evaluate(expr):
            if time.monotonic()>limit:
                if page.evaluate(expr):return
                raise AssertionError((expr,page.evaluate(status),errors))
            page.wait_for_timeout(150)
    ready="NativeLoops.status().phase==='playing'"
    meter="__TAURI__.core.invoke('loop_meter',{id:NativeLoops.status().id})"
    page.evaluate("""()=>{
        window.ctxBefore=AE.ctx;
        state.mode='free';
        window.analyser=AE.ctx.createAnalyser();AE.bus.connect(window.analyser);
        setFpsMode('audio');
    }""")
    wait(ready)
    print('handoff',page.evaluate(status),flush=True)
    first=page.evaluate(meter)
    page.wait_for_timeout(1500)
    second=page.evaluate(meter)
    print('loop signal',first,second,flush=True)
    assert second[0]>first[0]+1 and second[1]>.00001
    assert page.evaluate('NativeLoops.status().loops>=4')
    # A stable rain-only mix permits the entire web graph to suspend.
    page.evaluate("items.filter(x=>x.def.id!=='rain').forEach(x=>setItemOn(x,false))")
    wait("NativeLoops.status().loops===1 && NativeLoops.status().delegated && AE.ctx.state==='suspended'")
    print('rain only',page.evaluate(status),flush=True)
    stamp=page.evaluate('AE.ctx.currentTime')
    frozen=page.evaluate('frames')
    t,rms=page.evaluate(meter)
    page.wait_for_timeout(1300)
    t2,rms2=page.evaluate(meter)
    assert t2>t+1 and min(rms,rms2)>0.00001
    assert page.evaluate('AE.ctx.currentTime')==stamp and page.evaluate('frames')==frozen
    # Allow several heartbeat intervals to pass. Exercise the shared controls,
    # without going through the command that changes the master volume.
    page.evaluate('window.rainBefore=itemById.rain.vol;itemById.rain.vol=0')
    page.wait_for_timeout(3450)
    assert page.evaluate(meter)[1]<.00001, 'shared gain did not reach silence'
    page.evaluate('itemById.rain.vol=rainBefore')
    page.wait_for_timeout(1550)
    assert page.evaluate(meter)[1]>.00001
    assert page.evaluate('AE.ctx.currentTime')==stamp
    print('shared controls and native clock OK',flush=True)
    t2=page.evaluate(meter)[0]
    # Suspend the renderer main thread briefly. Native render callbacks must continue.
    page.evaluate("()=>{const end=performance.now()+400;while(performance.now()<end){}}")
    assert page.evaluate(meter)[0]>t2+.32
    page.evaluate("state.volume=.4;AE.setVolume(.4,false);NativeLoops.volume();syncAudioIdleState()")
    page.wait_for_timeout(600)
    assert page.evaluate('AE.ctx.currentTime')==stamp, 'volume woke the web audio device'
    page.evaluate("AE.playPannedAccent('pick',150)")
    wait("AE.ctx.state==='running' && NativeLoops.status().phase==='playing'")
    page.evaluate("state.volume=.25;AE.setVolume(.25,false);NativeLoops.volume()")
    page.wait_for_timeout(500)
    assert page.evaluate(meter)[1]>0.00001
    page.evaluate('setFpsMode("60")')
    wait("!NativeLoops.status().phase && AE.ctx.state==='running' && frames>"+str(frozen))
    page.wait_for_timeout(600)
    signal="""()=>{const v=new Float32Array(analyser.fftSize); analyser.getFloatTimeDomainData(v);
        return Math.max(...v.map(Math.abs));}"""
    assert page.evaluate(signal)>.00001
    assert page.evaluate('ctxBefore===AE.ctx && !!itemById.rain.src.beds[0].loopInfo()')
    print('interactive recovery',page.evaluate(status),flush=True)
    # A lost native session must restore the current web loop without user input.
    page.evaluate("setFpsMode('audio')")
    wait(ready)
    page.evaluate("__TAURI__.core.invoke('loop_stop',{id:NativeLoops.status().id,fade:false})")
    wait("!NativeLoops.status().phase && AE.ctx.state==='running'")
    page.wait_for_timeout(600)
    assert page.evaluate(signal)>.00001
    page.evaluate("setFpsMode('60');loadScene('hotspring');setFpsMode('audio')")
    wait(ready)
    print('second map',page.evaluate(status),flush=True)
    page.evaluate("state.muted=true; AE.setVolume(state.volume,true);NativeLoops.volume();syncAudioIdleState()")
    wait("!NativeLoops.status().phase && AE.ctx.state==='suspended'")
    page.evaluate("state.muted=false; AE.setVolume(state.volume,false);NativeLoops.volume();syncAudioIdleState()")
    wait(ready)
    page.evaluate("loadScene('farm');setFpsMode('60')")
    wait("!NativeLoops.status().phase && AE.ctx.state==='running'")
    assert not errors,errors
    print('Passed native playback, clock, cues, handback, fallback, mute and scene switch',flush=True)
    if all_scenes:
        for scene in page.evaluate("SCENES.map(s=>s.id)"):
            page.evaluate("""async id=>{
                loadScene(id);
                state.mode='free';
                setFpsMode('audio');
                await Promise.all([...recordingBuffers.values()]);
            }""",scene)
            page.wait_for_timeout(3500)
            state=page.evaluate(status)
            if state[0].get('phase')=='prepare':
                wait(ready)
                state=page.evaluate(status)
            if state[0].get('phase')=='playing':
                t,rms=page.evaluate(meter)
                page.wait_for_timeout(300)
                assert page.evaluate(meter)[0]>t, (scene,state)
            else:
                assert state[1]=='running', (scene,state)
            print('scene',scene,state,flush=True)
        page.evaluate("setFpsMode('60')")
        wait("!NativeLoops.status().phase && AE.ctx.state==='running'")
        assert not errors,errors


if __name__=='__main__':
    args=[s for s in sys.argv[1:] if s!='--all-scenes']
    exe=Path(args[0]).resolve() if args else ROOT/'src-tauri/target/release/pixel-whitenoise.exe'
    launch(exe,exercise,'--all-scenes' in sys.argv)
