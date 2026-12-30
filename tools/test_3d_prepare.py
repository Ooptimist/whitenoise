"""Exercise asynchronous 3D preparation, cancellation and animation scheduling."""
import functools
import http.server
import pathlib
import threading
from playwright.sync_api import expect, sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]

class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory=str(ROOT / 'dist/desktop')))
threading.Thread(target=server.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{server.server_address[1]}/'
instrument = '''(() => {
  window.pendingFrames=new Set();window.maxPendingFrames=0;window.postFrames=0;window.glErrors=[];
  const raf=window.requestAnimationFrame,cancel=window.cancelAnimationFrame;
  window.requestAnimationFrame=fn=>{
    const id=raf(t=>{window.pendingFrames.delete(id);fn(t)});
    if(fn.name==='frame'||fn.name==='renderFrame'){window.pendingFrames.add(id);window.maxPendingFrames=Math.max(window.maxPendingFrames,window.pendingFrames.size)}
    return id;
  };
  window.cancelAnimationFrame=id=>{window.pendingFrames.delete(id);cancel(id)};
  const draw=WebGL2RenderingContext.prototype.drawArrays;
  WebGL2RenderingContext.prototype.drawArrays=function(...args){
    const out=draw.apply(this,args);
    if(!this.getParameter(this.FRAMEBUFFER_BINDING)&&args[2]===3){window.postFrames++;const error=this.getError();if(error)window.glErrors.push(error)}
    return out;
  };
})();'''

try:
    with sync_playwright() as p:
        browser=p.chromium.launch(channel='msedge', headless=True, args=['--mute-audio', '--enable-unsafe-swiftshader'])
        errors=[]
        def page_for(extra=''):
            context=browser.new_context(viewport={'width':1280,'height':850})
            context.add_init_script(instrument)
            if extra:context.add_init_script(extra)
            def sound(route):
                name=route.request.url.rsplit('/',1)[-1]
                route.fulfill(path=ROOT/'dist/desktop-audio'/name, headers={'Access-Control-Allow-Origin':'*'}, content_type='audio/mp4' if name.endswith('.m4a') else 'audio/mpeg')
            context.route('http://sound.localhost/**', sound)
            page=context.new_page()
            page.on('pageerror',lambda error:errors.append(str(error)))
            page.goto(url)
            page.locator('#enter').click()
            return context,page

        context,page=page_for()
        page.wait_for_function('window.Farm3D?.isPrepared(scene.id)')
        assert page.evaluate('!Farm3D.isEnabled()&&document.querySelector("#view3d").hidden&&pendingFrames.size+Number(!!frameTimer)===1')
        before=page.evaluate('({postFrames,frames,time:AE.ctx.currentTime})')
        page.wait_for_timeout(500)
        assert page.evaluate('b=>postFrames===b.postFrames&&frames>b.frames&&AE.ctx.currentTime>b.time',before)
        page.locator('#view3dToggle').click()
        page.wait_for_function('Farm3D.isEnabled()')
        assert page.locator('#view3dPanelToggle').get_attribute('aria-expanded')=='false'
        expect(page.locator('#view3dPanel')).not_to_be_visible()
        # A 144 Hz display needs both two- and three-refresh intervals for 60 fps.
        # The main frame callback now drives both simulation and WebGL.
        cadence=page.evaluate("""()=>{
            function sample(mode,hz) {
                setFpsMode(mode);
                let count=0;
                for(let i=0;i<hz;i++){
                    if(sceneFrameDue(1000+i*1000/hz)) count++;
                }
                return count;
            }
            const result=[sample('60',144),sample('30',144),sample('high',144),sample('60',60)];
            setFpsMode('60');
            return result;
        }""")
        assert cadence==[60,30,144,60],cadence
        page.locator('#themeButton').click()
        page.locator('[data-fps-mode="high"]').click()
        assert page.evaluate("effectiveTargetFps()===240 && localStorage.getItem('wn-fps-mode')==='high'")
        page.evaluate("lastUserInteraction=performance.now()-11000")
        page.wait_for_function("effectiveTargetFps()===12")
        page.mouse.move(10,10)
        page.wait_for_function("effectiveTargetFps()===240")
        page.locator('[data-idle-rate="0"]').click()
        page.evaluate('lastUserInteraction=performance.now()-11000')
        page.wait_for_function('playbackHidden() && pendingFrames.size===0')
        snapshot=page.evaluate('({postFrames, at:AE.ctx.currentTime})')
        page.wait_for_timeout(650)
        assert page.evaluate('s=>s.postFrames===postFrames && AE.ctx.currentTime>s.at',snapshot)
        page.mouse.move(12,12)
        page.wait_for_function('n=>postFrames>n && effectiveTargetFps()===240',arg=snapshot['postFrames'])
        page.locator('[data-idle-rate="12"]').click()
        page.keyboard.press('Escape')
        # Reproduce the host notifications without changing the user's desktop.
        page.evaluate("""()=>{
          window.playing=AE.ctx;
          const cv=document.querySelector('#view3d');
          cv.style.width='1920px';cv.style.height='1080px';
          window.dispatchEvent(new CustomEvent('desktopwallpaperchange',{detail:{active:true}}));
        }""")
        page.wait_for_function("effectiveTargetFps()===12 && view3d.width===1280 && view3d.height===720")
        page.evaluate("setIdleRate(24)")
        page.wait_for_function("effectiveTargetFps()===24 && view3d.width===1600 && view3d.height===900")
        page.evaluate("window.__desktopWallpaperOccluded=true;window.dispatchEvent(new Event('desktopvisibilitychange'))")
        snapshot=page.evaluate('({postFrames, at:AE.ctx.currentTime})')
        page.wait_for_timeout(600)
        assert page.evaluate("""s=>s.postFrames===postFrames && !frameTimer && !pendingFrames.size &&
          playing===AE.ctx && AE.ctx.currentTime>s.at && effectiveTargetFps()===0""",snapshot)
        page.evaluate("window.__desktopWallpaperOccluded=false;window.dispatchEvent(new Event('desktopvisibilitychange'))")
        page.wait_for_function("n=>postFrames>n",arg=snapshot['postFrames'])
        page.evaluate("window.dispatchEvent(new CustomEvent('desktopwallpaperchange',{detail:{active:false}}))")
        page.wait_for_function("effectiveTargetFps()===240 && view3d.width===1920 && view3d.height===1080")
        page.evaluate("view3d.style.removeProperty('width');view3d.style.removeProperty('height')")
        print('Passed: static idle, activity wake, wallpaper pixel limits, full occlusion and audio continuity',flush=True)
        for _ in range(4):
            page.locator('#view3dToggle').click()
            assert page.evaluate('!Farm3D.isEnabled()&&pendingFrames.size<=1&&effectiveTargetFps()===60')
            page.locator('#view3dToggle').click()
            page.wait_for_function('Farm3D.isEnabled()')
        assert page.evaluate('maxPendingFrames===1'),page.evaluate('maxPendingFrames')
        page.evaluate("setFpsMode('audio')")
        before=page.evaluate('postFrames')
        page.wait_for_timeout(600)
        assert page.evaluate('n=>postFrames===n&&pendingFrames.size===0&&AE.ctx.state==="running"',before)
        # Deep parking must actually release GPU resources and recreate the
        # selected photo map without resetting the camera or audio clock.
        page.evaluate("""async()=>{
          setFpsMode('60');
          await Farm3D.loadCourtyard('photo');
          Farm3D.setConfig({mode:'photo', cam:'persp'});
          Farm3D.renderOnce();
          const gl=view3d.getContext('webgl2');
          window.released=0; window.reloads=0;
          const drop=gl.deleteFramebuffer.bind(gl), load=Farm3D.loadCourtyard.bind(Farm3D);
          gl.deleteFramebuffer=fb=>{if(fb)released++;drop(fb)};
          Farm3D.loadCourtyard=(...args)=>{reloads++;return load(...args)};
          setFpsMode('audio');
        }""")
        snapshot=page.evaluate('({postFrames, at:AE.ctx.currentTime})')
        page.wait_for_function('released>0',timeout=16000)
        assert page.evaluate("""s=>playing===AE.ctx && AE.ctx.currentTime>s.at+7 &&
            postFrames===s.postFrames && reloads===0 && Farm3D.getConfig().mode==='photo'""",snapshot)
        page.evaluate("setFpsMode('60')")
        page.wait_for_function('s=>reloads===1 && postFrames>s.postFrames+1',arg=snapshot)
        assert page.evaluate("Farm3D.getConfig().mode==='photo' && Farm3D.getConfig().cam==='persp' && playing===AE.ctx")
        print('Passed: deep GPU reclamation and photo wake without an audio restart',flush=True)
        assert page.evaluate('glErrors.length')==0
        context.close()
        print('Passed: idle prewarm keeps 2D/audio running; collapsed controls; warm entry; single animation loop; audio-only pause',flush=True)

        # Gate only the first preparation, then run the real GPU/resource pipeline.
        context,page=page_for('window.requestIdleCallback=()=>0')
        page.evaluate('''async()=>{
          const engine=await ensureFarm3dLoaded();const prepare=engine.prepare.bind(engine),setScene=engine.setScene.bind(engine);
          let first=true;
          engine.setScene=(id,...rest)=>{window.engineScene=id;return setScene(id,...rest)};
          engine.prepare=()=>{if(!first)return prepare();first=false;return new Promise(resolve=>window.releasePrepare=resolve).then(()=>prepare())};
        }''')
        page.locator('#view3dToggle').click()
        expect(page.locator('#view3dToggle')).to_have_attribute('aria-busy','true')
        page.locator('#view3dToggle').click()
        assert page.evaluate('!Farm3D.isEnabled()&&!document.querySelector("#view3dToggle").hasAttribute("aria-busy")')
        page.evaluate("loadScene('camp');loadScene('sea')")
        page.evaluate('window.releasePrepare()')
        page.wait_for_function('farm3dPreparation===null')
        assert page.evaluate('!Farm3D.isEnabled()&&engineScene==="sea"&&Farm3D.isPrepared("sea")&&pendingFrames.size<=1')
        page.locator('#view3dToggle').click()
        page.wait_for_function('Farm3D.isEnabled()')
        assert page.evaluate('engineScene==="sea"&&glErrors.length===0&&maxPendingFrames===1')
        context.close()
        print('Passed: cancel during preparation, scene changes while preparing and later entry into the current scene',flush=True)

        context,page=page_for('window.__desktopMinimized=true')
        page.wait_for_timeout(1000)
        assert page.evaluate('typeof window.Farm3D==="undefined"&&pendingFrames.size===0'), 'Native minimization must skip idle GPU prewarming'
        page.evaluate('window.__desktopMinimized=false;syncPlaybackVisibility()')
        page.locator('#view3dToggle').hover()
        page.wait_for_function('window.Farm3D?.isPrepared(scene.id)')
        assert page.evaluate('!Farm3D.isEnabled()&&pendingFrames.size<=1')
        context.close()
        print('Passed: native minimization skips prewarming; foreground hover can prepare later',flush=True)

        # The fallback must also work when parallel shader compilation is unavailable.
        context,page=page_for('''(()=>{const get=WebGL2RenderingContext.prototype.getExtension;WebGL2RenderingContext.prototype.getExtension=function(name){return name==='KHR_parallel_shader_compile'?null:get.call(this,name)}})()''')
        page.wait_for_function('window.Farm3D?.isPrepared(scene.id)')
        page.locator('#view3dToggle').click()
        page.wait_for_function('Farm3D.isEnabled()')
        assert page.evaluate('glErrors.length===0&&maxPendingFrames===1')
        context.close()

        context,page=page_for('''(()=>{const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return type==='webgl2'?null:get.call(this,type,...args)}})()''')
        page.locator('#view3dToggle').click()
        page.wait_for_function('!document.querySelector("#view3dToggle").hasAttribute("aria-busy")&&document.querySelector("#toast").textContent.includes("WebGL2")')
        assert page.evaluate('!Farm3D.isEnabled()&&pendingFrames.size<=1')
        context.close()
        assert not errors,errors
        print('Passed: sequential shader fallback and graceful WebGL2-unavailable handling',flush=True)
        browser.close()
finally:
    server.shutdown()
    server.server_close()
