/* Regression: a rate-limited statechange must still recover on a later health check. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

(async () => {
  let now = 0;
  const sandbox = vm.createContext({ performance: { now: () => now }, clearTimeout });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/20_audio.js'), 'utf8')
    + '\nglobalThis.audioEngine = AE;', sandbox);
  const audio = sandbox.audioEngine;
  let attempts = 0;
  audio.ctx = { state: 'suspended', currentTime: 5, resume() {
    attempts++;
    this.state = 'running';
    return Promise.resolve();
  } };
  audio.resume(true);
  await audio.resumePending;
  assert.equal(attempts, 1);
  audio.ctx.state = 'suspended';
  now = 100;
  audio.resume();
  assert.equal(attempts, 1, 'Immediate retry should be rate limited');
  now = 1100;
  audio.checkAudioHealth();
  assert.equal(attempts, 1);
  now = 2200;
  audio.checkAudioHealth();
  await audio.resumePending;
  assert.equal(attempts, 2, 'A later health check should recover playback');
  assert.equal(audio.ctx.state, 'running');
  audio.idleSuspended = true;
  audio.ctx.state = 'suspended';
  now = 5000;
  audio.checkAudioHealth();
  assert.equal(attempts, 2, 'Intentional silence must stay suspended');
  audio.idleSuspended = false;
  audio.ctx.state = 'interrupted';
  audio.checkAudioHealth();
  await audio.resumePending;
  assert.equal(attempts, 3, 'Interrupted output should also recover');
  console.log('Passed: delayed audio recovery, resume cooldown, intentional idle and interrupted output');

  // Start an accent in the same turn as enabling a lazy source. Hold the
  // decode until after the event so the test is independent of disk speed.
  sandbox.NativeLoops = {cue: () => false};
  const recording = fs.readFileSync(path.join(__dirname, '../src/21_recordings.js'), 'utf8');
  vm.runInContext(recording.slice(recording.indexOf('function createRecordedAccent('),
    recording.indexOf('function createRecordingBed(')), sandbox);
  let decoded;
  const starts = [];
  audio.gain = () => ({ gain: { setValueAtTime() {} }, connect() {}, disconnect() {} });
  audio.ctx.createBufferSource = () => ({
    connect() {}, start(t, offset) { starts.push([t, offset]); }, stop() {}
  });
  const group = {id:'test', selected:'one', tracks:[{id:'one', gain:1}]};
  for (const mode of ['first', 'disposed', 'expired']) {
    const buffer = new Promise(resolve => { decoded = resolve; });
    sandbox.loadRecordingBuffer = () => buffer;
    const stops = [];
    const accent = sandbox.createRecordedAccent({}, stops, group);
    accent.play(5.02, .1);
    if (mode === 'disposed') stops[0].stop();
    audio.ctx.currentTime = mode === 'expired' ? 7 : 5.12;
    decoded({ duration:1 });
    await buffer;
    assert.deepEqual(starts, [[5.12, .1]], mode);
  }
  console.log('Passed: first lazy accent plays once, stale and disposed voices stay silent');
})().catch(error => { console.error(error); process.exitCode = 1; });
