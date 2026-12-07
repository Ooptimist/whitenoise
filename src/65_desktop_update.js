'use strict';
/* 仅桌面版启用。网页版不显示更新入口，也不发起网络检查。 */
(() => {
  const core = window.__TAURI__?.core;
  if (!core) return;
  const section = document.getElementById('desktopUpdateSection');
  const checkButton = document.getElementById('appUpdateCheck');
  const checkLabel = document.getElementById('appUpdateLabel');
  const checkIcon = document.getElementById('appUpdateIcon');
  const dialog = document.getElementById('appUpdateDialog');
  const status = document.getElementById('appUpdateStatus');
  const versionText = document.getElementById('appUpdateVersion');
  const notes = document.getElementById('appUpdateNotes');
  const progress = document.getElementById('appUpdateProgress');
  const hint = document.getElementById('appUpdateHint');
  const later = document.getElementById('appUpdateLater');
  const download = document.getElementById('appUpdateDownload');
  const gear = document.getElementById('themeButton');
  const sessionKey = 'wn-update-session';
  const noticeKey = 'wn-update-notice';
  const seenKey = 'wn-update-seen-version';
  let version = '', available = null, busy = false;
  let notice = null, seenVersion = '';
  try {
    const saved = JSON.parse(localStorage.getItem(noticeKey));
    if (saved && typeof saved.version === 'string' && typeof saved.fromVersion === 'string') notice = saved;
    seenVersion = localStorage.getItem(seenKey) || '';
  } catch (error) { /* 本地存储不可用时仍保留本次会话内的红点 */ }

  function syncBadges() {
    if (notice) checkIcon.dataset.updateAvailable = 'true';
    else delete checkIcon.dataset.updateAvailable;
    if (notice && seenVersion !== notice.version) gear.dataset.updateAvailable = 'true';
    else delete gear.dataset.updateAvailable;
  }
  function rememberUpdate(update) {
    notice = { version: update.version, fromVersion: version };
    try { localStorage.setItem(noticeKey, JSON.stringify(notice)); } catch (error) { /* 忽略 */ }
    syncBadges();
  }
  gear.addEventListener('click', () => {
    if (!notice) return;
    seenVersion = notice.version;
    try { localStorage.setItem(seenKey, seenVersion); } catch (error) { /* 忽略 */ }
    syncBadges();
  });

  const open = () => {
    document.getElementById('themePopover').hidePopover();
    if (!dialog.open) dialog.showModal();
  };
  const setBusy = (value, checking = false) => {
    busy = value;
    checkButton.disabled = download.disabled = value;
    checkButton.setAttribute('aria-busy', String(value && checking));
  };
  function saveSession() {
    localStorage.setItem(sessionKey, JSON.stringify({
      recipe: captureCurrentRecipe('更新前的场景'),
      view3d: window.Farm3D?.isEnabled() ?? false,
      entered: !!AE.ctx,
    }));
  }
  function restoreSession() {
    try {
      const raw = localStorage.getItem(sessionKey);
      if (!raw) return;
      localStorage.removeItem(sessionKey);
      const saved = JSON.parse(raw);
      if (applyRecipe(saved.recipe, '已恢复更新前的场景')) {
        if (saved.entered) enterWorld();
        if (saved.view3d) setView3dEnabled(true);
      }
    } catch (error) { console.warn('无法恢复更新前的场景', error); }
  }
  async function check(manual) {
    if (busy) return;
    setBusy(true, true);
    checkLabel.textContent = '检查更新';
    checkButton.title = '正在检查新版本';
    status.textContent = '正在检查新版本…';
    download.hidden = hint.hidden = notes.hidden = true;
    progress.hidden = true;
    try {
      await versionReady;
      available = await core.invoke('check_app_update');
      // 每天最多自动检查一次；失败的检查不占用当天的成功检查记录。
      try { localStorage.setItem('wn-update-checked-at', String(Date.now())); } catch (error) { /* 本地存储不可用 */ }
      if (available) {
        status.textContent = `发现新版本 ${available.version}`;
        notes.textContent = available.notes || '此版本包含体验改进与问题修复。';
        download.hidden = hint.hidden = notes.hidden = false;
        later.textContent = '稍后更新';
        rememberUpdate(available);
        checkButton.title = `发现新版本 ${available.version}，点击查看更新`;
        if (manual) open();
        else showToast('发现新版本，可在界面设置中更新');
      } else {
        status.textContent = '当前已是最新版本';
        checkLabel.textContent = '当前已是最新版本';
        checkButton.title = '当前已是最新版本，点击可再次检查';
        later.textContent = '关闭';
      }
    } catch (error) {
      status.textContent = '检查更新失败，请检查网络后重试。离线使用不受影响。';
      checkLabel.textContent = '检查失败，请重试';
      checkButton.title = status.textContent;
      console.warn('更新检查失败', error);
    } finally { setBusy(false); }
  }
  checkButton.addEventListener('click', () => check(true));
  later.addEventListener('click', () => dialog.close());
  dialog.addEventListener('cancel', event => { if (busy) event.preventDefault(); });
  download.addEventListener('click', async () => {
    if (!available || busy) return;
    setBusy(true);
    later.disabled = true;
    progress.hidden = false;
    progress.removeAttribute('value');
    status.textContent = '正在下载更新，下载期间可以继续播放…';
    const channel = new core.Channel();
    channel.onmessage = ({ downloaded, total, phase }) => {
      if (phase === 'preparing' || phase === 'fallback') {
        progress.removeAttribute('value');
        status.textContent = phase === 'preparing' ? '下载完成，正在准备更新…' : '正在重新下载更新…';
        return;
      }
      if (total) {
        const pct = Math.min(100, Math.round(downloaded / total * 100));
        progress.value = pct;
        status.textContent = `正在下载更新 ${pct}%`;
      } else status.textContent = `已下载 ${(downloaded / 1048576).toFixed(1)} MB`;
    };
    try {
      await core.invoke('download_app_update', { onProgress: channel });
      progress.value = 100;
      status.textContent = '下载完成，正在安装并重启…';
      // 存储失败就不退出，避免悄悄丢失用户的当前场景。
      saveSession();
      await core.invoke('install_app_update');
    } catch (error) {
      try { localStorage.removeItem(sessionKey); } catch (ignored) { /* 忽略 */ }
      status.textContent = '更新未完成，应用仍可正常使用，请稍后重试。';
      console.warn('更新未完成', error);
      later.disabled = false;
      setBusy(false);
    }
  });
  restoreSession();
  section.hidden = false;
  const versionReady = core.invoke('app_version').then(value => {
    version = value;
    document.getElementById('appVersion').textContent = `当前版本 ${version}`;
    versionText.textContent = `像素白噪音 · 当前版本 ${version}`;
    // 关闭弹窗、检查失败或重启应用都不清除更新红点；安装版本变化后才清除。
    if (notice?.fromVersion && notice.fromVersion !== version) {
      notice = null;
      try { localStorage.removeItem(noticeKey); } catch (error) { /* 忽略 */ }
    }
    syncBadges();
  }).catch(() => { document.getElementById('appVersion').textContent = '版本读取失败'; });
  let lastCheck = 0;
  try { lastCheck = Number(localStorage.getItem('wn-update-checked-at')) || 0; } catch (error) { /* 忽略 */ }
  if (Date.now() - lastCheck > 86400000) setTimeout(() => check(false), 12000);
})();
