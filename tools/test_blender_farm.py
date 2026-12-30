"""Run after build_desktop.py. Exercise real mesh loading and original style fallbacks."""
import functools
import http.server
import pathlib
import threading
from playwright.sync_api import expect, sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def check_photo_culling(page):
    # Compare the exact same frame with and without culling, including the
    # reverse view where trees on the near side of the yard are hidden.
    result = page.evaluate("""() => {
        const gl=document.querySelector('#view3d').getContext('webgl2');
        const draw=gl.drawElements, now=performance.now();
        const stats=[];
        const read=()=>{
            const data=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);
            gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,data);
            return data;
        };
        performance.now=()=>now;
        try {
            Farm3D.setConfig({cam:'persp',tod:'day'});
            Farm3D.renderOnce(); // populate the full sun shadow map
            for (const [yaw,zoom] of [[-.38,1.05],[2.8,1.6],[1.4,2.6]]) {
                Farm3D.setConfig({yaw,zoom});
                let total=0, submitted=0;
                gl.drawElements=function(mode,n,type,offset) {
                    if (!total) total=gl.getBufferParameter(gl.ELEMENT_ARRAY_BUFFER,gl.BUFFER_SIZE)/4;
                    submitted+=n;
                    draw.call(gl,mode,n,type,offset);
                };
                Farm3D.renderOnce();
                const actual=read();
                let drawn=false;
                gl.drawElements=function(mode,n,type) {
                    if (!drawn) draw.call(gl,mode,total,type,0);
                    drawn=true;
                };
                Farm3D.renderOnce();
                const full=read();
                let changed=0, maxDelta=0;
                for (let i=0;i<full.length;i++) {
                    if (actual[i]===full[i]) continue;
                    changed++;
                    maxDelta=Math.max(maxDelta,Math.abs(actual[i]-full[i]));
                }
                stats.push([submitted,total,changed,maxDelta,gl.getError()]);
            }
        } finally {
            gl.drawElements=draw;
            delete performance.now;
            Farm3D.setConfig({cam:'persp'});
        }
        return stats;
    }""")
    # Splitting GPU draws can round a few 8-bit channels differently on ANGLE.
    # A missing fragment, visible color shift or widespread drift must fail.
    assert all(0 < used < total and changed<=32 and delta<=1 and not error
               for used,total,changed,delta,error in result), result
    print('Visible vs full indices, changed channels, max delta, GL error:', result, flush=True)


def check_photo_wallpaper(page):
    result = page.evaluate("""() => {
        const gl=document.querySelector('#view3d').getContext('webgl2');
        const draw=gl.drawElements, blit=gl.blitFramebuffer;
        let submitted=0, copies=0;
        gl.drawElements=function(...args){submitted+=args[1];draw.apply(this,args)};
        gl.blitFramebuffer=function(...args){copies++;blit.apply(this,args)};
        const frame=(budget=1280*720)=>{
            submitted=copies=0;
            Farm3D.renderAt(performance.now(),budget);
            return [submitted,copies,gl.getError()];
        };
        Farm3D.setPaused(false);
        try {
            Farm3D.setConfig({cam:'persp',tod:'day'});
            const initial=frame(), reused=frame();
            Farm3D.syncFromApp({rainOn:true,season:3});
            const weather=frame(), stable=frame();
            Farm3D.setConfig({yaw:1.4});
            const rotated=frame(), moved=frame();
            return [initial,reused,weather,stable,rotated,moved,frame(Infinity)];
        } finally {
            gl.drawElements=draw;
            gl.blitFramebuffer=blit;
            Farm3D.setPaused(true);
        }
    }""")
    assert all(copies==2 and not error for _,copies,error in result[:-1]), result
    assert all(0 < result[i+1][0] < result[i][0]/10 for i in (0,2,4)), result
    assert result[-1][0] > result[-2][0]*10 and result[-1][1:]==[0,0], result
    print('Wallpaper cache, weather, rotation and wake:',result,flush=True)


def check_street_motion(page):
    # At a fixed daylight preset, a change in clock setting should move just
    # the hands on the cached scene. Advancing animation time moves the tram.
    result=page.evaluate("""()=>{
        const gl=document.querySelector('#view3d').getContext('webgl2');
        const draw=gl.drawElements, positions=[];
        const t=performance.now();
        Farm3D.setConfig({cam:'persp',tod:'day'});
        Farm3D.syncFromApp({clock:3,rainOn:false,season:1,trainOn:true,pets:[]});
        Farm3D.setPaused(false);
        try {
            Farm3D.renderAt(t,1280*720);
            gl.drawElements=function(...args){
                const program=gl.getParameter(gl.CURRENT_PROGRAM);
                const uniform=name=>gl.getUniform(program,gl.getUniformLocation(program,name));
                positions.push([uniform('uTrainX'),uniform('uClockHour'),args[1]]);
                draw.apply(this,args);
            };
            Farm3D.renderAt(t,1280*720);
            const old=gl.canvas.toDataURL();
            Farm3D.syncFromApp({clock:8.5});
            Farm3D.renderAt(t,1280*720);
            const changed=gl.canvas.toDataURL()!==old;
            Farm3D.renderAt(t+100,1280*720);
            return [changed,positions,gl.getError()];
        } finally {
            gl.drawElements=draw;
            Farm3D.setPaused(true);
        }
    }""")
    changed,positions,error=result
    assert changed and not error and len(positions)==3, result
    assert [v[1] for v in positions]==[3,8.5,8.5], result
    assert positions[0][0]==positions[1][0]!=positions[2][0], result
    assert all(0<n<10000 for _,_,n in positions),result
    print('Cached street clock and tram motion:',positions,flush=True)


def check_scene_models(page,game,photo,pets,scene):
    animal={'camp':'owl','sea':'gull','cabin':'cabinCat','garden':'gardenBlueBird'}[scene]
    assets=[]
    def collect(route):
        assets.append(route.request.url.rsplit('/',1)[-1])
        route.continue_()
    if scene=='garden':
        page.route('**/garden-sakura.webp',collect)
    page.route(f'**/{scene}*.bin',collect)
    page.route(f'**/{scene}-photo.light',collect)
    game.click()
    expect(game).to_have_attribute('aria-pressed','true')
    assert not assets
    page.evaluate('id=>loadScene(id)',scene)
    expect(game).to_be_visible()
    expect(photo).to_be_visible()
    for button,style in ((game,'blender'),(photo,'photo')):
        if style == 'photo':
            button.click()
        else:
            expect(game).to_be_enabled(timeout=30000)
        expect(button).to_have_attribute('aria-pressed','true', timeout=30000)
        assert page.evaluate("Farm3D.getConfig().mode")==style
        assert page.evaluate("""()=>{
            const gl=document.querySelector('#view3d').getContext('webgl2');
            Farm3D.setConfig({cam:'persp',tod:'night'});
            Farm3D.setPaused(false);
            try {
                const t=performance.now();
                const frame=(fireOn,ms)=>{
                    if(scene.id==='garden') Farm3D.syncFromApp({garden:{kettle:+fireOn}});
                    Farm3D.syncFromApp({season:1,rainOn:false,pets:[],fireOn});
                    Farm3D.renderAt(t+ms,1280*720);
                    return gl.canvas.toDataURL();
                };
                const lit=frame(true,0),out=frame(false,0),water=frame(false,100);
                return lit!==out && out!==water && gl.getError()===0;
            } finally {
                Farm3D.setPaused(true);
            }
        }""")
        if scene=='garden':
            assert page.evaluate("""()=>{
                const gl=view3d.getContext('webgl2');
                const frame=(pouring,x,breeze)=>{
                    const tube=pouring ? {dx:.93,dy:.37,pouring:true} :
                        {dx:-.21,dy:-.978,filling:true};
                    Farm3D.syncFromApp({garden:{tube,breeze,fish:[{x,y:152,a:0}]}});
                    Farm3D.renderOnce();
                    return gl.canvas.toDataURL();
                };
                const a=frame(false,90,1),b=frame(true,90,1),c=frame(true,114,1);
                const d=frame(true,114,0);
                return a!==b && b!==c && c!==d && gl.getError()===0;
            }""")
        if scene=='cabin':
            assert page.evaluate("""()=>{
                const gl=view3d.getContext('webgl2');
                const frame=(clock,kettle,radio,snowOn=false)=>{
                    Farm3D.syncFromApp({clock,clockOn:false,fireOn:false,snowOn,pets:[],
                        cabin:{chair:0,kettle,radio,curtain:0}});
                    Farm3D.renderOnce();
                    return gl.canvas.toDataURL();
                };
                const a=frame(3,0,0),b=frame(6,0,0),c=frame(6,1,0);
                const d=frame(6,1,1),e=frame(6,1,1,true);
                return a!==b && b!==c && c!==d && d!==e && gl.getError()===0;
            }""")
        if scene=='sea':
            # Hold scene time still to isolate the lens, swash and trawler.
            assert page.evaluate("""()=>{
                const gl=view3d.getContext('webgl2');
                const frame=(beaconOn,waves,x)=>{
                    Farm3D.syncFromApp({beaconOn,fireOn:false,shore:{
                      boat:{x,heading:1,depthHeading:0},waves,wind:0}});
                    Farm3D.renderOnce();
                    return gl.canvas.toDataURL();
                };
                const dark=frame(false,0,140),lit=frame(true,0,140);
                const tide=frame(true,1,140),boat=frame(true,1,200);
                return dark!==lit && lit!==tide && tide!==boat && gl.getError()===0;
            }""")
    expected=[scene+'.bin',scene+'-photo.bin',scene+'-photo.light']
    if scene=='garden':
        expected.insert(1,'garden-sakura.webp')
    assert assets==expected,assets
    expect(pets).to_have_attribute('aria-pressed','true')
    page.evaluate("Farm3D.setPaused(false)")
    before=page.evaluate("collectFarm3dPets()")
    assert any(p['spr']==animal for p in before),before
    if scene=='garden':
        assert {'gardenBlueBird','gardenAmberBird','gardenFrog','gardenChameleon'} <= {p['spr'] for p in before}
    if scene=='cabin':
        assert any(p['spr']=='cabinPenguin' for p in before)
        assert page.evaluate("""()=>['cabinCat','cabinPenguin'].every(s=>collectFarm3dPets()
           .some(p=>p.spr===s && p.frame>=0))""")
    page.wait_for_function("""start=>collectFarm3dPets().some(p=>start.some(q=>
        q.spr===p.spr && p.spr!=='owl' && p.spr!=='gull' && Math.hypot(q.x-p.x,q.y-p.y)>1))""",arg=before,timeout=15000)
    page.evaluate("Farm3D.setPaused(true)")
    pets.click()
    expect(pets).to_have_attribute('aria-pressed','false')
    pets.click()
    check_photo_wallpaper(page)
    for mode in ('iso','front','persp'):
        assert page.evaluate("""cam=>{
            Farm3D.setConfig({cam,tod:'sunset'});
            Farm3D.syncFromApp({season:3,snowOn:true,fireOn:true});
            Farm3D.renderOnce();
            return document.querySelector('#view3d').getContext('webgl2').getError()===0;
        }""",mode)
    page.evaluate("loadScene('town')")
    expect(photo).to_have_attribute('aria-pressed','true')
    page.evaluate('id=>loadScene(id)',scene)
    expect(photo).to_have_attribute('aria-pressed','true')
    assert assets==expected,assets
    print('Passed:',scene,'styles, fire toggle, pets,',animal,'weather and cache',flush=True)


def check(page):
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.route('http://sound.localhost/**', lambda route: route.fulfill(
        path=ROOT/'dist/desktop-audio'/route.request.url.rsplit('/', 1)[-1],
        headers={'Access-Control-Allow-Origin': '*'}))
    requests = []

    def model(route):
        requests.append(route.request.url)
        if len(requests) == 1:
            route.fulfill(status=404, body="missing")
        else:
            route.continue_()

    page.route('**/courtyard.bin', model)
    photo_assets = []
    def textures(route):
        photo_assets.append(route.request.url)
        if len(photo_assets) == 1:
            route.fulfill(status=200,body='invalid data')
        else:
            route.continue_()
    page.route('**/photo.materials', textures)
    light_assets = []
    def light(route):
        light_assets.append(route.request.url)
        if len(light_assets) == 1:
            route.fulfill(status=200, body='invalid bake')
        else:
            route.continue_()
    page.route('**/photo.light', light)
    page.goto(f'http://127.0.0.1:{server.server_port}/')
    page.locator('#enter').click()
    page.evaluate("setFestivalMode('off',false)")
    page.locator('#view3dToggle').click()
    page.wait_for_function('window.Farm3D?.isEnabled()')
    page.locator('#view3dPanelToggle').click()
    button = page.locator('[data-val="blender"]')
    cuboid = page.locator('[data-val="cuboid"]')
    splat = page.locator('[data-val="splat"]')
    expect(cuboid).to_have_attribute('aria-pressed', 'true')
    assert not requests
    button.click()
    expect(button).to_be_enabled()
    expect(cuboid).to_have_attribute('aria-pressed', 'true')
    assert len(requests) == 1
    # A late load must not override a newer selection.
    page.evaluate("""() => {
        const load=Farm3D.loadCourtyard.bind(Farm3D);
        Farm3D.loadCourtyard=async()=>{Farm3D.loadCourtyard=load;await load();await new Promise(r=>window.resumeChoice=r)};
    }""")
    button.click()
    page.wait_for_function('!!window.resumeChoice')
    cuboid.click()
    page.evaluate("resumeChoice()")
    expect(button).to_be_enabled()
    assert page.evaluate("Farm3D.getConfig().mode==='cuboid'")
    button.click()
    expect(button).to_have_attribute('aria-pressed', 'true', timeout=20000)
    assert len(requests) == 2
    page.evaluate("Farm3D.setPaused(true)")
    for camera, time, season in [('front','night',3), ('persp','sunset',2), ('iso','day',0)]:
        assert page.evaluate("""([cam,tod,season])=>{
            Farm3D.setConfig({cam,tod});
            Farm3D.syncFromApp({season,rainOn:season===0,snowOn:season===3,fireOn:season!==3});
            Farm3D.renderOnce();
            return document.querySelector('#view3d').getContext('webgl2').getError()===0
                && Farm3D.getConfig().mode==='blender';
        }""", [camera, time, season])
    page.evaluate("loadScene('study')")
    expect(button).to_be_visible()
    expect(button).to_be_enabled(timeout=30000)
    expect(button).to_have_attribute('aria-pressed', 'true')
    page.evaluate("loadScene('farm')")
    expect(button).to_have_attribute('aria-pressed', 'true')
    # Loading a broken scan archive must not disturb the already-rendered game version.
    photo = page.locator('[data-val="photo"]')
    pets = page.locator('#v3dPhotoPets')
    assert not photo_assets and not light_assets
    expect(pets).to_be_hidden()
    photo.click()
    expect(photo).to_be_enabled(timeout=15000)
    expect(button).to_have_attribute('aria-pressed', 'true')
    assert len(light_assets)==1 and not photo_assets
    photo.click()
    expect(photo).to_be_enabled(timeout=15000)
    expect(button).to_have_attribute('aria-pressed', 'true')
    photo.click()
    expect(photo).to_have_attribute('aria-pressed', 'true', timeout=30000)
    assert len(photo_assets) == 2
    expect(pets).to_have_attribute('aria-pressed', 'true')
    # The first photo view should receive walking pets without a manual opt-in.
    page.evaluate("Farm3D.setPaused(false)")
    positions = page.evaluate("collectFarm3dPets().map(p=>[p.spr,p.x,p.y])")
    assert positions
    page.wait_for_function("""before=>collectFarm3dPets().some(p=>before.some(
        ([spr,x,y])=>p.spr===spr && Math.hypot(p.x-x,p.y-y)>1))""", arg=positions, timeout=15000)
    page.evaluate("Farm3D.setPaused(true)")
    pets.click()
    expect(pets).to_have_attribute('aria-pressed', 'false')
    pets.click()
    expect(pets).to_have_attribute('aria-pressed', 'true')
    assert page.evaluate("Farm3D.getConfig().cam==='persp'")
    check_photo_culling(page)
    check_photo_wallpaper(page)
    for camera in ['iso','front','persp']:
        for light, season in [('day',1), ('sunset',2), ('night',3)]:
            assert page.evaluate("""([cam,tod,season])=>{
                Farm3D.setConfig({cam,tod});
                Farm3D.syncFromApp({season,rainOn:season===1,snowOn:season===3,fireOn:season!==3});
                Farm3D.renderOnce();
                return document.querySelector('#view3d').getContext('webgl2').getError()===0
                    && Farm3D.getConfig().mode==='photo';
            }""", [camera,light,season])
    page.evaluate("loadScene('study')")
    expect(photo).to_be_visible()
    expect(photo).to_be_enabled(timeout=30000)
    expect(pets).to_be_visible()
    expect(photo).to_have_attribute('aria-pressed', 'true')
    page.evaluate("loadScene('farm')")
    expect(photo).to_have_attribute('aria-pressed', 'true')
    # The selected button also reflects the preference during a cold reload.
    page.wait_for_function("Farm3D.getConfig().mode==='photo'")
    for _ in range(3):
        button.click()
        page.wait_for_function("Farm3D.getConfig().mode==='blender'")
        assert page.evaluate("Farm3D.getConfig().cam==='iso' && Farm3D.getConfig().mode==='blender'")
        photo.click()
        assert page.evaluate("Farm3D.getConfig().cam==='persp' && Farm3D.getConfig().mode==='photo'")
    # Returning from study reloads the evicted courtyard meshes and light map.
    assert (len(light_assets),len(photo_assets),len(requests)) == (4,4,4), (len(light_assets),len(photo_assets),len(requests))
    # A completed town request must never replace the courtyard, even if the
    # user changes scenes while the compressed mesh is still being decoded.
    town_requests=[]
    def town_asset(route):
        town_requests.append(route.request.url.rsplit('/',1)[-1])
        route.continue_()
    page.route('**/town*.bin',town_asset)
    page.route('**/town-photo.light',town_asset)
    button.click()
    expect(button).to_have_attribute('aria-pressed','true')
    assert not town_requests
    page.evaluate("""() => {
        const load=Farm3D.loadCourtyard.bind(Farm3D);
        Farm3D.loadCourtyard=async style=>{
            Farm3D.loadCourtyard=load;
            await load(style);
            await new Promise(r=>window.finishTown=r);
        };
    }""")
    page.evaluate("loadScene('town')")
    page.wait_for_function('!!window.finishTown')
    page.evaluate("loadScene('farm')")
    expect(button).to_be_enabled()
    photo.click()
    page.evaluate("finishTown()")
    expect(photo).to_have_attribute('aria-pressed','true')
    page.wait_for_function("Farm3D.getConfig().mode==='photo'")
    button.click()
    page.wait_for_function("Farm3D.getConfig().mode==='blender'")
    page.evaluate("loadScene('town')")
    expect(button).to_have_attribute('aria-pressed','true')
    page.wait_for_function("Farm3D.getConfig().mode==='blender'")
    assert town_requests==['town.bin','town.bin'], town_requests
    previous_scans = len(photo_assets)
    photo.click()
    expect(photo).to_have_attribute('aria-pressed','true',timeout=30000)
    assert page.evaluate('collectFarm3dPets().length && Farm3D.getConfig().photoPets')
    assert len(photo_assets)==previous_scans+1
    check_photo_wallpaper(page)
    check_street_motion(page)
    for style in (button,photo):
        style.click()
        expect(style).to_have_attribute('aria-pressed','true')
        for cam,tod,yaw in [('persp','night',-.3), ('iso','day',.83), ('front','sunset',2.9)]:
            assert page.evaluate("""([cam,tod,yaw])=>{
                Farm3D.setConfig({cam,tod});Farm3D.setConfig({yaw});
                Farm3D.syncFromApp({rainOn:tod==='sunset',season:tod==='night'?3:1,trainOn:true});
                Farm3D.renderOnce();
                return !document.querySelector('#view3d').getContext('webgl2').getError();
            }""",[cam,tod,yaw])
    assert town_requests==['town.bin','town.bin','town-photo.bin','town-photo.light']
    assert len(photo_assets)==previous_scans+1
    button.click()
    page.evaluate("loadScene('farm')")
    expect(button).to_have_attribute('aria-pressed','true')
    page.evaluate("loadScene('town')")
    expect(button).to_have_attribute('aria-pressed','true')
    page.wait_for_function("Farm3D.getConfig().mode==='blender'")
    print('Passed: town lazy loading, shared textures, shared style, camera and wallpaper',flush=True)
    previous_scans = len(photo_assets)
    for scene in ('camp','sea','cabin','garden'):
        check_scene_models(page,button,photo,pets,scene)
    assert len(photo_assets)==previous_scans+4
    for btn in (splat, cuboid):
        btn.click()
        expect(btn).to_have_attribute('aria-pressed', 'true')
        assert page.evaluate("document.querySelector('#view3d').getContext('webgl2').getError()===0")
    page.locator('#view3dToggle').click()
    assert page.evaluate('!Farm3D.isEnabled()')
    assert not errors, errors
    print("Passed: lazy load, failure, retry, stale selection, cameras, weather, scene and style switches")


if __name__ == "__main__":
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0),
        functools.partial(Handler, directory=str(ROOT / 'dist/desktop')))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(channel='msedge', headless=True,
                args=['--mute-audio', '--enable-unsafe-swiftshader'])
            check(browser.new_page(viewport={'width': 1000, 'height': 700}))
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
