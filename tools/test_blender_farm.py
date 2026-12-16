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
    page.goto(f'http://127.0.0.1:{server.server_port}/')
    page.locator('#enter').click()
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
    page.evaluate("loadScene('camp')")
    expect(button).to_be_hidden()
    expect(cuboid).to_have_attribute('aria-pressed', 'true')
    page.evaluate("loadScene('farm')")
    expect(button).to_have_attribute('aria-pressed', 'true')
    # Loading a broken scan archive must not disturb the already-rendered game version.
    photo = page.locator('[data-val="photo"]')
    pets = page.locator('#v3dPhotoPets')
    assert not photo_assets
    expect(pets).to_be_hidden()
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
    for camera in ['iso','front','persp']:
        for light, season in [('day',1), ('sunset',2), ('night',3)]:
            assert page.evaluate("""([cam,tod,season])=>{
                Farm3D.setConfig({cam,tod});
                Farm3D.syncFromApp({season,rainOn:season===1,snowOn:season===3,fireOn:season!==3});
                Farm3D.renderOnce();
                return document.querySelector('#view3d').getContext('webgl2').getError()===0
                    && Farm3D.getConfig().mode==='photo';
            }""", [camera,light,season])
    page.evaluate("loadScene('camp')")
    expect(photo).to_be_hidden()
    expect(pets).to_be_hidden()
    expect(cuboid).to_have_attribute('aria-pressed', 'true')
    page.evaluate("loadScene('farm')")
    expect(photo).to_have_attribute('aria-pressed', 'true')
    for _ in range(3):
        button.click()
        assert page.evaluate("Farm3D.getConfig().cam==='iso' && Farm3D.getConfig().mode==='blender'")
        photo.click()
        assert page.evaluate("Farm3D.getConfig().cam==='persp' && Farm3D.getConfig().mode==='photo'")
    assert len(photo_assets)==2 and len(requests)==2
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
