"""Compare unscaled WebGL pixels with a previous desktop farm3d.js."""
import functools
import http.server
import sys
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1] / 'dist/desktop'
SCENES = 'hotspring space study pond train laundry bamboo greenhouse desert nightferry deep printshop karst projection weatherstation watermill aurora glowgrove clocktower glasshall kiteroof airship farm town camp sea cabin garden'.split()


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def new_page(browser, url, script):
    page = browser.new_page(viewport={'width': 960, 'height': 640})
    page.on('pageerror', lambda e: print(e))
    page.route('**/farm3d.js', lambda route: route.fulfill(path=script, content_type='text/javascript'))
    page.add_init_script("window.requestIdleCallback=()=>0; window.requestAnimationFrame=()=>0; Date.now=()=>1700000000000;")
    page.goto(url)
    page.add_script_tag(url='/farm3d.js')
    page.evaluate("""()=>{
        let seed=51;
        Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
        performance.now=()=>1200;
        Farm3D.mount(view3d);
        view3d.style.cssText='width:800px;height:450px';
        if(!Farm3D.setEnabled(true))throw Error('WebGL 2 required');
        Farm3D.setPaused(false);
    }""")
    return page


def render(page, scene):
    return page.evaluate("""async id=>{
        Farm3D.setScene(id);
        Farm3D.syncFromApp({clock:.44,season:.42,festival:'none',pets:collectFarm3dPets()});
        await Farm3D.loadCourtyard('photo');
        const gl=view3d.getContext('webgl2');
        const frame=(tod,budget)=>{
            Farm3D.setConfig({mode:'photo',cam:'persp',tod,res:0});
            for(let i=0;i<(budget===Infinity?1:2);i++)Farm3D.renderAt(1200,budget);
            if(gl.getError()||gl.isContextLost())throw Error('WebGL error '+id);
            if(view3d.width<320||Farm3D.getConfig().mode!=='photo')throw Error('Inactive '+id);
            const bytes=new Uint8Array(view3d.width*view3d.height*4);
            gl.readPixels(0,0,view3d.width,view3d.height,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
            if(!bytes.some((v,i)=>i%4!==3 && v!==0))throw Error('Empty '+id);
            return view3d.toDataURL();
        };
        return [frame('day',Infinity),frame('night',1280*720)];
    }""", scene)


def main():
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{server.server_port}/'
    failures = []
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel='msedge', args=['--mute-audio', '--enable-unsafe-swiftshader'])
            pages = [new_page(browser, url, path) for path in (Path(sys.argv[1]).resolve(), ROOT/'farm3d.js')]
            for scene in sys.argv[2:] or SCENES:
                old, new = [render(page, scene) for page in pages]
                match = [a == b for a, b in zip(old, new)]
                print(scene, match, flush=True)
                if not all(match):
                    failures.append(scene)
            browser.close()
    finally:
        server.shutdown()
    assert not failures, failures


if __name__ == '__main__':
    main()
