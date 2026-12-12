"""Verify updater feedback, modal timing, badge persistence and upgrade restoration."""
import pathlib
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
with sync_playwright() as p:
    browser = p.chromium.launch(channel="msedge", headless=True, args=["--mute-audio"])
    page = browser.new_page(viewport={"width": 1280, "height": 850})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script("""window.testUpdateMode='latest';window.testRemoteVersion='0.2.3';window.installCalls=0;window.checkCalls=0;
      window.__TAURI__={core:{Channel:class {},invoke:async(command,args)=>{
        if(command==='app_version')return localStorage.getItem('test-installed-version')||'0.2.2';
        if(command==='check_app_update'){
          window.checkCalls++;
          if(window.testUpdateMode==='slow')return new Promise(resolve=>window.resolveCheck=()=>resolve(null));
          if(window.testUpdateMode==='offline')throw Error('offline');
          if(window.testUpdateMode==='latest')return null;
          return {version:window.testRemoteVersion,notes:'更新说明\\n<script>window.injected=true</script>'};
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
    url=(ROOT / 'dist/whitenoise-demo.html').as_uri()
    page.goto(url + '?gate=1')
    page.locator('#enter').click()
    def check():
        if not page.evaluate("document.querySelector('#themePopover').matches(':popover-open')"):
            page.locator('#themeButton').click()
        page.locator('#appUpdateIcon').click()
    def badge(selector):
        return page.locator(selector).get_attribute('data-update-available') == 'true'
    page.evaluate("window.testUpdateMode='slow'")
    check()
    assert page.locator('#appUpdateCheck').get_attribute('aria-busy') == 'true'
    assert page.evaluate("getComputedStyle(document.querySelector('.app-update-refresh')).animationName") == 'app-update-spin'
    a=page.locator('.app-update-refresh').evaluate('(el)=>getComputedStyle(el).transform')
    page.wait_for_function("before => getComputedStyle(document.querySelector('.app-update-refresh')).transform !== before", arg=a)
    assert not page.locator('#appUpdateDialog').is_visible()
    assert page.evaluate('window.checkCalls') == 1
    page.evaluate('window.resolveCheck()')
    page.wait_for_function("document.querySelector('#appUpdateLabel').textContent==='当前已是最新版本'")
    assert not page.locator('#appUpdateDialog').is_visible()
    assert page.evaluate("getComputedStyle(document.querySelector('.app-update-refresh')).animationName") == 'none'
    page.screenshot(path=str(ROOT/'tools/out/update-refresh-latest.png'))
    page.evaluate("window.testUpdateMode='offline'")
    check()
    page.wait_for_function("document.querySelector('#appUpdateLabel').textContent.includes('检查失败')")
    assert not page.locator('#appUpdateDialog').is_visible()
    assert not page.locator('#appUpdateCheck').is_disabled()
    page.evaluate("window.testUpdateMode='bad-download'")
    check()
    page.wait_for_function("document.querySelector('#appUpdateDialog').open")
    assert badge('#themeButton') and badge('#appUpdateIcon')
    assert page.locator('#appUpdateNotes').text_content().endswith('<script>window.injected=true</script>')
    assert page.evaluate('window.injected') is None
    page.locator('#appUpdateLater').click()
    assert badge('#themeButton') and badge('#appUpdateIcon')
    page.locator('#themeButton').click()
    assert not badge('#themeButton') and badge('#appUpdateIcon')
    page.screenshot(path=str(ROOT/'tools/out/update-refresh-notice.png'))
    page.reload()
    page.wait_for_function("document.querySelector('#appVersion').textContent.includes('0.2.2')")
    assert not badge('#themeButton') and badge('#appUpdateIcon')
    page.locator('#enter').click()
    page.evaluate("window.testUpdateMode='bad-download'")
    check()
    page.wait_for_function("document.querySelector('#appUpdateDialog').open")
    assert not badge('#themeButton') and badge('#appUpdateIcon')
    page.locator('#appUpdateDownload').click()
    page.wait_for_function("document.querySelector('#appUpdateStatus').textContent.includes('更新未完成')")
    assert page.evaluate('window.installCalls') == 0
    assert badge('#appUpdateIcon')
    assert page.evaluate("localStorage.getItem('wn-update-session')") is None
    assert page.evaluate('AE.ctx.state') == 'running'
    page.locator('#appUpdateLater').click()
    page.evaluate("window.testUpdateMode='download-ok';window.testRemoteVersion='0.2.4'")
    check()
    page.wait_for_function("document.querySelector('#appUpdateDialog').open")
    assert badge('#themeButton') and badge('#appUpdateIcon')
    page.evaluate("state.volume=.37;loadScene('camp')")
    page.locator('#appUpdateDownload').click()
    page.wait_for_function('window.installCalls===1')
    assert badge('#appUpdateIcon')
    saved=page.evaluate("JSON.parse(localStorage.getItem('wn-update-session'))")
    assert saved['recipe']['scene']=='camp' and saved['recipe']['volume']==.37
    page.evaluate("localStorage.setItem('test-installed-version','0.2.4')")
    page.reload()
    page.wait_for_function("state.sceneId==='camp' && state.volume===.37")
    page.wait_for_function("document.querySelector('#appVersion').textContent.includes('0.2.4')")
    assert not badge('#themeButton') and not badge('#appUpdateIcon')
    assert page.evaluate("localStorage.getItem('wn-update-session')") is None
    # A background discovery notifies without interrupting playback with a modal.
    page.add_init_script("""window.testUpdateMode='available';window.testRemoteVersion='0.2.5';
      localStorage.setItem('wn-update-checked-at','0');
      const originalTimeout=window.setTimeout;
      window.setTimeout=(fn,ms,...args)=>originalTimeout(fn,ms===12000?20:ms,...args);
    """)
    page.reload()
    page.wait_for_function("document.querySelector('#appUpdateIcon').dataset.updateAvailable==='true'")
    assert badge('#themeButton')
    assert not page.locator('#appUpdateDialog').is_visible()
    assert not errors, errors
    print('Passed: rotating icon; no latest/error modal; separate badges; dismiss/relaunch/failure persistence; newer-version reminder; clear after upgrade; background notice; session restore')
    browser.close()
