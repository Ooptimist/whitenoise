"""Exercise updater UI state transitions without publishing/installing anything."""
import pathlib
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
with sync_playwright() as p:
    browser = p.chromium.launch(channel="msedge", headless=True)
    page = browser.new_page(viewport={"width": 1280, "height": 850})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script("""window.testUpdateMode='latest'; window.installCalls=0;
      window.__TAURI__={core:{Channel:class {},invoke:async(command,args)=>{
        if(command==='app_version')return '0.2.0';
        if(command==='check_app_update'){
          if(window.testUpdateMode==='offline')throw Error('offline');
          if(window.testUpdateMode==='latest')return null;
          return {version:'0.2.1',notes:'更新说明\\n<script>window.injected=true</script>'};
        }
        if(command==='download_app_update'){
          args.onProgress.onmessage({downloaded:50,total:100});
          if(window.testUpdateMode==='bad-download')throw Error('signature mismatch');
          args.onProgress.onmessage({downloaded:100,total:100});return;
        }
        if(command==='install_app_update'){window.installCalls++;return;}
        throw Error('Unexpected command: '+command);
      }}};
      localStorage.setItem('wn-update-checked-at',String(Date.now()));
    """)
    page.goto((ROOT / "dist/whitenoise-demo.html").as_uri())
    page.locator('#enter').click()
    def check():
        page.locator('#themeButton').click()
        page.locator('#appUpdateCheck').click()
    check()
    page.wait_for_function("document.querySelector('#appUpdateStatus').textContent.includes('最新版本')")
    page.locator('#appUpdateLater').click()
    page.evaluate("window.testUpdateMode='offline'")
    check()
    page.wait_for_function("document.querySelector('#appUpdateStatus').textContent.includes('检查更新失败')")
    assert page.locator('#appUpdateDownload').is_hidden()
    page.locator('#appUpdateLater').click()
    page.evaluate("window.testUpdateMode='bad-download'")
    check()
    page.wait_for_function("document.querySelector('#appUpdateStatus').textContent.includes('发现新版本')")
    assert page.locator('#appUpdateNotes').text_content().endswith('<script>window.injected=true</script>')
    assert page.evaluate('window.injected') is None
    page.locator('#appUpdateDownload').click()
    page.wait_for_function("document.querySelector('#appUpdateStatus').textContent.includes('更新未完成')")
    assert page.evaluate('window.installCalls') == 0
    assert page.evaluate("localStorage.getItem('wn-update-session')") is None
    assert page.evaluate('AE.ctx.state') == 'running'
    page.evaluate("window.testUpdateMode='download-ok';state.volume=.37;loadScene('camp')")
    page.locator('#appUpdateDownload').click()
    page.wait_for_function('window.installCalls===1')
    saved = page.evaluate("JSON.parse(localStorage.getItem('wn-update-session'))")
    assert saved['recipe']['scene'] == 'camp' and saved['recipe']['volume'] == .37
    page.screenshot(path=str(ROOT / 'tools/out/updater-progress.png'))
    page.reload()
    page.wait_for_function("state.sceneId==='camp' && state.volume===.37")
    assert page.evaluate("localStorage.getItem('wn-update-session')") is None
    assert not errors, errors
    print('Passed: current version, offline check, text-only notes, download failure, install order, session restore')
    browser.close()
