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
})().catch(error => { console.error(error); process.exitCode = 1; });
