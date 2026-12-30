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
  const metaBox = document.getElementById('appUpdateMeta');
  const sizeText = document.getElementById('appUpdateSize');
  const kindText = document.getElementById('appUpdateKind');
  const notes = document.getElementById('appUpdateNotes');
  const progress = document.getElementById('appUpdateProgress');
  const hint = document.getElementById('appUpdateHint');
  const later = document.getElementById('appUpdateLater');
  const download = document.getElementById('appUpdateDownload');
  const cancelBtn = document.getElementById('appUpdateCancel');
  const backgroundBtn = document.getElementById('appUpdateBackground');
  const gear = document.getElementById('themeButton');
  const sessionKey = 'wn-update-session';
  const noticeKey = 'wn-update-notice';
  const seenKey = 'wn-update-seen-version';
  let version = '', available = null, busy = false;
  let downloading = false, downloadedReady = false, inBackground = false, cancelRequested = false;
  window.wnUpdateInProgress=()=>downloading || downloadedReady;
  let lastTrayPct = -1;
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
    checkButton.disabled = value && !downloading;
    download.disabled = value;
    checkButton.setAttribute('aria-busy', String(value && checking));
  };
  function syncTrayTooltip(text) {
    try { core.invoke('set_tray_tooltip', { text: text || null }).catch?.(() => {}); } catch (e) {}
  }
  function setDownloadControls(active) {
    if (cancelBtn) {
      cancelBtn.hidden = !active;
      cancelBtn.disabled = false;
      cancelBtn.textContent = '取消下载';
    }
    if (backgroundBtn) {
      backgroundBtn.hidden = !active;
      backgroundBtn.disabled = false;
    }
    later.hidden = active;
    download.hidden = active || !available;
  }
  function formatBytes(bytes) {
    if (!Number.isFinite(bytes) || bytes < 0) return '';
    if (bytes < 1024) return `${Math.round(bytes)} B`;
    if (bytes < 1048576) return `${(bytes / 1024).toFixed(bytes < 10240 ? 1 : 0)} KB`;
    if (bytes < 1073741824) return `${(bytes / 1048576).toFixed(bytes < 10485760 ? 2 : 1)} MB`;
    return `${(bytes / 1073741824).toFixed(2)} GB`;
  }
  function renderDownloadMeta(update, overrideSize = null, overrideMethod = null) {
    if (!metaBox || !sizeText || !kindText) return;
    const size = Number.isFinite(overrideSize) && overrideSize > 0
      ? overrideSize
      : (Number.isFinite(update?.downloadSize) && update.downloadSize > 0 ? update.downloadSize : null);
    const isIncremental = overrideMethod ? overrideMethod === 'incremental' : Boolean(update?.isIncremental);
    const fullSize = Number.isFinite(update?.fullSize) && update.fullSize > 0 ? update.fullSize : null;
    if (size != null) {
      sizeText.textContent = `需下载大小：${formatBytes(size)}`;
      if (isIncremental) {
        kindText.textContent = fullSize && fullSize > size
          ? `增量更新 · 完整包 ${formatBytes(fullSize)}`
          : '增量更新';
      } else {
        kindText.textContent = '完整安装包';
      }
      kindText.hidden = false;
      metaBox.hidden = false;
    } else {
      sizeText.textContent = '';
      kindText.textContent = '';
      kindText.hidden = true;
      metaBox.hidden = true;
    }
  }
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
    if (downloading || downloadedReady) {
      if (manual) {
        inBackground = false;
        open();
      }
      return;
    }
    if (busy) return;
    setBusy(true, true);
    checkLabel.textContent = '检查更新';
    checkButton.title = '正在检查新版本';
    status.textContent = '正在检查新版本…';
    download.hidden = hint.hidden = notes.hidden = true;
    download.textContent = '下载并更新';
    if (cancelBtn) cancelBtn.hidden = true;
    if (backgroundBtn) backgroundBtn.hidden = true;
    later.hidden = false;
    later.disabled = false;
    if (metaBox) metaBox.hidden = true;
    progress.hidden = true;
    try {
      await versionReady;
      available = await core.invoke('check_app_update');
      // 每天最多自动检查一次；失败的检查不占用当天的成功检查记录。
      try { localStorage.setItem('wn-update-checked-at', String(Date.now())); } catch (error) { /* 本地存储不可用 */ }
      if (available) {
        status.textContent = `发现新版本 ${available.version}`;
        renderDownloadMeta(available);
        notes.textContent = available.notes || '此版本包含体验改进与问题修复。';
        download.hidden = hint.hidden = notes.hidden = false;
        later.textContent = '稍后更新';
        rememberUpdate(available);
        checkButton.title = `发现新版本 ${available.version}，点击查看更新`;
        if (manual) open();
        else showToast('发现新版本，可在界面设置中更新');
      } else {
        status.textContent = '当前已是最新版本';
        renderDownloadMeta(null);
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
  async function runInstall() {
    setDownloadControls(false);
    setBusy(true);
    later.disabled = true;
    status.textContent = '下载完成，正在安装并重启…';
    try {
      // 存储失败就不退出，避免悄悄丢失用户的当前场景。
      saveSession();
      await core.invoke('install_app_update');
    } catch (error) {
      try { localStorage.removeItem(sessionKey); } catch (ignored) { /* 忽略 */ }
      status.textContent = '安装未完成，应用仍可正常使用，请稍后重试。';
      console.warn('安装未完成', error);
      later.disabled = false;
      download.textContent = '重试安装';
      setBusy(false);
    }
  }
  function moveDownloadToBackground() {
    if (!downloading) return;
    inBackground = true;
    if (dialog.open) dialog.close();
    showToast('已切到后台下载更新，完成后会提醒你安装');
  }
  checkButton.addEventListener('click', () => check(true));
  later.addEventListener('click', () => dialog.close());
  backgroundBtn?.addEventListener('click', moveDownloadToBackground);
  cancelBtn?.addEventListener('click', async () => {
    if (!downloading || cancelRequested) return;
    cancelRequested = true;
    cancelBtn.disabled = true;
    if (backgroundBtn) backgroundBtn.disabled = true;
    cancelBtn.textContent = '正在取消…';
    status.textContent = '正在取消下载…';
    try { await core.invoke('cancel_app_update'); } catch (e) { /* 忽略取消竞态 */ }
  });
  dialog.addEventListener('cancel', event => {
    if (downloading) {
      event.preventDefault();
      moveDownloadToBackground();
    } else if (busy) {
      event.preventDefault();
    }
  });
  download.addEventListener('click', async () => {
    if (!available || busy) return;
    if (downloadedReady) {
      await runInstall();
      return;
    }
    downloading = true;
    inBackground = false;
    cancelRequested = false;
    lastTrayPct = -1;
    setBusy(true);
    setDownloadControls(true);
    later.disabled = true;
    progress.hidden = false;
    progress.removeAttribute('value');
    status.textContent = '正在下载更新，下载期间可以继续播放…';
    checkLabel.textContent = '正在下载更新…';
    syncTrayTooltip('像素白噪音 · 正在下载更新…');
    const channel = new core.Channel();
    channel.onmessage = ({ downloaded, total, phase, method }) => {
      if (cancelRequested) return;
      if (phase === 'preparing' || phase === 'fallback') {
        progress.removeAttribute('value');
        if (phase === 'fallback') renderDownloadMeta(available, available?.fullSize ?? null, 'full');
        status.textContent = phase === 'preparing' ? '下载完成，正在准备更新…' : '增量更新不可用，正在改用完整包下载…';
        if (phase === 'preparing') {
          checkLabel.textContent = '正在准备更新…';
          syncTrayTooltip('像素白噪音 · 正在校验更新…');
        }
        return;
      }
      if (total) {
        if (metaBox?.hidden || (method && available?.isIncremental && method === 'full')) {
          renderDownloadMeta(available, total, method || null);
        }
        const pct = Math.min(100, Math.round(downloaded / total * 100));
        progress.value = pct;
        status.textContent = `正在下载更新 ${pct}%（${formatBytes(downloaded)} / ${formatBytes(total)}）`;
        if (pct !== lastTrayPct) {
          lastTrayPct = pct;
          checkLabel.textContent = `下载中 ${pct}%`;
          syncTrayTooltip(`像素白噪音 · 更新下载中 ${pct}%`);
        }
      } else {
        const dlText = formatBytes(downloaded);
        status.textContent = `正在下载更新 · 已下载 ${dlText}`;
        checkLabel.textContent = `已下载 ${dlText}`;
      }
    };
    try {
      await core.invoke('download_app_update', { onProgress: channel });
      if (cancelRequested) throw new Error('CANCELLED');
      downloading = false;
      downloadedReady = true;
      progress.value = 100;
      syncTrayTooltip(null);
      if (inBackground || !dialog.open) {
        downloadedReady = true;
        setDownloadControls(false);
        later.disabled = false;
        later.textContent = '稍后安装';
        download.textContent = '立即重启并安装';
        checkLabel.textContent = '更新已就绪';
        checkButton.title = `新版本 ${available.version} 已下载完成，点击立即安装`;
        status.textContent = `新版本 ${available.version} 已下载完成，随时可以重启安装。`;
        setBusy(false);
        showToast(`新版本 ${available.version} 已下载完成，在设置中点击即可安装`);
      } else {
        await runInstall();
      }
    } catch (error) {
      downloading = false;
      syncTrayTooltip(null);
      setDownloadControls(false);
      later.disabled = false;
      later.textContent = '稍后更新';
      download.textContent = '下载并更新';
      const cancelled = cancelRequested || String(error?.message || error || '').includes('CANCELLED');
      cancelRequested = false;
      if (cancelled) {
        progress.hidden = true;
        status.textContent = '已取消下载，你可以稍后随时重新更新。';
        checkLabel.textContent = '检查更新';
        if (inBackground) showToast('已取消更新下载');
      } else {
        try { localStorage.removeItem(sessionKey); } catch (ignored) { /* 忽略 */ }
        status.textContent = '更新未完成，应用仍可正常使用，请稍后重试。';
        checkLabel.textContent = '检查更新';
        console.warn('更新未完成', error);
      }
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
