"""Exercise full/compact PBR transitions, eviction and wallpaper recovery in Edge."""
import functools
import http.server
import threading

from playwright.sync_api import sync_playwright

from test_3d_pixels import ROOT, Handler, new_page


def main():
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory=str(ROOT)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel='msedge', args=['--mute-audio', '--enable-unsafe-swiftshader'])
            page = new_page(browser, f'http://127.0.0.1:{server.server_port}/', ROOT/'farm3d.js')
            result = page.evaluate("""async()=>{
                const gl=view3d.getContext('webgl2'), live=new Map(), sizes=[];
                const allocate=gl.texStorage3D.bind(gl), release=gl.deleteTexture.bind(gl);
                gl.texStorage3D=(target,levels,format,w,h,d)=>{
                    if(target===gl.TEXTURE_2D_ARRAY && w===1024 && h===1024){
                        if(levels!==11||format!==gl.RGBA8)throw Error('format');
                        live.set(gl.getParameter(gl.TEXTURE_BINDING_2D_ARRAY),d);
                    }
                    allocate(target,levels,format,w,h,d);
                };
                gl.deleteTexture=tex=>{live.delete(tex);release(tex)};
                const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
                const frame=()=>Farm3D.renderAt(1200,1280*720);
                const check=async (...expected)=>{
                    await wait(0);
                    const actual=Array.from(live.values());
                    sizes.push(actual);
                    if(gl.isContextLost()||gl.getError()||String(expected)!==String(actual))
                        throw Error('PBR layers '+JSON.stringify({expected,actual,sizes}));
                };
                async function load(id) {
                    Farm3D.setScene(id);
                    await Farm3D.loadCourtyard('photo');
                    Farm3D.setConfig({mode:'photo',cam:'persp',tod:'day'});
                    frame();
                }
                Farm3D.setLowMemory(true);
                await load('farm');await check(17);
                await load('hotspring');await check(3);
                const first=view3d.toDataURL();
                Farm3D.syncFromApp({festival:'spring'});
                frame();
                for(let i=0;i<150 && !Array.from(live.values()).includes(17);i++)await wait(100);
                for(let i=0;i<150 && first===view3d.toDataURL();i++){await wait(100);frame()}
                if(first===view3d.toDataURL())throw Error('Festival frame missing');
                await check(3,17);
                Farm3D.syncFromApp({festival:'none'});
                frame();await check(3);
                Farm3D.setLowMemory(false);
                await load('karst');await check(3);
                await load('printshop');await check(5);
                await load('space');await check(1);
                const create=gl.createProgram.bind(gl);
                let links=0;
                gl.createProgram=()=>{links++;return create()};
                await load('hotspring');await check(3);
                if(links)throw Error('Recompiled just-visited hotspring program');
                Farm3D.setLowMemory(true);
                const camera=Farm3D.getConfig();
                Farm3D.setPaused(true,true);
                await wait(9000);
                await check();
                const draw=gl.drawElements.bind(gl);
                let draws=0;
                gl.drawElements=(...args)=>{draws++;return draw(...args)};
                Farm3D.setPaused(false);
                for(let i=0;i<300 && !draws;i++){frame();await wait(100)}
                if(!draws)throw Error('Model not redrawn on wake');
                await check(3);
                const after=Farm3D.getConfig();
                if(['mode','cam','yaw','pitch','zoom'].some(k=>after[k]!==camera[k]))throw Error('camera');
                return sizes;
            }""")
            print('Passed: resident 1K texture layers during scene, festival and wallpaper changes', result)
            browser.close()
    finally:
        server.shutdown()


if __name__ == '__main__':
    main()
