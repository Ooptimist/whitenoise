"""Verify updater feedback, modal timing, badge persistence and upgrade restoration."""
import pathlib
from playwright.sync_api import expect, sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
with sync_playwright() as p:
    try:
        browser = p.chromium.launch(channel="chrome", headless=True, args=["--mute-audio"])
    except Exception:
        browser = p.chromium.launch(channel="msedge", headless=True, args=["--mute-audio"])
    page = browser.new_page(viewport={"width": 1280, "height": 850})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.add_init_script("""window.testUpdateMode='latest';window.testRemoteVersion='0.2.3';window.installCalls=0;window.checkCalls=0;window.downloadCalls=0;
      window.__TAURI__={core:{Channel:class {},invoke:async(command,args)=>{
        if(command==='app_version')return localStorage.getItem('test-installed-version')||'0.2.2';
        if(command==='set_window_theme'||command==='set_desktop_prefs'||command==='sync_tray_state'||command==='set_tray_tooltip'||command==='get_backup_info')return null;
        if(command==='cancel_app_update'){
          if(window._cancelDownload)window._cancelDownload();
          return true;
        }
        if(command==='check_app_update'){
          window.checkCalls++;
          if(window.testUpdateMode==='slow')return new Promise(resolve=>window.resolveCheck=()=>resolve(null));
          if(window.testUpdateMode==='offline')throw Error('offline');
          if(window.testUpdateMode==='latest')return null;
          if(window.testUpdateMode==='download-ok'){
            return {version:window.testRemoteVersion,notes:'更新说明\\n增量补丁测试',downloadSize:1940000,fullSize:44669338,isIncremental:true};
          }
          return {version:window.testRemoteVersion,notes:'更新说明\\n<script>window.injected=true</script>',downloadSize:44669338,fullSize:44669338,isIncremental:false};
        }
        if(command==='download_app_update'){
          window.downloadCalls++;
          args.onProgress.onmessage({downloaded:970000,total:1940000,phase:'download',method:'incremental'});
          if(window.testUpdateMode==='cancel-me'){
            return new Promise((resolve,reject)=>{ window._cancelDownload=()=>reject(Error('CANCELLED')); });
          }
          if(window.testUpdateMode==='cancel-race'){
            return new Promise(resolve=>{ window._cancelDownload=resolve; });
          }
          if(window.testUpdateMode==='bg-finish'){
            return new Promise((resolve)=>{ window._finishBg=()=>{ args.onProgress.onmessage({downloaded:1940000,total:1940000,phase:'download',method:'incremental'}); resolve(); }; });
          }
          if(window.testUpdateMode==='bad-download')throw Error('signature mismatch');
          args.onProgress.onmessage({downloaded:1940000,total:1940000,phase:'download',method:'incremental'});return;
        }
        if(command==='install_app_update'){window.installCalls++;if(window.testUpdateMode==='install-error')throw Error('installer failed');return;}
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
    assert page.locator('#appUpdateMeta').is_visible()
    assert '42.6 MB' in page.locator('#appUpdateSize').text_content()
    assert page.locator('#appUpdateKind').text_content() == '完整安装包'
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
    assert page.locator('#appUpdateMeta').is_visible()
    assert '1.85 MB' in page.locator('#appUpdateSize').text_content()
    assert '增量更新' in page.locator('#appUpdateKind').text_content() and '42.6 MB' in page.locator('#appUpdateKind').text_content()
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
    # Download cancellation, completion races and background installation.
    def reset_download(mode):
        page.reload()
        page.wait_for_function('document.querySelector("#appVersion").textContent.includes("0.2.4")')
        if not page.evaluate('document.querySelector("#gate").classList.contains("hide")'):
            page.locator('#enter').click()
        page.evaluate('(mode)=>{window.testUpdateMode=mode;window.testRemoteVersion="0.2.5"}',mode)
        check()
        page.wait_for_function('document.querySelector("#appUpdateDialog").open')
    for mode in ['cancel-me','cancel-race']:
        reset_download(mode)
        page.locator('#appUpdateDownload').click()
        page.locator('#appUpdateCancel').click()
        page.wait_for_function('document.querySelector("#appUpdateStatus").textContent.includes("已取消下载")')
        assert page.evaluate('window.installCalls') == 0
        assert page.locator('#appUpdateDownload').is_visible() and page.locator('#appUpdateDownload').is_enabled()
        assert not page.locator('#appUpdateCancel').is_visible()
    reset_download('bg-finish')
    page.locator('#appUpdateDownload').click()
    page.locator('#appUpdateBackground').click()
    expect(page.locator('#appUpdateDialog')).not_to_be_visible()
    page.evaluate('window._finishBg()')
    page.wait_for_function('document.querySelector("#appUpdateLabel").textContent==="更新已就绪"')
    assert page.evaluate('window.installCalls') == 0
    check()
    page.locator('#appUpdateDownload').click()
    page.wait_for_function('window.installCalls===1')
    reset_download('install-error')
    page.locator('#appUpdateDownload').click()
    page.wait_for_function('document.querySelector("#appUpdateStatus").textContent.includes("安装未完成")')
    assert page.locator('#appUpdateDownload').is_visible() and page.locator('#appUpdateDownload').is_enabled()
    assert page.locator('#appUpdateLater').is_visible() and not page.locator('#appUpdateCancel').is_visible()
    page.evaluate('window.testUpdateMode="download-ok"')
    page.locator('#appUpdateDownload').click()
    page.wait_for_function('window.installCalls===2')
    assert page.evaluate('window.downloadCalls') == 1
    page.reload()
    # A background discovery notifies without interrupting playback with a modal.
    page.add_init_script("""window.testUpdateMode='available';window.testRemoteVersion='0.2.6';
      localStorage.setItem('wn-update-checked-at','0');
      const originalTimeout=window.setTimeout;
      window.setTimeout=(fn,ms,...args)=>originalTimeout(fn,ms===12000?20:ms,...args);
    """)
    page.reload()
    page.wait_for_function("JSON.parse(localStorage.getItem('wn-update-notice') || 'null')?.version==='0.2.6'")
    assert badge('#themeButton')
    assert not page.locator('#appUpdateDialog').is_visible()
    assert not errors, errors
    print('Passed: updater feedback and badges; download sizes; cancellation and completion race; background download; installation retry; session restore')
    browser.close()
