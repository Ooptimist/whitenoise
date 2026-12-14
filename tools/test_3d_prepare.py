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
  window.pending3d=new Set();window.maxPending3d=0;window.postFrames=0;window.glErrors=[];
  const raf=window.requestAnimationFrame,cancel=window.cancelAnimationFrame;
  window.requestAnimationFrame=fn=>{
    const id=raf(t=>{window.pending3d.delete(id);fn(t)});
    if(fn.name==='renderFrame'){window.pending3d.add(id);window.maxPending3d=Math.max(window.maxPending3d,window.pending3d.size)}
    return id;
  };
  window.cancelAnimationFrame=id=>{window.pending3d.delete(id);cancel(id)};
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
        assert page.evaluate('!Farm3D.isEnabled()&&document.querySelector("#view3d").hidden&&pending3d.size===0')
        before=page.evaluate('({postFrames,frames,time:AE.ctx.currentTime})')
        page.wait_for_timeout(500)
        assert page.evaluate('b=>postFrames===b.postFrames&&frames>b.frames&&AE.ctx.currentTime>b.time',before)
        page.locator('#view3dToggle').click()
        page.wait_for_function('Farm3D.isEnabled()')
        assert page.locator('#view3dPanelToggle').get_attribute('aria-expanded')=='false'
        expect(page.locator('#view3dPanel')).not_to_be_visible()
        for _ in range(4):
            page.locator('#view3dToggle').click()
            assert page.evaluate('!Farm3D.isEnabled()&&pending3d.size===0')
            page.locator('#view3dToggle').click()
            page.wait_for_function('Farm3D.isEnabled()')
        assert page.evaluate('maxPending3d===1'),page.evaluate('maxPending3d')
        page.evaluate("setFpsMode('audio')")
        before=page.evaluate('postFrames')
        page.wait_for_timeout(600)
        assert page.evaluate('n=>postFrames===n&&pending3d.size===0&&AE.ctx.state==="running"',before)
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
        assert page.evaluate('!Farm3D.isEnabled()&&engineScene==="sea"&&Farm3D.isPrepared("sea")&&pending3d.size===0')
        page.locator('#view3dToggle').click()
        page.wait_for_function('Farm3D.isEnabled()')
        assert page.evaluate('engineScene==="sea"&&glErrors.length===0&&maxPending3d===1')
        context.close()
        print('Passed: cancel during preparation, scene changes while preparing and later entry into the current scene',flush=True)

        context,page=page_for('window.__desktopMinimized=true')
        page.wait_for_timeout(1000)
        assert page.evaluate('typeof window.Farm3D==="undefined"&&pending3d.size===0'), 'Native minimization must skip idle GPU prewarming'
        page.evaluate('window.__desktopMinimized=false;syncPlaybackVisibility()')
        page.locator('#view3dToggle').hover()
        page.wait_for_function('window.Farm3D?.isPrepared(scene.id)')
        assert page.evaluate('!Farm3D.isEnabled()&&pending3d.size===0')
        context.close()
        print('Passed: native minimization skips prewarming; foreground hover can prepare later',flush=True)

        # The fallback must also work when parallel shader compilation is unavailable.
        context,page=page_for('''(()=>{const get=WebGL2RenderingContext.prototype.getExtension;WebGL2RenderingContext.prototype.getExtension=function(name){return name==='KHR_parallel_shader_compile'?null:get.call(this,name)}})()''')
        page.wait_for_function('window.Farm3D?.isPrepared(scene.id)')
        page.locator('#view3dToggle').click()
        page.wait_for_function('Farm3D.isEnabled()')
        assert page.evaluate('glErrors.length===0&&maxPending3d===1')
        context.close()

        context,page=page_for('''(()=>{const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return type==='webgl2'?null:get.call(this,type,...args)}})()''')
        page.locator('#view3dToggle').click()
        page.wait_for_function('!document.querySelector("#view3dToggle").hasAttribute("aria-busy")&&document.querySelector("#toast").textContent.includes("WebGL2")')
        assert page.evaluate('!Farm3D.isEnabled()&&pending3d.size===0')
        context.close()
        assert not errors,errors
        print('Passed: sequential shader fallback and graceful WebGL2-unavailable handling',flush=True)
        browser.close()
finally:
    server.shutdown()
    server.server_close()
