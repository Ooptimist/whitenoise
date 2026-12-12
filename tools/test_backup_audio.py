"""Check backups, tone controls and lazy festival assets in the desktop frontend."""
import base64
import functools
import http.server
import io
import json
import pathlib
import tempfile
import threading
import wave
from playwright.sync_api import expect, sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]

class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory=str(ROOT / 'dist/desktop')))
threading.Thread(target=server.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{server.server_address[1]}/'
audio = io.BytesIO()
with wave.open(audio, 'wb') as wav:
    wav.setparams((1, 2, 16000, 0, 'NONE', 'not compressed'))
    wav.writeframes(b'\x00\x01' * 16000)
audio_bytes = audio.getvalue()

try:
    with tempfile.TemporaryDirectory(prefix='whitenoise-backup-test-') as temp, sync_playwright() as p:
        browser = p.chromium.launch(channel='msedge', headless=True, args=['--mute-audio', '--enable-unsafe-swiftshader'])
        errors = []
        contexts = []
        def new_page():
            ctx = browser.new_context(viewport={'width': 1280, 'height': 850}, accept_downloads=True)
            contexts.append(ctx)
            def sound(route):
                name = route.request.url.rsplit('/', 1)[-1]
                path = ROOT / 'dist/desktop-audio' / name
                route.fulfill(path=path, headers={'Access-Control-Allow-Origin': '*'}, content_type='audio/mp4' if name.endswith('.m4a') else 'audio/mpeg')
            ctx.route('http://sound.localhost/**', sound)
            page = ctx.new_page()
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.goto(url)
            page.locator('#enter').click()
            return page

        source = new_page()
        source.evaluate('''async data => {
          await userRecordingsReady;
          const entry={id:'user-audio-backup-test',groupId:recordingGroups.rain.id,name:'备份雨声',file:new File([base64ToBytes(data)],'rain.wav',{type:'audio/wav'})};
          await userRecordingRequest('readwrite',store=>store.put(entry));
          registerUserRecording(entry);restoreUserRecordingGroup(recordingGroups.rain);
          selectRecordingTrack(recordingGroups.rain,entry.id);
          setAudioToneMode('warm');setSpatialMode('stereo');setFpsMode('30');
          localStorage.setItem('wn-theme','dark');localStorage.setItem('wn-update-checked-at','fixture-only');
          savedRecipes=[{...captureCurrentRecipe('备份收藏'),id:'backup-recipe'}];saveSavedRecipes(savedRecipes);renderSavedRecipes();
          const decor=createDecorInstance(DECOR_DEFS[0].id,140,130);decorState.items.push(decor);saveSceneDecors();
        }''', base64.b64encode(audio_bytes).decode())
        source.locator('#themeButton').click()
        with source.expect_download() as event:
            source.locator('#exportBackupBtn').click()
        backup = pathlib.Path(temp) / 'backup.json'
        event.value.save_as(backup)
        payload = json.loads(backup.read_text(encoding='utf-8'))
        assert payload['app'] == 'pixel-whitenoise' and payload['schema'] == 1
        assert 'wn-update-checked-at' not in payload['storage']
        assert len(payload['recordings']) == 1
        assert base64.b64decode(payload['recordings'][0]['dataBase64']) == audio_bytes

        target = new_page()
        target.evaluate("localStorage.setItem('wn-update-checked-at','keep-current')")
        target.locator('#importBackupInput').set_input_files(backup)
        target.wait_for_function("document.querySelector('#toast').textContent.includes('已恢复备份')")
        actual = target.evaluate('''async()=>({tone:state.tone,spatial:state.spatial,fps:fpsMode,theme:document.documentElement.dataset.themeMode,
          recipes:savedRecipes.map(r=>r.id),decors:decorState.items.length,selected:recordingGroups.rain.selected,
          audio:bytesToBase64(new Uint8Array(await userRecordingFiles.get('user-audio-backup-test').arrayBuffer())),transient:localStorage.getItem('wn-update-checked-at')})''')
        assert base64.b64decode(actual.pop('audio')) == audio_bytes
        assert actual == {'tone':'warm','spatial':'stereo','fps':'30','theme':'dark','recipes':['backup-recipe'],'decors':1,
                          'selected':'user-audio-backup-test','transient':'keep-current'}, actual
        assert target.locator('.saved-chip-apply').filter(has_text='备份收藏').count() == 1
        target.reload();target.locator('#enter').click()
        target.wait_for_function("userRecordingFiles.has('user-audio-backup-test')")
        assert target.evaluate("state.tone==='warm'&&recordingGroups.rain.selected==='user-audio-backup-test'&&savedRecipes[0].id==='backup-recipe'&&decorState.items.length===1")
        target.locator('#importBackupInput').set_input_files({'name':'invalid.json','mimeType':'application/json','buffer':b'{"app":"wrong","storage":{"wn-tone":"sleep"}}'})
        target.wait_for_function("document.querySelector('#toast').textContent.includes('格式无效')")
        assert target.evaluate("state.tone==='warm'&&localStorage.getItem('wn-tone')==='warm'")
        print('Passed: cross-profile backup of settings, recipes, decorations and exact recording bytes; persistence and invalid-file rejection', flush=True)

        for mode, expected in [('natural',20000),('warm',9200),('sleep',3600)]:
            target.evaluate('(mode)=>setAudioToneMode(mode)', mode)
            target.wait_for_function('(expected)=>Math.abs(AE.softAir.frequency.value-expected)<expected*.02', arg=expected)
            assert target.locator(f'#toneMode button[data-tone="{mode}"]').get_attribute('aria-pressed') == 'true'
        target.evaluate("loadScene('town')")
        target.locator('#festivalMenuBtn').click()
        target.locator('[data-festival-mode="lantern"]').click()
        target.wait_for_function("typeof drawSceneFestivalArt==='function'")
        assert target.evaluate("document.querySelectorAll('script[src=\"festival-decor.js\"]').length===1")
        target.locator('#view3dToggle').click()
        target.wait_for_function('window.Farm3D?.isEnabled()')
        matrix = target.evaluate('''async()=>{
          let twoD=0,threeD=0;
          for(const s of SCENES){
            loadScene(s.id);await Promise.all([...recordingBuffers.values()]);
            for(const f of FESTIVAL_DEFS){setFestivalMode(f.id,false);update(.05);render();twoD++;}
            for(const mode of ['cuboid','splat']){Farm3D.setConfig({mode});syncFarm3dLive();await new Promise(requestAnimationFrame);threeD++;}
          }
          setView3dEnabled(false,true);return {twoD,threeD,cache:recordingCacheBytes,limit:RECORDING_CACHE_LIMIT};
        }''')
        assert matrix['twoD'] == 336 and matrix['threeD'] == 56 and matrix['cache'] <= matrix['limit'], matrix
        target.evaluate('window.__desktopMinimized=true;syncPlaybackVisibility()')
        before = target.evaluate('({frames,time:AE.ctx.currentTime})')
        target.wait_for_timeout(1200)
        assert target.evaluate('(before)=>frames===before.frames&&AE.ctx.state==="running"&&AE.ctx.currentTime>before.time', before)
        target.evaluate('window.__desktopMinimized=false;syncPlaybackVisibility()')
        target.wait_for_function('(n)=>frames>n', arg=before['frames'])
        target.evaluate('''()=>{loadScene('farm');for(let i=0;i<8;i++)recordingGroups.rain.tracks.push({id:'user-audio-extra-'+i,name:'午后穿过旧街窗台和屋檐的手录雨声'+i,custom:true,gain:1});buildMixer();}''')
        target.set_viewport_size({'width':360,'height':640})
        target.locator('#controlsButton').click()
        styles = target.locator('#uiStyles button').evaluate_all('(buttons)=>buttons.map(b=>b.dataset.uiStyle)')
        for style in styles:
            target.evaluate('style=>{document.documentElement.dataset.uiStyle=style;syncUiStyle()}', style)
            target.locator('[popovertarget="rainPicker"]').click()
            picker = target.locator('#rainPicker')
            assert picker.evaluate('el=>{const r=el.getBoundingClientRect();return r.top>=0&&r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight}'), style
            expect(picker.locator('.recording-upload')).to_be_in_viewport()
            target.keyboard.press('Escape')
        assert not errors, errors
        print('Passed: tone presets, lazy assets, 336 festival/56 3D scene combinations, bounded audio cache and background playback in compacted desktop assets', flush=True)
        print('Passed: many-recording picker stays within a narrow viewport in all UI styles', flush=True)
        browser.close()
finally:
    server.shutdown()
    server.server_close()
