"""Verify the 2D helm, 3D planet controls and the actual WebGL destination agree."""
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
PLANETS = 'mercury venus earth mars jupiter saturn uranus neptune'.split()


def check(page):
    errors = []
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.add_init_script("""{
        // Unchanged uniforms are cached, so a draw need not issue uniform1i.
        // Read the active program at draw time, including after a style switch.
        const gl=WebGL2RenderingContext.prototype, lookup=gl.getUniformLocation;
        const locations=new WeakMap();
        window.orbitTrace={};
        gl.getUniformLocation=function(program,name){
            const loc=lookup.call(this,program,name);
            if(loc&&['uOrbit','uMapped','uPixelOrbit'].includes(name)){
                if(!locations.has(program))locations.set(program,new Map());
                locations.get(program).set(name,loc);
            }
            return loc;
        };
        let active=null;
        const use=gl.useProgram;
        gl.useProgram=function(program){active=program;return use.call(this,program)};
        for(const method of ['drawArrays','drawArraysInstanced','drawElements']){
            const draw=gl[method];
            gl[method]=function(...args){
                const uniforms=locations.get(active);
                if(uniforms)for(const [name,loc] of uniforms)
                    orbitTrace[name]=this.getUniform(active,loc);
                return draw.apply(this,args);
            };
        }
    }""")
    page.goto((ROOT/'dist/whitenoise-demo.html').as_uri())
    page.locator('#enter').click()
    page.evaluate("loadScene('space')")
    def click(selector):
        page.locator(selector).evaluate('el=>el.click()')
    def toggle():
        click('#view3dToggle')
    for i in [5,3,1,0,4,7,6,2]:
        name=PLANETS[i]
        if page.evaluate('!!window.Farm3D?.isEnabled()'):
            toggle()
        assert not page.evaluate('!!window.Farm3D?.isEnabled()')
        click(f'[data-planet="{name}"]')
        assert page.evaluate('fx.environment.orbit.current') == name
        page.evaluate('window.orbitTrace={}')
        toggle()
        page.wait_for_function('window.Farm3D?.isEnabled()',timeout=60000)
        if i==5:
            click('[data-val="photo"]')
        page.wait_for_function("i=>Farm3D.getConfig().mode==='photo' && orbitTrace.uOrbit===i && orbitTrace.uMapped",arg=i)
        assert page.evaluate("document.querySelector('#view3d').getContext('webgl2').getError()") == 0
        assert page.locator('#orbitControls').is_hidden()
        assert page.locator('#v3dOrbitControls [aria-pressed=true]').get_attribute('data-orbit') == name
        print('2D to photo',name,flush=True)
        if i not in [5,1]:
            continue
        for mode in ['cuboid','splat','blender','photo']:
            page.evaluate('window.orbitTrace={}')
            click(f'[data-val="{mode}"]')
            page.wait_for_function("""([mode,i])=>Farm3D.getConfig().mode===mode &&
                (['cuboid','splat'].includes(mode)?orbitTrace.uPixelOrbit===i:orbitTrace.uOrbit===i&&orbitTrace.uMapped)""",arg=[mode,i])
            assert page.evaluate("document.querySelector('#view3d').getContext('webgl2').getError()") == 0
            print(mode,name,flush=True)
    page.locator('#view3dPanelToggle').click()
    controls = page.locator('#v3dOrbitControls')
    assert controls.locator('button').count() == 8
    for i, name in enumerate(PLANETS):
        controls.locator(f'[data-orbit="{name}"]').click()
        page.wait_for_function("i=>Farm3D.isEnabled() && orbitTrace.uOrbit===i && orbitTrace.uMapped",arg=i)
        assert page.evaluate("captureCurrentRecipe().planet") == name
        assert controls.locator('[aria-pressed=true]').get_attribute('data-orbit') == name
        assert page.locator('#orbitControls [aria-pressed=true]').get_attribute('data-planet') == name
    toggle()
    assert page.locator('#orbitControls').is_visible()
    assert page.evaluate("fx.environment.orbit.current==='neptune' && !fx.environment.orbit.previous")
    toggle()
    page.wait_for_function("Farm3D.isEnabled() && Farm3D.getConfig().mode==='photo'")
    print('Passed 3D controls and return to 2D',flush=True)
    # Simulate a slow first map. A late decode may not replace a later choice.
    page.evaluate("""()=>{
        const decode=window.createImageBitmap;
        window.createImageBitmap=(...args)=>{
            window.createImageBitmap=decode;
            return new Promise(resolve=>window.resumeImage=async()=>{
                resolve(await decode(...args));
            });
        };
    }""")
    toggle()
    click('[data-planet="mars"]')
    toggle()
    page.wait_for_function("window.resumeImage && Farm3D.isEnabled()")
    toggle()
    click('[data-planet="uranus"]')
    toggle()
    page.wait_for_function("orbitTrace.uOrbit===6 && orbitTrace.uMapped")
    page.evaluate('resumeImage()')
    page.wait_for_timeout(350)
    page.evaluate('Farm3D.renderOnce()')
    assert page.evaluate('orbitTrace.uOrbit===6 && orbitTrace.uMapped')
    print('Passed delayed Mars to Uranus switch',flush=True)
    # Repeated clicks during a single frame should only leave the final planet active.
    controls.evaluate("el=>{for(const button of el.children) button.click()}")
    page.wait_for_function("orbitTrace.uOrbit===7 && orbitTrace.uMapped")
    assert page.evaluate("Farm3D.isEnabled() && captureCurrentRecipe().planet==='neptune'")
    assert page.locator('#orbitControls [aria-pressed=true]').get_attribute('data-planet') == 'neptune'
    page.set_viewport_size(dict(width=390,height=720))
    page.evaluate("setFpsMode('audio')")
    for mode,i in [('photo',5),('blender',0),('splat',3),('cuboid',4)]:
        page.locator(f'[data-val="{mode}"]').click()
        page.wait_for_function('mode=>Farm3D.getConfig().mode===mode',arg=mode)
        page.evaluate('window.orbitTrace={}')
        controls.locator(f'[data-orbit="{PLANETS[i]}"]').click()
        page.wait_for_function("""([mode,i])=>['splat','cuboid'].includes(mode)
            ?orbitTrace.uPixelOrbit===i:orbitTrace.uOrbit===i&&orbitTrace.uMapped""",arg=[mode,i])
        assert page.evaluate("document.querySelector('#view3d').getContext('webgl2').getError()") == 0
    assert controls.evaluate("el=>el.scrollWidth<=el.clientWidth && el.getBoundingClientRect().right<=innerWidth")
    page.evaluate("loadScene('study')")
    assert page.locator('#v3dOrbitRow').is_hidden()
    page.evaluate("loadScene('space')")
    assert controls.locator('[aria-pressed=true]').get_attribute('data-orbit') == page.evaluate("fx.environment.orbit.current")
    assert not errors,errors
    print('Passed narrow layout, audio-only mode and scene changes')


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='msedge',headless=True,args=['--mute-audio','--enable-unsafe-swiftshader'])
        page=browser.new_page(viewport={'width':900,'height':610})
        try:
            check(page)
        except Exception:
            print(page.evaluate('[window.orbitTrace,window.Farm3D?.getConfig()]'))
            raise
        finally:
            browser.close()
