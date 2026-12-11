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
