'use strict';
/* ---------- 音频引擎：Web Audio 合成与随页面打包的音频 ---------- */
const AE = {
  ctx: null, bus: null, master: null, verb: null, noiseBuf: null,
  resumePending: null, lastResumeAttempt: -Infinity,
  idleSuspended: false, idleSuspendTimer: 0,
  recovering: false, deviceRecoverTimer: 0, deviceBound: false,
  lastAudioTime: -1, lastHealthCheck: 0, stalledChecks: 0,
  fadingSources: new Set(),

  resume(force = false) {
    const C = this.ctx;
    if (!C || C.state === 'closed') return;
    if (force) {
      clearTimeout(this.idleSuspendTimer);
      this.idleSuspendTimer = 0;
      this.idleSuspended = false;
    } else if (this.idleSuspended || this.delegated) {
      return;
    }
    if (C.state === 'running' || this.resumePending) return;
    const now = performance.now();
    if (!force && now - this.lastResumeAttempt < 2000) return;
    this.lastResumeAttempt = now;
    this.resumePending = C.resume().catch(() => { /* 下次切回窗口或操作时重试 */ })
      .finally(() => { this.resumePending = null; });
  },

  syncIdleSuspend(shouldBeSilent) {
    const C = this.ctx;
    if (!C || C.state === 'closed') return;
    if (shouldBeSilent) {
      if (this.idleSuspended || this.idleSuspendTimer) return;
      this.idleSuspendTimer = setTimeout(() => {
        this.idleSuspendTimer = 0;
        if (!this.ctx || this.ctx.state === 'closed' || this.fadingSources.size > 0) return;
        this.idleSuspended = true;
        if (this.ctx.state === 'running') {
          this.ctx.suspend().catch(() => {});
        }
      }, 450);
    } else {
      clearTimeout(this.idleSuspendTimer);
      this.idleSuspendTimer = 0;
      if (!this.delegated && (this.idleSuspended || C.state !== 'running')) {
        this.resume(true);
      }
    }
  },

  recoverOutput() {
    const C = this.ctx;
    if (!C || C.state === 'closed' || this.idleSuspended || this.recovering) return;
    this.recovering = true;
    this.stalledChecks = 0;
    const kick = C.state === 'running' ? C.suspend().catch(() => {}) : Promise.resolve();
    kick.then(() => {
      if (!this.ctx || this.ctx.state === 'closed' || this.idleSuspended) return;
      return this.ctx.resume().catch(() => {});
    }).finally(() => {
      this.recovering = false;
      this.lastAudioTime = this.ctx ? this.ctx.currentTime : -1;
    });
  },

  scheduleDeviceRecover() {
    if (!this.ctx || this.idleSuspended || this.ctx.state === 'closed') return;
    clearTimeout(this.deviceRecoverTimer);
    NativeLoops.invalidate();
    this.deviceRecoverTimer = setTimeout(() => {
      this.deviceRecoverTimer = 0;
      this.recoverOutput();
    }, 350);
  },

  checkAudioHealth(now = performance.now()) {
    const C = this.ctx;
    if (!C || C.state === 'closed' || this.idleSuspended || this.delegated || this.recovering) {
      this.stalledChecks = 0;
      this.lastAudioTime = C ? C.currentTime : -1;
      return;
    }
    if (now - this.lastHealthCheck < 1000) return;
    this.lastHealthCheck = now;
    if (C.state !== 'running') {
      this.stalledChecks = 0;
      this.lastAudioTime = C.currentTime;
      this.resume();
      return;
    }
    const ct = C.currentTime;
    if (this.lastAudioTime >= 0 && ct <= this.lastAudioTime + 0.001) {
      this.stalledChecks++;
      if (this.stalledChecks >= 2) this.recoverOutput();
    } else {
      this.stalledChecks = 0;
    }
    this.lastAudioTime = ct;
  },

  init() {
    const C = new (window.AudioContext || window.webkitAudioContext)({latencyHint:'balanced'});
    this.ctx = C;
    NativeLoops.watch(C);
    this.idleSuspended = false;
    this.lastAudioTime = C.currentTime;
    C.addEventListener('statechange', () => {
      if ((C.state === 'suspended' || C.state === 'interrupted') && !this.idleSuspended && !this.recovering) {
        this.resume();
      }
    });
    if (!this.deviceBound && navigator.mediaDevices?.addEventListener) {
      this.deviceBound = true;
      navigator.mediaDevices.addEventListener('devicechange', () => this.scheduleDeviceRecover());
    }
    this.master = C.createGain();
    /* 主总线音色润色链：warmShelf(低频暖度) -> presenceFilter(柔和中高频) -> softAir(护耳高频低通) */
    this.warmShelf = C.createBiquadFilter();
    this.warmShelf.type = 'lowshelf';
    this.warmShelf.frequency.value = 180;
    this.warmShelf.gain.value = 0;
    this.presenceFilter = C.createBiquadFilter();
    this.presenceFilter.type = 'peaking';
    this.presenceFilter.frequency.value = 2800;
    this.presenceFilter.Q.value = 0.85;
    this.presenceFilter.gain.value = 0;
    this.softAir = C.createBiquadFilter();
    this.softAir.type = 'lowpass';
    this.softAir.frequency.value = 20000;
    this.softAir.Q.value = 0.55;
    const comp = C.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 18; comp.ratio.value = 3;
    comp.attack.value = 0.015; comp.release.value = 0.22;
    this.bus = C.createGain();
    chain(this.bus, this.warmShelf, this.presenceFilter, this.softAir, this.master, comp, C.destination);
    /* 温暖立体声空间混响：自然渐入 + 指数衰减，并经带通阻尼去除刺耳高频嘶声 */
    const len = Math.floor(C.sampleRate * 1.6);
    const ir = C.createBuffer(2, len, C.sampleRate);
    const fadeIn = Math.max(1, Math.floor(C.sampleRate * 0.018));
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const env = (i < fadeIn ? i / fadeIn : 1) * Math.pow(1 - i / len, 2.8);
        d[i] = (Math.random() * 2 - 1) * env;
      }
    }
    this.impulse = ir;
    const cv = C.createConvolver(); cv.buffer = ir;
    const verbHp = this.filt('highpass', 140, 0.7);
    const verbLp = this.filt('lowpass', 4200, 0.65);
    this.verb = C.createGain(); this.verb.gain.value = 0.54;
    chain(this.verb, cv, verbHp, verbLp, this.bus);
    /* 循环白噪声源 */
    const nb = C.createBuffer(1, C.sampleRate * 2, C.sampleRate);
    const nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    this.noiseBuf = nb;
    this.setVolume(state.volume, state.muted);
    this.setTone(state.tone || 'natural', true);
  },

  setTone(mode = 'natural', immediate = false) {
    if (!this.ctx || !this.warmShelf || !this.presenceFilter || !this.softAir) return;
    const preset = mode === 'sleep'
      ? { lowFreq: 145, lowGain: 1.8, midFreq: 2600, midGain: -2.4, airFreq: 3600 }
      : mode === 'warm'
        ? { lowFreq: 180, lowGain: 2.2, midFreq: 2800, midGain: -1.6, airFreq: 9200 }
        : { lowFreq: 180, lowGain: 0, midFreq: 2800, midGain: 0, airFreq: 20000 };
    const t = this.ctx.currentTime;
    const tc = immediate ? 0.01 : 0.16;
    this.warmShelf.frequency.setTargetAtTime(preset.lowFreq, t, tc);
    this.warmShelf.gain.setTargetAtTime(preset.lowGain, t, tc);
    this.presenceFilter.frequency.setTargetAtTime(preset.midFreq, t, tc);
    this.presenceFilter.gain.setTargetAtTime(preset.midGain, t, tc);
    this.softAir.frequency.setTargetAtTime(preset.airFreq, t, tc);
  },

  setVolume(v, muted) {
    if (!this.ctx) return;
    this.master.gain.setTargetAtTime(muted ? 0 : v, this.ctx.currentTime, 0.05);
  },

  noise() { const s = this.ctx.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true; return s; },
  filt(type, f, q) { const n = this.ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; if (q) n.Q.value = q; return n; },
  gain(v) { const n = this.ctx.createGain(); n.gain.value = v; return n; },
  osc(type, f) { const n = this.ctx.createOscillator(); n.type = type; n.frequency.value = f; return n; },

  /* 单个声源：gain(距离) -> air(远近空气高频衰减) -> pan(双耳立体声) -> bus，并按距离混入轻微空间混响 */
  createSource(def) {
    const C = this.ctx;
    const gain = C.createGain(); gain.gain.value = 0;
    const air = C.createBiquadFilter();
    air.type = 'lowpass';
    air.frequency.value = 20000;
    air.Q.value = 0.5;
    const pan = C.createStereoPanner();
    const space = C.createGain(); space.gain.value = 0;
    gain.connect(air);
    air.connect(pan);
    pan.connect(this.bus);
    pan.connect(space);
    space.connect(this.verb);
    const stops = [];
    const group = recordingGroup(def);
    const usesRadioTuning = def.bed?.includes('cabinRadio');
    const hasRecording = group && (!group.synthetic || group.selected !== 'default');
    const beds = hasRecording && !usesRadioTuning ? [createRecordingBed(gain, stops, group)]
      : (def.bed || []).map(b => BEDS[b](gain, stops, def));
    const acc = (def.accents || [])
      .filter(a => def.recording?.oneShot !== false || def.spots || a.recording || a.keepAnimation)
      .map(a => {
        const recording = a.recording && createRecordedAccent(gain, stops, a.recording);
        return { ...a, play: recording?.play, cueInfo: recording?.cueInfo, next: C.currentTime + rand(0.5, 2.5) };
      });
    return { gain, air, pan, space, stops, beds, acc, state: {} };
  },
  destroySource(src) {
    if (!src || src._destroyed) return;
    src._destroyed = true;
    this.fadingSources.delete(src);
    src.stops.forEach(n => {
      try { n.stop(); } catch (e) { /* 已停止 */ }
      n.disconnect?.();
    });
    try { src.gain.disconnect(); } catch (e) {}
    if (src.air) try { src.air.disconnect(); } catch (e) {}
    try { src.pan.disconnect(); } catch (e) {}
    if (src.space) try { src.space.disconnect(); } catch (e) {}
  },
  fadeOutAndDestroySource(src, fadeSec = 0.25) {
    if (!src || src._destroyed) return;
    const C = this.ctx;
    if (!C || C.state !== 'running' || fadeSec <= 0) {
      this.destroySource(src);
      return;
    }
    this.fadingSources.add(src);
    const t = C.currentTime;
    try {
      const cur = Math.max(0.0001, src.gain.gain.value);
      src.gain.gain.cancelScheduledValues(t);
      src.gain.gain.setValueAtTime(cur, t);
      src.gain.gain.linearRampToValueAtTime(0.0001, t + fadeSec);
    } catch (e) {}
    setTimeout(() => this.destroySource(src), Math.round(fadeSec * 1000) + 40);
  },
  setSource(src, level, pan, spatial = 'binaural', prox = 1) {
    const t = this.ctx.currentTime;
    // 静态或极小变化不重复提交自动化事件，长时间播放时减少音频线程工作。
    const values = src.values ??= {};
    const smooth = (key, param, value, speed, epsilon) => {
      if (values[key] !== undefined && Math.abs(values[key] - value) < epsilon) return;
      values[key] = value;
      param.setTargetAtTime(value, t, speed);
    };
    smooth('gain', src.gain.gain, level, 0.1, 0.0001);
    smooth('pan', src.pan.pan, pan, 0.08, 0.001);
    if (src.air) {
      /* 双耳3D模式下：越远声音高频越柔和、空间混响越轻盈，耳机里更有纵深感 */
      const far = clamp(1 - prox, 0, 1);
      const headShadow = Math.abs(pan) * 0.28;
      const cutoff = spatial === 'binaural'
        ? lerp(20000, 4200, clamp(far * 0.78 + headShadow * 0.45, 0, 1))
        : spatial === 'stereo' ? lerp(20000, 11000, far * 0.5) : 20000;
      smooth('air', src.air.frequency, cutoff, 0.12, 5);
    }
    if (src.space) {
      const send = spatial === 'binaural' ? clamp((1 - prox) * 0.24 + Math.abs(pan) * 0.06, 0, 0.28)
        : spatial === 'stereo' ? clamp((1 - prox) * 0.09, 0, 0.1) : 0;
      smooth('space', src.space.gain, send, 0.14, 0.0001);
    }
  },
  playPannedAccent(name, x = W / 2, arg) {
    if (!this.ctx || !ACCENTS[name]) return;
    if (state?.muted || (state?.volume ?? 1) <= 0.001) return;
    if (this.idleSuspended) this.resume(true);
    const t = this.ctx.currentTime;
    const panner = this.ctx.createStereoPanner();
    const spatial = state?.spatial || 'binaural';
    const panVal = spatial === 'mono' ? 0 : clamp((x / W - 0.5) * 1.7, -0.92, 0.92) * (spatial === 'binaural' ? 1 : 0.65);
    panner.pan.setValueAtTime(panVal, t);
    panner.connect(this.bus);
    ACCENTS[name](panner, t, arg);
    setTimeout(() => { try { panner.disconnect(); } catch (e) {} }, 2600);
  },
};

/* ---------- 连续底噪 ---------- */
function chain(...nodes) {
  for (let i = 0; i < nodes.length - 1; i++) nodes[i].connect(nodes[i + 1]);
}

// 让浏览器原生处理 base64，避免在切换场景时逐字节执行 JS 回调。
async function decodeEmbeddedAudio(context, base64) {
  // 桌面版从安装目录按需读取音频，网页版仍使用内嵌 base64。
  const response = await fetch(typeof base64 === 'object' ? base64.url : 'data:application/octet-stream;base64,' + base64);
  if (!response.ok) throw new Error('音频读取失败：' + response.status);
  const bytes = await response.arrayBuffer();
  return context.decodeAudioData(bytes);
}

const BEDS = {
  iceWind(out,stops) {
    const n=AE.noise(),filter=AE.filt('bandpass',460,.56),level=AE.gain(.23),wave=AE.osc('sine',.098);
    chain(n,filter,level,out);chain(wave,AE.gain(.12),level.gain);
    n.start();wave.start();stops.push(n,wave);return {};
  },
  deepCurrents(out,stops) {
    const noise=AE.noise(),level=AE.gain(.46),pulse=AE.osc('sine',.13);
    chain(noise,AE.filt('lowpass',310),level,out);
    chain(noise,AE.filt('bandpass',670,.67),AE.gain(.095),out);
    chain(pulse,AE.gain(.17),level.gain);
    noise.start();pulse.start();stops.push(noise,pulse);
    return {};
  },
  pressRhythm(out,stops) {
    const noise=AE.noise(),level=AE.gain(.12),pulse=AE.osc('triangle',1.28);
    chain(noise,AE.filt('bandpass',370,1.08),level,out);
    chain(pulse,AE.gain(.093),level.gain);
    chain(noise,AE.filt('lowpass',200),AE.gain(.10),out);
    noise.start();pulse.start();stops.push(noise,pulse);
    return {};
  },
  printClock(out,stops) {
    const ctx=AE.ctx,rate=ctx.sampleRate;
    const buffer=ctx.createBuffer(1,Math.round(rate/.85),rate),samples=buffer.getChannelData(0);
    for(const [offset,pitch] of [[.045,890],[.045+.5/.85,710]]) {
      const start=Math.round(offset*rate);
      for(let i=0;i<Math.round(.052*rate);i++) {
        const t=i/rate,decay=(1-Math.exp(-t*680))*Math.exp(-t*115);
        samples[start+i]=decay*(.21*Math.sin(TAU*pitch*t)+.08*Math.sin(TAU*pitch*2.48*t));
      }
    }
    const clock=ctx.createBufferSource();
    clock.buffer=buffer;clock.loop=true;clock.connect(out);
    clock.start();stops.push(clock);return {};
  },
  caveFlow(out,stops) {
    const noise=AE.noise(),level=AE.gain(.29),pulse=AE.osc('sine',.34);
    chain(noise,AE.filt('lowpass',530),level,out);
    chain(noise,AE.filt('bandpass',1180,.80),AE.gain(.07),out);
    chain(pulse,AE.gain(.11),level.gain);
    noise.start();pulse.start();stops.push(noise,pulse);
    return {};
  },
  caveTrickle(out,stops) {
    const noise=AE.noise(),level=AE.gain(.18),pulse=AE.osc('sine',.83);
    chain(noise,AE.filt('bandpass',1260,.82),level,out);
    chain(noise,AE.filt('lowpass',440),AE.gain(.095),out);
    chain(pulse,AE.gain(.039),level.gain);
    noise.start();pulse.start();stops.push(noise,pulse);
    return {};
  },
  projectorRoll(out,stops) {
    const noise=AE.noise(),inner=AE.osc('triangle',32),level=AE.gain(.115);
    chain(noise,AE.filt('bandpass',860,1.24),level,out);
    chain(inner,AE.gain(.085),level.gain);
    chain(noise,AE.filt('lowpass',235),AE.gain(.14),out);
    noise.start();inner.start();stops.push(noise,inner);
    return {};
  },
  springKettle(out, stops) {
    const noise=AE.noise(), level=AE.gain(.19), pulse=AE.osc('sine',2.1);
    chain(noise,AE.filt('bandpass',680,.74),level,out);
    chain(noise,AE.filt('bandpass',2520,.94),AE.gain(.044),out);
    chain(pulse,AE.gain(.058),level.gain);
    noise.start();pulse.start();stops.push(noise,pulse);
    return {};
  },
  glassRain(out, stops) {
    const noise=AE.noise(), texture=AE.filt('bandpass',1420,.58), bright=AE.filt('lowpass',3900);
    chain(noise,texture,bright,AE.gain(.62),out);
    const low=AE.filt('lowpass',380);
    chain(noise,low,AE.gain(.21),out);
    noise.start();stops.push(noise);
    return {};
  },
  towerAir(out, stops) {
    const noise=AE.noise(), throat=AE.filt('bandpass',350,.78), level=AE.gain(.42);
    chain(noise,throat,level,out);
    const draft=AE.osc('sine',.102), depth=AE.gain(148);
    chain(draft,depth,throat.frequency);
    draft.start();noise.start();stops.push(draft,noise);
    return {};
  },
  driftingSand(out, stops) {
    const noise=AE.noise(), level=AE.gain(.14), breath=AE.osc('sine',.23);
    chain(noise,AE.filt('bandpass',2400,.64),level,out);
    chain(breath,AE.gain(.08),level.gain);
    noise.start();breath.start();stops.push(noise,breath);
    return {};
  },
  bathCurrent(out, stops) {
    const noise=AE.noise(), body=AE.filt('lowpass',760), flow=AE.gain(.45);
    chain(noise,body,flow,out);
    chain(noise,AE.filt('bandpass',1670,.86),AE.gain(.087),out);
    const swell=AE.osc('sine',.37);
    chain(swell,AE.gain(.108),flow.gain);
    noise.start();swell.start();stops.push(noise,swell);
    return {};
  },
  dockWater(out, stops) {
    const noise=AE.noise(), soft=AE.gain(.24), pulse=AE.osc('sine',.22);
    chain(noise,AE.filt('bandpass',410,.55),soft,out);
    chain(pulse,AE.gain(.18),soft.gain);
    chain(noise,AE.filt('bandpass',1920,1.03),AE.gain(.06),out);
    noise.start();pulse.start();stops.push(noise,pulse);
    return {};
  },
  rain(out, stops) {
    let n = AE.noise(), hp = AE.filt('highpass', 700), lp = AE.filt('lowpass', 5200), g = AE.gain(0.5);
    chain(n, hp, lp, g, out); n.start(); stops.push(n);
    n = AE.noise(); const lp2 = AE.filt('lowpass', 220), g2 = AE.gain(0.35);
    chain(n, lp2, g2, out); n.start(); stops.push(n);
    return {};
  },
  fire(out, stops) {
    const n = AE.noise(), lp = AE.filt('lowpass', 380), g = AE.gain(0.5);
    chain(n, lp, g, out); n.start(); stops.push(n);
    const lfo = AE.osc('sine', 0.31), lg = AE.gain(0.18);
    lfo.connect(lg); lg.connect(g.gain); lfo.start(); stops.push(lfo);
    return {};
  },
  grillSizzle(out, stops) {
    const fat = AE.noise(), pan = AE.filt('bandpass', 1780, .68), base = AE.gain(.27);
    const steam = AE.noise(), hiss = AE.filt('bandpass', 3650, 1.1), bubbles = AE.gain(.095);
    chain(fat, pan, base, out);
    chain(steam, hiss, bubbles, out);
    fat.start(0, .19); steam.start(0, .97);
    const pulse = AE.osc('sine', 2.65), amount = AE.gain(.061);
    chain(pulse, amount, bubbles.gain);
    pulse.start();
    stops.push(fat, steam, pulse);
    return {};
  },
  wind(out, stops) {
    const n = AE.noise(), bp = AE.filt('bandpass', 520, 0.9), g = AE.gain(0.5);
    chain(n, bp, g, out); n.start(); stops.push(n);
    let l = AE.osc('sine', 0.07), lg = AE.gain(260);
    l.connect(lg); lg.connect(bp.frequency); l.start(); stops.push(l);
    l = AE.osc('sine', 0.11); lg = AE.gain(0.22);
    l.connect(lg); lg.connect(g.gain); l.start(); stops.push(l);
    const n3 = AE.noise(), hp = AE.filt('highpass', 3000), g3 = AE.gain(0.05);
    chain(n3, hp, g3, out); n3.start(); stops.push(n3);
    l = AE.osc('sine', 0.23); lg = AE.gain(0.05);
    l.connect(lg); lg.connect(g3.gain); l.start(); stops.push(l);
    return {};
  },
  stream(out, stops) {
    let n = AE.noise(), bp = AE.filt('bandpass', 1700, 0.5), g = AE.gain(0.3);
    chain(n, bp, g, out); n.start(); stops.push(n);
    n = AE.noise(); const lp = AE.filt('lowpass', 420), g2 = AE.gain(0.2);
    chain(n, lp, g2, out); n.start(); stops.push(n);
    return {};
  },
  shopMurmur(out, stops, def) {
    const context = AE.ctx, key = def.murmur;
    let playing, disposed = false;
    stops.push({ stop() { disposed = true; playing?.stop(); } });
    loadRecordingBuffer(context, 'murmur:' + key, shopMurmurs[key]).then(buffer => {
      if (disposed) return;
      playing = context.createBufferSource();
      playing.buffer = buffer;
      playing.loop = true;
      playing.connect(out);
      playing.onended = () => playing.disconnect();
      playing.start(0, rand(buffer.duration));
    }).catch(error => { console.error('Could not decode shop ambience', error); });
    return {};
  },
  cabinRadio(out, stops, def) {
    const station = AE.gain(0);
    chain(station, AE.filt('highpass', 400), AE.filt('lowpass', 1850), out);
    const group = recordingGroup(def);
    const recorded = group ? createRecordingBed(station, stops, group) : null;
    if (!recorded) BEDS.shopMurmur(station, stops, def);
    const noise = AE.noise(), filter = AE.filt('bandpass', 1750, 1.1), tuning = AE.gain(.08);
    chain(noise, filter, tuning, out);
    noise.start();
    stops.push(noise);
    return {
      select: recorded?.select,
      tune(duration) {
        const t = AE.ctx.currentTime;
        station.gain.cancelScheduledValues(t);
        station.gain.setValueAtTime(0, t);
        station.gain.setValueAtTime(0, t + duration * .56);
        station.gain.linearRampToValueAtTime(.82, t + duration);
        tuning.gain.cancelScheduledValues(t);
        tuning.gain.setValueAtTime(.10, t);
        tuning.gain.linearRampToValueAtTime(.38, t + duration * .17);
        tuning.gain.setValueAtTime(.26, t + duration * .50);
        tuning.gain.linearRampToValueAtTime(.08, t + duration * .92);
        filter.frequency.cancelScheduledValues(t);
        filter.frequency.setValueAtTime(790, t);
        filter.frequency.exponentialRampToValueAtTime(1750, t + duration * .79);
      },
    };
  },
  cabinRadiator(out, stops) {
    const water = AE.noise(), level = AE.gain(.28);
    chain(water, AE.filt('bandpass', 340, .62), level, out);
    const tremor = AE.osc('sine', .67);
    chain(tremor, AE.gain(.085), level.gain);
    water.start();
    tremor.start();
    stops.push(water, tremor);
    return {};
  },
  train(out, stops) {
    const C = AE.ctx;
    const pan = C.createStereoPanner(); pan.connect(out);
    const n = AE.noise(), lp = AE.filt('lowpass', 170), g = AE.gain(0);
    chain(n, lp, g, pan); n.start(); stops.push(n);
    const hum = AE.osc('sawtooth', 55), hlp = AE.filt('lowpass', 200), hg = AE.gain(0);
    chain(hum, hlp, hg, pan); hum.start(); stops.push(hum);
    return {
      trigger(dur) {
        const t = C.currentTime;
        [g.gain, hg.gain, pan.pan].forEach(p => p.cancelScheduledValues(t));
        g.gain.setValueAtTime(Math.max(g.gain.value, 0.0001), t);
        g.gain.linearRampToValueAtTime(0.9, t + dur * 0.3);
        g.gain.setValueAtTime(0.9, t + dur * 0.6);
        g.gain.linearRampToValueAtTime(0.0001, t + dur);
        hg.gain.setValueAtTime(Math.max(hg.gain.value, 0.0001), t);
        hg.gain.linearRampToValueAtTime(0.25, t + dur * 0.3);
        hg.gain.setValueAtTime(0.25, t + dur * 0.6);
        hg.gain.linearRampToValueAtTime(0.0001, t + dur);
        pan.pan.setValueAtTime(-0.8, t);
        pan.pan.linearRampToValueAtTime(0.8, t + dur);
        for (let k = 0; k < Math.floor(dur * 0.6 / 0.8); k++) {
          const ct = t + dur * 0.3 + k * 0.8 + 0.4;
          burst(pan, ct, 0.07, 0.5, 300, 1, 'lowpass');
        }
      },
    };
  },
  /* ---------- 第二批场景的占位声音：只求有动静，之后会换成真实录音 ---------- */
  waves(out, stops) {
    const n = AE.noise(), lp = AE.filt('lowpass', 620), g = AE.gain(0.4);
    chain(n, lp, g, out); n.start(); stops.push(n);
    const lfo = AE.osc('sine', 0.11), lg = AE.gain(0.28);
    lfo.connect(lg); lg.connect(g.gain); lfo.start(); stops.push(lfo);
    return {};
  },
  motor(out, stops) {
    const o = AE.osc('sawtooth', 46), lp = AE.filt('lowpass', 190), g = AE.gain(0.22);
    chain(o, lp, g, out); o.start(); stops.push(o);
    const n = AE.noise(), lp2 = AE.filt('lowpass', 260), g2 = AE.gain(0.12);
    chain(n, lp2, g2, out); n.start(); stops.push(n);
    return {};
  },
  snow(out, stops) {
    const n = AE.noise(), lp = AE.filt('lowpass', 900), g = AE.gain(0.22);
    chain(n, lp, g, out); n.start(); stops.push(n);
    return {};
  },
  /* 第三批场景的占位声音 */
  hum(out, stops) { const o = AE.osc('sine', 100), o2 = AE.osc('sine', 200), g = AE.gain(0.14); o.connect(g); o2.connect(g); g.connect(out); o.start(); o2.start(); stops.push(o, o2); return {}; },
  fan(out, stops) {
    const n = AE.noise(), bp = AE.filt('bandpass', 480, 0.7), g = AE.gain(0.4);
    chain(n, bp, g, out); n.start(); stops.push(n);
    const o = AE.osc('sawtooth', 72), lp = AE.filt('lowpass', 220), og = AE.gain(0.1);
    chain(o, lp, og, out); o.start(); stops.push(o);
    const lfo = AE.osc('sine', 11), lg = AE.gain(0.1); lfo.connect(lg); lg.connect(g.gain); lfo.start(); stops.push(lfo);
    return {};
  },
  rail(out, stops) {
    const n = AE.noise(), lp = AE.filt('lowpass', 240), g = AE.gain(0.4);
    chain(n, lp, g, out); n.start(); stops.push(n);
    return {};
  },
  cicada(out, stops) {
    const o = AE.osc('sawtooth', 4300), bp = AE.filt('bandpass', 4300, 6), g = AE.gain(0.08);
    chain(o, bp, g, out); o.start(); stops.push(o);
    const lfo = AE.osc('sine', 62), lg = AE.gain(0.06); lfo.connect(lg); lg.connect(g.gain); lfo.start(); stops.push(lfo);
    const l2 = AE.osc('sine', 0.4), g2 = AE.gain(0.05); l2.connect(g2); g2.connect(g.gain); l2.start(); stops.push(l2);
    return {};
  },
  wheel(out, stops) {
    const n = AE.noise(), bp = AE.filt('bandpass', 900, 0.6), g = AE.gain(0.28);
    chain(n, bp, g, out); n.start(); stops.push(n);
    const lfo = AE.osc('sine', 1.15), lg = AE.gain(0.14); lfo.connect(lg); lg.connect(g.gain); lfo.start(); stops.push(lfo);
    return {};
  },
  shimmer(out, stops) { const n = AE.noise(), hp = AE.filt('highpass', 6000), g = AE.gain(0.05); chain(n, hp, g, out); n.start(); stops.push(n); return {}; },
  /* 第四批场景的占位声音 */
  air(out, stops) {
    const o = AE.osc('sine', 52), g0 = AE.gain(0.2); o.connect(g0); g0.connect(out); o.start(); stops.push(o);
    const n = AE.noise(), lp = AE.filt('lowpass', 420), g = AE.gain(0.3); chain(n, lp, g, out); n.start(); stops.push(n);
    const lfo = AE.osc('sine', 0.09), lg = AE.gain(0.1); lfo.connect(lg); lg.connect(g.gain); lfo.start(); stops.push(lfo);
    return {};
  },
  static(out, stops) { const n = AE.noise(), bp = AE.filt('bandpass', 1900, 0.8), g = AE.gain(0.1); chain(n, bp, g, out); n.start(); stops.push(n); return {}; },
  washer(out, stops) {
    const n = AE.noise(), lp = AE.filt('lowpass', 300), g = AE.gain(0.4); chain(n, lp, g, out); n.start(); stops.push(n);
    const o = AE.osc('sine', 58), og = AE.gain(0.25); o.connect(og); og.connect(out); o.start(); stops.push(o);
    const lfo = AE.osc('sine', 0.8), lg = AE.gain(0.18); lfo.connect(lg); lg.connect(g.gain); lfo.start(); stops.push(lfo);
    const l2 = AE.osc('sine', 0.8), g2 = AE.gain(0.1); l2.connect(g2); g2.connect(og.gain); l2.start(); stops.push(l2);
    return {};
  },
  spin(out, stops) {
    const o = AE.osc('sawtooth', 120), lp = AE.filt('lowpass', 900), g = AE.gain(0.2); chain(o, lp, g, out); o.start(); stops.push(o);
    const n = AE.noise(), bp = AE.filt('bandpass', 700, 0.8), g2 = AE.gain(0.2); chain(n, bp, g2, out); n.start(); stops.push(n);
    return {};
  },
  dryer(out, stops) {
    const o = AE.osc('sine', 96), g0 = AE.gain(0.22); o.connect(g0); g0.connect(out); o.start(); stops.push(o);
    const n = AE.noise(), lp = AE.filt('lowpass', 1600), g = AE.gain(0.25); chain(n, lp, g, out); n.start(); stops.push(n);
    const lfo = AE.osc('sine', 2.3), lg = AE.gain(0.08); lfo.connect(lg); lg.connect(g.gain); lfo.start(); stops.push(lfo);
    return {};
  },
};

/* ---------- 一次性音效的积木 ---------- */
function env(t, a, peak, d) {
  const g = AE.gain(0);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  return g;
}
function burst(out, t, d, peak, f, q = 1, type = 'bandpass') {
  const n = AE.ctx.createBufferSource(); n.buffer = AE.noiseBuf;
  const flt = AE.filt(type, f, q), g = env(t, 0.003, peak, d);
  chain(n, flt, g, out); n.start(t, rand(1.5)); n.stop(t + d + 0.05);
  return flt;
}
function blip(out, t, f0, f1, d, peak, type = 'sine') {
  const o = AE.osc(type, f0), g = env(t, 0.005, peak, d);
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + d);
  chain(o, g, out); o.start(t); o.stop(t + d + 0.05);
}
function tone(out, t, f, d, peak, partials, reverb) {
  partials.forEach((p, i) => {
    const o = AE.osc('sine', f * p), g = env(t, 0.004, peak / (i + 1.6), d / (1 + i * 0.5));
    o.connect(g); g.connect(out);
    if (reverb) { const s = AE.gain(reverb); g.connect(s); s.connect(AE.verb); }
    o.start(t); o.stop(t + d + 0.1);
  });
}

function shoreRustle(out, t, attack, tail, peak, frequency, q) {
  const noise = AE.noise(), filter = AE.filt('bandpass', frequency, q);
  chain(noise, filter, env(t, attack, peak, tail), out);
  noise.start(t, rand(1.5));
  noise.stop(t + attack + tail + .04);
}

/* ---------- 一次性音效 ---------- */
const ACCENTS = {
  aurTrailBell(out,t) {
    tone(out,t,743,1.18,.10,[1,2.08,2.76],.43);
    tone(out,t+.19,987,.93,.049,[1,2.35],.35);
  },
  iceGroan(out,t) {
    tone(out,t,51,1.75,.16,[1,1.41,2.06],.31);
    blip(out,t+.12,91,58,.79,.052,'sine');burst(out,t+.24,.66,.058,243,.9);
  },
  snowDust(out,t) {
    for(let i=0;i<4;i++)burst(out,t+i*.074,.13,.075-i*.009,680+i*156,1.2);
  },
  clockBeat(out,t) {
    burst(out,t,.033,.13,1060,1.05);burst(out,t+.5,.045,.10,770,.81);
  },
  clockTeeth(out,t) {
    for(let i=0;i<5;i++)burst(out,t+i*.083,.039,.056,436+i*81,1.3);
    tone(out,t+.17,167,.28,.035,[1,2.17],.16);
  },
  hallEcho(out,t) {
    for(const [delay,peak] of [[0,.17],[.095,.071],[.23,.035],[.38,.016]]){
      burst(out,t+delay,.10,peak,490,1.24);
    }
  },
  hallOrganChord(out,t) {
    for(const [i,note] of [130.81,196,329.63].entries()){
      const start=t+i*.034;
      for(const [harmonic,level] of [[1,.095],[2,.020],[3,.008]]){
        const pipe=AE.osc('sine',note*harmonic),volume=env(start,.13,level,1.56);
        chain(pipe,volume,out);
        const room=AE.gain(.34);
        chain(volume,room,AE.verb);
        pipe.start(start);pipe.stop(start+1.75);
      }
    }
  },
  kiteCloth(out,t) {shoreRustle(out,t,.08,.54,.16,835,.72);burst(out,t+.19,.22,.07,540,.83);},
  kiteLine(out,t) {tone(out,t,295,.41,.07,[1,2.11],.12);burst(out,t+.03,.07,.047,1180,1.2);},
  deepSonar(out,t) {tone(out,t,520,.52,.078,[1,2.04],.24);tone(out,t+.19,365,.65,.032,[1],.22);},
  deepDronePass(out,t) {
    burst(out,t,1.65,.17,175,.72,'lowpass');
    tone(out,t+.12,83,1.24,.072,[1,1.97],.22);
    burst(out,t+.68,.64,.052,420,.82);
  },
  deepSampleTap(out,t) {
    tone(out,t,1220,.21,.13,[1,2.27],.13);
    tone(out,t+.055,1780,.12,.055,[1],.08);
  },
  deepCableClick(out,t) {
    burst(out,t,.05,.13,610,1.42);
    tone(out,t+.025,201,.13,.066,[1,2.01],0);
    burst(out,t+.14,.11,.074,1050,.83);
  },
  pressType(out,t) {for(let i=0;i<4;i++)burst(out,t+i*.095,.042,.07-i*.009,1150+i*144,1.3);},
  printStamp(out,t) {
    burst(out,t,.083,.135,480,1.2);
    tone(out,t+.01,122,.11,.07,[1,1.86],.12);
    burst(out,t+.19,.09,.06,1400,.9);
  },
  printPaperToy(out,t) {
    shoreRustle(out,t,.018,.15,.115,1480,1.12);
  },
  printTypeToy(out,t) {
    tone(out,t,196,.089,.12,[1,2.33],.04);
    burst(out,t+.062,.046,.088,900,1.2);
  },
  caveDrip(out,t) {blip(out,t,780,337,.13,.093);tone(out,t+.08,344,.68,.041,[1,1.72],.42);},
  caveStoneTap(out,t) {tone(out,t,272,.91,.128,[1,1.52,2.34],.42);burst(out,t,.045,.06,774,.83);},
  filmFlutter(out,t) {shoreRustle(out,t,.035,.20,.067,1840,1.04);burst(out,t+.15,.072,.046,1010,1);},
  metFlag(out,t) {shoreRustle(out,t,.065,.35,.12,1470,.59);burst(out,t+.19,.12,.053,930,.7);},
  millCog(out,t) {tone(out,t,123,.19,.085,[1,2.17]);burst(out,t+.043,.14,.066,530,.56);},
  glassChainDrop(out,t) {
    blip(out,t,686,370,.11,.089);
    burst(out,t+.015,.115,.064,1650,.81);
    blip(out,t+.11,440,277,.07,.031);
  },
  duneCopperChime(out,t) {
    tone(out,t,760,.56,.10,[1,1.48,2.94],.2);
    tone(out,t+.19,967,.39,.05,[1,1.9,2.63],.18);
  },
  springKettleBubble(out,t) {
    for(let i=0;i<3;i++)blip(out,t+i*.11,rand(240,380),rand(145,212),.089,.055-i*.009);
    burst(out,t+.24,.14,.043,1860,.74);
  },
  ferryBuoyBell(out,t) {
    tone(out,t,283,.49,.12,[1,2.47,3.88],.17);
    burst(out,t+.01,.08,.042,660,.74);
  },
  glassLeafDrip(out,t) {blip(out,t,1040,540,.10,.09);burst(out,t+.018,.090,.055,2700,.9);},
  greenhouseMist(out,t) {shoreRustle(out,t,.16,.82,.16,2680,.55);burst(out,t,.051,.052,760,.8);},
  canopyRustle(out,t) {shoreRustle(out,t,.083,.44,.15,940,.68);shoreRustle(out,t+.19,.15,.35,.10,1630,.82);},
  clayDrop(out,t) {blip(out,t,510,259,.15,.10);tone(out,t+.016,300,.31,.058,[1,1.65],.15);},
  springBubble(out,t) {for(let i=0;i<3;i++)blip(out,t+i*.21,rand(235,450),rand(160,215),.095,.065-i*.013);},
  bathBucket(out,t) {burst(out,t,.09,.119,460,.68,'lowpass');tone(out,t,179,.26,.06,[1,1.82]);burst(out,t+.15,.21,.096,1450,.56);},
  dockRope(out,t) {shoreRustle(out,t,.085,.52,.155,320,.92);blip(out,t+.12,182,137,.23,.055,'triangle');},
  ferryCall(out,t) {tone(out,t,127,.68,.15,[1,2,2.98],.37);tone(out,t+.08,190,.44,.064,[1],.38);},
  pondBoatKnock(out, t) {
    burst(out, t, .084, .16, 540, .8, 'lowpass');
    tone(out, t + .004, 198, .14, .065, [1, 2.31, 3.54]);
  },
  gardenDrip(out, t) {
    blip(out, t, 680, 410, .10, .12, 'sine');
    burst(out, t + .012, .12, .075, 1300, 1.4);
  },
  gardenTea(out, t) {
    shoreRustle(out, t, .18, .60, .045, 1850, .7);
    burst(out, t + .58, .25, .05, 1060, 1);
    tone(out, t + 1.13, 660, .19, .13, [1, 2.48, 3.35], .17);
  },
  gardenKoi(out, t) {
    burst(out, t, .13, .12, 935, .76);
    blip(out, t + .04, 375, 245, .085, .07, 'sine');
  },
  gardenPlaque(out, t) {
    burst(out, t, .038, .054, 1550, 1.1);
    tone(out, t + .008, 532, .079, .038, [1, 2.06]);
  },
  studyPour(out, t) {
    shoreRustle(out, t, .13, .87, .099, 1330, .78);
    shoreRustle(out, t + .16, .16, .58, .057, 2290, 1.05);
    for (const [delay, f] of [[.13, 580], [.33, 700], [.69, 530], [.93, 445]]) {
      blip(out, t + delay, f, f * .7, .083, .024);
    }
  },
  studyLoanSlide(out, t) {
    shoreRustle(out, t, .041, .23, .042, 2340, .71);
    burst(out, t + .13, .049, .039, 1280, 1.05);
  },
  studyLoanStamp(out, t) {
    burst(out, t, .079, .083, 605, .88);
    tone(out, t + .007, 220, .1, .03, [1, 2.26]);
  },
  studyCorridorStep(out, t, { wet, strength }) {
    burst(out, t, .138, .102 * strength, wet ? 437 : 380, .65, 'lowpass');
    if (wet) burst(out, t + .027, .078, .041 * strength, 780, .87);
  },
  bark(out, t) {
    const n = randi(1, 2);
    for (let i = 0; i < n; i++) {
      const tt = t + i * 0.28, f = rand(220, 270);
      const o = AE.osc('sawtooth', f), lp = AE.filt('lowpass', 1100), g = env(tt, 0.006, 0.55, 0.15);
      o.frequency.setValueAtTime(f, tt);
      o.frequency.exponentialRampToValueAtTime(100, tt + 0.13);
      chain(o, lp, g, out); o.start(tt); o.stop(tt + 0.2);
      burst(out, tt, 0.08, 0.35, 1500, 1.2);
    }
  },
  meow(out, t) {
    const o = AE.osc('sawtooth', 430), bp = AE.filt('bandpass', 900, 2.5), lp = AE.filt('lowpass', 3200), g = AE.gain(0);
    o.frequency.setValueAtTime(430, t);
    o.frequency.linearRampToValueAtTime(rand(700, 860), t + 0.14);
    o.frequency.linearRampToValueAtTime(380, t + 0.55);
    const vib = AE.osc('sine', 7), vg = AE.gain(12);
    vib.connect(vg); vg.connect(o.frequency);
    bp.frequency.setValueAtTime(900, t);
    bp.frequency.linearRampToValueAtTime(1700, t + 0.14);
    bp.frequency.linearRampToValueAtTime(800, t + 0.55);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.3, t + 0.07);
    g.gain.setValueAtTime(0.3, t + 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.62);
    chain(o, bp, lp, g, out);
    const s = AE.gain(0.3); g.connect(s); s.connect(AE.verb);
    o.start(t); o.stop(t + 0.7); vib.start(t); vib.stop(t + 0.7);
  },
  drip(out, t) { blip(out, t, rand(1800, 2600), 600, 0.09, 0.5); },
  chime(out, t) {
    pick([[1046, 1318, 1568], [1174, 1568, 1760], [988, 1318, 1480]]).forEach((f, i) =>
      tone(out, t + i * rand(0.12, 0.25), f, 1.8, 0.16, [1, 2.76, 5.4], 0.6));
  },
  owl(out, t) {
    const hoot = (tt, f) => {
      const o = AE.osc('sine', f), o2 = AE.osc('sine', f * 2), g = AE.gain(0), g2 = AE.gain(0.12);
      o.frequency.setValueAtTime(f, tt);
      o.frequency.linearRampToValueAtTime(f * 0.92, tt + 0.4);
      g.gain.setValueAtTime(0, tt);
      g.gain.linearRampToValueAtTime(0.4, tt + 0.04);
      g.gain.setValueAtTime(0.4, tt + 0.22);
      g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.42);
      o.connect(g); o2.connect(g2); g2.connect(g); g.connect(out);
      const s = AE.gain(0.5); g.connect(s); s.connect(AE.verb);
      o.start(tt); o.stop(tt + 0.5); o2.start(tt); o2.stop(tt + 0.5);
    };
    hoot(t, 360); hoot(t + 0.38, 310);
  },
  cricket(out, t) {
    const f = rand(4200, 4800), n = randi(4, 6);
    for (let i = 0; i < n; i++) blip(out, t + i * 0.062, f, f * 0.98, 0.03, 0.07);
  },
  crackle(out, t) { burst(out, t, rand(0.015, 0.05), rand(0.15, 0.45), rand(1500, 5000), 2); },
  bell(out, t) {
    tone(out, t, 1318, 1.0, 0.2, [1, 2.76, 5.4], 0.5);
    tone(out, t + 0.18, 1047, 1.2, 0.2, [1, 2.76, 5.4], 0.5);
  },
  note(out, t, o) {
    const scale = [523, 587, 659, 784, 880, 1046, 1174, 1318];
    const st = o.state;
    if (st.idx === undefined) st.idx = randi(2, 5);
    if (st.rest) { st.rest = false; return; }
    tone(out, t, scale[st.idx], 1.5, 0.15, [1, 4], 0.5);
    st.idx = clamp(st.idx + pick([-2, -1, -1, 1, 1, 2]), 0, scale.length - 1);
    if (Math.random() < 0.12) st.rest = true;
  },
  train(out, t, o) { o.item.src.beds.forEach(b => b.trigger && b.trigger(13)); },
  pick(out, t) { blip(out, t, 700, 1200, 0.08, 0.15, 'triangle'); },
  /* 第二批场景的占位音效：各自有一声就行，之后换真实录音 */
  gull(out, t) { for (let i = 0; i < 3; i++) blip(out, t + i * 0.2, 980, 640, 0.16, 0.2, 'sawtooth'); },
  foghorn(out, t) { tone(out, t, 98, 1.8, 0.5, [1, 2, 3], 0.8); },
  grillPop(out, t) {
    burst(out, t, rand(.026, .058), .29, rand(2050, 3250), 1.35);
    burst(out, t + rand(.042, .087), rand(.036, .085), .16, rand(1470, 2050), .8);
  },
  shorePebbles(out, t, strength) {
    shoreRustle(out, t, .08, .58, .31 * strength, 1150, .62);
    for (let i = 0, count = randi(6, 9); i < count; i++) {
      const n = t + .045 + i * .036 + rand(.02);
      burst(out, n, rand(.026, .064), (.33 - i * .025) * strength, rand(980, 2450), rand(1.6, 3.1));
    }
  },
  buoyBell(out, t, strength) {
    const dark = AE.filt('lowpass', 1140);
    dark.connect(out);
    const f = rand(325, 347);
    tone(dark, t, f, .76, .31 * strength, [1, 2.22, 3.43], 0);
    burst(dark, t, .043, .13 * strength, 1080, 1.7);
    if (Math.random() < .42) tone(dark, t + rand(.24, .32), f * .986, .44, .155 * strength, [1, 2.27], 0);
  },
  beachGrass(out, t, strength) {
    shoreRustle(out, t, .14, .78, .39 * strength, 2280, .83);
    shoreRustle(out, t + .22, .055, .43, .29 * strength, 3050, 1.15);
    for (let i = 0; i < 4; i++) {
      burst(out, t + .12 + i * rand(.10, .14), rand(.048, .097), .14 * strength, rand(2500, 3900), 1.9);
    }
  },
  canvasFlap(out, t, strength) {
    const flap = (at, k) => {
      burst(out, at, .12, .52 * k, 245, 1.15);
      shoreRustle(out, at + .017, .014, .13, .39 * k, 700, .72);
      burst(out, at + .036, .09, .13 * k, 1250, .84);
    };
    flap(t, strength);
    if (strength > .61) flap(t + rand(.18, .23), strength * .56);
  },
  kettle(out, t) { for (let i = 0; i < 6; i++) blip(out, t + i * 0.09, 2100, 2350, 0.08, 0.12); },
  tick(out, t) { blip(out, t, 1900, 1500, 0.02, 0.3); },
  creak(out, t) { blip(out, t, 320, 240, 0.22, 0.2, 'sawtooth'); },
  purr(out, t) { for (let i = 0; i < 5; i++) burst(out, t + i * 0.07, 0.05, 0.3, 180, 1, 'lowpass'); },
  croak(out, t) { blip(out, t, 150, 90, 0.14, 0.4, 'square'); blip(out, t + 0.2, 140, 85, 0.16, 0.35, 'square'); },
  bird(out, t) { for (let i = 0; i < 3; i++) blip(out, t + i * 0.11, 2800, 3400, 0.07, 0.12); },
  tok(out, t) { tone(out, t, 720, 0.3, 0.4, [1, 2.8], 0.5); burst(out, t, 0.03, 0.3, 2600, 2); },
  /* 第三批场景的占位音效 */
  drop(out, t) { burst(out, t, 0.06, 0.4, 900, 1.5); },
  page(out, t, { volume = 1 } = {}) {
    burst(out, t, 0.16, 0.4 * volume, 3200, 0.8);
    burst(out, t + 0.1, 0.12, 0.3 * volume, 2200, 0.8);
  },
  cabinRadiatorClick(out, t) {
    tone(out, t, 474, .23, .18, [1, 2.67, 4.1]);
    tone(out, t + .19, 322, .16, .10, [1, 2.34]);
  },
  cabinGuitar(out, t) {
    burst(out, t, .038, .044, 2100, 1.2);
    tone(out, t, 147, 1.05, .22, [1, 2, 3, 4.01, 5], .19);
    tone(out, t + .075, 220, .94, .17, [1, 2, 3, 4.01], .16);
  },
  cabinGrinder(out, t) {
    for (let i = 0; i < 7; i++) {
      const stroke = t + i * .19;
      burst(out, stroke, .15, .22 - i * .014, rand(480, 700), .72);
      burst(out, stroke + .09, .12, .12 - i * .009, rand(920, 1420), 1.1);
    }
    burst(out, t + 1.34, .18, .12, 530, .7);
    blip(out, t + 1.46, 134, 83, .08, .10, 'triangle');
  },
  scribble(out, t) { for (let i = 0; i < 6; i++) burst(out, t + i * 0.07, 0.05, 0.2, 3600, 1.4); },
  announce(out, t) { tone(out, t, 784, 0.5, 0.3, [1], 0.6); tone(out, t + 0.25, 988, 0.8, 0.3, [1], 0.6); for (let i = 0; i < 9; i++) blip(out, t + 1.1 + i * 0.14, rand(300, 520), rand(260, 480), 0.11, 0.14, 'square'); },
  vend(out, t) { burst(out, t, 0.05, 0.5, 700, 1, 'lowpass'); burst(out, t + 0.9, 0.09, 0.5, 420, 1, 'lowpass'); tone(out, t + 1.5, 1318, 0.5, 0.14, [1, 2.76], 0.5); },
  clack(out, t) { for (const dt of [0, 0.17]) { burst(out, t + dt, 0.06, 0.6, 320, 1, 'lowpass'); blip(out, t + dt, 240, 90, 0.09, 0.35, 'triangle'); } },
  thunder(out, t) {
    burst(out, t, 1.4, 0.5, 120, 0.7, 'lowpass');
    const n = AE.ctx.createBufferSource(); n.buffer = AE.noiseBuf; const lp = AE.filt('lowpass', 180), g = AE.gain(0);
    g.gain.setValueAtTime(0, t + 0.3); g.gain.linearRampToValueAtTime(0.4, t + 0.9); g.gain.exponentialRampToValueAtTime(0.0001, t + 3);
    chain(n, lp, g, out); const s = AE.gain(0.8); g.connect(s); s.connect(AE.verb); n.start(t + 0.3, rand(1.5)); n.stop(t + 3.1);
  },
  wheel(out, t) { burst(out, t, 0.22, 0.35, 1100, 0.7); blip(out, t + 0.05, 260, 200, 0.16, 0.1, 'sawtooth'); },
  /* 第四批场景的占位音效 */
  beep(out, t) { blip(out, t, 1320, 1320, 0.07, 0.2); blip(out, t + 0.12, 1760, 1760, 0.07, 0.2); },
  radio(out, t) { for (let i = 0; i < 5; i++) burst(out, t + i * 0.16, 0.1, 0.25, rand(900, 1700), 3); blip(out, t + 0.9, 900, 900, 0.12, 0.15); },
  thump(out, t) { burst(out, t, 0.14, 0.7, 160, 0.8, 'lowpass'); tone(out, t, 82, 0.6, 0.4, [1, 2.2], 0.6); },
  hiss(out, t) { const n = AE.ctx.createBufferSource(); n.buffer = AE.noiseBuf; const hp = AE.filt('highpass', 2200), g = AE.gain(0); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.3, t + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6); chain(n, hp, g, out); n.start(t, rand(1.5)); n.stop(t + 1.7); },
  servo(out, t) { blip(out, t, 210, 260, 0.5, 0.1, 'square'); blip(out, t + 0.7, 250, 200, 0.5, 0.1, 'square'); },
  pump(out, t) { burst(out, t, 0.3, 0.4, 420, 0.8); blip(out, t + 0.05, 90, 130, 0.3, 0.3, 'triangle'); },
  shipbell(out, t) { tone(out, t, 1568, 1.4, 0.22, [1, 2.4, 3.9], 0.6); },
  temple(out, t) { tone(out, t, 132, 5.5, 0.5, [1, 2.03, 2.98, 4.2], 1.2); tone(out, t + 0.02, 264, 3.5, 0.15, [1, 2.7], 1); },
  muyu(out, t) { tone(out, t, 420, 0.12, 0.4, [1, 2.6], 0.4); burst(out, t, 0.02, 0.3, 1800, 2); },
  chant(out, t) { for (let i = 0; i < 6; i++) tone(out, t + i * 0.42, 138 + (i % 3) * 12, 0.4, 0.14, [1, 2, 3], 0.9); },
  coin(out, t) { blip(out, t, 2200, 2200, 0.05, 0.3, 'square'); blip(out, t + 0.35, 2640, 2400, 0.12, 0.3); blip(out, t + 0.5, 1980, 1980, 0.1, 0.2); },
  squeak(out, t) { blip(out, t, 900, 1300, 0.12, 0.12, 'sawtooth'); blip(out, t + 0.2, 1100, 800, 0.12, 0.1, 'sawtooth'); },
  coo(out, t) { blip(out, t, 330, 300, 0.2, 0.16, 'triangle'); blip(out, t + 0.22, 310, 290, 0.22, 0.12, 'triangle'); },
  /* 轻互动小道具音效：抚摸宠物 / 抛小零食 / 吃零食 / 天空许愿 */
  petHappy(out, t) {
    for (let i = 0; i < 3; i++) burst(out, t + i * 0.065, 0.048, 0.22, 210, 1.1, 'lowpass');
    blip(out, t + 0.02, 520, 740, 0.09, 0.12, 'triangle');
    blip(out, t + 0.11, 680, 920, 0.11, 0.10, 'sine');
  },
  treatToss(out, t) {
    blip(out, t, 340, 620, 0.09, 0.11, 'sine');
    burst(out, t + 0.02, 0.06, 0.12, 1500, 1.2);
  },
  treatMunch(out, t) {
    burst(out, t, 0.032, 0.22, 1850, 1.8);
    burst(out, t + 0.09, 0.036, 0.19, 1550, 1.6);
    blip(out, t + 0.17, 587, 880, 0.10, 0.11, 'triangle');
  },
  wishStar(out, t, night = true) {
    const notes = night ? [659.25, 783.99, 987.77, 1318.51, 1567.98] : [587.33, 739.99, 880, 1174.66, 1479.98];
    notes.forEach((f, i) => {
      tone(out, t + i * 0.075, f, 1.35 - i * 0.12, 0.095 - i * 0.011, [1, 2.01], 0.95);
    });
    burst(out, t, 0.18, 0.06, 4200, 0.8, 'highpass');
  },
  ballBounce(out, t, k = 1) {
    const s = clamp(k, 0.25, 1);
    blip(out, t, 180 + s * 90, 95, 0.075, 0.18 * s, 'sine');
    burst(out, t, 0.028, 0.11 * s, 680, 1.1, 'lowpass');
  },
  bubbleBlow(out, t) {
    burst(out, t, 0.14, 0.08, 2400, 1.4, 'bandpass');
    blip(out, t + 0.03, 520, 960, 0.09, 0.07, 'sine');
    blip(out, t + 0.09, 680, 1220, 0.08, 0.06, 'sine');
  },
  bubblePop(out, t) {
    blip(out, t, 760, 1480, 0.032, 0.14, 'sine');
    burst(out, t, 0.022, 0.09, 2800, 2.1, 'bandpass');
  },
  whistleCall(out, t) {
    tone(out, t, 1046.5, 0.16, 0.13, [1, 2], 0.25);
    tone(out, t + 0.15, 1318.5, 0.28, 0.14, [1, 2], 0.35);
  },
  lanternLaunch(out, t) {
    burst(out, t, 0.36, 0.09, 520, 0.9, 'bandpass');
    tone(out, t + 0.05, 392, 0.75, 0.07, [1, 2], 0.65);
  },
  sparklerTouch(out, t) {
    const scale = [1046.5, 1174.66, 1318.51, 1567.98, 1760, 2093];
    const f = scale[Math.floor(Math.random() * scale.length)];
    tone(out, t, f, 0.34, 0.055, [1, 2.7], 0.5);
    burst(out, t, 0.04, 0.04, 4600, 1.5, 'highpass');
  },
  fireworkBoom(out, t) {
    blip(out, t, 320, 960, 0.24, 0.05, 'sine');
    burst(out, t + 0.26, 0.28, 0.22, 240, 0.8, 'lowpass');
    burst(out, t + 0.28, 0.55, 0.10, 2200, 0.7, 'bandpass');
    tone(out, t + 0.26, 118, 0.6, 0.14, [1, 1.5], 0.8);
  },
  bigFireworkBoom(out, t) {
    blip(out, t, 260, 1120, 0.34, 0.065, 'sine');
    burst(out, t + 0.36, 0.48, 0.36, 170, 0.75, 'lowpass');
    tone(out, t + 0.36, 86, 1.05, 0.24, [1, 1.48], 1.1);
    burst(out, t + 0.39, 0.95, 0.16, 1950, 0.65, 'bandpass');
    for (let i = 0; i < 6; i++) {
      burst(out, t + 0.72 + i * 0.085 + rand(0, 0.03), 0.035, 0.075, rand(2600, 4400), 1.8, 'bandpass');
    }
  },
  breezeSweep(out, t) {
    burst(out, t, 0.65, 0.13, 980, 0.85, 'bandpass');
    burst(out, t + 0.14, 0.55, 0.09, 1750, 1.1, 'bandpass');
  },
  chimePlay(out, t, idx = 0) {
    const pentatonic = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98];
    const f = pentatonic[clamp(Math.round(idx), 0, pentatonic.length - 1)];
    tone(out, t, f, 1.45, 0.15, [1, 2, 3.01], 0.75);
    blip(out, t, f * 2, f, 0.035, 0.05, 'triangle');
  },
};
