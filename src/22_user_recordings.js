'use strict';

const userRecordingFiles = new Map();
const userRecordingsByGroup = new Map();
let userRecordingDb;

function userRecordingRequest(mode, operation) {
  userRecordingDb ??= new Promise((resolve, reject) => {
    const request = indexedDB.open('wn-user-recordings', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('tracks', { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }).catch(error => {
    userRecordingDb = null;
    throw error;
  });
  return userRecordingDb.then(db => new Promise((resolve, reject) => {
    const transaction = db.transaction('tracks', mode);
    const request = operation(transaction.objectStore('tracks'));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onabort = () => reject(transaction.error);
  }));
}

function registerUserRecording({ id, groupId, file, name }) {
  userRecordingFiles.set(id, file);
  if (!userRecordingsByGroup.has(groupId)) userRecordingsByGroup.set(groupId, []);
  const track = { id, name, label: name, gain: 1, custom: true };
  userRecordingsByGroup.get(groupId).push(track);
  return track;
}

function restoreUserRecordingGroup(group) {
  const tracks = userRecordingsByGroup.get(group.id);
  if (!tracks?.length) return;
  group.tracks.push(...tracks);
  try {
    const saved = localStorage.getItem(group.storageKey);
    if (tracks.some(track => track.id === saved)) selectRecordingTrack(group, saved, false);
  } catch (error) { /* 无法读取本地设置时使用默认音效 */ }
}

async function loadUserRecordings() {
  try {
    const entries = await userRecordingRequest('readonly', store => store.getAll());
    if (!entries.length) return;
    entries.forEach(registerUserRecording);
    const groups = new Set([
      ...Object.values(recordingGroups), ...Object.values(sceneRecordingGroups).flatMap(Object.values),
      ...defaultRecordingGroups.values(),
    ]);
    groups.forEach(restoreUserRecordingGroup);
    buildMixer();
  } catch (error) { console.warn('无法读取本地录音', error); }
}

function checkUserRecordingDuration(file) {
  const audio = new Audio();
  const url = URL.createObjectURL(file);
  audio.preload = 'metadata';
  return new Promise((resolve, reject) => {
    audio.onloadedmetadata = () => resolve(audio.duration);
    audio.onerror = () => reject(new Error('无法读取这段录音。文件可能损坏，或使用了不支持的编码。'));
    audio.src = url;
  }).finally(() => {
    audio.onloadedmetadata = audio.onerror = null;
    audio.removeAttribute('src');
    audio.load();
    URL.revokeObjectURL(url);
  });
}

const recordingUploadDialog = document.getElementById('recordingUploadDialog');
const recordingDeleteDialog = document.getElementById('recordingDeleteDialog');
const recordingFile = document.getElementById('recordingFile');
const recordingName = document.getElementById('recordingName');
let suggestedRecordingName = '';

recordingFile.addEventListener('change', () => {
  recordingUploadDialog.querySelector('[role="alert"]').textContent = '';
  const filename = recordingFile.files[0]?.name ?? '';
  const suggestion = filename.replace(/\.[^.]+$/, '').slice(0, recordingName.maxLength);
  if (!recordingName.value.trim() || recordingName.value === suggestedRecordingName) recordingName.value = suggestion;
  suggestedRecordingName = suggestion;
});

function openRecordingDialog(dialog, picker, returnFocus, save) {
  const form = dialog.querySelector('form');
  const fields = form.querySelector('fieldset');
  const status = form.querySelector('[role="alert"]');
  const cancel = form.querySelector('[data-cancel]');
  const submit = form.querySelector('[type="submit"]');
  const submitText = submit.textContent;
  let newTrackId;
  status.textContent = '';
  cancel.onclick = () => dialog.close();
  dialog.oncancel = event => { if (fields.disabled) event.preventDefault(); };
  form.onsubmit = async event => {
    event.preventDefault();
    if (fields.disabled) return;
    fields.disabled = true;
    form.setAttribute('aria-busy', 'true');
    submit.textContent = submit.dataset.busyLabel;
    status.textContent = '';
    try {
      newTrackId = await save();
      dialog.close();
    } catch (error) {
      status.textContent = error.message;
    } finally {
      fields.disabled = false;
      form.removeAttribute('aria-busy');
      submit.textContent = submitText;
    }
  };
  dialog.addEventListener('close', () => {
    if (!picker.isConnected) return;
    picker.showPopover();
    const track = newTrackId && picker.querySelector(`[data-recording-id="${CSS.escape(newTrackId)}"]`);
    if (track) track.focus();
    else returnFocus.focus({ preventScroll: true });
  }, { once: true });
  if (picker.matches(':popover-open')) picker.hidePopover();
  dialog.showModal();
}

function openRecordingUpload(group, picker, returnFocus) {
  recordingUploadDialog.querySelector('form').reset();
  suggestedRecordingName = '';
  document.getElementById('recordingUploadSource').textContent = group.name;
  openRecordingDialog(recordingUploadDialog, picker, returnFocus, async () => {
    const name = recordingName.value.trim();
    const file = recordingFile.files[0];
    if (!name) throw new Error('请给录音填写名称。');
    if (!file?.size || !/\.(mp3|wav|m4a|flac|ogg|opus)$/i.test(file.name)) {
      throw new Error('请选择有效的 MP3、WAV、M4A、FLAC、OGG 或 OPUS 音频。');
    }
    if (file.size > 32 * 1024 * 1024) throw new Error('音频文件不能超过 32 MB。');
    const duration = await checkUserRecordingDuration(file);
    if (!Number.isFinite(duration) || duration > 600) throw new Error('请选择时长在 10 分钟以内的音频。');
    let buffer;
    try { buffer = await AE.ctx.decodeAudioData(await file.arrayBuffer()); }
    catch (error) { throw new Error('音频无法解码。请检查文件或重新导出后再试。'); }

    await userRecordingsReady;
    const token = crypto.randomUUID?.() ?? crypto.getRandomValues(new Uint32Array(4)).join('-');
    const entry = { id: `user-audio-${token}`, groupId: group.id, file, name };
    try { await userRecordingRequest('readwrite', store => store.add(entry)); }
    catch (error) { throw new Error('录音保存失败。请检查当前设备的存储空间或权限。'); }
    group.tracks.push(registerUserRecording(entry));
    cacheRecordingBuffer(entry.id, Promise.resolve(buffer));
    showToast('录音已添加，点击名称即可播放');
    return entry.id;
  });
}

function openRecordingDelete(group, track, picker, returnFocus) {
  document.getElementById('recordingDeleteName').textContent = track.name;
  openRecordingDialog(recordingDeleteDialog, picker, returnFocus, async () => {
    try { await userRecordingRequest('readwrite', store => store.delete(track.id)); }
    catch (error) { throw new Error('无法删除录音，请再试一次。'); }
    if (group.selected === track.id) selectRecordingTrack(group, group.tracks[0].id);
    group.tracks.splice(group.tracks.indexOf(track), 1);
    const records = userRecordingsByGroup.get(group.id);
    records.splice(records.indexOf(track), 1);
    for (const item of items) {
      if (recordingGroup(item.def) === group) item.src?.beds.forEach(bed => bed.forget?.(track.id));
    }
    userRecordingFiles.delete(track.id);
    evictRecordingBuffer(track.id);
    showToast('录音已删除');
  });
}

function bytesToBase64(bytes) {
  let out = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    out += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(out);
}

function base64ToBytes(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

async function exportAllUserRecordings() {
  try {
    const entries = await userRecordingRequest('readonly', store => store.getAll());
    if (!entries?.length) return [];
    const list = [];
    for (const entry of entries) {
      if (!entry?.id || !entry.groupId || !entry.file) continue;
      const buf = await entry.file.arrayBuffer();
      list.push({
        id: String(entry.id),
        groupId: String(entry.groupId),
        name: String(entry.name || '自定义录音').slice(0, 40),
        fileName: String(entry.file.name || `${entry.id}.mp3`),
        type: String(entry.file.type || 'audio/mpeg'),
        dataBase64: bytesToBase64(new Uint8Array(buf)),
      });
    }
    return list;
  } catch (error) {
    console.warn('导出自定义录音失败', error);
    return [];
  }
}

async function importAllUserRecordings(list) {
  if (!Array.isArray(list) || !list.length) return 0;
  let restored = 0;
  const touchedGroups = new Set();
  for (const item of list) {
    if (!item || typeof item.id !== 'string' || typeof item.groupId !== 'string' || typeof item.dataBase64 !== 'string') continue;
    if (!item.id.startsWith('user-audio-')) continue;
    let bytes;
    try { bytes = base64ToBytes(item.dataBase64); } catch (e) { continue; }
    if (!bytes.length || bytes.length > 32 * 1024 * 1024) continue;
    const type = typeof item.type === 'string' && item.type.startsWith('audio/') ? item.type : 'audio/mpeg';
    const fileName = typeof item.fileName === 'string' && item.fileName ? item.fileName : `${item.id}.mp3`;
    const name = String(item.name || '自定义录音').slice(0, 40);
    const file = typeof File === 'function' ? new File([bytes], fileName, { type }) : new Blob([bytes], { type });
    const entry = { id: item.id, groupId: item.groupId, file, name };
    try {
      await userRecordingRequest('readwrite', store => store.put(entry));
    } catch (e) {
      continue;
    }
    userRecordingFiles.set(entry.id, file);
    if (!userRecordingsByGroup.has(entry.groupId)) userRecordingsByGroup.set(entry.groupId, []);
    const groupList = userRecordingsByGroup.get(entry.groupId);
    const existing = groupList.find(t => t.id === entry.id);
    if (existing) {
      existing.name = name;
      existing.label = name;
    } else {
      groupList.push({ id: entry.id, name, label: name, gain: 1, custom: true });
    }
    evictRecordingBuffer(entry.id);
    touchedGroups.add(entry.groupId);
    restored++;
  }
  if (restored > 0) {
    const groups = new Set([
      ...Object.values(recordingGroups),
      ...Object.values(sceneRecordingGroups).flatMap(Object.values),
      ...defaultRecordingGroups.values(),
    ]);
    groups.forEach(group => {
      if (!touchedGroups.has(group.id)) return;
      const customTracks = userRecordingsByGroup.get(group.id) || [];
      for (const ct of customTracks) {
        const hit = group.tracks.find(t => t.id === ct.id);
        if (hit) {
          hit.name = ct.name;
          hit.label = ct.label;
        } else {
          group.tracks.push(ct);
        }
      }
      try {
        const saved = localStorage.getItem(group.storageKey);
        if (customTracks.some(t => t.id === saved)) selectRecordingTrack(group, saved, false);
      } catch (e) {}
    });
    if (typeof buildMixer === 'function') buildMixer();
  }
  return restored;
}
