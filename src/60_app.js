'use strict';
/* ---------- 应用主体：状态、输入、主循环、界面 ---------- */
const state = { sceneId: 'farm', volume: 0.8, muted: false, roam: true, active: 0, px: 0, py: 0, ear: { x: 160, y: 140 }, mode: 'pet', clock: 15, season: 0, clockMode: 'fixed', spatial: 'binaural', tone: 'natural', toy: null, decor: null, dn: null, pageKey: '' };
try {
  const savedSpatial = localStorage.getItem('wn-spatial');
  if (['mono', 'stereo', 'binaural'].includes(savedSpatial)) state.spatial = savedSpatial;
  const savedTone = localStorage.getItem('wn-tone');
  if (['natural', 'warm', 'sleep'].includes(savedTone)) state.tone = savedTone;
  const savedClockMode = localStorage.getItem('wn-clock-mode');
  if (['fixed', 'realtime', 'flow'].includes(savedClockMode)) state.clockMode = savedClockMode;
} catch (e) { /* 忽略 */ }
/* 宠物的显示开关按形象记，换场景后保持 */
const petOn = {};
const sceneSeasons = {};
const sceneClocks = {};
let sharedSceneClock;
/* 两种听觉模式共用声源音量，按「场景:声源」记住上次的非零值。 */
const sourceVolumes = {};
const freeMode = () => state.mode === 'free';
const HINTS = {
  pet: '拖动滑条调节声源音量，最左为关闭。旁边的小格显示宠物与声源的远近，越近亮得越多。点击图钉可让该声音不随距离衰减。',
  free: '可单独开关每个声源，不受天气或其他声源影响。滑条拖到最左可关闭。',
};

const canvas = document.getElementById('view');
const ctx = canvas.getContext('2d', {willReadFrequently:true});
ctx.imageSmoothingEnabled = false;

let scene = null, items = [], itemById = {}, pets = [], fx = null, time = 0, weather = null, snowWeather = null;
let petNavigation;
let hover = null, dragPet = null, downPos = null, downTarget = null, moved = false, marker = null;
let pointerInStage = false;

/* ---------- 可行走区域 ---------- */
function walkable(x, y) {
  return petNavigation.contains(x, y);
}
/* 找到离 (x,y) 最近的可行走点 */
function settle(x, y) {
  const w = scene.walk;
  x = clamp(x, w.x0, w.x1); y = clamp(y, w.y0, w.y1);
  if (walkable(x, y)) return { x, y };
  for (let yy = y; yy <= w.y1; yy++) if (walkable(x, yy)) return { x, y: yy };
  for (let d = 1; d < 60; d++) {
    for (const xx of [x - d, x + d]) for (let yy = w.y0; yy <= w.y1; yy++) if (walkable(xx, yy)) return { x: xx, y: yy };
  }
  return { x: w.x0 + 4, y: w.y1 - 4 };
}
function randomWalkable() {
  const w = scene.walk;
  for (let i = 0; i < 30; i++) {
    const x = rand(w.x0, w.x1), y = rand(w.y0, w.y1);
    if (walkable(x, y)) return { x, y };
  }
  return { x: w.x0 + 4, y: w.y1 - 4 };
}

/* ---------- 声源 ---------- */
function sourceDist(def, x, y) {
  if (def.seg) {
    const [x1, y1, x2, y2] = def.seg, dx = x2 - x1, dy = y2 - y1;
    const t = clamp(((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy), 0, 1);
    return Math.hypot(x - (x1 + dx * t), y - (y1 + dy * t));
  }
  return Math.hypot(x - def.x, y - def.y);
}
/* 邻近度：0 听不见，1 尽可能贴近。reach 是宠物能站到的离声源最近的距离（如井口下方） */
function proxOf(def, x, y) {
  if (def.ambient) return 1;
  const d = sourceDist(def, x, y), lo = def.reach || 0;
  return clamp(1 - Math.max(0, d - lo) / Math.max(4, def.r - lo), 0, 1);
}
function computeReach(def) {
  let best = Infinity;
  for (let i = 0; i < 24; i++) {
    const a = i / 24 * TAU;
    for (let rad = 2; rad <= def.r * 2.2; rad += 2) {
      const x = def.x + Math.cos(a) * rad, y = def.y + Math.sin(a) * rad;
      if (walkable(x, y)) { best = Math.min(best, sourceDist(def, x, y)); break; }
    }
  }
  return isFinite(best) ? best : 0;
}
function hitRect(it) {
  const movingHit = scene.movingHits?.[it.def.id];
  if (movingHit) return movingHit(it.def);
  if (fx?.farm && it === itemById.cat) {
    const { x, y } = it.npcs[0];
    return { x: Math.round(x) - 7, y: Math.round(y) - 11, w: 15, h: 13 };
  }
  return it.def.hit || { x: it.def.x - 9, y: it.def.y - 14, w: 18, h: 16 };
}
function makeNpcs(def) {
  const n = def.npc;
  if (!n) return [];
  /* 小院鸡舍的历史遗留：kind 写的是 'chickens'；没写 kind 的多只默认是鸡 */
  const spr = n.spr || (n.kind === 'chickens' || (!n.kind && n.n) ? 'chicken' : n.kind);
  if (n.at) {
    /* 站在指定位置上的几只（枝头的小鸟、荷叶上的青蛙）：perch = 不画脚下的影子 */
    return n.at.map(([x, y, flip = false, look = spr]) => ({ spr: look, x, y, tx: null, timer: rand(0, 3), anim: rand(2), flip, state: 'sit', area: null, perch: true, pop: 0, phase: rand(3) }));
  }
  if (n.n) {
    return Array.from({ length: n.n }, (_, k) => ({ spr, x: n.area.x + (k + 0.5) / n.n * n.area.w, y: n.area.y + rand(n.area.h), tx: null, timer: rand(0, 3), anim: rand(2), flip: false, state: 'idle', area: n.area, pop: 0, phase: rand(3), perch: !!n.perch }));
  }
  return [{ spr, x: n.x, y: n.y, tx: null, timer: 0, anim: rand(2), flip: !!n.flip, state: 'sit', area: null,
    perch: !!n.perch, hang: !!n.hang, pop: 0, phase: rand(3) }];
}
function tickAccents(it) {
  const manual = freeMode();
  // 水井仍跟落水画面同步；风铃在手动模式下按自己的间隔响。
  if (fx.farm && (it === itemById.well || (!manual && it === itemById.chime))) return;
  const now = AE.ctx.currentTime;
  for (const a of it.src.acc) {
    if (now < a.next || (a.type === 'train' && it.trainT > 0)) continue;
    const p = it.on ? (manual ? Number(it.vol > 0) : accentPower(it)) : 0;
    a.next = a.steady ? Math.max(now, a.next) + a.every
      : now + Math.min(40, a.every * rand(0.6, 1.4) / Math.max(0.08, Math.pow(p, 0.8)));
    if (p > 0.05) {
      playSourceAccent(it, a.type, now + 0.02);
      accentFx(a.type, it);
    }
  }
}

function scheduleSourceAccents(it) {
  if (!it.on || !it.src) return;
  const start = AE.ctx.currentTime + .18;
  for (const a of it.src.acc) a.next = Math.min(a.next, start);
}
/* 一次性音效在画面上的对应动作：门铃响了门就开、虫叫了草丛就闪 */
function accentFx(type, it) {
  const d = it.def;
  wakeNearbyPets(it);
  if (type === 'train') it.trainT = scene.train.duration;
  else if (type === 'note' && d.spots) fx.notes.push({ x: pick(d.spots)[0] + rand(-5, 5), y: pick(d.spots)[1], t: 0 });
  else if (type === 'cricket') for (let k = 0; k < 3; k++) fx.chirps.push({ x: d.x + rand(-9, 9), y: d.y - rand(0, 7), t: -rand(0, 0.14) });
  else if (type === 'bell') it.doorT = 0.9;
  else if (type === 'drip' && d.splash) {
    if (fx.farm && it === itemById.well) fx.farm.wellAge = 0;
    else fx.splashes.push({ x: d.splash[0], y: d.splash[1], t: 0 });
  }
  else if (type === 'foghorn') it.flashT = 1.2;
  else if (type === 'tok' && scene !== GARDEN) fx.ripples.push({ x: d.x + 13, y: d.y + 5, r: 1, max: 6, a: 0.7 });
  else if (type === 'page') it.pageT = 0.7;
  else if (type === 'announce') it.annT = 5;
  else if (type === 'vend') it.vendT = 2.2;
  else if (type === 'thunder') it.flashT = 0.9;
  /* 第四批场景：aT / bT 是两个通用的「刚才响了一下」计时器，场景自己决定拿来画什么 */
  else if (type === 'temple') it.annT = 3.2;
  else if (type === 'shipbell') it.annT = 1.6;
  else if (type === 'glassChainDrop' || type === 'springKettleBubble') it.aT = .65;
  else if (type === 'duneCopperChime' || type === 'ferryBuoyBell' || type === 'aurTrailBell') it.aT = 1.15;
  else if (type === 'thump') it.flashT = 0.6;
  else if (type === 'hiss') it.bT = 2.2;
  else if (type === 'greenhouseMist' && scene === GREENHOUSE) it.bT = glassMistDuration;
  else if (type === 'beep') it.aT = 0.5;
  else if (type === 'radio') it.aT = 1.4;
  else if (type === 'servo') it.bT = 2.2;
  else if (type === 'coin') it.vendT = 1.6;
}
function playSourceAccent(it, type, t) {
  const accent = it.src.acc.find(a => a.type === type);
  if (accent?.play) {
    accent.play(t, accent.recordingOffset);
    return;
  }
  if (it.def.recording?.oneShot === false) return; // 循环录音替代合成音，原事件仍可驱动画面。
  const recorded = it.src.beds[0]?.play;
  if (recorded) recorded(t, accent?.recordingOffset);
  else ACCENTS[type](it.src.gain, t, { item: it, state: it.src.state });
}
function triggerItem(it, loud) {
  it.excite = 1.4;
  if (it.def.knock) it.kph = Math.max(it.kph || 0, it.def.knock - 0.35);
  if (!it.src) return;
  const a = it.src.acc[0];
  if (a?.type === 'train' && it.trainT > 0) return;
  if (a) { playSourceAccent(it, a.type, AE.ctx.currentTime + 0.02); accentFx(a.type, it); }
  else if (it.def.fire && !it.def.recording) for (let i = 0; i < 6; i++) ACCENTS.crackle(it.src.gain, AE.ctx.currentTime + i * 0.06);
}
/* 一次性音效（叫声、门铃）的响度依据：手动模式看进度条，宠物模式看远近 */
function accentPower(it) {
  return freeMode() ? it.vol : (it.pinned ? 0.7 : it.prox);
}
/* 滑条设定声源音量，拖到最左关闭声源。 */
function setSourceVolume(it, v) {
  v = clamp(v, 0, 1);
  if (v < 0.04) v = 0; else if (v > 0.96) v = 1;
  it.vol = v;
  if (v > 0) { it.lastVol = v; sourceVolumes[state.sceneId + ':' + it.def.id] = v; }
  setItemOn(it, v > 0);
  syncItem(it);
}
/* 开关一个声源：声音按 def.fade 给的节奏淡入淡出，画面上的变化在 update 里跟着 vis 走 */
function setItemOn(it, on, linkedWeather = false) {
  if (on && it.vol <= 0) {
    /* 打开时如果进度条在最左，恢复到上次的音量（没调过就是满） */
    it.vol = it.lastVol || sourceVolumes[state.sceneId + ':' + it.def.id] || 1;
  }
  if (it.on === on) return;
  NativeLoops.invalidate();
  it.on = on;
  // Build the graph before scheduling the first click/footstep/accent.
  if (on && AE.ctx && !it.src) it.src = AE.createSource(it.def);
  const manual = freeMode();
  if (on && (manual || it.def.playOnEnable)) scheduleSourceAccents(it);
  if (!linkedWeather) {
    if(it===snowWeather){
      fx.weatherView.snowAllowed=on;
      if(!manual&&on&&weather?.on&&(scene.weatherProfile.cold||fx.season.winter>.15))setItemOn(weather,false);
    }else if(!manual&&it===weather&&snowWeather){
      setItemOn(snowWeather,!on&&fx.weatherView.snowAllowed,true);
    }
  }
  if (!on && scene?.petProps) for (const p of pets) {
    if (p.interaction?.item !== it && p.listening !== it) continue;
    p.listening = null;
    if (!petCanInteract(p) || p.target || (p.interaction && p.interaction.kind !== 'listen')) continue;
    makePetInteraction(p,'leave',.94);
    p.facing = it.def.x < p.x ? -1 : 1;
  }
  it.k = 1.6 / (it.def.fade || 0.35);
  syncItem(it);
  syncBulkSwitch(soundSwitch, items);
  syncAudioIdleState();
}

/* ---------- 宠物（宠物即听觉主体） ---------- */
function makePet(def) {
  const s = settle(def.x, def.y), on = petOn[def.spr] !== false;
  return { ...def, x: s.x, y: s.y, target: null, routeTarget: null, route: [], stuck: 0,
    timer: rand(1, 3), anim: 0, facing: 1, state: 'idle', react: 0, cool: {}, on, vis: on ? 1 : 0,
    seat: null, seatTarget: null, seatCooldown: 0 };
}

function petSeatAvailable(seat, pet) {
  return !scene.environment?.seatTaken?.(seat, fx) &&
    !pets.some(p => p !== pet && p.on && (p.seat === seat || p.seatTarget === seat));
}

function petSeatAt(x, y, pet) {
  let nearest = null, distance = Infinity;
  for (const seat of scene.seats || []) {
    const [left, top, right, bottom] = seat.hit, dx = Math.abs(x - seat.x);
    if (x < left || x > right || y < top || y > bottom || dx >= distance || !petSeatAvailable(seat, pet)) continue;
    nearest = seat;
    distance = dx;
  }
  return nearest;
}

function sitPet(p, seat, fromDrag) {
  p.seat = seat;
  p.seatTarget = p.target = p.routeTarget = null;
  p.route = [];
  p.stuck = p.react = 0;
  p.x = seat.x;
  p.y = fromDrag ? seat.y : seat.approach.y;
  p.facing = seat.facing;
  p.seatHop = fromDrag ? 0 : .28;
  p.seatTime = fromDrag ? Infinity : rand(8, 15);
  p.state = 'sit';
  if(scene.petProps)p.moodAt=time;
}

function standPet(p) {
  p.seatTarget = null;
  if (!p.seat) return;
  p.x = p.seat.approach.x;
  p.y = p.seat.approach.y;
  p.seat = null;
  p.seatCooldown = rand(20, 36);
  p.state = 'idle';
}

function updatePet(p, i, dt) {
  if (p.shoreSnack && updateShoreSnackPose(p, dt)) return;
  if (p.cabinCoffee && updateCabinCoffeePose(p, dt)) return;
  if (p.gardenTea && updateGardenTeaPose(p, fx.environment, dt)) return;
  /* 隐藏的宠物不游走、不互动，留在原地等再次出现 */
  if (!p.on) { releasePetDecor(p); p.state = 'idle'; p.target = null; p.react = 0; return; }
  if (dragPet === p) {
    if (!p.seat && (moved || !p.interaction?.holdForDrag)) p.state = 'drag';
    return;
  }
  if (p.decorRef?.phase === 'use') return;
  if (scene.environment?.posePet?.(p, fx, dt)) return;
  p.seatCooldown = Math.max(0, p.seatCooldown - dt);
  if (p.seat) {
    p.state = 'sit';
    if (p.seatHop > 0) {
      p.seatHop = Math.max(0, p.seatHop - dt);
      const progress = 1 - p.seatHop / .28;
      p.y = lerp(p.seat.approach.y, p.seat.y, smooth01(progress)) - Math.sin(progress * Math.PI) * 2;
    } else if (state.roam && (p.seatTime -= dt) <= 0) {
      standPet(p);
      p.timer = rand(1, 2);
    }
    if (p.seat && p.interaction?.seated) advancePetInteraction(p,dt);
    return;
  }
  if (advancePetInteraction(p,dt)) return;
  if (p.react > 0) { p.react -= dt; p.state = 'react'; p.anim += dt; return; }
  if (p.target) {
    if (p.routeTarget !== p.target) {
      p.route = petNavigation.route({ x: p.x, y: p.y }, p.target);
      p.routeTarget = p.target;
    }
    p.stuck = p.route.length ? 0 : 1;
    const startX = p.x, startY = p.y;
    let remaining = (petStyles[p.spr].speed ?? 26) * dt;
    while (p.route.length && remaining > 0) {
      const next = p.route[0], dx = next.x - p.x, dy = next.y - p.y, distance = Math.hypot(dx, dy);
      if (Math.abs(dx) > .01) p.facing = dx < 0 ? -1 : 1;
      if (distance <= remaining) {
        p.x = next.x; p.y = next.y;
        p.route.shift();
        remaining -= distance;
      } else {
        p.x += dx / distance * remaining; p.y += dy / distance * remaining;
        remaining = 0;
      }
    }
    p.state = p.route.length ? 'walk' : 'idle';
    p.anim += dt;
    soundSceneFootstep(p,dt,Math.hypot(p.x-startX,p.y-startY));
    scene.environment?.petWalked?.(p, fx, dt, startX, startY);
    if (!p.route.length) {
      const seat = p.seatTarget;
      p.seatTarget = null;
      p.target = null;
      p.routeTarget = null;
      p.timer = p.stuck ? .8 : rand(1.5, 4);
      if (!p.stuck && seat && petSeatAvailable(seat, p)) sitPet(p, seat, false);
      else if (!p.stuck) tryPetPropOnArrival(p);
    }
    return;
  }
  p.state = 'idle'; p.anim += dt * 0.6; p.timer -= dt;
  if (state.roam && p.timer <= 0) {
    if (tryPetPropOnArrival(p)) return;
    if (tryPetMeet(p)) return;
    if (p.spr === 'petCapybara' && scene.id === 'pond' && p.y >= 163 && Math.random() < .38) {
      const neighbor = capybaraNeighbor(p);
      const next = neighbor && { x: p.x + (neighbor.x > p.x ? -11 : 11), y: p.y };
      if (next && petNavigation.route(p, next).length) { p.target = next; return; }
    }
    if (scene.seats && p.seatCooldown === 0 && Math.random() < .16) {
      const free = scene.seats.filter(seat => petSeatAvailable(seat, p));
      if (free.length) {
        const occupied = scene.petProps && pets.find(q=>q!==p && q.seat && Math.hypot(q.x-p.x,q.y-p.y)<24);
        const adjacent = occupied && free.filter(s=>Math.abs(s.x-occupied.seat.x)<21 && s.approach.y===occupied.seat.approach.y);
        const sheltered = scene===TOWN && fx.rainI>.55 && free.filter(s=>s.caster==='bench');
        const windowSeat = scene===STUDY && itemById.lamp.on && free.filter(s=>s.x>W/2);
        p.seatTarget = pick(adjacent?.length ? adjacent : sheltered?.length ? sheltered : windowSeat?.length ? windowSeat : free);
        p.target = p.seatTarget.approach;
        return;
      }
      const neighbor = scene.petProps && pets.find(q=>q!==p && q.on && q.seat && Number.isFinite(q.seatTime) &&
        Math.hypot(q.x-p.x,q.y-p.y)<19);
      if (neighbor && Math.random()<.22) {
        const seat=neighbor.seat;
        cancelPetInteraction(neighbor);
        standPet(neighbor);
        p.seatTarget=seat;
        p.target=seat.approach;
        return;
      }
    }
    const on = items.filter(it => it.on && !it.def.ambient);
    let t = null;
    if (on.length && Math.random() < 0.65) {
      /* 在声源周围近距离找几个能站住的点，站得住才会触发互动 */
      const s = pick(on), lo = (s.def.reach || 0) + 2, hi = lo + s.def.r * 0.2;
      for (let k = 0; k < 24 && !t; k++) {
        const a = rand(TAU), d = rand(lo, hi), cx = s.def.x + Math.cos(a) * d, cy = s.def.y + Math.sin(a) * d;
        if (walkable(cx, cy) && proxOf(s.def, cx, cy) > 0.78) t = { x: cx, y: cy };
      }
      if (!t) t = settle(s.def.x, s.def.y + lo + 3);
    } else t = scene.environment?.roamPoint?.(p) ?? randomWalkable();
    p.target = t;
  }
}
function setActive(i) {
  state.active = i;
  pets.forEach((p, k) => p.ui.classList.toggle('on', k === i));
}
/* 当前负责听的宠物；全部隐藏时为空 */
function activePet() {
  const p = pets[state.active];
  return p && p.on ? p : null;
}
/* 开关一只宠物：打开时原地弹出，关闭时缩回去。全部隐藏后改由鼠标充当耳朵 */
function setPetOn(p, on) {
  if (p.on === on) return;
  p.on = on; petOn[p.spr] = on;
  interruptPetInteractions(p);
  if (dragPet === p) dragPet = null;
  standPet(p);
  p.target = null; p.react = 0; p.state = 'idle'; p.stuck = 0; p.timer = rand(0.6, 1.6);
  fx.ripples.push({ x: p.x, y: p.y - 5, r: 1, max: 10, a: 0.7 });
  if (!on) { state.px = p.x; state.py = p.y; }
  if (!activePet()) setActive(pets.findIndex(q => q.on));
  syncPet(p);
  syncBulkSwitch(petSwitch, pets);
}

/* ---------- 场景加载 ---------- */
function loadScene(id) {
  if(desktopWallpaperActive)NativeWall.stop();
  finishSceneMoment();
  const previous=scene, next=SCENES.find(s=>s.id===id);
  if (previous !== next) resetFestivalEffects();
  if (previous && previous !== next) {
    const st = document.getElementById('stage');
    if (st) {
      st.classList.remove('scene-switching');
      void st.offsetWidth;
      st.classList.add('scene-switching');
    }
  }
  if(previous?.defaultClock!==undefined)sceneClocks[previous.id]=state.clock;
  else if(next.defaultClock!==undefined)sharedSceneClock=state.clock;
  if (scene) sceneSeasons[scene.id] = Math.round(seasonTarget);
  NativeLoops.cancelScene();
  const isSwitch = Boolean(previous && previous !== next);
  items.forEach(it => it.src && (isSwitch ? AE.fadeOutAndDestroySource(it.src, 0.25) : AE.destroySource(it.src)));
  scene = next;
  state.season = seasonTarget = sceneSeasons[id] ?? scene.seasons.defaultPhase ?? 0;
  petNavigation = createPetNavigation(scene);
  state.sceneId = id;
  paintScene(scene);
  if (memoryTargetLow || window.Farm3D?.isEnabled()) trimScenePaintCache(1);
  scene.sources.forEach(d => { if (!d.ambient) d.reach = computeReach(d); });
  const sceneRecordings = sceneRecordingGroups[id];
  items = scene.sources.map(sourceDef => {
    const recording = sceneRecordings?.[sourceDef.id] ||
      (id === 'desert' && !recordingGroup(sourceDef) ? defaultRecordingGroup(sourceDef) : null);
    const def = recording ? { ...sourceDef, recording }
      : scene.movingSources?.includes(sourceDef.id) ? { ...sourceDef } : sourceDef;
    return {
      def,
      on: def.defaultOn !== false, pinned: false, prox: 0, level: 0, disp: 0, excite: 0, rippleT: 0, smokeT: 0, trainT: 0, doorT: 0, kph: 0, flashT: 0, pageT: 0, annT: 0, vendT: 0, aT: 0, bT: 0,
      /* vis 是画面上的状态（雨势、火势、灯亮不亮），k 是声音淡入淡出的速度 */
      vis: def.defaultOn === false ? 0 : 1, k: 8, ember: def.fire ? 1 : 0, vol: sourceVolumes[id + ':' + def.id] ?? 1,
      npcs: makeNpcs(def), src: null, ui: null,
    };
  });
  itemById = {};
  items.forEach(it => { itemById[it.def.id] = it; });
  weather = itemById.rain || null;
  snowWeather = itemById.snow || null;
  pets = scene.pets.map(makePet);
  fx = createEffects(scene);
  fx.weatherView.snowAllowed=!!snowWeather?.on;
  if(weather?.on&&snowWeather){snowWeather.on=false;snowWeather.vis=0;}
  if (AE.ctx) for (const it of items) if (it.on) it.src = AE.createSource(it.def);
  fx.season = farmSeasonAt(state.season);
  fx.snowCover = fx.season.winter;
  fx.season.snowCover = fx.snowCover;
  if (scene.seasons.tracks) fx.seasonSteps = {steps:new Map(),tracks:[],mud:0};
  if (fx.farm) {
    itemById.cat.def = { ...itemById.cat.def };
    fx.farm.cat.windowReach = itemById.cat.def.reach;
  }
  dragPet = null; downPos = downTarget = null; moved = false; hover = null; marker = null;
  clearToyEffects();
  loadSceneDecors(id);
  document.getElementById('wrap').style.backgroundColor = scene.pageBg;
  document.getElementById('sceneName').textContent = scene.name;
  document.getElementById('sceneIcon').setAttribute('href', '#i-' + id);
  document.querySelectorAll('#tabs button').forEach(b => {
    const selected = b.dataset.id === id;
    b.classList.toggle('on', selected);
    if (selected) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
  });
  state.sub = null; state.pageKey = '';
  document.getElementById('time').hidden = !scene.daynight && !scene.seasons;
  clockDial.hidden = !scene.daynight;
  if (typeof clockModeEl !== 'undefined' && clockModeEl) clockModeEl.hidden = !scene.daynight;
  seasonDial.hidden = !scene.seasons;
  if (typeof syncFestivalUi === 'function') syncFestivalUi();
  if (state.clockMode === 'realtime' && scene.daynight) setClock(realClockHour());
  else if(scene.defaultClock!==undefined)setClock(sceneClocks[id]??scene.defaultClock);
  else if(previous?.defaultClock!==undefined&&sharedSceneClock!==undefined)setClock(sharedSceneClock);
  syncSeason();
  syncClock();
  buildMixer(); buildPets();
  refreshMomentOptions();
  mountOrbitControls(scene, fx);
  if (typeof syncView3dForScene === 'function') syncView3dForScene(id);
  try { localStorage.setItem('wn-last-scene', id); } catch (e) {}
  syncAudioIdleState();
  renderStaticFrameIfAudioOnly();
}
/* 副标题跟着场景状态变：雨停了就是放晴，篝火灭了就是余烬；有昼夜的场景再接上时段 */
function updateSub() {
  let sub = scene.sub || '';
  for (const key of Object.keys(scene.subs || {})) {
    const it = itemById[key];
    if (it) sub = scene.subs[key][it.on ? 0 : 1];
  }
  if(scene.weatherProfile?.rain&&fx.rainI>.24){
    const rain=scene.weatherProfile.muffled?'屋顶雨声':scene.indoor?'窗外有雨':'下雨';
    sub=[sub,rain].filter(Boolean).join(' · ');
  }
  if (fx.season?.snowfall > .60) sub = scene === FARM ? '飘雪' : [sub, scene.indoor ? '窗外飘雪' : '飘雪'].filter(Boolean).join(' · ');
  if (scene.daynight) sub += ' · ' + dayPart(state.clock);
  if (sub === state.sub) return;
  state.sub = sub;
  const subEl = document.getElementById('sceneSub');
  if (subEl) subEl.textContent = sub;
  document.title = scene.name + (sub ? ' · ' + sub : '') + ' · 像素白噪音';
}

/* ---------- 界面 ---------- */
const soundSwitch = document.getElementById('soundSwitch');
const petSwitch = document.getElementById('petSwitch');

function syncBulkSwitch(control, entries) {
  const [enable, disable] = control.children;
  enable.disabled = disable.disabled = entries.length === 0;
  enable.setAttribute('aria-pressed', entries.length > 0 && entries.every(entry => entry.on));
  disable.setAttribute('aria-pressed', entries.length > 0 && entries.every(entry => !entry.on));
}

function setAllSounds(on) {
  // 批量设置雨雪声源时，交给天气系统按实际降水决定音量。
  if (snowWeather) fx.weatherView.snowAllowed = on;
  for (const it of items) setItemOn(it, on, true);
}

function setAllPets(on) {
  for (const map of SCENES) {
    for (const pet of map.pets) petOn[pet.spr] = on;
  }
  for (const pet of pets) setPetOn(pet, on);
}

soundSwitch.children[0].addEventListener('click', () => setAllSounds(true));
soundSwitch.children[1].addEventListener('click', () => setAllSounds(false));
petSwitch.children[0].addEventListener('click', () => setAllPets(true));
petSwitch.children[1].addEventListener('click', () => setAllPets(false));

function syncItem(it) {
  const { row, toggle, pin, slider } = it.ui;
  row.classList.toggle('off', !it.on);
  toggle.title = it.on ? '点击关闭' : '点击开启';
  toggle.setAttribute('aria-pressed', it.on);
  pin.hidden = freeMode() || (it.def.ambient && it.def.id !== 'rain');
  pin.title = it.pinned ? '取消固定' : '固定音量';
  pin.setAttribute('aria-pressed', it.pinned);
  const volume = it.on ? Math.round(it.vol * 100) : 0;
  slider.setAttribute('aria-valuenow', volume);
  slider.setAttribute('aria-valuetext', volume + '%');
  slider.style.setProperty('--source-volume', volume + '%');
}
/* 切换听觉模式：pet = 宠物靠近哪里哪里响；free = 宠物只管活动，音量由拖进度条决定 */
function setMode(m) {
  const enteringManual = m === 'free' && !freeMode();
  state.mode = m;
  document.querySelectorAll('#mode button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === m));
  document.getElementById('mixer').classList.toggle('free', m === 'free');
  document.getElementById('hint').textContent = HINTS[m];
  for (const it of items) {
    if (enteringManual) scheduleSourceAccents(it);
    if (it.ui) syncItem(it);
  }
}
function buildMixer() {
  const box = document.getElementById('mixer');
  box.classList.toggle('free', freeMode());
  box.innerHTML = '';
  items.forEach(it => {
    const b = document.createElement('div');
    b.className = 'src';
    b.innerHTML = `<button class="source-toggle"><svg class="icon wave" aria-hidden="true" style="--source-color:${it.def.color}"><use href="#i-wave"/></svg><span class="nm">${it.def.name}</span></button><span class="meter" role="slider" tabindex="0" aria-label="${it.def.name}音量" aria-valuemin="0" aria-valuemax="100"><i aria-hidden="true"></i></span><span class="pan-meter" aria-hidden="true" title="左右声道声像"><i></i></span><span class="proximity" role="meter" aria-label="${it.def.name}靠近强度" aria-valuemin="0" aria-valuemax="4" aria-valuenow="0"><i></i><i></i><i></i><i></i></span><button class="pin" aria-label="固定${it.def.name}"><svg class="icon" aria-hidden="true"><use href="#i-pin"/></svg></button>`;
    const toggle = b.querySelector('.source-toggle'), pin = b.querySelector('.pin');
    const panMeter = b.querySelector('.pan-meter');
    const group = recordingGroup(it.def);
    if (group) toggle.after(...buildRecordingPicker(it, group));
    toggle.addEventListener('click', () => setItemOn(it, !it.on));
    pin.addEventListener('click', () => { it.pinned = !it.pinned; syncItem(it); });
    const proximity = b.querySelector('.proximity');
    proximity.hidden = !!it.def.ambient;
    proximity.title = '靠近强度 0/4';
    const m = b.querySelector('.meter');
    const fromPointer = e => {
      const r = m.getBoundingClientRect();
      if (r.width) setSourceVolume(it, (e.clientX - r.left) / r.width);
    };
    m.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      e.preventDefault();
      m.focus({ preventScroll: true });
      try { m.setPointerCapture(e.pointerId); } catch (err) { /* 个别环境不支持指针捕获，仍可拖动 */ }
      fromPointer(e);
    });
    m.addEventListener('pointermove', e => { if (m.hasPointerCapture && m.hasPointerCapture(e.pointerId)) fromPointer(e); });
    m.addEventListener('keydown', e => {
      const step = { ArrowLeft: -0.1, ArrowDown: -0.1, ArrowRight: 0.1, ArrowUp: 0.1, Home: -1, End: 1 }[e.key];
      if (step === undefined) return;
      e.preventDefault();
      setSourceVolume(it, e.key === 'Home' ? 0 : e.key === 'End' ? 1 : (it.on ? it.vol : 0) + step);
    });
    box.appendChild(b);
    it.ui = { row: b, toggle, pin, slider: m, proximity, panMeter };
    syncItem(it);
  });
  syncBulkSwitch(soundSwitch, items);
}
function syncPet(p) {
  p.ui.classList.toggle('off', !p.on);
  p.ui.title = p.on ? (freeMode() ? '在场景里 · 点名字选中它，再点空地让它走过去' : '在场景里 · 点击名字让它负责听') : '已隐藏 · 点击名字或开关让它出现';
}
function buildPets() {
  const box = document.getElementById('pets');
  box.innerHTML = '';
  pets.forEach((p, i) => {
    const b = document.createElement('button');
    b.className = 'pet';
    const img = SPR[p.spr][0];
    const c = makeCanvas(img.width, img.height).c;
    c.getContext('2d').drawImage(img, 0, 0);
    const sw = document.createElement('span');
    sw.className = 'sw';
    const s = document.createElement('span');
    s.textContent = p.name;
    b.append(sw, c, s);
    /* 小开关管显示隐藏；点头像或名字让它负责听，隐藏着的会先出现 */
    b.addEventListener('click', e => {
      if (e.target.classList.contains('sw')) setPetOn(p, !p.on);
      else {
        if (!p.on) setPetOn(p, true);
        setActive(i);
      }
    });
    box.appendChild(b);
    p.ui = b;
    syncPet(p);
  });
  setActive(pets.findIndex(q => q.on));
  syncBulkSwitch(petSwitch, pets);
}

/* ---------- 输入 ---------- */
function toLocal(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
}
function petRenderPose(p) {
  const moment = momentPose(p);
  if (moment) return moment;
  const interactionPose = petInteractionPose(p);
  if (interactionPose) return interactionPose;
  const decorPose = petDecorPose(p);
  if (decorPose) return decorPose;
  if (p.gardenTea?.lift) return { x: p.x, y: p.y - p.gardenTea.lift };
  const localPose = scene.environment?.petPose?.(p, fx);
  if (localPose) return localPose;
  const lift = scene.environment?.petLift?.(p, fx);
  if (lift) return { x: p.x, y: p.y - lift };
  const pose = p.seat?.pose?.(fx);
  if (!pose) return p;
  const progress = smooth01(1 - p.seatHop / .28);
  return { x: p.x + pose.dx * progress, y: p.y + pose.dy * progress };
}
function petBox(p) {
  const img = SPR[p.spr][0];
  const { x, y } = petRenderPose(p);
  const pad = scene.petGearPadding ?? 0;
  const bob = scene.float ? petFloatBob(p) : 0;
  return { x: x - (img.width >> 1) - pad, y: y + bob - img.height - pad, w: img.width + pad * 2, h: img.height + pad + 1 };
}
function petForeground(p, box) {
  const masks = petMasksInFront(scene, p, fx.petSway ?? Math.round((fx.farm?.wind || 0) * 2), box);
  if (p.state === 'drag' && !scene.projectPetDrag) return masks;
  for (const mask of [fx.chimeMask, fx.farm?.birdMask, fx.farm?.seasonTreeMask, fx.coffeeCupMask, fx.gardenShishiMask]) {
    if (mask && p.y < mask.depth && petMaskIntersects(mask, box)) masks.push(mask);
  }
  const localMasks = scene.environment?.petForeground?.(fx, p, box);
  if (localMasks) masks.push(...localMasks);
  return masks;
}
function npcBox(npc) {
  const { width, height } = scene.npcSprites?.[npc.spr]?.(npc, time) ?? shoreGullWings[npc.shoreWings] ?? SPR[npc.spr][0];
  return { x: npc.x - width / 2, y: npc.hang ? npc.y : npc.y - height, w: width, h: height + 1 };
}
function npcForeground(it, npc) {
  if (!scene.npcOcclusion?.includes(it.def.id)) return [];
  const b = npcBox(npc);
  const sway = scene === CABIN ? fx.petSway || 0 : 0;
  return petMasksInFront(scene, npc, sway, { x: b.x - 2, y: b.y - 7, w: b.w + 4, h: b.h + 9 });
}
function hitsRainControl(x, y) {
  if (!weather) return false;
  const hitShape = scene.hitShapes?.rain;
  if (hitShape) return hitShape(x, y, weather);
  const panes = scene.weatherProfile?.panes;
  if (panes) return weatherHit.g.isPointInPath(panes, x, y);
  const pixel = y * W + x;
  if (scene.indoor || !skyPixels || skyPixels[pixel * 4 + 3]) return false;
  const farmTreeMask = fx.farm?.seasonTreeMask;
  if (farmTreeMask && petMaskContains(farmTreeMask, x, y)) return false;
  if (scene === CAMP && campSeasonTreeLayers.some(({ caster }) => caster.own[pixel])) return false;
  const seasonTree = scene === GARDEN ? 'tree' : scene === POND ? 'willow' : null;
  return !seasonTree || !scene.casters.find(caster => caster.id === seasonTree)?.own[pixel];
}
function hitTest(x, y, forHover = false) {
  const pixelX = Math.floor(x), pixelY = Math.floor(y);
  const inside = pixelX >= 0 && pixelX < W && pixelY >= 0 && pixelY < H;
  for (let i = pets.length - 1; i >= 0; i--) {
    const p = pets[i];
    if (!p.on) continue;
    const b = petBox(p);
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      if (!petForeground(p, b).some(mask => petMaskContains(mask, Math.floor(x), Math.floor(y)))) return { pet: p };
    }
  }
  if (inside && scene !== FARM && typeof hitSceneFestivalRiddle === 'function') {
    const riddle = hitSceneFestivalRiddle(scene.id, activeSceneFestival(), pixelX, pixelY);
    if (riddle) return { action: riddle };
  }
  for (const action of scene.actions || []) {
    if (inside && action.hit(pixelX, pixelY, fx)) return { action };
  }
  if (inside && typeof hitFestivalAction === 'function') {
    const festAct = hitFestivalAction(pixelX, pixelY);
    if (festAct) return { action: festAct };
  }
  if (inside) for (const animal of fx.animals) {
    if (hitSceneAnimal(animal, pixelX, pixelY, fx)) return { action: animal.action };
  }
  for (const id of Object.keys(scene.movingHits || {})) {
    const it = itemById[id], h = hitRect(it);
    if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) return { item: it };
  }
  for (const it of items) {
    if (it === weather) continue;
    // The cabin window controls snow when it is not raining.
    if (it === snowWeather && weather?.on && inside && hitsRainControl(pixelX, pixelY)) continue;
    if (it.def.hit === false || (it.def.present && !it.def.present(fx))) continue;
    if (fx.farm && it === itemById.bird && fx.farm.yard.bird.phase !== 'perch') continue;
    const npc = it.npcs.find(n => {
      const b = npcBox(n);
      return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h &&
        !npcForeground(it, n).some(mask => petMaskContains(mask, pixelX, pixelY));
    });
    if (npc) return { item: it, npc };
    if (scene.npcOcclusion?.includes(it.def.id)) continue;
    if (it === itemById.chime && fx.chimeMask &&
      petMaskContains(fx.chimeMask, Math.floor(x), Math.floor(y))) return { item: it };
    if (fx.farm && (it === itemById.well || it === itemById.dog)) {
      const caster = scene.casters.find(c => c.id === it.def.id);
      if (caster.own[Math.floor(y) * W + Math.floor(x)]) return { item: it };
    }
    const hitShape = scene.hitShapes?.[it.def.id];
    if (hitShape) {
      if (inside && hitShape(pixelX, pixelY, it)) return { item: it };
      if (inside && forHover && scene.walkTargetHover?.[it.def.id]?.(pixelX, pixelY)) {
        return { item: it, walkTarget: true };
      }
      continue;
    }
    const h = hitRect(it);
    if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) return { item: it };
  }
  const prop = inside && (petPropAt(pixelX,pixelY) || momentHoverAction(pixelX,pixelY));
  if (prop) return { action: prop };
  return inside && hitsRainControl(pixelX, pixelY) ? { item: weather } : null;
}
function triggerActiveToyAt(p, isDrag = false) {
  switch (state.toy) {
    case 'treat': if (!isDrag) tossToyTreat(p.x, p.y, true); return true;
    case 'wish': if (!isDrag) launchSkyWish(p.x, Math.min(p.y, Math.round(H * 0.56)), state.dn); return true;
    case 'ball': if (!isDrag) tossYarnBall(p.x, p.y, true); return true;
    case 'bubble': {
      const now = performance.now();
      if (isDrag && now - toyState.lastDragToyAt < 130) return true;
      toyState.lastDragToyAt = now;
      spawnSoapBubbles(p.x, p.y, isDrag ? 2 : 4);
      return true;
    }
    case 'whistle': if (!isDrag) blowPetWhistle(p.x, p.y); return true;
    case 'lantern': if (!isDrag) releaseSkyLantern(p.x, p.y, state.dn); return true;
    case 'sparkler': {
      const now = performance.now();
      if (isDrag && now - toyState.lastDragToyAt < 75) return true;
      spawnSparklerBurst(p.x, p.y, !isDrag);
      return true;
    }
    case 'firework': if (!isDrag) launchMiniFirework(p.x, p.y); return true;
    case 'bigfirework': if (!isDrag) launchBigFirework(p.x, p.y); return true;
    case 'breeze': {
      const now = performance.now();
      if (isDrag && now - toyState.lastDragToyAt < 220) return true;
      toyState.lastDragToyAt = now;
      triggerSeasonBreeze(p.x, p.y);
      return true;
    }
    case 'chime': if (!isDrag) playToyChimeNote(p.x, p.y); return true;
    default: return false;
  }
}
let toyPointerDown = false;
let toyPressUntil = 0;
let lastCanvasCursor = '';
function setCanvasCursor(val) {
  if (lastCanvasCursor === val) return;
  lastCanvasCursor = val;
  canvas.style.cursor = val;
}
function refreshToyCursor() {
  if (!state.toy) return;
  const dn = state.dn;
  const night = !dn || dn.dark > 0.18 || dn.lit > 0.22 || (scene?.night ?? 0) > 0.2;
  const overBall = state.toy === 'ball' && pointerInStage && hitYarnBallAt(state.px, state.py) >= 0;
  const pressed = toyPointerDown || performance.now() < toyPressUntil;
  setCanvasCursor(getToyCursor(state.toy, { pressed, night, overBall }));
}
canvas.addEventListener('pointerdown', e => {
  if (e.button !== 0) return;
  const p = toLocal(e);
  if (state.decor) {
    placeDecorAt(state.decor, p.x, p.y);
    return;
  }
  if (state.toy && state.toy !== 'pet') {
    toyPointerDown = true;
    toyPressUntil = performance.now() + (state.toy === 'treat' ? 280 : 180);
    refreshToyCursor();
    triggerActiveToyAt(p, false);
    return;
  }
  downPos = p; moved = false; downTarget = hitTest(p.x, p.y);
  if (state.toy === 'pet') {
    toyPointerDown = true;
    toyPressUntil = performance.now() + 180;
    refreshToyCursor();
    if (downTarget?.pet) {
      setActive(pets.indexOf(downTarget.pet));
      petTouchReaction(downTarget.pet, true);
    }
    downPos = null; downTarget = null;
    return;
  }
  if (downTarget && downTarget.pet) {
    dragPet = downTarget.pet;
    releasePetDecor(dragPet);
    if(!dragPet.interaction?.holdForDrag)interruptPetInteractions(dragPet);
    setActive(pets.indexOf(dragPet));
    if (AE.ctx) ACCENTS.pick(AE.bus, AE.ctx.currentTime);
    canvas.setPointerCapture(e.pointerId);
  } else {
    const dHit = hitDecorAt(p.x, p.y);
    if (dHit >= 0) {
      const d = decorState.items[dHit];
      decorState.dragDecor = d;
      decorState.dragOffsetX = d.x - p.x;
      decorState.dragOffsetY = d.y - p.y;
      decorState.dragMoved = false;
      canvas.setPointerCapture(e.pointerId);
    } else if (downTarget?.action?.drag) {
      canvas.setPointerCapture(e.pointerId);
    }
  }
});
canvas.addEventListener('contextmenu', e => {
  e.preventDefault();
  const p = toLocal(e);
  const dHit = hitDecorAt(p.x, p.y);
  if (dHit >= 0) {
    removeDecorAt(dHit);
    return;
  }
  const horizonY = scene.horizon ? scene.horizon(clamp(Math.round(p.x), 0, W - 1)) : Math.round(H * 0.48);
  const isSky = p.y < Math.max(46, horizonY + 4) && !walkable(p.x, p.y);
  if (isSky) {
    launchSkyWish(p.x, p.y, state.dn);
    showToast('✨ 向天空许了个愿');
  } else {
    tossToyTreat(p.x, p.y, true);
  }
});
canvas.addEventListener('pointermove', e => {
  pointerInStage = true;
  const p = toLocal(e);
  state.px = p.x; state.py = p.y;
  if (toyPointerDown && state.toy && state.toy !== 'pet') {
    triggerActiveToyAt(p, true);
    return;
  }
  if (downPos && Math.hypot(p.x - downPos.x, p.y - downPos.y) > 3) moved = true;
  if (state.toy === 'pet') {
    const t = hitTest(p.x, p.y, true);
    hover = t?.pet ? t : null;
    if (hover?.pet) {
      const dist = Math.hypot(p.x - toyState.lastStrokeX, p.y - toyState.lastStrokeY);
      const now = performance.now();
      if (dist > 3.5 && now - toyState.lastStrokeAt > 190) {
        toyState.lastStrokeAt = now;
        toyState.lastStrokeX = p.x;
        toyState.lastStrokeY = p.y;
        toyPressUntil = now + 170;
        petTouchReaction(hover.pet, false);
      }
    }
    refreshToyCursor();
    return;
  }
  if (state.toy === 'wish' || state.toy === 'sparkler') {
    const now = performance.now();
    if (now - toyState.lastStrokeAt > 130) {
      toyState.lastStrokeAt = now;
      toyState.sparkles.push({
        x: p.x + rand(-1.5, 1.5), y: p.y + rand(-1.5, 1.5),
        vx: rand(-5, 5), vy: rand(3, 10),
        phase: rand(TAU), age: 0, life: 0.36, night: true, dandelion: false,
      });
      if (toyState.sparkles.length > 84) toyState.sparkles.shift();
    }
  }
  if (decorState.dragDecor) {
    if (moved) {
      if (!decorState.dragMoved) {
        decorState.dragMoved = true;
        releaseAllPetsFromDecor(decorState.dragDecor);
      }
      const pt = settleDecorPoint(p.x + decorState.dragOffsetX, p.y + decorState.dragOffsetY);
      decorState.dragDecor.x = pt.x;
      decorState.dragDecor.y = pt.y;
      setCanvasCursor('grabbing');
    }
    hover = null;
    return;
  }
  if (dragPet) {
    if (moved) {
      standPet(dragPet);
      dragPet.target = null;
      const w = scene.walk;
      const point = { x: clamp(p.x, w.x0, w.x1), y: clamp(p.y, w.y0, w.y1) };
      const ground = scene.projectPetDrag?.(point) ?? point;
      dragPet.x = ground.x; dragPet.y = ground.y;
    }
    hover = { pet: dragPet };
  } else if (moved && downTarget?.action?.drag) {
    downTarget.action.drag.move(fx, p);
    hover = null;
  } else hover = hitTest(p.x, p.y, true);
});
function finishPetDrag(point) {
  const pet = dragPet;
  if (moved && pet.cabinCoffee) updateCabinCoffeePose(pet, 0);
  if (moved && pet.gardenTea) updateGardenTeaPose(pet, fx.environment, 0);
  dragPet = null;
  if (!moved) petTouchReaction(pet, true);
  if (scene.environment?.finishPetDrag?.(pet, point, fx, moved)) return;
  if (!moved && pet.seat) return;
  const seat = point && moved && petSeatAt(point.x, point.y, pet);
  const prop = !seat && point && moved && petPropAt(Math.floor(point.x),Math.floor(point.y),true);
  if (seat) sitPet(pet, seat, true);
  else {
    const s = settle(pet.x, pet.y);
    pet.x = s.x; pet.y = s.y; pet.target = null; pet.timer = rand(1.5, 3);
    pet.seatTarget = null;
    pet.state = 'idle';
    if (prop) startPetProp(pet,prop,true);
  }
}
canvas.addEventListener('pointerup', e => {
  toyPointerDown = false;
  if (decorState.dragDecor) {
    const d = decorState.dragDecor;
    const wasMoved = decorState.dragMoved;
    decorState.dragDecor = null;
    decorState.dragMoved = false;
    downPos = null; downTarget = null; moved = false;
    if (wasMoved) {
      saveSceneDecors();
      playDecorSfx('place', d.x);
      invitePetToDecor(d);
    } else {
      interactDecor(d);
    }
    return;
  }
  if (!downPos) return;
  const p = toLocal(e);
  if (dragPet) {
    finishPetDrag(p);
  } else if (moved && downTarget?.action?.drag) {
    downTarget.action.drag.end(fx, p);
  } else if (!moved && downTarget?.action) {
    downTarget.action.activate(fx, p);
  } else if (!moved && downTarget && downTarget.item) {
    /* 直接点场景里的东西 = 动它的开关：点篝火就是灭火，点雨就是让雨停 */
    setItemOn(downTarget.item, !downTarget.item.on);
  } else if (!moved) {
    const ballHit = hitYarnBallAt(p.x, p.y);
    if (ballHit >= 0) {
      dismissYarnBall(ballHit);
    } else {
      const L = activePet(), s = settle(p.x, p.y);
      if (L && !L.interaction?.holdForDrag) { releasePetDecor(L); interruptPetInteractions(L); standPet(L); L.target = { x: s.x, y: s.y }; L.react = 0; marker = { x: s.x, y: s.y, t: 0 }; }
    }
  }
  downPos = null; downTarget = null; moved = false;
});
function cancelStageDrag() {
  toyPointerDown = false;
  if (decorState.dragDecor) {
    if (decorState.dragMoved) saveSceneDecors();
    decorState.dragDecor = null;
    decorState.dragMoved = false;
  }
  if (!downPos) return;
  if (dragPet) finishPetDrag(null);
  else if (moved && downTarget?.action?.drag) downTarget.action.drag.end(fx, null);
  downPos = null; downTarget = null; moved = false; hover = null;
}
canvas.addEventListener('pointercancel', cancelStageDrag);
canvas.addEventListener('lostpointercapture', cancelStageDrag);
canvas.addEventListener('pointerleave', () => {
  pointerInStage = false;
  toyPointerDown = false;
  if (!dragPet) hover = null;
});
window.addEventListener('pointerup', () => { toyPointerDown = false; });

/* ---------- 更新 ---------- */
function playFarmAccent(it, type) {
  if (!it.on || !it.src || accentPower(it) <= 0.05) return;
  playSourceAccent(it, type, AE.ctx.currentTime + 0.02);
}

function updateFarmWeather(dt, snowfall) {
  const ground = fx.farm;
  ground.snowfall = snowfall;
  const raining = weather.on;
  const cloudTarget = raining ? 1 : 0;
  ground.cloudCover += (cloudTarget - ground.cloudCover) * (1 - Math.exp(-dt / (cloudTarget > ground.cloudCover ? 2.4 : 3.1)));
  const rainOnRoof = raining ? fx.rainI : 0;
  ground.roofWet += (rainOnRoof - ground.roofWet) * (1 - Math.exp(-dt / (raining ? 0.7 : 1.25)));
  for (const [i, [, , , , drain]] of scene.puddles.entries()) {
    const filling = (raining && fx.rainI > .1) || (i === 3 && ground.roofWet > .22);
    const level = ground.puddles[i];
    ground.puddles[i] = clamp(level + dt * (filling ? (1 - level) * .85 : -1 / drain), 0, 1);
  }
  for (const eave of ground.eaves) {
    eave.timer -= dt;
    if (ground.roofWet <= .12 || eave.timer > 0) continue;
    const { roof, floor } = eave;
    const [, top, , rows] = roof.shape;
    const travel = roof.travel * rand(.87, 1.18);
    const hang = rand(.24, .5) / (.65 + ground.roofWet * .35);
    const release = travel + hang;
    const fall = Math.sqrt(2 * (floor - top - rows) / 95);
    const arrive = release + fall;
    eave.timer = release + roof.interval * rand(.55, .95) / (.3 + .7 * ground.roofWet);
    ground.runoff.push({ eave, age: 0, travel, release, arrive, strength: .45 + ground.roofWet * .55 });
  }
  for (const drop of ground.runoff) drop.age += dt;
  ground.runoff = ground.runoff.filter(drop => drop.age < drop.arrive + .32);

  const gust = Math.sin(time * .81) * .47 + Math.sin(time * .27 + .8) * .5;
  ground.wind += (gust - ground.wind) * (1 - Math.exp(-dt * 4));
  ground.chimeBend += (ground.wind * .85 - ground.chimeBend) * (1 - Math.exp(-dt * 3));
  ground.chimeCooldown -= dt;
  if (!freeMode() && Math.abs(ground.chimeBend) > .53 && ground.chimeCooldown <= 0) {
    playFarmAccent(itemById.chime, 'chime');
    ground.chimeCooldown = 3.5;
  }

  if (fx.rainI > .65) ground.underCover = true;
  if (fx.rainI < .28) ground.underCover = false;
  const cover = ground.underCover ? 1 : 0;
  ground.shelter += Math.sign(cover - ground.shelter) * Math.min(Math.abs(cover - ground.shelter), dt * .85);
  const t = smooth01(ground.shelter);
  const dog = itemById.dog.npcs[0];
  dog.x = lerp(110, 108, t); dog.y = lerp(134, 127, t);
  updateFarmCat(dt, itemById.cat, ground);

  const previous = ground.wellAge;
  ground.wellAge += dt;
  if (itemById.well.on && previous < .27 && ground.wellAge >= .27) playFarmAccent(itemById.well, 'drip');
  if (itemById.well.on && ground.wellAge >= 1.75) ground.wellAge = 0;
}

function updateFarmFootsteps(dt) {
  const ground = fx.farm;
  const onGround = pets.filter(p => p.on && p.vis > 0.3 && p !== dragPet);
  for (const flower of ground.flowers) {
    const pet = onGround.find(p => Math.abs(p.x - flower.x) <= 4 && Math.abs(p.y - flower.y) <= 3);
    if (pet) flower.target ||= pet.facing || 1;
    else flower.target = 0;
    flower.bend += (flower.target - flower.bend) * (1 - Math.exp(-dt * (pet ? 20 : 5)));
  }
}

function drawFarmSplashes(g, splashes) {
  for (const { x, y, age, strength } of splashes) {
    const t = age / 0.32, rise = Math.sin(Math.PI * t) * (2 + strength * 4);
    const spread = 1 + t * (3 + strength * 4);
    g.globalAlpha = (1 - t) * strength;
    px(g, x - spread, y - rise, PAL.L);
    px(g, x + spread, y - rise + 1, PAL.w);
    px(g, x + 1, y - rise - 2, PAL.Y);
    rect(g, x - spread, y + 1, spread, 1, PAL.m);
    rect(g, x + 2, y + 1, spread, 1, PAL.m);
  }
  g.globalAlpha = 1;
}

function drawFarmWater(g) {
  const ground = fx.farm;
  for (const [i, [x, y, w, h]] of scene.puddles.entries()) {
    const wet = ground.puddles[i];
    if (wet <= .02) continue;
    const size = .55 + .45 * wet;
    const width = Math.round(w * size), height = Math.max(1, Math.round(h * size));
    g.globalAlpha = wet * .92;
    farmOval(g, x, y, width, height, PAL.t);
    if (height > 1) farmOval(g, x - 1, y - 1, width - 2, height - 1, PAL.A);
    rect(g, x - (width >> 1), y - 1, width, 1, PAL.m);
  }
  g.globalAlpha = 1;
}

function drawFarmRunoff(g) {
  const ground = fx.farm;
  for (const { eave, age, travel, release, arrive, strength } of ground.runoff) {
    const { roof, side, floor, puddle } = eave;
    const [cx, top, width, rows] = roof.shape;
    const x = cx + side * (width - 1), edgeY = top + rows;
    if (age < travel) {
      const t = age / travel, row = Math.min(rows - 1, Math.floor(lerp(rows * .26, rows, t)));
      const half = Math.round((row + 1) / rows * width);
      const slideX = cx + side * Math.min(Math.round(width * (.16 + .84 * t)), half - 2);
      g.globalAlpha = strength * (.24 + .24 * t);
      rect(g, slideX, top + row, 1, 1, PAL.L);
    } else if (age < release) {
      g.globalAlpha = strength * .66;
      rect(g, x, edgeY, 1, age - travel > .16 ? 2 : 1, PAL.X);
    } else if (age < arrive) {
      const falling = age - release, y = edgeY + 47.5 * falling ** 2;
      g.globalAlpha = strength * .75;
      rect(g, x, y, 1, falling > .36 ? 2 : 1, PAL.L);
    } else {
      const y = floor, impact = age - arrive, pond = ground.puddles[puddle] > .08;
      const radius = 1 + impact * (pond ? 13 : 7);
      g.globalAlpha = (.85 - impact * 2) * (pond ? .8 : .6) * strength;
      if (pond) {
        px(g, x - radius, y, PAL.Y); px(g, x + radius, y, PAL.Y);
        rect(g, x - (radius >> 1), y + 1, radius, 1, PAL.m);
      } else {
        px(g, x - radius, y - 1, PAL.L); px(g, x + radius, y, PAL.q);
      }
    }
  }
  g.globalAlpha = 1;
}

function drawFarmWell(g) {
  const age = fx.farm.wellAge;
  if (!itemById.well.on || age > .68) return;
  const { splash: [x, y] } = itemById.well.def;
  if (age < .27) {
    px(g, x + 2, y - 6 + Math.floor(age / .27 * 6), PAL.X);
    return;
  }
  const phase = (age - .27) / .41;
  const radius = 1 + Math.floor(phase * 5);
  g.globalAlpha = .8 * (1 - phase);
  px(g, x - radius + 2, y, PAL.Y); px(g, x + radius + 2, y, PAL.Y);
  rect(g, x + 2 - (radius >> 1), y + 1, radius, 1, PAL.X);
  g.globalAlpha = 1;
}

function update(dt) {
  const paint2d = !backgroundUpdating && !window.Farm3D?.isEnabled();
  const updatePanel = !backgroundUpdating && !desktopWallpaperActive;
  const season = farmSeasonAt(state.season);
  fx.season = season;
  const snowDifference=season.winter-fx.snowCover;
  fx.snowCover=Math.abs(snowDifference)<.002?season.winter:
    fx.snowCover+snowDifference*(1-Math.exp(-dt/(snowDifference>0?.55:.37)));
  season.snowCover=fx.snowCover;
  updateScenePrecipitation(scene,fx,weather,snowWeather,season,dt);
  updateEffects(fx, scene, dt, time, paint2d);
  tickSceneMoment(dt);
  updatePetSocial(dt);
  updateToyEffects(dt);
  updateDecors(dt);
  if (typeof updateFestival === 'function') updateFestival(dt);
  if (fx.farm) updateFarmWorm(dt, itemById.hen, fx.farm.worm);
  pets.forEach((p, i) => {
    updatePet(p, i, dt);
    p.vis += ((p.on ? 1 : 0) - p.vis) * Math.min(1, dt * 11);
    if (!p.on && p.vis < 0.02) p.vis = 0;
  });
  if (fx.farm) {
    if (paint2d) updateFarmFootsteps(dt);
    updateFarmYard(dt, fx.farm.yard, itemById.hen, itemById.bird, pets, fx.rainI, state.clock, itemById.fire.on, fx.snowCover);
  }
  if (paint2d && fx.seasonSteps) {
    const feet = pets.filter(pet => pet.on && pet.vis>.3);
    const surface=scene.seasons.tracks;
    updateFarmTracks(fx.seasonSteps,feet,0,dt,fx.snowCover,(x,y)=>
      surface(x,y) && groundHasSnow(scene,x,y,fx.snowCover));
  }
  const L = activePet();
  /* 听觉位置：有宠物时跟着当前宠物，全部隐藏时跟着鼠标。平滑过渡，切换时声音不会跳 */
  const tx = L ? L.x : state.px, ty = L ? L.y : state.py;
  state.ear.x += (tx - state.ear.x) * Math.min(1, dt * 14);
  state.ear.y += (ty - state.ear.y) * Math.min(1, dt * 14);
  const EX = state.ear.x, EY = state.ear.y;
  const now = AE.ctx ? AE.ctx.currentTime : 0;
  const manual = freeMode();

  for (let itemIndex = 0; itemIndex < items.length; itemIndex++) {
    const it = items[itemIndex], d = it.def;
    const ready = (!fx.farm || it !== itemById.bird || fx.farm.yard.bird.phase === 'perch') &&
      (!d.heatedBy || itemById[d.heatedBy].vis > .12) && (!d.present || d.present(fx)) && (!d.activeWhen || d.activeWhen(fx, state));
    it.excite = Math.max(0, it.excite - dt);
    /* 手动模式下邻近度按宠物所在位置算，宠物靠过去照样会互动；宠物模式下跟着听觉位置走 */
    it.prox = proxOf(d, manual && L ? L.x : EX, manual && L ? L.y : EY);
    const distanceGain = manual || d.ambient || it.pinned ? 1 : Math.pow(it.prox, 1.4);
    if (updatePanel && !manual && !d.ambient) {
      const strength = Math.ceil(it.prox * 4);
      const indicator = it.ui.proximity;
      if (it.ui.lastStrength !== strength) {
        it.ui.lastStrength = strength;
        indicator.setAttribute('aria-valuenow', strength);
        indicator.title = '靠近强度 ' + strength + '/4';
      }
    }
    const weatherMix=manual?1:it===weather?fx.weatherView.rainGain:it===snowWeather?season.snowfall:
      it===itemById.runoff?fx.weatherView.runoff:1;
    const footstepLoop = d.id === 'footsteps' && d.recording?.oneShot === false;
    const isMoving = !footstepLoop || time - (it.src?.state.lastFootstep ?? -Infinity) < .18;
    const canPlay = manual || ready;
    it.level = it.on && canPlay && isMoving ? d.base * it.vol * distanceGain * weatherMix : 0;
    it.k += (8 - it.k) * Math.min(1, dt * 0.6);
    it.disp += (it.level - it.disp) * Math.min(1, dt * it.k);
    it.vis += ((it.on ? 1 : 0) - it.vis) * Math.min(1, dt / (d.fade || 0.35));
    if (it.doorT > 0) it.doorT -= dt;

    /* 宠物走到声源旁：停下来互动一次（鼠标模式下没有宠物，不触发） */
    if (!d.ambient && L) {
      const c = L.cool[d.id] || 0;
      if (c > 0) L.cool[d.id] = c - dt;
      else if (d.petReact !== false && it.on && ready && it.prox > 0.78 && L.react <= 0 && !dragPet && !L.target && !L.seat &&
          !L.interaction && !petSceneJob(L)) {
        L.facing = d.x < L.x ? -1 : 1;
        L.cool[d.id] = rand(6, 10);
        if(scene.petProps) {
          makePetInteraction(L,'listen',.93,{item:it});
          L.listening = it;
        } else {
          L.react = 1.4;
          triggerItem(it);
        }
      }
    }
    // Allow the visual and audio envelopes to finish before retiring loops.
    // Toggling back on during a fade reuses the same source and playback head.
    if (!it.on && it.src && it.disp < .0001 && it.vis < .001) {
      AE.destroySource(it.src);
      it.src = null;
    }
    if (it.src) {
      /* 双耳空间立体声：支持 居中 / 立体声 / 双耳3D（宽声场 + 远近空气衰减 + 空间混响） */
      const spatial = state.spatial || 'binaural';
      let pan = 0;
      if (spatial !== 'mono') {
        if (d.ambient) {
          pan = spatial === 'binaural'
            ? Math.sin(time * 0.19 + itemIndex * 1.7) * 0.2
            : Math.sin(time * 0.14 + itemIndex * 1.9) * 0.09;
        } else {
          const raw = manual
            ? clamp((d.x / W - 0.5) * 1.85, -1, 1)
            : clamp((d.x - EX) / (d.r || 60), -1, 1);
          pan = spatial === 'binaural'
            ? Math.sign(raw) * Math.pow(Math.abs(raw), 0.85) * 0.96
            : raw * 0.68;
        }
      }
      AE.setSource(it.src, it.disp, pan, spatial, d.ambient ? 0.85 : it.prox);
      if (updatePanel && it.ui?.panMeter) {
        const showPan = spatial !== 'mono' && it.on && it.disp > 0.008;
        it.ui.panMeter.classList.toggle('active', showPan);
        if (showPan) {
          const position = Math.round((pan+1)*500);
          if (it.ui.panPosition !== position) {
            it.ui.panPosition = position;
            it.ui.panMeter.style.setProperty('--pan', position/10 + '%');
          }
        }
      }
      if (canPlay) tickAccents(it);
    } else if (updatePanel && it.ui?.panMeter) {
      it.ui.panMeter.classList.remove('active');
    }
    /* 篝火：烧着时柴堆是旺的炭火；熄灭后先冒一阵白烟，炭火十几秒内慢慢冷成灰 */
    if (d.fire) {
      if (it.vis > 0.5) it.ember = 1; else it.ember = Math.max(0, it.ember - dt / 16);
      const lit = it.vis > 0.03;
      const s = lit ? it.vis : (it.ember > 0.06 ? it.ember * 0.3 : 0);
      it.smokeT -= dt;
      if (paint2d && s > 0 && it.smokeT <= 0) {
        it.smokeT = rand(0.2, 0.35) / s;
        fx.smoke.push(lit
          ? { x: d.x + rand(-2, 2), y: d.y - (d.fire.big ? 14 : 10), vy: rand(5, 8), t: 0, life: rand(1.6, 2.4), p: rand(TAU), a: 1 }
          : { x: d.x + rand(-3, 3), y: d.y - 3, vy: rand(2.5, 4), t: 0, life: rand(1.2, 1.8), p: rand(TAU), a: 0.55 });
      }
    }
    /* 动态小物件：关掉声音，动物就趴下睡觉；打开就醒来 */
    if (d.npc) {
      const fast = it.excite > 0;
      const worm = fx.farm && it === itemById.hen ? fx.farm.worm : null;
      const feed = worm ? fx.farm.yard.feed : null;
      for (const n of it.npcs) {
        if (fx.environment?.gullFlight?.bird === n) continue;
        const off = !it.on;
        if (off && n.state !== 'sleep' && n.state !== 'walk') n.state = 'sleep';
        if (!off && n.state === 'sleep') { n.state = n.area ? 'idle' : 'sit'; n.timer = rand(0.5, 2); n.pop = 0.5; n.phase = rand(3); }
        if (n.pop > 0) n.pop -= dt;
        if (worm && n.state === 'peck') { peckFarmWorm(n, worm, dt); continue; }
        if (feed && n.state === 'feed') { feedFarmChicken(n, feed, dt); continue; }
        if (n.area) {
          if (n.state === 'sleep') { /* 睡着了不动 */ }
          else if (n.state === 'idle') {
            n.anim += dt * 0.6; n.timer -= dt;
            if (n.timer <= 0) {
              if (worm && claimFarmWorm(n, worm)) continue;
              if (feed && claimFarmFeed(n, feed)) continue;
              n.tx = { x: n.area.x + rand(n.area.w), y: n.area.y + rand(n.area.h) };
              n.state = 'walk'; n.flip = n.tx.x < n.x;
            }
          } else {
            const dx = n.tx.x - n.x, dy = n.tx.y - n.y, dd = Math.hypot(dx, dy);
            if (dd < 0.8) {
              if (worm?.hunter === n) {
                n.state = 'peck';
                n.peckTime = 0;
              } else if (feed?.visitor === n) {
                n.state = 'feed';
                n.peckTime = 0;
              } else {
                n.state = off ? 'sleep' : 'idle'; n.timer = rand(1.5, 4);
              }
            }
            else {
              const k = Math.min(1, (fast ? 22 : 11) * dt / dd);
              n.x += dx*k; n.y += dy*k; n.anim += dt * (fast ? 10 : 5);
            }
          }
          if (fast && n.state === 'idle') n.anim += dt * 8;
        } else n.anim += dt * (fast ? 9 : (n.spr === 'owl' ? 0.4 : n.perch ? 0.5 : 2.2));
      }
    }
    if (it.trainT > 0) it.trainT -= dt;
    if (it.flashT > 0) it.flashT -= dt;
    for (const k of ['pageT', 'annT', 'vendT', 'aT', 'bT']) if (it[k] > 0) it[k] -= dt;
    /* 会自己「响一下」的东西（鹿威子）：开着的时候按 def.knock 给的周期走一轮，到点响一声、画面跟着动 */
    if (d.knock && it.on && it.vis > 0.5) {
      it.kph += dt * (0.35 + 0.65 * it.vis);
      if (it.kph >= d.knock) {
        it.kph = 0;
        if (it.src && (manual ? it.vol > 0 : accentPower(it) > 0.05)) {
          playSourceAccent(it, d.knockAcc, now + 0.02);
          accentFx(d.knockAcc, it);
        }
      }
    }
    /* 冒热气的东西（烧水壶）：开着的时候从 def.steam [x, y] 冒白汽 */
    if (paint2d && d.steam && ready && it.on && it.vis > 0.5) {
      it.smokeT -= dt;
      if (it.smokeT <= 0) { it.smokeT = rand(0.16, 0.3); fx.smoke.push({ x: d.steam[0] + rand(-1, 1), y: d.steam[1], vy: rand(6, 9), t: 0, life: rand(1, 1.7), p: rand(TAU), a: 1, c: PAL.L }); }
    }
    /* 声波涟漪 */
    if (paint2d && !d.ambient && d.ripple !== false && it.disp > 0.03) {
      it.rippleT -= dt;
      if (it.rippleT <= 0) {
        it.rippleT = 0.45 + (1 - (freeMode() ? it.vol : it.pinned ? 0.6 : it.prox)) * 0.9;
        fx.ripples.push({ x: d.x, y: d.y - (d.fire ? 8 : 6), r: 2, max: 7 + (freeMode() ? it.vol : it.pinned ? 0.6 : it.prox) * 12, a: 0.8 });
      }
    }
  }
  if (fx.farm) updateFarmWeather(dt, season.snowfall);
  scene.environment?.update?.(dt, fx, itemById, pets, time, state.clock);
  if (paint2d) updatePetWetSteps(dt);
  updateSceneAnimals(fx.animals, dt, state.clock);
  const wind=itemById.wind,lightWind=itemById.yardWind??itemById.roofWind??itemById.mountainWind??itemById.streetWind;
  if(wind||lightWind){
    const strength=wind?(wind.on?1:0):lightWind.on?1:.38;
    fx.windI=lerp(fx.windI,strength,Math.min(1,dt/.9));
  }
  /* 烟囱 */
  if (paint2d && scene.id === 'farm') {
    fx.chimT = (fx.chimT || 0) - dt;
    if (fx.chimT <= 0) { fx.chimT = 0.45; fx.smoke.push({ x: scene.chimney.x, y: scene.chimney.y - 1, vy: 7, t: 0, life: 3, p: rand(TAU), a: 1 }); }
  }
  if (marker && (marker.t += dt) > 0.6) marker = null;

  if (backgroundUpdating || (!paint2d && !updatePanel)) return;
  /* 昼夜：没有昼夜的场景 dn 为空。页面底色也跟着变暗，夜里不会一圈亮边包着画面 */
  const overcast = Math.max(scene.weatherProfile?.muffled?0:fx.rainI,season.snowfall*.32);
  const sunHour = scene.lightingHour ?? seasonalSunHour(state.clock, season);
  const light = scene.daynight ? dayNight(sunHour, overcast, scene) : null;
  const dn = state.dn = light ? sceneSeasonLight(light, scene, season, fx.snowCover) : null;
  if (!updatePanel) return;
  if (scene.daynight) {
    const pk = Math.round(dn.dark * 20) + '|' + Math.round(fx.rainI * 4);
    if (pk !== state.pageKey) {
      state.pageKey = pk;
      const a = hexToRgb(scene.pageBg), b = [18, 22, 46], k = dn.dark * 0.9, wet = fx.rainI * 0.25;
      document.getElementById('wrap').style.backgroundColor = `rgb(${Math.round(lerp(lerp(a[0], b[0], k), a[0] * 0.8, wet))},${Math.round(lerp(lerp(a[1], b[1], k), a[1] * 0.8, wet))},${Math.round(lerp(lerp(a[2], b[2], k), a[2] * 0.8, wet))})`;
    }
  }
  updateSub();
  updateTip();
}

function updateTip() {
  const tip = document.getElementById('tip');
  const setTipVisible = on => {
    tip.style.opacity = on ? 1 : 0;
    tip.classList.toggle('show', !!on);
  };
  if (state.decor) {
    const def = DECOR_BY_ID[state.decor];
    const label = document.getElementById('tipName'), detail = document.getElementById('tipAction');
    if (def && pointerInStage) {
      label.textContent = '放置 · ' + def.name;
      detail.textContent = '点击地面放下 · Esc 退出';
      setTipVisible(true);
    } else {
      setTipVisible(false);
    }
    setCanvasCursor('crosshair');
    return;
  }
  if (state.toy) {
    setTipVisible(false);
    refreshToyCursor();
    return;
  }
  if (decorState.dragDecor) {
    setTipVisible(false);
    setCanvasCursor('grabbing');
    return;
  }
  const movingTarget = (scene === TOWN && state.py >= scene.train.y && state.py < townTrack.top) ||
    (scene === CAMP && state.py >= 94 && state.py <= 146) || scene.actions || scene.walkTargetHover || scene.dynamicHover || fx.animals.length;
  if (movingTarget && pointerInStage && !dragPet && !(moved && downTarget?.action?.drag)) {
    hover = hitTest(state.px, state.py, true);
  }
  const drop = dragPet && moved && petPropAt(Math.floor(state.px),Math.floor(state.py),true);
  const target = drop ? {action:drop} : hover;
  if (!target) {
    const dHit = pointerInStage ? hitDecorAt(state.px, state.py) : -1;
    if (dHit >= 0) {
      const d = decorState.items[dHit];
      const label = document.getElementById('tipName'), detail = document.getElementById('tipAction');
      const dAct = d.id === 'bowl' ? (d.food > 0 ? `余量 ${d.food}/5 · 点击加满 · 右键收回` : '碗空了 · 点击加满 · 右键收回')
        : d.id === 'gramophone' ? (d.playing ? '点击暂停 · 拖拽挪位 · 右键收回' : '点击播放 · 拖拽挪位 · 右键收回')
        : '点击互动 · 拖拽挪位 · 右键收回';
      if (label.textContent !== d.def.name) label.textContent = d.def.name;
      if (detail.textContent !== dAct) detail.textContent = dAct;
      tip.classList.remove('drop-hint');
      setTipVisible(true);
      setCanvasCursor('grab');
      return;
    }
    setTipVisible(false);
    const overBall = pointerInStage && hitYarnBallAt(state.px, state.py) >= 0;
    setCanvasCursor(overBall ? getToyCursor('ball', { overBall: true }) : 'default');
    return;
  }
  const it = target.item, d = it && it.def, actionTarget = target.action;
  const name = target.pet?.name || actionTarget?.name || d.name;
  tip.classList.toggle('drop-hint',!!drop);
  const action = drop ? '松开让宠物互动'
    : target.pet ? (activePet() === target.pet ? '点击抚摸 · 拖动移动' : '点击选中并抚摸')
    : actionTarget ? actionTarget.tip(fx) : hover.walkTarget ? '点击让宠物走过去' :
      (d.tip || ['关闭声音', '开启声音'])[it.on ? 0 : 1].replace(/^点击/, '');
  const label = document.getElementById('tipName'), detail = document.getElementById('tipAction');
  if (label.textContent !== name) label.textContent = name;
  if (detail.textContent !== action) detail.textContent = action;
  setTipVisible(true);
  setCanvasCursor('pointer');
}

/* ---------- 绘制 ---------- */
const SLEEP_FRAME = { chicken: 2, dog: 2, cat: 2, owl: 1, gull: 2, bird: 2, townBlueBird: 2, townPeachBird: 2, frog: 2, cicada: 2, pigeon: 2, drone: 2 };
/* 脚下的一小片接触阴影：两行的八边形，和房子、树的投影一样用正片叠底压在地面上 */
function groundShadow(x, y, w, g = ctx) {
  const x0 = Math.round(x - (w >> 1));
  g.save();
  g.globalCompositeOperation = 'multiply';
  g.globalAlpha = 0.5;
  g.fillStyle = 'rgb(150,186,214)';
  g.fillRect(x0 + 1, y - 1, w - 2, 1);
  g.fillRect(x0, y, w, 1);
  g.restore();
}
function drawNpcSprite(g, n, excite) {
  const pose = scene.npcSprites?.[n.spr]?.(n, time);
  if (pose) {
    drawSpr(g, pose, n.x, n.y, n.flip);
    return;
  }
  const wing = shoreGullWings[n.shoreWings];
  if (wing) {
    drawSpr(g, wing, n.x, n.y, n.flip);
    return;
  }
  const frames = SPR[n.spr];
  let f = 0, yo = 0;
  if (n.state === 'sleep') f = SLEEP_FRAME[n.spr];
  else if (n.state === 'peck') f = n.peckTime < .54 && Math.floor(n.peckTime * 10) % 3 !== 0 ? 1 : 0;
  else if (n.state === 'feed') f = Math.floor(n.peckTime * 7) % 4 < 2 ? 1 : 0;
  else if (n.area) {
    if (n.state === 'walk') f = Math.floor(n.anim) % 2;
    else f = (Math.floor(n.anim * 1.5) % 4 === 3) ? 1 : 0;
  } else if (n.spr === 'owl') f = (Math.floor(n.anim) % 7 === 0) ? 1 : 0;
  else if (n.perch) f = (Math.floor(n.anim) % 5 === 0) ? 1 : 0;
  else f = Math.floor(n.anim) % 2;
  if (excite > 0 && n.spr !== 'owl' && !['sleep', 'peck', 'feed'].includes(n.state)) yo = (Math.floor(time * 10) % 2) ? -1 : 0;
  if (n.pop > 0) yo = (Math.floor(time * 12) % 2) ? -1 : 0;
  const frame = frames[Math.min(f, frames.length - 1)];
  if (n.hang) {
    g.save();
    g.translate(Math.round(n.x), Math.round(n.y));
    g.scale(n.flip ? -1 : 1, -1);
    g.drawImage(frame, -Math.floor(frame.width / 2), -frame.height);
    g.restore();
  } else drawSpr(g, frame, n.x, n.y + yo, n.flip);
}
function drawNpc(n, excite, g = ctx) {
  if (!n.perch) groundShadow(n.x + 1, n.y + 1, 9, g);
  drawNpcSprite(g, n, excite);
  if (n.state === 'sleep') drawSleepZ(g, n, time);
}
function drawSleepZ(g, n, t) {
  const cyc = (t + n.phase) % 3.2;
  if (!(cyc < 1.3)) return;
  const k = cyc / 1.3, zx = Math.round(n.x + (n.flip ? -8 : 5)), zy = Math.round(n.y + (n.hang ? 8 : -13) - k * 5);
  g.save();
  g.globalAlpha = k > 0.75 ? (1 - k) * 4 : 1;
  rect(g, zx - 1, zy - 1, 5, 5, PAL.o);
  rect(g, zx, zy, 3, 1, PAL.w); px(g, zx + 1, zy + 1, PAL.w); rect(g, zx, zy + 2, 3, 1, PAL.w);
  g.restore();
}
function drawFarmShelteredDog(n, excite, shelter, g = ctx, shapeOnly = false) {
  const moving = shelter > 0 && shelter < 1;
  const inside = shelter > .62;
  g.save();
  if (inside) {
    g.beginPath();
    g.rect(103, 116, 11, 12);
    g.clip();
    g.translate(n.x, n.y);
    g.scale(.82, .82);
    g.translate(-n.x, -n.y);
  }
  const pose = moving && n.state !== 'sleep' ? { ...n, state: 'walk', anim: time * 9, area: true } : n;
  if (shapeOnly) drawNpcSprite(g, pose, excite);
  else drawNpc(pose, excite, g);
  g.restore();
}
function petFloatBob(p) {
  return scene.environment?.steadyPet?.(p,fx) ? 0 : Math.round(Math.sin(time * 2.2 + p.x * 0.37) * 2);
}

function drawPetSprite(g, p) {
  const frames = SPR[p.spr];
  let f = 0, yo = 0;
  if (p.state === 'walk') {
    f = Math.floor(p.anim * 8) % 2;
    if (p.spr === 'petRabbit' && !scene.float) yo = -Math.round(2 * Math.sin(p.anim * Math.PI * 4) ** 2);
    if (p.spr === 'petFrog' && !scene.float) yo = -Math.round((fx.rainI > 0.2 ? 3.5 : 2.6) * Math.sin(p.anim * Math.PI * 4) ** 2);
    if (p.spr === 'petTit' && !scene.float) yo = -Math.round(2.1 * Math.sin(p.anim * Math.PI * 5) ** 2);
    if (p.spr === 'petSquirrel' && !scene.float) yo = -Math.round(1.6 * Math.sin(p.anim * Math.PI * 4.5) ** 2);
    if ((p.spr === 'petDuck' || p.spr === 'petPenguin' || p.spr === 'petSheep') && !scene.float) yo = -f;
  } else if (p.state === 'sit' && frames[2]) {
    f = frames[3] && (time + p.x * .04) % 2.8 < .28 ? 3 : 2;
  } else if (p.state === 'idle' && p.spr === 'petCapybara' && scene.id === 'pond' && p.y >= 163) {
    f = capybaraNeighbor(p) ? 2 : 3;
  } else if (p.state === 'idle' && frames[4] && Math.floor(time * 9) % 15 < 4) {
    f = Math.floor(time * 9) % 2 ? 4 : 0;
  }
  else if (p.state === 'react') { if (Math.floor(time * 10) % 2) yo = -1; }
  else if (p.state === 'drag') yo = -5;
  /* 失重的场景（空间站）里宠物不落地：没有脚下的影子，自己上下轻轻地漂 */
  if (scene.float) yo += petFloatBob(p);
  if (p.joyT > 0) yo -= Math.round(Math.abs(Math.sin(p.joyT * Math.PI * 3.5)) * 2.4);
  if (p.munchT > 0) yo += Math.floor(p.munchT * 14) % 2;
  const own = p.interaction;
  if (own && !own.stop && (own.kind === 'nap' || own.kind === 'shelter') && frames[3]) f=3;
  if (petDecorSleepFrame(p) && frames[3]) f = 3;
  /* 出现和隐藏时以脚底为锚点缩放，像从地里弹出来、缩回去 */
  const k = p.vis < 1 ? Math.max(0.12, p.vis * p.vis * (3 - 2 * p.vis)) : 1;
  const img = frames[f];
  const { x, y, hidden } = petRenderPose(p);
  if (hidden) return;
  const { dx,dy } = petInteractionOffset(p);
  g.save();
  g.translate(Math.round(x+dx), Math.round(y+yo+dy));
  if (p.facing < 0) g.scale(-1, 1);
  if (k !== 1) g.scale(k, k);
  g.drawImage(img, -(img.width >> 1), -img.height);
  if (p.shoreSnack) drawShorePetMeal(g, p);
  if (p.cabinCoffee) drawCabinPetCoffee(g, p, time);
  if (p.gardenTea) drawGardenPetTea(g, p, time);
  scene.environment?.drawPetAccessory?.(g, p, fx, img);
  drawPetWindDetail(g,p,img);
  drawPetInteractionAccessory(g,p,img);
  scene.petGear?.(g, p, img);
  if (typeof drawPetFestivalGear === 'function') drawPetFestivalGear(g, p, img, f);
  g.restore();
}
function drawPet(p) {
  if (p.vis < .02) return;
  const img = SPR[p.spr][0], h = img.height;
  const { x, y, overWater, shadow = true } = petRenderPose(p);
  const box={ x: x - 9, y: y - h - 5, w: 18, h: h + 8 };
  const masks = petForeground(p,box);
  if (!scene.float && !p.seat && !overWater && shadow) {
    const groundY = p.gardenTea ? y : p.y;
    drawPetLayer(ctx, masks, g => groundShadow(p.x + 1, groundY + 1, Math.max(7, img.width - 4), g), 'multiply');
  }
  drawPetLayer(ctx, masks, g => drawPetSprite(g, p));
  drawPetPeek(ctx,p,box,masks);
}
/* 场景自己每帧要画的东西（scene.overlay，见各场景定义）分三层：
     back  — 压在宠物、动物下面的东西（海浪、锦鲤、窗外的雪）
     front — 盖在宠物上面的东西（落樱）
     glow  — 自己会发光的东西（灯塔光束、照进屋里的阳光），直接画在画面上
   back / front 先画在单独一层上，再按当前时刻的颜色表重新上色：这样海浪、椰子叶、花瓣到了夜里
   会跟着整个画面一起压暗，并且始终只用调色板里的颜色 */
const ovl = makeCanvas(W, H, { willReadFrequently: true });
const PAL_EXACT = new Map(PAL_RGB.map((p, k) => [(p[0] << 16) | (p[1] << 8) | p[2], k]));
const PAL_NEAR_CACHE = new Map();
const PAL_LEN = PAL_RGB.length;
const PAL_R = new Uint8Array(PAL_LEN);
const PAL_G = new Uint8Array(PAL_LEN);
const PAL_B = new Uint8Array(PAL_LEN);
for (let j = 0; j < PAL_LEN; j++) {
  PAL_R[j] = PAL_RGB[j][0]; PAL_G[j] = PAL_RGB[j][1]; PAL_B[j] = PAL_RGB[j][2];
}
function lookupOverlayPalette(rgb) {
  let k = PAL_EXACT.get(rgb);
  if (k !== undefined) return k;
  k = PAL_NEAR_CACHE.get(rgb);
  if (k !== undefined) return k;
  const r = (rgb >> 16) & 255, g = (rgb >> 8) & 255, b = rgb & 255;
  let bd = 1e9, best = 0;
  for (let j = 0; j < PAL_LEN; j++) {
    const dr = PAL_R[j] - r, dg = PAL_G[j] - g, db = PAL_B[j] - b;
    const dd = dr * dr + dg * dg + db * db;
    if (dd < bd) { bd = dd; best = j; }
  }
  if (PAL_NEAR_CACHE.size >= 4096) PAL_NEAR_CACHE.clear();
  PAL_NEAR_CACHE.set(rgb, best);
  return best;
}
const OV = { t: 0, dt: 0, clock: 15, fx: null, byId: null, dn: null, raw: ctx };
function drawOverlay(layer) {
  if (!scene.overlay) return;
  const og = ovl.g, dn = state.dn;
  OV.dt = clamp(time - OV.t, 0, 0.05); OV.t = time; OV.clock = state.clock; OV.fx = fx; OV.byId = itemById; OV.dn = dn;
  if (layer === 'glow') { scene.overlay(null, layer, OV); return; }
  og.clearRect(0, 0, W, H);
  if (!scene.overlay(og, layer, OV)) return;
  if (dn) {
    const img = og.getImageData(0, 0, W, H), d = img.data, T = dn.table;
    const u32 = new Uint32Array(d.buffer), hasSnow = Boolean(dn.snowTable);
    for (let p = 0, n = u32.length; p < n; p++) {
      if (!u32[p]) continue;
      const i = p << 2;
      const a = d[i + 3];
      if (!a) continue;
      if (a < 128) { d[i + 3] = 0; continue; }
      const k = lookupOverlayPalette((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]);
      const colors = hasSnow ? snowMaterialTable(dn, k, p) : T;
      const c3 = k * 3;
      d[i] = colors[c3]; d[i + 1] = colors[c3 + 1]; d[i + 2] = colors[c3 + 2]; d[i + 3] = 255;
    }
    og.putImageData(img, 0, 0);
  }
  ctx.drawImage(ovl.c, 0, 0);
}
const farmChimeLayer = makeCanvas(25, 22);
function drawSceneChime(g, x, y, swing, depth, bend) {
  fx.chimeMask = drawPetOccluder(g, farmChimeLayer, x - 12, y - 4, depth,
    layer => drawChime(layer, 12, 4, time, swing, bend));
}
function render() {
  const dn = state.dn;
  const festival = activeSceneFestival();
  if (fx.farm) prepareFarmSeasonTree(fx, dn.season);
  if (scene===CAMP) prepareCampSeasonTrees(dn.season);
  const treeSkyMask = scene === GARDEN || scene === POND ? prepareSeasonTreeCaster(scene,dn.season) : null;
  const cloudCover = scene.weatherProfile?.wet?fx.weatherView.cloud:fx.farm?.cloudCover??fx.environment?.cloudCover;
  drawBg(scene, scene.wetBg ? Math.round(fx.wet * 16) : 16, dn?.table,
    dn && Math.round(dn.h * 6) + '|' + dn.season.key + '|' + (dn.snowLevel ?? 0), cloudCover, dn);
  ctx.drawImage(bg.c, 0, 0);
  if (fx.farm) {
    drawFarmSeasonGround(ctx, dn);
    drawFarmWater(ctx);
    drawFarmTracks(ctx, fx.farm.yard.tracks, dn);
  }
  scene.environment?.ground?.(ctx, fx, itemById, time, dn);
  if (dn) {
    drawWeatherShade(ctx,scene,fx,dn);
    /* 日月星星画在单独一层，被房子和树挡住的部分擦掉，所以太阳是从屋顶后面升起来的 */
    const sg = skyLayer.g;
    sg.clearRect(0, 0, W, H);
    const hasOutdoorFestSky = fx.farm || (typeof SCENE_FESTIVAL_LAYOUTS !== 'undefined' && !!SCENE_FESTIVAL_LAYOUTS[scene.id]?.outdoor);
    drawSkyBodies(sg, scene, dn, time, !hasOutdoorFestSky || festival !== 'midautumn' || dn.lit <= .15);
    if (scene.paintClouds) scene.paintClouds(sg, time, dn, cloudCover ?? 0);
    else if(scene.weatherProfile?.wet&&cloudCover>.02)FARM.paintClouds(sg,time,dn,cloudCover);
    drawWeatherThunder(sg,scene,itemById.thunder?.flashT??0);
    if (typeof drawFestivalSkyFireworks === 'function') drawFestivalSkyFireworks(sg, dn);
    sg.globalCompositeOperation = 'destination-out';
    sg.drawImage(skyMask.c, 0, 0);
    if (fx.farm) sg.drawImage(fx.farm.seasonTreeMask.image, 0, 0);
    if (treeSkyMask) sg.drawImage(treeSkyMask,0,0);
    if (scene===CAMP) for(const tree of campSeasonTreeLayers)sg.drawImage(tree.c,0,0);
    sg.globalCompositeOperation = 'source-over';
    ctx.drawImage(skyLayer.c, 0, 0);
    if (fx.seasonSteps) drawSceneSeasonSurfaces(ctx,scene,dn,fx);
    if (scene.castShadows !== false) drawShadows(ctx, scene, dn.shadow, dn.lit, itemById);
    drawFormShade(ctx, scene, dn.shadow);
    /* 夜里窗户自动亮灯 */
    if (dn.lit > 0.02) {
      ctx.globalAlpha = dn.lit;
      for (const w of scene.windows || []) {
        rect(ctx, w.x, w.y, w.w, w.h, PAL.y);
        rect(ctx, w.x, w.y, 2, w.h, PAL.e); rect(ctx, w.x + w.w - 2, w.y, 2, w.h, PAL.e);
        rect(ctx, w.x, w.y + w.h - 2, w.w, 2, PAL.e);
        rect(ctx, w.x + (w.w >> 1), w.y, 1, w.h, PAL.w); rect(ctx, w.x, w.y + (w.h >> 1), w.w, 1, PAL.w);
      }
      ctx.globalAlpha = 1;
    }
  }
  if(scene===CABIN||scene===GLASS_HALL)drawWeatherWindow(ctx,scene,fx,dn,time);
  drawOverlay('back');
  if (fx.farm) drawFarmFestivalDecor(ctx, time, dn);
  else if (festival !== 'none') {
    if (typeof drawSceneFestivalArt === 'function') drawSceneFestivalArt(ctx, scene.id, festival, time, fx);
    else if (typeof ensureFestivalDecorLoaded === 'function') ensureFestivalDecorLoaded();
  }
  drawWeatherSurfaces(ctx,scene,fx,time);
  paintSceneMoment(ctx,'back');
  if (scene===POND) drawPondSeasonSnow(ctx,dn);
  if (fx.farm) {
    drawFarmYardDetails(ctx, fx.farm.yard, pets, fx.rainI, fx.farm.wind, time, dn);
    fx.farm.birdMask = drawFarmBird(ctx, fx.farm.yard.bird);
    drawFarmSeasonFlowers(ctx, fx.farm.flowers, dn);
    if (fx.farm.worm.hunter?.state !== 'peck' || fx.farm.worm.hunter.peckTime < .54) {
      drawFarmWorm(ctx, fx.farm.worm, time);
    }
    drawFarmWell(ctx);
    drawFarmRunoff(ctx);
  }
  const train = itemById.train;
  if (train && train.trainT > 0) drawTownTrain(ctx, scene, train.trainT);
  if (scene.glass) drawTownGlass(ctx, scene, itemById, time, dn ? dn.lit : 1, state.clock);
  /* 水面流动的短线：scene.stream = [起始行, 结束行]；场景自己画水流的话设为 false */
  for (const it of items) {
    if (!it.def.bed.includes('stream') || scene.stream === false) continue;
    const s = scene.stream || (scene.id === 'camp' ? [164, 179] : [112, 118]);
    drawStream(ctx, s[0], s[1], time, scene.id, it.vis);
  }
  for (const it of items) if (it.def.chime) {
    const swing = it.vis * ((fx.farm ? .08 : .25) + it.excite * .5 + it.disp * .4);
    if (fx.farm || scene.chimeDepth) drawSceneChime(ctx, it.def.x, it.def.y - 10, swing,
      scene.chimeDepth ?? farmTreeDepth, fx.farm?.chimeBend ?? fx.environment?.wind ?? 0);
    else drawChime(ctx, it.def.x, it.def.y - 10, time, swing);
  }

  const list = [];
  if (fx.farm) {
    for (const prop of farmFestivalGroundProps[festival] || []) list.push({ y: prop.y, festivalProp: prop });
    const calendarProp = farmCalendarFestivalProps[festival];
    if (calendarProp) list.push({ y: calendarProp.y, festivalProp: calendarProp });
  } else if (typeof getSceneFestivalGroundProps === 'function') {
    for (const prop of getSceneFestivalGroundProps(scene.id, festival, time, dn, fx)) {
      list.push({ y: prop.y, festivalProp: prop });
    }
  }
  for (const animal of fx.animals) {
    if (animal.home.layer !== 'window') list.push({ y: animal.kind.pose(animal, fx).y, animal });
  }
  for (const it of items) {
    if (!it.def.npc && !it.def.fire) continue;
    if (it.def.present && !it.def.present(fx)) continue;
    // 小院的鸡会各自走动，和宠物一样按当前脚底位置排序。
    if ((scene === SEA && it === itemById.gulls) ||
        (fx.farm && (it === itemById.dog || it === itemById.hen))) {
      for (const n of it.npcs) list.push({ y: n.y, n, it });
      continue;
    }
    list.push({ y: it.def.fire ? it.def.y + 3 : it.def.y, it });
  }
  pets.forEach(p => list.push({ y: p.y, p }));
  for (const tr of toyState.treats) list.push({ y: tr.y, tr });
  for (const ball of toyState.balls) list.push({ y: ball.y, ball });
  for (const d of decorState.items) {
    const underPet = d.def.layered || d.id === 'cushion' || d.id === 'trampoline' || d.id === 'seesaw' || d.id === 'picnic';
    list.push({ y: d.y - (underPet ? 1.5 : 0.1), decor: d, part: d.def.layered ? 'back' : 'all' });
    if (d.def.layered) list.push({ y: d.y + 0.5, decor: d, part: 'front' });
  }
  if (scene === TOWN) {
    const { umbrella, takeaway, crowd } = fx.environment.life;
    for (const walker of [umbrella, takeaway, ...crowd]) if (walker) list.push({ y: walker.y, walker });
  }
  const squirrel = scene === CAMP ? fx.environment.wildlife.squirrel : null;
  if (squirrel) list.push({ y: squirrel.y, squirrel });
  const beachBall = scene === SEA && !(fx.moment?.playing && fx.moment.def.id==='beach-ball-pass') ? fx.environment.beachBall : null;
  if (beachBall) list.push({ y: beachBall.y, beachBall });
  list.sort((a, b) => a.y - b.y);
  for (const e of list) {
    if (e.animal) { drawSceneAnimal(ctx, e.animal, fx); continue; }
    if (e.squirrel) { drawCampSquirrel(ctx, scene, e.squirrel); continue; }
    if (e.beachBall) {
      const ball = e.beachBall, box = { x: ball.x - 5, y: ball.y - 9, w: 11, h: 11 };
      const masks = petMasksInFront(scene, ball, fx.petSway || 0, box);
      drawPetLayer(ctx, masks, g => drawSeaBeachBall(g, ball, dn?.table));
      continue;
    }
    if (e.walker) { drawTownWalker(ctx, scene, e.walker); continue; }
    if (e.festivalProp) { e.festivalProp.draw(ctx, time, dn ? dn.lit : (scene.night > 0.2 ? 0.75 : 0.4)); continue; }
    if (e.tr) { drawToyTreat(ctx, e.tr); continue; }
    if (e.ball) { drawToyBall(ctx, e.ball); continue; }
    if (e.decor) { drawDecorItem(ctx, e.decor, e.part, time); continue; }
    if (e.p) { drawPet(e.p); continue; }
    const it = e.it, d = it.def;
    if (d.fire) {
      drawSpr(ctx, SPR.logs, d.x, d.y + 3, false);
      drawEmbers(ctx, d.x, d.y + 1, it.ember, time);
      /* 火苗跟着开关长出来、缩回去 */
      if (it.vis > 0.03) {
        const job=fx.moment;
        const fireBoost=scene===CABIN && job?.def.id==='carry-firewood' && job.playing ?
          .7*Math.sin(Math.PI*smooth01((job.age/job.def.duration-.81)/.19)) : 0;
        drawFire(ctx,d.x,d.y-1,time,d.fire.big,fx,3*it.vis+fireBoost*3,1/60,it.vis+fireBoost);
      }
    } else {
      for (const n of e.n ? [e.n] : it.npcs) {
        if (fx.farm && it === itemById.dog) {
          drawFarmShelteredDog(n, it.excite, fx.farm.shelter);
        } else if (fx.farm && it === itemById.cat) {
          drawFarmCat(n, it.excite, fx.farm);
        } else if (scene.npcOcclusion?.includes(d.id)) {
          drawPetLayer(ctx, npcForeground(it, n), layer => drawNpc(n, it.excite, layer));
        } else drawNpc(n, e.n?.perch ? 0 : it.excite);
      }
    }
  }
  if (fx.farm?.worm.hunter?.state === 'peck' && fx.farm.worm.hunter.peckTime >= .54) {
    drawFarmWorm(ctx, fx.farm.worm, time);
  }
  /* 萤火虫天黑以后才看得见 */
  if (fx.flies.length && !(dn && dn.lit < 0.05)) {
    const ff = itemById.firefly;
    ctx.globalAlpha = (dn ? dn.lit : 1) * (ff ? ff.vis : 1) * (1-fx.season.winter*.95);
    for (const f of fx.flies) if (Math.sin(f.p * 3) > 0.55) px(ctx, f.x, f.y, PAL.y);
    ctx.globalAlpha = 1;
  }
  drawEffects(ctx, scene, fx, time);
  drawWeatherRain(ctx,scene,fx,time);
  if (fx.farm) drawFarmSeasonAir(ctx, dn, time, fx.farm.snowfall);
  else if (fx.seasonSteps) {
    drawSeasonLeaves(ctx,scene,dn,time,fx.windI);
    drawSceneSnowfall(ctx,dn,time,fx.season.snowfall*(scene.seasons.snowfallScale??1));
  }else if(scene.weatherProfile?.cold)drawSceneSnowfall(ctx,dn,time,fx.season.snowfall*.70);
  scene.environment?.front?.(ctx, fx, itemById, time, dn);
  drawPetInteractionEffects(ctx);
  paintSceneMoment(ctx,'front');
  if (fx.farm) drawFarmSplashes(ctx, fx.farm.splashes);
  drawSmoke(ctx, fx);
  drawNotes(ctx, fx);
  drawOverlay('front');
  for (const r of fx.ripples) {
    ctx.globalAlpha = clamp(r.a, 0, 1) * 0.55;
    ctx.strokeStyle = PAL.w; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, TAU); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  if (marker) {
    const k = Math.floor(marker.t * 12) % 2;
    rect(ctx, marker.x - 3, marker.y - k, 7, 1, PAL.w); rect(ctx, marker.x, marker.y - 3 - k * 0, 1, 1, PAL.w);
  }
  drawOverlay('glow');
  /* 夜里盖一层暗色、再在光源周围挖亮。室内的场景（indoor）白天也留一层很淡的暗色：屋里的亮处来自壁炉和窗户 */
  const nightK = dn ? Math.max(dn.dark * (scene.nightMax ?? 0.5), scene.indoor ? 0.16 : 0) : scene.night;
  drawLights(ctx, scene, time, itemById, nightK, dn ? dn.lit : 1, fx);
  drawDecorGlows(ctx, nightK);
  if (typeof drawFestivalGlows === 'function') drawFestivalGlows(ctx, nightK);
  scene.environment?.glow?.(ctx, fx, itemById, time, dn);
  if (fx.farm && dn.season.winter < .60) drawFarmFireflies(ctx, fx.farm.yard, time);
  drawToyWishesAndHearts(ctx);
  drawDecorParticles(ctx);
  if (typeof drawFestivalParticles === 'function') drawFestivalParticles(ctx);
  if (state.decor && pointerInStage) drawDecorGhost(ctx, state.decor, state.px, state.py);
  if (hover && !dragPet) drawHoverOutline(ctx, hover);
  if (dragPet && moved) {
    const prop=petPropAt(Math.floor(state.px),Math.floor(state.py),true);
    const seat=prop?.dropOverSeat?null:petSeatAt(state.px,state.py,dragPet);
    if (seat) {
      const pose = seat.pose?.(fx);
      const x = Math.round(seat.x + (pose?.dx || 0)), y = Math.round(seat.y + (pose?.dy || 0));
      rect(ctx, x - 3, y, 7, 1, PAL.w);
      px(ctx, x - 4, y - 1, PAL.w);
      px(ctx, x + 4, y - 1, PAL.w);
    } else if(prop) drawHoverOutline(ctx,{action:prop});
  }
  for (const it of items) {
    const d = it.def;
    if (d.ambient) continue;
    if (fx.farm && it === itemById.bird && fx.farm.yard.bird.phase !== 'perch') continue;
    const h = hitRect(it);
    if (it.pinned && !freeMode()) drawSpr(ctx, SPR.pin, h.x + h.w - 2, h.y + 1, false);
  }
  /* 音符标记和鼠标耳朵标记只在宠物模式下出现：手动模式下没有「正在听」这回事 */
  const A = freeMode() ? null : activePet();
  if (A && dragPet !== A) {
    const pose = petRenderPose(A);
    const note = SPR.note, x = pose.x + 8, y = pose.y - SPR[A.spr][0].height - 1 + Math.round(Math.sin(time * 3));
    const masks = petForeground(A, { x: x - note.width / 2 - 1, y: y - note.height - 1, w: note.width + 2, h: note.height + 2 });
    drawPetLayer(ctx, masks, g => drawSpr(g, note, x, y, false));
  }
  /* 鼠标模式：画一个跟着光标的小耳朵标记 */
  if (!A && state.px > 0) {
    const ex = Math.round(state.ear.x), ey = Math.round(state.ear.y);
    outlineRect(ctx, ex - 3, ey - 3, 7, 7, PAL.w); px(ctx, ex, ey, PAL.e);
  }
}

/* ---------- 主循环、节能降频与音频空闲挂起 ---------- */
let last = performance.now(), frames = 0, frameId = 0, frameTimer = 0, backgroundTimer = 0;
let desktopWallpaperActive = false;
let backgroundUpdating = false;
let fpsMode = '60';
const fpsModes = ['high', '60', '30', 'audio'];
let idleThrottleEnabled = true;
let idleRate = 12;
const idleRates = [24, 12, 0];
let lastUserInteraction = performance.now();
let isIdleThrottled = false;
const IDLE_THROTTLE_MS = 10000;
try {
  const savedFps = localStorage.getItem('wn-fps-mode');
  if (fpsModes.includes(savedFps)) fpsMode = savedFps;
  const savedIdle = localStorage.getItem('wn-idle-throttle');
  if (savedIdle === '0') idleThrottleEnabled = false;
  const rate = localStorage.getItem('wn-idle-rate');
  if (rate !== null && idleRates.includes(Number(rate))) idleRate = Number(rate);
} catch (e) {}

const surfaceHidden = () =>
  document.hidden
  || (!desktopWallpaperActive && window.__desktopMinimized === true)
  || (desktopWallpaperActive && window.__desktopWallpaperOccluded === true);
const savingPower = () => idleThrottleEnabled && (isIdleThrottled || desktopWallpaperActive);
const playbackHidden = () => surfaceHidden() || fpsMode === 'audio' || (savingPower() && idleRate === 0);

let memoryTargetLow = false;
function syncMemoryTarget() {
  const low = playbackHidden() || savingPower();
  if (low === memoryTargetLow) return;
  memoryTargetLow = low;
  window.Farm3D?.setLowMemory?.(low);
  if (low) trimScenePaintCache(1);
  // Keep scripts and the audio clock running while WebView2 reclaims caches.
  window.__TAURI__?.core?.invoke?.('set_memory_target', {low}).catch?.(()=>{});
}

function effectiveTargetFps() {
  if (playbackHidden()) return 0;
  if (savingPower()) return idleRate;
  if (fpsMode === '30') return 30;
  if (fpsMode === 'high' && window.Farm3D?.isEnabled()) return 240;
  return 60;
}

// One clock for simulation and drawing. Carry fractional refresh intervals
// forward so a 144 Hz display can deliver 60 frames per second.
let frameDeadline = 0, frameRate = 0;
function sceneFrameDue(now) {
  const fps = effectiveTargetFps();
  if (fps !== frameRate) {
    frameRate = fps;
    frameDeadline = now;
  }
  const frameReady = fps > 0 && now + .5 >= frameDeadline;
  if (frameReady) {
    const period = 1000 / fps;
    // Drop missed frames after a stall instead of queuing catch-up work.
    frameDeadline = (now - frameDeadline >= period ? now : frameDeadline) + period;
  }
  return frameReady;
}

function renderStaticFrameIfAudioOnly() {
  if (backgroundUpdating || !playbackHidden() || surfaceHidden() || !scene || items.some(it => !it.ui)) return;
  if (window.Farm3D?.isEnabled()) {
    syncFarm3dLive();
    window.Farm3D.renderOnce?.();
  } else {
    update(0);
    render();
  }
}

function syncAudioIdleState() {
  if (!AE.ctx) return;
  const anySourceActive = items.some(it => it.on && it.vol > 0.001);
  const silent = Boolean(state.muted || state.volume <= 0.001 || !anySourceActive);
  AE.syncIdleSuspend(silent);
}

function noteUserInteraction() {
  lastUserInteraction = performance.now();
  if (isIdleThrottled && !desktopWallpaperActive) {
    isIdleThrottled = false;
    if (fpsMode !== 'audio' && !surfaceHidden()) syncPlaybackVisibility();
  }
}
for (const ev of ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart']) {
  window.addEventListener(ev, noteUserInteraction, { passive: true });
}

function advanceScene(elapsed, dt) {
  time += dt;
  updateClockMotion(elapsed);
  updateSeasonMotion(elapsed);
  update(dt);
  AE.checkAudioHealth();
}
function requestSceneFrame() {
  frameTimer = 0;
  frameId = requestAnimationFrame(frame);
}
function queueSceneFrame() {
  // Sleep between low-rate frames instead of polling the monitor at 144+ Hz.
  const wait = frameDeadline - performance.now() - 4;
  if (frameRate <= 30 && wait > 5) frameTimer = setTimeout(requestSceneFrame, wait);
  else requestSceneFrame();
}
function frame(now) {
  frameId = 0;
  if (playbackHidden()) return;
  if (idleThrottleEnabled && !desktopWallpaperActive && !isIdleThrottled
      && now - lastUserInteraction >= IDLE_THROTTLE_MS) {
    isIdleThrottled = true;
    if (idleRate === 0) return syncPlaybackVisibility();
    syncMemoryTarget();
  }
  if (!sceneFrameDue(now)) {
    queueSceneFrame();
    return;
  }
  const elapsed = Math.max(0, (now - last) / 1000);
  const dt = Math.min(elapsed, savingPower() ? .12 : .05);
  last = now;
  advanceScene(Math.min(elapsed, 1), dt);
  const in3d = window.Farm3D?.isEnabled();
  if (in3d) {
    syncFarm3dLive();
    const budget = !savingPower() ? Infinity : idleRate === 24 ? 1600*900 : 1280*720;
    if(NativeWall.active())NativeLoops.tick();
    else {
      window.Farm3D.renderAt(now, budget);
      if(desktopWallpaperActive)NativeWall.request();
    }
  }
  else render();
  frames++;
  queueSceneFrame();
}
function backgroundTick() {
  if (!playbackHidden()) return;
  const now = performance.now();
  const elapsed = Math.min(Math.max(0, (now - last) / 1000), 1);
  last = now;
  // 不绘图；低频更新宠物、天气和间歇音效。
  NativeLoops.advanceClock(elapsed);
  backgroundUpdating = true;
  try {
    if (AE.idleSuspended) {
      updateClockMotion(elapsed);
      updateSeasonMotion(elapsed);
    } else {
      advanceScene(elapsed, Math.min(elapsed, 0.1));
      NativeLoops.tick();
      AE.resume();
    }
  } finally {
    backgroundUpdating = false;
  }
  backgroundTimer = setTimeout(backgroundTick, AE.idleSuspended ? 1000 : 100);
}
function syncPlaybackVisibility() {
  cancelAnimationFrame(frameId);
  clearTimeout(frameTimer);
  clearTimeout(backgroundTimer);
  frameId = frameTimer = backgroundTimer = 0;
  last = performance.now();
  frameRate = 0;
  const hidden = playbackHidden();
  syncMemoryTarget();
  NativeLoops.visibility();
  window.Farm3D?.setPaused(hidden || NativeWall.active(), hidden || NativeWall.active());
  if (hidden) {
    renderStaticFrameIfAudioOnly();
    // Active Web Audio nodes keep their own buffers during cache eviction.
    if (typeof trimRecordingCache === 'function') {
      const keep = new Set();
      for (const it of items) {
        if (!it.on) continue;
        const g = recordingGroup(it.def);
        if (g?.selected) keep.add(g.selected);
      }
      trimRecordingCache(keep, 0);
    }
    if (AE.ctx) backgroundTimer = setTimeout(backgroundTick, 100);
  } else {
    if (!AE.idleSuspended) AE.resume();
    requestSceneFrame();
  }
}
document.addEventListener('visibilitychange', () => {
  syncPlaybackVisibility();
  if (!document.hidden) AE.checkAudioHealth();
});
window.addEventListener('desktopvisibilitychange', syncPlaybackVisibility);
window.addEventListener('blur', () => {
  if (!desktopWallpaperActive && idleThrottleEnabled && !isIdleThrottled && fpsMode !== 'audio') {
    isIdleThrottled = true;
    syncPlaybackVisibility();
  }
});
window.addEventListener('focus', () => {
  noteUserInteraction();
  if (!AE.idleSuspended) AE.resume();
  AE.checkAudioHealth();
});
const wrap = document.getElementById('wrap');
const panelEl = document.getElementById('panel');
const stageEl = document.getElementById('stage');
const sidebarTopEl = panelEl?.querySelector('.sidebar-top');
const tabs = document.getElementById('tabs');
const sidebarToggle = document.getElementById('sidebarToggle');
const sidebarContent = document.getElementById('sidebarContent');
const sidebarTabs = [...sidebarContent.querySelectorAll('[role="tab"]')];
const soundHelp = document.getElementById('hint');
const themePopover = document.getElementById('themePopover');
const immersiveToggle = document.getElementById('immersiveToggle');
const immersiveIcon = document.getElementById('immersiveIcon');
const immersiveLabel = document.getElementById('immersiveLabel');
const wallpaperToggle = document.getElementById('wallpaperToggle');
const desktopWallpaperAvailable = /Windows/.test(navigator.userAgent) && typeof window.__TAURI__?.core?.invoke === 'function';
let sidebarOpen = true;
let immersiveMode = false;
let sidebarBeforeImmersive = true;
let immersiveFullscreen = false;
let desktopWallpaperBusy = false;
let stageFlipAnim = null;
let panelFlipAnim = null;
const prefersReducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
stageEl?.addEventListener('animationend', e => {
  if (e.animationName === 'scene-breath') stageEl.classList.remove('scene-switching');
});

function currentFullscreenElement() {
  return document.fullscreenElement || document.webkitFullscreenElement || null;
}

function enterScreenFullscreen() {
  const root = document.documentElement;
  const req = root.requestFullscreen || root.webkitRequestFullscreen;
  if (!req || currentFullscreenElement()) return;
  try {
    const result = req.call(root, { navigationUI: 'hide' });
    if (result && typeof result.catch === 'function') result.catch(() => { /* 浏览器阻止全屏时保持网页内沉浸模式 */ });
  } catch (err) { /* 忽略不支持的选项或环境 */ }
}

function exitScreenFullscreen() {
  const exit = document.exitFullscreen || document.webkitExitFullscreen;
  if (!exit || !currentFullscreenElement()) return;
  try {
    const result = exit.call(document);
    if (result && typeof result.catch === 'function') result.catch(() => { /* 忽略 */ });
  } catch (err) { /* 忽略 */ }
}

function closeSidebarPopovers() {
  for (const el of [
    soundHelp,
    themePopover,
    document.getElementById('recipePopover'),
    document.getElementById('sharePopover'),
    document.getElementById('festivalPopover'),
    sidebarContent.querySelector('.recording-picker:popover-open'),
  ]) {
    if (el?.matches?.(':popover-open')) el.hidePopover();
  }
}

function setSidebarOpen(open, { animate = true } = {}) {
  const next = !!open;
  if (!next) closeSidebarPopovers();
  if (!animate) wrap.classList.add('no-motion');
  sidebarOpen = next;
  wrap.classList.toggle('sidebar-collapsed', !sidebarOpen);
  sidebarContent.inert = !sidebarOpen;
  if (sidebarTopEl) sidebarTopEl.inert = !sidebarOpen;
  sidebarToggle.setAttribute('aria-expanded', sidebarOpen);
  sidebarToggle.title = sidebarOpen ? '收起侧栏' : '展开侧栏';
  sidebarToggle.setAttribute('aria-label', sidebarToggle.title);
  if (sidebarOpen || !immersiveMode) wrap.classList.remove('edge-near');
  if (!animate) {
    void wrap.offsetWidth;
    wrap.classList.remove('no-motion');
  }
}

function setImmersive(on, syncFullscreen = true) {
  const next = !!on;
  if (immersiveMode === next) return;
  const shouldAnimate = !prefersReducedMotion() && !desktopWallpaperActive && !!stageEl?.animate;
  const firstRect = shouldAnimate ? stageEl.getBoundingClientRect() : null;
  const wasSidebarOpen = sidebarOpen;
  if (stageFlipAnim) { stageFlipAnim.cancel(); stageFlipAnim = null; }
  if (panelFlipAnim) { panelFlipAnim.cancel(); panelFlipAnim = null; panelEl?.classList.remove('panel-sliding-out'); }

  immersiveMode = next;
  wrap.classList.toggle('immersive', immersiveMode);
  wrap.classList.remove('edge-near', 'exit-near');
  immersiveToggle.setAttribute('aria-pressed', immersiveMode);
  immersiveToggle.title = immersiveMode ? '退出全屏沉浸模式 (Esc)' : '全屏沉浸模式';
  immersiveToggle.setAttribute('aria-label', immersiveToggle.title);
  immersiveIcon.setAttribute('href', immersiveMode ? '#i-compress' : '#i-expand');
  immersiveLabel.textContent = immersiveMode ? '退出沉浸' : '沉浸';
  wallpaperToggle.hidden = !immersiveMode || !desktopWallpaperAvailable || desktopWallpaperActive;
  if (immersiveMode) {
    sidebarBeforeImmersive = wasSidebarOpen;
    setSidebarOpen(false, { animate: false });
    if (syncFullscreen) enterScreenFullscreen();
  } else {
    immersiveFullscreen = false;
    if (syncFullscreen) exitScreenFullscreen();
    setSidebarOpen(sidebarBeforeImmersive, { animate: false });
  }

  if (shouldAnimate && firstRect) {
    const lastRect = stageEl.getBoundingClientRect();
    const dx = (firstRect.left + firstRect.width / 2) - (lastRect.left + lastRect.width / 2);
    const dy = (firstRect.top + firstRect.height / 2) - (lastRect.top + lastRect.height / 2);
    const sx = firstRect.width / Math.max(1, lastRect.width);
    const sy = firstRect.height / Math.max(1, lastRect.height);
    if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5 || Math.abs(sx - 1) > 0.004 || Math.abs(sy - 1) > 0.004) {
      stageFlipAnim = stageEl.animate([
        {
          transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`,
          borderRadius: immersiveMode ? '10px' : '0px',
          boxShadow: immersiveMode ? '0 14px 44px rgba(0, 0, 0, .36)' : '0 0 0 rgba(0, 0, 0, 0)',
        },
        {
          transform: 'translate(0px, 0px) scale(1, 1)',
          borderRadius: immersiveMode ? '0px' : '10px',
          boxShadow: immersiveMode ? '0 0 0 rgba(0, 0, 0, 0)' : '0 14px 44px rgba(0, 0, 0, .36)',
        },
      ], {
        duration: immersiveMode ? 440 : 420,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      });
      stageFlipAnim.onfinish = stageFlipAnim.oncancel = () => { stageFlipAnim = null; };
    }
    if (panelEl?.animate) {
      if (immersiveMode && wasSidebarOpen) {
        panelEl.classList.add('panel-sliding-out');
        panelFlipAnim = panelEl.animate([
          { transform: 'translateX(0px)', opacity: 1 },
          { transform: 'translateX(calc(-100% - 14px))', opacity: 0.25 },
        ], {
          duration: 340,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        });
        panelFlipAnim.onfinish = panelFlipAnim.oncancel = () => {
          panelEl.classList.remove('panel-sliding-out');
          panelFlipAnim = null;
        };
      } else if (!immersiveMode && sidebarBeforeImmersive) {
        panelFlipAnim = panelEl.animate([
          { transform: 'translateX(calc(-100% - 18px))', opacity: 0.25 },
          { transform: 'translateX(0px)', opacity: 1 },
        ], {
          duration: 400,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        });
        panelFlipAnim.onfinish = panelFlipAnim.oncancel = () => { panelFlipAnim = null; };
      }
    }
  }
}

function handleFullscreenChange() {
  const active = !!currentFullscreenElement();
  if (desktopWallpaperBusy || desktopWallpaperActive) {
    immersiveFullscreen = active;
    return;
  }
  if (active) {
    if (immersiveMode) immersiveFullscreen = true;
  } else if (immersiveFullscreen && immersiveMode) {
    immersiveFullscreen = false;
    setImmersive(false, false);
  }
}
document.addEventListener('fullscreenchange', handleFullscreenChange);
document.addEventListener('webkitfullscreenchange', handleFullscreenChange);

function syncDesktopWallpaper(active, interrupted = false) {
  const changed = active !== desktopWallpaperActive;
  desktopWallpaperActive = active;
  if (changed && !active) {
    lastUserInteraction = performance.now();
    isIdleThrottled = false;
  }
  if (!active) window.__desktopWallpaperOccluded = false;
  wrap.classList.toggle('desktop-wallpaper', active);
  wallpaperToggle.setAttribute('aria-pressed', active);
  wallpaperToggle.hidden = !immersiveMode || !desktopWallpaperAvailable || active;
  if (changed && !active) setImmersive(false, false);
  if (changed && !active) NativeWall.reset();
  if (changed) syncPlaybackVisibility();
  if (changed && active) NativeWall.request();
  if (interrupted) showToast('桌面背景层发生变化，已返回应用。');
}
window.addEventListener('desktopwallpaperchange', ({detail}) => syncDesktopWallpaper(detail.active, detail.interrupted));
wallpaperToggle.addEventListener('click', async () => {
  if (!desktopWallpaperAvailable || desktopWallpaperBusy || !immersiveMode) return;
  desktopWallpaperBusy = true;
  wallpaperToggle.disabled = true;
  try {
    if (currentFullscreenElement()) {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      await exit.call(document);
    }
    const active = await window.__TAURI__.core.invoke('set_desktop_wallpaper', {enabled: true});
    syncDesktopWallpaper(active);
  } catch (error) {
    showToast(String(error), 4800);
  } finally {
    desktopWallpaperBusy = false;
    wallpaperToggle.disabled = false;
  }
});

function selectSidebarTab(selected) {
  closeSidebarPopovers();
  for (const tab of sidebarTabs) {
    const active = tab === selected;
    tab.tabIndex = active ? 0 : -1;
    tab.setAttribute('aria-selected', active);
    document.getElementById(tab.getAttribute('aria-controls')).hidden = !active;
  }
}

setSidebarOpen(!matchMedia('(max-width: 760px)').matches, { animate: false });
sidebarToggle.addEventListener('click', () => setSidebarOpen(!sidebarOpen));
immersiveToggle.addEventListener('click', () => setImmersive(!immersiveMode));

/* 沉浸模式下：左侧显现侧栏把手，右上角显现半透明退出按钮，右下角显现轻互动快捷胶囊，离开自动隐藏 */
const EDGE_REVEAL_X = 72, EDGE_HIDE_X = 96;
const EXIT_REVEAL_RIGHT = desktopWallpaperAvailable ? 280 : 160, EXIT_REVEAL_TOP = 96;
const EXIT_HIDE_RIGHT = 190, EXIT_HIDE_TOP = 120;
const TOY_REVEAL_RIGHT = 220, TOY_REVEAL_BOTTOM = 110;
const TOY_HIDE_RIGHT = 260, TOY_HIDE_BOTTOM = 140;
const toyDockEl = document.getElementById('toyDock');
let touchEdgeTimer = 0, touchExitTimer = 0;
window.addEventListener('pointermove', e => {
  if (!immersiveMode) return;
  if (!sidebarOpen) {
    if (e.clientX <= EDGE_REVEAL_X) {
      wrap.classList.add('edge-near');
    } else if (e.clientX > EDGE_HIDE_X && !sidebarToggle.matches(':hover')) {
      wrap.classList.remove('edge-near');
    }
  }
  const fromRight = window.innerWidth - e.clientX;
  const fromBottom = window.innerHeight - e.clientY;
  if (fromRight <= EXIT_REVEAL_RIGHT && e.clientY <= EXIT_REVEAL_TOP) {
    wrap.classList.add('exit-near');
  } else if ((fromRight > Math.max(EXIT_HIDE_RIGHT, EXIT_REVEAL_RIGHT) || e.clientY > EXIT_HIDE_TOP) &&
      !immersiveToggle.parentElement.matches(':hover')) {
    wrap.classList.remove('exit-near');
  }
  if (fromRight <= TOY_REVEAL_RIGHT && fromBottom <= TOY_REVEAL_BOTTOM) {
    wrap.classList.add('toy-near');
  } else if ((fromRight > TOY_HIDE_RIGHT || fromBottom > TOY_HIDE_BOTTOM) && !toyDockEl?.matches(':hover')) {
    wrap.classList.remove('toy-near');
  }
});
window.addEventListener('pointerdown', e => {
  if (e.pointerType !== 'touch' || !immersiveMode) return;
  if (!sidebarOpen) {
    clearTimeout(touchEdgeTimer);
    if (e.clientX <= 48) {
      wrap.classList.add('edge-near');
      touchEdgeTimer = setTimeout(() => wrap.classList.remove('edge-near'), 3000);
    } else if (e.target !== sidebarToggle && !sidebarToggle.contains(e.target)) {
      wrap.classList.remove('edge-near');
    }
  }
  clearTimeout(touchExitTimer);
  if (window.innerWidth - e.clientX <= 128 && e.clientY <= 80) {
    wrap.classList.add('exit-near');
    touchExitTimer = setTimeout(() => wrap.classList.remove('exit-near'), 3000);
  } else if (e.target !== immersiveToggle && !immersiveToggle.contains(e.target)) {
    wrap.classList.remove('exit-near');
  }
});
const clearImmersiveProximity = () => wrap.classList.remove('edge-near', 'exit-near', 'toy-near');
document.documentElement.addEventListener('mouseleave', clearImmersiveProximity);
window.addEventListener('blur', clearImmersiveProximity);

sidebarTabs.forEach((tab, index) => {
  tab.addEventListener('click', () => selectSidebarTab(tab));
  tab.addEventListener('keydown', e => {
    const count = sidebarTabs.length;
    const destinations = { ArrowLeft: (index + count - 1) % count, ArrowRight: (index + 1) % count, Home: 0, End: count - 1 };
    const next = sidebarTabs[destinations[e.key]];
    if (!next) return;
    e.preventDefault();
    selectSidebarTab(next);
    next.focus();
  });
});
document.getElementById('panel').addEventListener('keydown', e => {
  if (e.key !== 'Escape' || !sidebarOpen ||
      sidebarContent.querySelector(':is(.recording-picker:popover-open, select:open)') ||
      soundHelp.matches(':popover-open') || themePopover.matches(':popover-open') ||
      recipePopover?.matches(':popover-open') || sharePopover?.matches(':popover-open') ||
      festivalPopoverEl?.matches(':popover-open')) return;
  e.preventDefault();
  setSidebarOpen(false);
  sidebarToggle.focus();
});
window.addEventListener('keydown', e => {
  if (e.defaultPrevented || e.key !== 'Escape' || document.querySelector('dialog[open]')) return;
  if (state.decor) {
    e.preventDefault();
    setDecorMode(null);
    return;
  }
  if (state.toy) {
    e.preventDefault();
    setToyMode(null);
    return;
  }
  if (!immersiveMode || sidebarOpen) return;
  e.preventDefault();
  setImmersive(false);
  immersiveToggle.focus();
});

SCENES.forEach(s => {
  const b = document.createElement('button');
  const preview = document.createElement('img');
  preview.loading = 'lazy';
  preview.decoding = 'async';
  if(scenePreviews[s.id])preview.src=scenePreviews[s.id];
  preview.alt = '';
  preview.draggable = false;
  const name = document.createElement('span');
  name.textContent = s.name;
  b.append(preview, name);
  b.dataset.id = s.id;
  b.addEventListener('click', () => {
    if (s.id !== state.sceneId) loadScene(s.id);
  });
  tabs.appendChild(b);
});
setMode(state.mode);
document.getElementById('roam').addEventListener('change', e => { state.roam = e.target.checked; });
document.querySelectorAll('#mode button').forEach(b => b.addEventListener('click', () => setMode(b.dataset.m)));
/* 昼夜转盘：保留拖动中的连续偏移，只在显示和渲染时折回当天。 */
const clockDial = document.getElementById('clockDial');
const clockLabel = document.getElementById('clockLabel');
const clockIcon = document.getElementById('clockIcon');
const clockModeEl = document.getElementById('clockMode');
const dayMinutes = 24 * 60;
let clockDrag = null;
let clockMinutes = state.clock * 60;
let clockTarget = clockMinutes;
function realClockHour() {
  const d = new Date();
  return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
}
function setClockMode(mode, persist = true) {
  if (!['fixed', 'realtime', 'flow'].includes(mode)) return;
  state.clockMode = mode;
  document.querySelectorAll('#clockMode button').forEach(b => b.setAttribute('aria-pressed', b.dataset.clockMode === mode));
  if (mode === 'realtime' && scene?.daynight) {
    clockTarget = clockMinutes + clockDelta(realClockHour() * 60 - clockMinutes);
  }
  if (persist) {
    try { localStorage.setItem('wn-clock-mode', mode); } catch (e) { /* 忽略 */ }
  }
}
document.querySelectorAll('#clockMode button').forEach(b => b.addEventListener('click', () => {
  setClockMode(b.dataset.clockMode);
  const tipMap = { fixed: '时钟已固定', realtime: '已同步设备真实时间', flow: '昼夜自动流转中（约 12 分钟一天）' };
  showToast(tipMap[b.dataset.clockMode]);
}));
setClockMode(state.clockMode, false);
const festivalRowEl = document.getElementById('festivalRow');
const festivalPopoverEl = document.getElementById('festivalPopover');
const festivalCurrentLabelEl = document.getElementById('festivalCurrentLabel');
function syncFestivalUi() {
  if (!festivalRowEl) return;
  const supported = typeof sceneSupportsFestival === 'function' && sceneSupportsFestival(scene?.id);
  festivalRowEl.hidden = !supported;
  if (!supported && festivalPopoverEl?.matches(':popover-open')) {
    try { festivalPopoverEl.hidePopover(); } catch (e) {}
  }
  const mode = typeof festivalState !== 'undefined' ? festivalState.mode : 'auto';
  festivalPopoverEl?.querySelectorAll('button[data-festival-mode]').forEach(b => {
    b.setAttribute('aria-pressed', String(b.dataset.festivalMode === mode));
  });
  if (festivalCurrentLabelEl) {
    const def = typeof FESTIVAL_BY_ID !== 'undefined' ? FESTIVAL_BY_ID[mode] : null;
    if (mode === 'auto') {
      const act = typeof activeSceneFestival === 'function' ? activeSceneFestival() : 'none';
      const adef = FESTIVAL_BY_ID?.[act];
      festivalCurrentLabelEl.textContent = adef ? `自动 · ${adef.name}` : '自动';
    } else if (mode === 'off') {
      festivalCurrentLabelEl.textContent = '已关闭';
    } else if (def) {
      festivalCurrentLabelEl.textContent = `${def.icon} ${def.name}`;
    }
  }
}
festivalPopoverEl?.addEventListener('click', e => {
  const b = e.target.closest('button[data-festival-mode]');
  if (!b || typeof setFestivalMode !== 'function') return;
  const m = b.dataset.festivalMode;
  setFestivalMode(m, true);
  if (typeof syncFarm3dLive === 'function') syncFarm3dLive();
  renderStaticFrameIfAudioOnly();
  const def = typeof FESTIVAL_BY_ID !== 'undefined' ? FESTIVAL_BY_ID[m] : null;
  if (m === 'auto') {
    const act = activeSceneFestival();
    const adef = FESTIVAL_BY_ID?.[act];
    showToast(adef ? `${adef.icon} 节日装扮已设为自动（当前：${adef.name}）` : '🗓️ 节日装扮已设为自动（逢佳节自动换装）');
  } else if (m === 'off') {
    showToast('已关闭节日装扮');
  } else if (def) {
    const detail = fx.farm ? def.tip.split('、').slice(-2).join('、')
      : (typeof SCENE_FESTIVAL_ART === 'object' ? SCENE_FESTIVAL_ART[scene.id]?.name : '');
    showToast(`${def.icon} 已切换「${def.name}装扮」${detail ? ' · ' + detail : ''}`);
  }
});
syncFestivalUi();
function clockDelta(minutes) {
  const half = dayMinutes / 2;
  return ((minutes + half) % dayMinutes + dayMinutes) % dayMinutes - half;
}
function clockPosition(e) {
  const r = clockDial.getBoundingClientRect();
  const x = e.clientX - r.left - r.width / 2;
  const y = e.clientY - r.top - r.height / 2;
  return Math.hypot(x, y) < 18 ? null : Math.atan2(x, -y) * dayMinutes / TAU;
}
clockDial.addEventListener('pointerdown', e => {
  if (!e.isPrimary || e.button !== 0 || clockDrag) return;
  const position = clockPosition(e);
  if (position === null) return;
  clockDial.focus({ preventScroll: true });
  clockDial.setPointerCapture(e.pointerId);
  clockDial.classList.add('dragging');
  if (state.clockMode !== 'fixed') setClockMode('fixed');
  clockDrag = { id: e.pointerId, position };
  clockTarget = clockMinutes + clockDelta(position - clockMinutes);
});
clockDial.addEventListener('pointermove', e => {
  if (clockDrag?.id !== e.pointerId) return;
  const position = clockPosition(e);
  if (position === null) return;
  clockTarget += clockDelta(position - clockDrag.position);
  clockDrag.position = position;
});
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  clockDial.addEventListener(event, e => {
    if (clockDrag?.id !== e.pointerId) return;
    clockDrag = null;
    clockDial.classList.remove('dragging');
  });
}
clockDial.addEventListener('keydown', e => {
  const step = { ArrowLeft: -5, ArrowDown: -5, ArrowRight: 5, ArrowUp: 5, PageDown: -60, PageUp: 60 }[e.key];
  if (step !== undefined) { if (state.clockMode !== 'fixed') setClockMode('fixed'); setClock(state.clock + step / 60); }
  else if (e.key === 'Home') { if (state.clockMode !== 'fixed') setClockMode('fixed'); setClock(0); }
  else if (e.key === 'End') { if (state.clockMode !== 'fixed') setClockMode('fixed'); setClock(1439 / 60); }
  else return;
  e.preventDefault();
});
function setClock(h) {
  if (!Number.isFinite(h)) return;
  clockMinutes = clockTarget = h * 60;
  applyClockMinutes(clockMinutes);
}
function updateClockMotion(dt) {
  if (!clockDrag && scene?.daynight) {
    if (state.clockMode === 'realtime') {
      const target = realClockHour() * 60;
      clockTarget = clockMinutes + clockDelta(target - clockMinutes);
    } else if (state.clockMode === 'flow') {
      /* 自动流转：每秒推进 2 分钟场景时间（约 12 分钟走完 24 小时），昼夜光影变化清晰又柔和 */
      clockMinutes = (clockMinutes + dt * 2) % dayMinutes;
      clockTarget = clockMinutes;
      applyClockMinutes(clockMinutes);
      return;
    }
  }
  if (clockMinutes === clockTarget) return;
  const remaining = clockTarget - clockMinutes;
  clockMinutes = Math.abs(remaining) < 0.5
    ? clockTarget
    : clockMinutes + remaining * (1 - Math.exp(-dt / 0.085));
  applyClockMinutes(clockMinutes);
}
function applyClockMinutes(minutes) {
  const rounded = Math.round(minutes);
  const hour = ((rounded % dayMinutes + dayMinutes) % dayMinutes) / 60;
  if (state.clock === hour) return;
  state.clock = hour;
  syncClock();
  renderStaticFrameIfAudioOnly();
}
function syncClock() {
  const m = Math.round(state.clock * 60);
  const label = String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  const night = daylight(state.clock) < 0.4;
  clockLabel.textContent = label;
  clockDial.style.setProperty('--clock-angle', m / dayMinutes * 360 + 'deg');
  clockDial.setAttribute('aria-valuenow', m);
  clockDial.setAttribute('aria-valuetext', label);
  clockDial.classList.toggle('night', night);
  clockIcon.setAttribute('href', night ? '#i-moon' : '#i-sun');
}
const seasonDial = document.getElementById('seasonDial');
const seasonLabel = document.getElementById('seasonLabel');
const seasonIcon = document.getElementById('seasonIcon');
let seasonTarget = state.season, seasonDrag = null, displayedSeason = -1;
const seasonDelta = distance => farmSeasonPosition(distance + 2) - 2;

function seasonDialPoint(e) {
  const r = seasonDial.getBoundingClientRect();
  const x = e.clientX - r.left - r.width / 2;
  const y = e.clientY - r.top - r.height / 2;
  return Math.hypot(x, y) < r.width * .18 ? null : Math.atan2(x, -y) * 4 / TAU - .5;
}

seasonDial.addEventListener('pointerdown', e => {
  if (!e.isPrimary || e.button !== 0 || seasonDrag) return;
  const angle = seasonDialPoint(e);
  if (angle === null) return;
  seasonDial.focus({ preventScroll: true });
  seasonDial.setPointerCapture(e.pointerId);
  seasonDial.classList.add('dragging');
  seasonDrag = { id: e.pointerId, angle };
  seasonTarget = state.season + seasonDelta(angle - state.season);
});
seasonDial.addEventListener('pointermove', e => {
  if (seasonDrag?.id !== e.pointerId) return;
  const angle = seasonDialPoint(e);
  if (angle === null) return;
  seasonTarget += seasonDelta(angle - seasonDrag.angle);
  seasonDrag.angle = angle;
});
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  seasonDial.addEventListener(event, e => {
    if (seasonDrag?.id !== e.pointerId) return;
    seasonDrag = null;
    seasonTarget = Math.round(seasonTarget);
    seasonDial.classList.remove('dragging');
  });
}
seasonDial.addEventListener('keydown', e => {
  const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
  if (step) seasonTarget = Math.round(seasonTarget) + step;
  else if (e.key === 'Home' || e.key === 'End') {
    const selected = e.key === 'Home' ? 0 : 3;
    seasonTarget = Math.round(state.season + seasonDelta(selected - state.season));
  } else return;
  e.preventDefault();
});
function updateSeasonMotion(dt) {
  if (state.season === seasonTarget) return;
  const remaining = seasonTarget - state.season;
  state.season = Math.abs(remaining) < .004 ? seasonTarget : state.season + remaining * (1 - Math.exp(-dt / .115));
  syncSeason();
}
function syncSeason() {
  seasonDial.style.setProperty('--clock-angle', (farmSeasonPosition(state.season) + .5) * 90 + 'deg');
  const index = Math.round(farmSeasonPosition(state.season)) % 4;
  if (displayedSeason === index) return;
  displayedSeason = index;
  const season = farmSeasons[index];
  seasonDial.style.setProperty('--clock-mark', season.color);
  seasonDial.setAttribute('aria-valuenow', index);
  seasonDial.setAttribute('aria-valuetext', season.name);
  seasonLabel.textContent = season.name;
  seasonIcon.setAttribute('href', '#' + season.icon);
  renderStaticFrameIfAudioOnly();
}
const volumeInput = document.getElementById('vol');
const volumeInputs = [volumeInput, document.getElementById('dockVolume')];
const volumeValues = [document.getElementById('volValue'), document.getElementById('dockVolumeValue')];
const muteButtons = [document.getElementById('mute'), document.getElementById('dockMute')];
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
let volumeAnimation = 0;
function applyVolumeDisplay(value) {
  const pct = Math.round(clamp(value, 0, 100));
  for (const input of volumeInputs) {
    input.value = pct;
    input.style.setProperty('--vol', pct + '%');
  }
  for (const output of volumeValues) output.textContent = pct + '%';
}
function syncMasterVolume(animate = false) {
  cancelAnimationFrame(volumeAnimation);
  const target = state.muted ? 0 : state.volume * 100;
  const from = volumeInput.valueAsNumber;
  if (animate && !reduceMotion.matches && from !== target) {
    const start = performance.now();
    const tick = now => {
      const progress = clamp((now - start) / 220, 0, 1);
      applyVolumeDisplay(lerp(from, target, progress * progress * (3 - 2 * progress)));
      if (progress < 1) volumeAnimation = requestAnimationFrame(tick);
    };
    volumeAnimation = requestAnimationFrame(tick);
  } else applyVolumeDisplay(target);
  for (const button of muteButtons) {
    button.querySelector('use').setAttribute('href', state.muted ? '#i-muted' : '#i-speaker');
    button.title = state.muted ? '取消静音' : '静音';
    button.setAttribute('aria-pressed', state.muted);
  }
  AE.setVolume(state.volume, state.muted);
  NativeLoops.volume();
  syncAudioIdleState();
  window.__TAURI__?.core?.invoke?.('sync_tray_state', { muted: state.muted }).catch?.(() => {});
}
applyVolumeDisplay(state.volume * 100);
for (const input of volumeInputs) {
  input.addEventListener('input', () => {
    const volume = input.valueAsNumber / 100;
    if (!state.muted || volume > 0) {
      state.volume = volume;
      state.muted = false;
    }
    syncMasterVolume();
  });
}
for (const button of muteButtons) {
  button.addEventListener('click', () => {
    state.muted = !state.muted;
    syncMasterVolume(true);
  });
}
const systemTheme = matchMedia('(prefers-color-scheme: dark)');
const themeButtons = document.querySelectorAll('#themeModes button');
let lastDesktopThemeMode = null;
function syncTheme() {
  const root = document.documentElement;
  const mode = root.dataset.themeMode;
  root.dataset.theme = mode === 'system' ? (systemTheme.matches ? 'dark' : 'light') : mode;
  for (const button of themeButtons) button.setAttribute('aria-pressed', button.dataset.themeMode === mode);
  const tauriCore = window.__TAURI__?.core;
  if (tauriCore?.invoke && mode !== lastDesktopThemeMode) {
    lastDesktopThemeMode = mode;
    tauriCore.invoke('set_window_theme', { mode }).then(effective => {
      if (document.documentElement.dataset.themeMode === mode && (effective === 'dark' || effective === 'light')) {
        document.documentElement.dataset.theme = effective;
      }
    }).catch(() => {});
  }
}
for (const button of themeButtons) {
  button.addEventListener('click', () => {
    const mode = button.dataset.themeMode;
    document.documentElement.dataset.themeMode = mode;
    syncTheme();
    try { localStorage.setItem('wn-theme', mode); } catch (err) { /* 忽略 */ }
  });
}
systemTheme.addEventListener('change', () => {
  if (document.documentElement.dataset.themeMode === 'system') syncTheme();
});
syncTheme();

const fpsModeButtons = document.querySelectorAll('#fpsModes button[data-fps-mode]');
const idleThrottleInput = document.getElementById('idleThrottle');
const idleThrottleRow = document.getElementById('idleThrottleRow');
const idleRateGroup = document.getElementById('idleRates');
function syncFpsControls() {
  for (const button of fpsModeButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.fpsMode === fpsMode));
  }
  if (idleThrottleInput) idleThrottleInput.checked = idleThrottleEnabled;
  idleThrottleRow.hidden = fpsMode === 'audio';
  idleRateGroup.hidden = !idleThrottleEnabled || fpsMode === 'audio';
  for (const button of idleRateGroup.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(+button.dataset.idleRate === idleRate));
  }
}
function setFpsMode(mode, notify = false) {
  if (!fpsModes.includes(mode)) return;
  fpsMode = mode;
  isIdleThrottled = false;
  lastUserInteraction = performance.now();
  try { localStorage.setItem('wn-fps-mode', mode); } catch (err) { /* 忽略 */ }
  syncFpsControls();
  syncPlaybackVisibility();
  if (notify) {
    const tips = {
      'high': '3D 跟随屏幕刷新，功耗较高。2D 保持 60 帧',
      '60': '画面帧率已切换为流畅 60 帧',
      '30': '画面帧率已切换为节能 30 帧',
      'audio': window.__TAURI__ ? '仅听声音 · 手动混音最小化后，兼容的声音可独立播放' : '已开启仅听声音（冻结画面，功耗最低）',
    };
    showToast(tips[mode]);
  }
}
function setIdleThrottleEnabled(enabled, notify = false) {
  idleThrottleEnabled = !!enabled;
  if (!idleThrottleEnabled) isIdleThrottled = false;
  lastUserInteraction = performance.now();
  try { localStorage.setItem('wn-idle-throttle', idleThrottleEnabled ? '1' : '0'); } catch (err) { /* 忽略 */ }
  syncFpsControls();
  syncPlaybackVisibility();
  if (notify) {
    showToast(idleThrottleEnabled ? '已开启静置和壁纸节能' : '已关闭自动节能');
  }
}
function setIdleRate(rate) {
  if (!idleRates.includes(rate)) return;
  idleRate = rate;
  try { localStorage.setItem('wn-idle-rate', String(rate)); } catch (err) {}
  syncFpsControls();
  syncPlaybackVisibility();
}
idleRateGroup.addEventListener('click', event => {
  const button = event.target.closest('button[data-idle-rate]');
  if (button) setIdleRate(Number(button.dataset.idleRate));
});
for (const button of fpsModeButtons) {
  button.addEventListener('click', () => setFpsMode(button.dataset.fpsMode, true));
}
idleThrottleInput?.addEventListener('change', () => setIdleThrottleEnabled(idleThrottleInput.checked, true));
syncFpsControls();

const uiStyleButtons = document.querySelectorAll('#uiStyles button[data-ui-style]');
const validUiStyles = new Set([...uiStyleButtons].map(b => b.dataset.uiStyle));
function syncUiStyle() {
  const root = document.documentElement;
  const style = validUiStyles.has(root.dataset.uiStyle) ? root.dataset.uiStyle : 'pixel';
  root.dataset.uiStyle = style;
  for (const button of uiStyleButtons) button.setAttribute('aria-pressed', button.dataset.uiStyle === style);
}
for (const button of uiStyleButtons) {
  button.addEventListener('click', () => {
    const style = button.dataset.uiStyle;
    document.documentElement.dataset.uiStyle = style;
    syncUiStyle();
    try { localStorage.setItem('wn-ui-style', style); } catch (err) { /* 忽略 */ }
  });
}
{
  const qs = new URLSearchParams(location.search);
  const queryStyle = qs.get('style');
  if (queryStyle && validUiStyles.has(queryStyle)) document.documentElement.dataset.uiStyle = queryStyle;
  const queryTheme = qs.get('theme');
  if (queryTheme === 'dark' || queryTheme === 'light' || queryTheme === 'system') {
    document.documentElement.dataset.themeMode = queryTheme;
    syncTheme();
  }
  if (qs.get('collapsed') === '1') setSidebarOpen(false);
  if (qs.get('immersive') === '1') {
    setImmersive(true, false);
    if (qs.get('edge') === '1') wrap.classList.add('edge-near');
    if (qs.get('exit') === '1') wrap.classList.add('exit-near');
  }
}
syncUiStyle();
function enterWorld(opts = {}) {
  if (!AE.ctx) {
    AE.init();
    for (const it of items) if (it.on) it.src = AE.createSource(it.def);
  } else AE.resume(true);
  syncAudioIdleState();
  syncPlaybackVisibility();
  const gate = document.getElementById('gate');
  wrap.inert = false;
  if (gate.contains(document.activeElement)) sidebarToggle.focus();
  gate.inert = true;
  if (opts?.instant) {
    gate.style.transition = 'none';
    gate.classList.add('hide');
    void gate.offsetWidth;
    gate.style.transition = '';
  } else {
    gate.classList.add('hide');
  }
}
document.getElementById('enter').addEventListener('click', () => enterWorld());

/* 桌面端偏好（关闭最小化到托盘、启动直进上次场景）与系统托盘快捷指令 */
{
  const tauriCore = window.__TAURI__?.core;
  const prefsSection = document.getElementById('desktopPrefsSection');
  const closeToTrayInput = document.getElementById('closeToTrayToggle');
  const autoEnterInput = document.getElementById('autoEnterToggle');
  if (tauriCore?.invoke) {
    if (prefsSection) prefsSection.hidden = false;
    let closeToTray = true;
    let autoEnter = true;
    try {
      if (localStorage.getItem('wn-close-to-tray') === '0') closeToTray = false;
      if (localStorage.getItem('wn-auto-enter') === '0') autoEnter = false;
    } catch (e) {}
    if (closeToTrayInput) closeToTrayInput.checked = closeToTray;
    if (autoEnterInput) autoEnterInput.checked = autoEnter;
    tauriCore.invoke('set_desktop_prefs', { closeToTray }).catch(() => {});
    tauriCore.invoke('sync_tray_state', { muted: state.muted }).catch(() => {});
    closeToTrayInput?.addEventListener('change', () => {
      closeToTray = closeToTrayInput.checked;
      try { localStorage.setItem('wn-close-to-tray', closeToTray ? '1' : '0'); } catch (e) {}
      tauriCore.invoke('set_desktop_prefs', { closeToTray }).catch(() => {});
      showToast(closeToTray ? '点击关闭时将最小化到系统托盘继续播放' : '点击关闭时将直接退出软件');
    });
    autoEnterInput?.addEventListener('change', () => {
      autoEnter = autoEnterInput.checked;
      try { localStorage.setItem('wn-auto-enter', autoEnter ? '1' : '0'); } catch (e) {}
      showToast(autoEnter ? '下次启动将直接进入上次的场景' : '下次启动将显示欢迎入口页');
    });
    window.addEventListener('desktoptrayaction', ({ detail }) => {
      const action = detail?.action;
      if (action === 'toggleMute') {
        state.muted = !state.muted;
        syncMasterVolume(true);
      } else if (action === 'shuffle' && typeof shuffleMood === 'function') {
        shuffleMood();
      }
    });
  }
}

/* 用户数据一键导出备份与恢复（设置、收藏配方、场景摆件布置、自定义录音） */
{
  const tauriCore = window.__TAURI__?.core;
  const exportBtn = document.getElementById('exportBackupBtn');
  const importBtn = document.getElementById('importBackupBtn');
  const importInput = document.getElementById('importBackupInput');
  const pathTextEl = document.getElementById('backupPathText');
  const openFolderBtn = document.getElementById('openBackupFolderBtn');
  const TRANSIENT_BACKUP_KEYS = new Set([
    'wn-update-session', 'wn-update-checked-at', 'wn-update-notice', 'wn-update-seen-version',
  ]);
  let lastBackupPath = '';
  let lastBackupDir = '';

  function formatShortPath(fullPath) {
    if (!fullPath) return '';
    const norm = fullPath.replace(/\//g, '\\');
    const parts = norm.split('\\').filter(Boolean);
    if (parts.length <= 2) return norm;
    return `…\\${parts[parts.length - 2]}\\${parts[parts.length - 1]}`;
  }

  function updateBackupPathUi({ label, fullPath, dir, showOpen }) {
    if (fullPath !== undefined) lastBackupPath = fullPath || '';
    if (dir !== undefined) lastBackupDir = dir || '';
    if (pathTextEl) {
      pathTextEl.textContent = label || '导出时可选保存位置（JSON）';
      pathTextEl.title = fullPath || dir || label || '';
    }
    if (openFolderBtn) {
      openFolderBtn.hidden = !showOpen;
    }
  }

  async function refreshDesktopBackupInfo() {
    if (!tauriCore?.invoke) return;
    try {
      const info = await tauriCore.invoke('get_backup_info');
      if (!info) return;
      if (info.lastPath && info.lastExists) {
        updateBackupPathUi({
          label: `上次备份：${formatShortPath(info.lastPath)}`,
          fullPath: info.lastPath,
          dir: info.lastDir || info.defaultDir,
          showOpen: true,
        });
      } else {
        const dir = info.lastDir || info.defaultDir || '';
        updateBackupPathUi({
          label: dir ? `默认位置：${formatShortPath(dir)}` : '默认位置：文档\\像素白噪音备份',
          fullPath: '',
          dir,
          showOpen: Boolean(dir),
        });
      }
    } catch (e) { /* 忽略非桌面环境或旧 mock */ }
  }

  async function buildBackupPayload() {
    const storage = {};
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith('wn-') || TRANSIENT_BACKUP_KEYS.has(key)) continue;
      const val = localStorage.getItem(key);
      if (typeof val === 'string') storage[key] = val;
    }
    const userRecs = typeof exportAllUserRecordings === 'function' ? await exportAllUserRecordings() : [];
    const payload = {
      app: 'pixel-whitenoise',
      schema: 1,
      exportedAt: new Date().toISOString(),
      storage,
      recordings: userRecs,
    };
    const d = new Date();
    const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    return {
      suggestedName: `pixel-whitenoise-backup-${stamp}.json`,
      jsonText: JSON.stringify(payload, null, 2),
      keyCount: Object.keys(storage).length,
      recCount: userRecs.length,
    };
  }

  async function exportUserBackup() {
    if (exportBtn) exportBtn.disabled = true;
    try {
      const { suggestedName, jsonText, keyCount, recCount } = await buildBackupPayload();
      const recSuffix = recCount ? `、${recCount} 段录音` : '';

      // 1. 桌面端：弹出原生「另存为」对话框，默认定位到「文档\像素白噪音备份」或上次备份目录
      if (tauriCore?.invoke) {
        const saved = await tauriCore.invoke('export_backup_file', { suggestedName, content: jsonText });
        if (!saved) return; // 用户取消
        updateBackupPathUi({
          label: `已备份：${formatShortPath(saved.path)}`,
          fullPath: saved.path,
          dir: saved.dir,
          showOpen: true,
        });
        showToast(`已导出到：${saved.path}（${keyCount} 项设置${recSuffix}）`, 4200);
        return;
      }

      // 2. 网页端（支持 File System Access API 时，弹出系统保存框并记住上次目录）
      if (typeof window.showSaveFilePicker === 'function') {
        try {
          const handle = await window.showSaveFilePicker({
            id: 'whitenoise-backup',
            startIn: 'documents',
            suggestedName,
            types: [{ description: '像素白噪音备份 (JSON)', accept: { 'application/json': ['.json'] } }],
          });
          const writable = await handle.createWritable();
          await writable.write(jsonText);
          await writable.close();
          updateBackupPathUi({ label: `已保存：${handle.name}`, fullPath: handle.name, showOpen: false });
          showToast(`已导出备份：${handle.name}（${keyCount} 项设置${recSuffix}）`, 3600);
          return;
        } catch (err) {
          if (err?.name === 'AbortError') return;
        }
      }

      // 3. 通用网页端兜底：浏览器默认下载目录，并明确提示文件名与位置
      const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = suggestedName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      updateBackupPathUi({ label: `已导出至浏览器下载目录：${suggestedName}`, fullPath: suggestedName, showOpen: false });
      showToast(`已导出至浏览器下载目录：${suggestedName}（${keyCount} 项设置${recSuffix}）`, 4200);
    } catch (err) {
      console.warn('导出备份失败', err);
      showToast(typeof err === 'string' ? err : '导出备份失败，请重试');
    } finally {
      if (exportBtn) exportBtn.disabled = false;
    }
  }

  async function applyBackupJsonText(text, sourceLabel = '') {
    const data = JSON.parse(text);
    if (!data || data.app !== 'pixel-whitenoise' || data.schema !== 1 || !data.storage || typeof data.storage !== 'object') {
      showToast('备份文件格式无效，请选择像素白噪音导出的 JSON 文件');
      return false;
    }
    let restoredKeys = 0;
    for (const [key, val] of Object.entries(data.storage)) {
      if (!key.startsWith('wn-') || TRANSIENT_BACKUP_KEYS.has(key) || typeof val !== 'string') continue;
      try {
        localStorage.setItem(key, val);
        restoredKeys++;
      } catch (e) { /* 忽略配额限制 */ }
    }
    const restoredRecs = typeof importAllUserRecordings === 'function'
      ? await importAllUserRecordings(data.recordings)
      : 0;
    // 实时应用恢复后的外观、帧率、音频、桌面偏好、配方与场景摆件
    const themeVal = localStorage.getItem('wn-theme');
    if (['dark', 'light', 'system'].includes(themeVal)) {
      document.documentElement.dataset.themeMode = themeVal;
      syncTheme();
    }
    const styleVal = localStorage.getItem('wn-ui-style');
    if (styleVal && validUiStyles.has(styleVal)) {
      document.documentElement.dataset.uiStyle = styleVal;
      syncUiStyle();
    }
    const fpsVal = localStorage.getItem('wn-fps-mode');
    if (fpsModes.includes(fpsVal)) setFpsMode(fpsVal, false);
    const idleVal = localStorage.getItem('wn-idle-throttle');
    if (idleVal === '0' || idleVal === '1') setIdleThrottleEnabled(idleVal === '1', false);
    const idleRateVal = localStorage.getItem('wn-idle-rate');
    if (idleRateVal !== null) setIdleRate(Number(idleRateVal));
    const spatialVal = localStorage.getItem('wn-spatial');
    if (['mono', 'stereo', 'binaural'].includes(spatialVal)) setSpatialMode(spatialVal, false);
    const toneVal = localStorage.getItem('wn-tone');
    if (['natural', 'warm', 'sleep'].includes(toneVal)) setAudioToneMode(toneVal, false);
    const clockVal = localStorage.getItem('wn-clock-mode');
    if (['fixed', 'realtime', 'flow'].includes(clockVal)) setClockMode(clockVal, false);
    const festVal = localStorage.getItem('wn-festival-mode');
    if (festVal && typeof setFestivalMode === 'function') {
      setFestivalMode(festVal);
      if (typeof syncFestivalUi === 'function') syncFestivalUi();
    }
    const closeTrayEl = document.getElementById('closeToTrayToggle');
    const autoEnterEl = document.getElementById('autoEnterToggle');
    if (closeTrayEl) {
      const closeToTray = localStorage.getItem('wn-close-to-tray') !== '0';
      closeTrayEl.checked = closeToTray;
      window.__TAURI__?.core?.invoke?.('set_desktop_prefs', { closeToTray }).catch?.(() => {});
    }
    if (autoEnterEl) autoEnterEl.checked = localStorage.getItem('wn-auto-enter') !== '0';
    savedRecipes = loadSavedRecipes();
    renderSavedRecipes();
    if (scene && typeof loadSceneDecors === 'function') loadSceneDecors(scene.id);
    if (typeof buildMixer === 'function') buildMixer();
    const recSuffix = restoredRecs ? `、${restoredRecs} 段录音` : '';
    const fromSuffix = sourceLabel ? `（来源：${sourceLabel}）` : '';
    showToast(`已恢复 ${restoredKeys} 项设置${recSuffix}${fromSuffix}`, 3600);
    return true;
  }

  async function importUserBackupFile(file) {
    if (!file) return;
    if (importBtn) importBtn.disabled = true;
    try {
      const text = await file.text();
      await applyBackupJsonText(text, file.name);
    } catch (err) {
      console.warn('导入备份失败', err);
      showToast('无法解析备份文件，请检查文件是否完整');
    } finally {
      if (importBtn) importBtn.disabled = false;
      if (importInput) importInput.value = '';
    }
  }

  async function triggerImportBackup() {
    if (tauriCore?.invoke) {
      if (importBtn) importBtn.disabled = true;
      try {
        const picked = await tauriCore.invoke('import_backup_file');
        if (!picked) return; // 用户取消
        const ok = await applyBackupJsonText(picked.content, formatShortPath(picked.path));
        if (ok) {
          updateBackupPathUi({
            label: `已恢复：${formatShortPath(picked.path)}`,
            fullPath: picked.path,
            dir: picked.dir,
            showOpen: true,
          });
        }
      } catch (err) {
        console.warn('导入备份失败', err);
        showToast(typeof err === 'string' ? err : '无法读取备份文件，请重试');
      } finally {
        if (importBtn) importBtn.disabled = false;
      }
      return;
    }
    if (typeof window.showOpenFilePicker === 'function') {
      try {
        const [handle] = await window.showOpenFilePicker({
          id: 'whitenoise-backup',
          startIn: 'documents',
          multiple: false,
          types: [{ description: '像素白噪音备份 (JSON)', accept: { 'application/json': ['.json'] } }],
        });
        const file = await handle.getFile();
        await importUserBackupFile(file);
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }
    importInput?.click();
  }

  exportBtn?.addEventListener('click', exportUserBackup);
  importBtn?.addEventListener('click', triggerImportBackup);
  importInput?.addEventListener('change', () => {
    const file = importInput.files?.[0];
    if (file) importUserBackupFile(file);
  });
  openFolderBtn?.addEventListener('click', () => {
    tauriCore?.invoke?.('reveal_backup_location', { path: lastBackupPath || lastBackupDir || null })
      .catch(err => showToast(typeof err === 'string' ? err : '无法打开备份目录'));
  });
  refreshDesktopBackupInfo();
  document.getElementById('themeButton')?.addEventListener('click', refreshDesktopBackupInfo);
}

/* 支持用 #farm / #town / #camp 或 ?recipe=WN1-... 直接打开场景与配方 */
const toastEl = document.getElementById('toast');
let toastTimer = 0;
function showToast(text, duration = 2300) {
  if (!toastEl || !text) return;
  toastEl.textContent = text;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), duration);
}

/* ---------- 全局主题适配悬停提示（逻辑与原生提示一致：静止后在鼠标右下方弹出，鼠标一动即消失） ---------- */
{
  const uiTipEl = document.getElementById('uiTooltip');
  let tipTarget = null, tipShowTimer = 0, tipX = 0, tipY = 0, shownX = 0, shownY = 0;
  function readTipText(el) {
    if (!el || el.nodeType !== 1) return '';
    const raw = el.getAttribute('title');
    if (raw) {
      el.dataset.uiTip = raw;
      el.removeAttribute('title');
      return raw;
    }
    return el.dataset.uiTip || '';
  }
  function findTipTarget(node) {
    let cur = node && node.nodeType === 1 ? node : node?.parentElement;
    while (cur && cur !== document.body) {
      if (cur.hasAttribute('title') || cur.dataset.uiTip) return cur;
      cur = cur.parentElement;
    }
    return null;
  }
  function hideUiTip(clearTarget = true) {
    clearTimeout(tipShowTimer);
    if (uiTipEl) {
      uiTipEl.classList.remove('show');
      uiTipEl.setAttribute('aria-hidden', 'true');
      try { if (uiTipEl.matches(':popover-open')) uiTipEl.hidePopover(); } catch (e) {}
    }
    if (clearTarget) tipTarget = null;
  }
  function placeAndShowUiTip(el) {
    if (!uiTipEl || !el || !document.contains(el)) return;
    const text = readTipText(el);
    if (!text) return;
    uiTipEl.textContent = text;
    uiTipEl.setAttribute('aria-hidden', 'false');
    try { if (!uiTipEl.matches(':popover-open')) uiTipEl.showPopover(); } catch (e) {}
    const tr = uiTipEl.getBoundingClientRect();
    const pad = 8;
    let left = tipX + 14;
    let top = tipY + 18;
    if (left + tr.width > window.innerWidth - pad) left = Math.max(pad, tipX - tr.width - 10);
    if (top + tr.height > window.innerHeight - pad) top = Math.max(pad, tipY - tr.height - 10);
    uiTipEl.style.left = Math.round(left) + 'px';
    uiTipEl.style.top = Math.round(top) + 'px';
    shownX = tipX; shownY = tipY;
    uiTipEl.classList.add('show');
  }
  function scheduleUiTip(el) {
    clearTimeout(tipShowTimer);
    if (!el) return;
    tipShowTimer = setTimeout(() => {
      if (tipTarget === el) placeAndShowUiTip(el);
    }, 420);
  }
  document.addEventListener('pointerover', e => {
    if (e.pointerType === 'touch') return;
    const target = findTipTarget(e.target);
    if (!target) { hideUiTip(true); return; }
    const text = readTipText(target);
    if (!text) { hideUiTip(true); return; }
    tipX = e.clientX; tipY = e.clientY;
    if (target !== tipTarget) {
      hideUiTip(false);
      tipTarget = target;
      scheduleUiTip(target);
    }
  });
  document.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    tipX = e.clientX; tipY = e.clientY;
    if (!tipTarget) return;
    if (uiTipEl?.classList.contains('show')) {
      if (Math.hypot(tipX - shownX, tipY - shownY) >= 2) {
        hideUiTip(false);
        scheduleUiTip(tipTarget);
      }
    } else {
      scheduleUiTip(tipTarget);
    }
  });
  document.addEventListener('pointerout', e => {
    if (!tipTarget) return;
    const next = findTipTarget(e.relatedTarget);
    if (next !== tipTarget) hideUiTip(true);
  });
  document.addEventListener('pointerdown', () => hideUiTip(true), true);
  document.addEventListener('scroll', () => hideUiTip(true), true);
  window.addEventListener('blur', () => hideUiTip(true));
  window.addEventListener('keydown', () => hideUiTip(true));
}

/* ---------- 双耳立体声场控制 ---------- */
function setSpatialMode(mode, persist = true) {
  if (!['mono', 'stereo', 'binaural'].includes(mode)) return;
  state.spatial = mode;
  document.querySelectorAll('#spatialMode button').forEach(b => b.setAttribute('aria-pressed', b.dataset.spatial === mode));
  if (persist) {
    try { localStorage.setItem('wn-spatial', mode); } catch (e) { /* 忽略 */ }
  }
}
document.querySelectorAll('#spatialMode button').forEach(b => b.addEventListener('click', () => {
  setSpatialMode(b.dataset.spatial);
  const msg = { mono: '声场已切换为居中单声道', stereo: '已开启自然立体声像', binaural: '🎧 已开启双耳 3D 空间声场' };
  showToast(msg[b.dataset.spatial]);
}));

/* ---------- 主总线音色润色控制（原声 / 暖声 / 睡前柔音） ---------- */
function setAudioToneMode(mode, persist = true) {
  if (!['natural', 'warm', 'sleep'].includes(mode)) return;
  state.tone = mode;
  document.querySelectorAll('#toneMode button').forEach(b => b.setAttribute('aria-pressed', b.dataset.tone === mode));
  NativeLoops.invalidate();
  if (AE.ctx) AE.setTone(mode);
  if (persist) {
    try { localStorage.setItem('wn-tone', mode); } catch (e) { /* 忽略 */ }
  }
}
document.querySelectorAll('#toneMode button').forEach(b => b.addEventListener('click', () => {
  setAudioToneMode(b.dataset.tone);
  const msg = { natural: '音色已恢复透明原声', warm: '已开启暖声润色，久听更温润', sleep: '🌙 已开启睡前柔音护耳模式' };
  showToast(msg[b.dataset.tone]);
}));
setAudioToneMode(state.tone, false);
setSpatialMode(state.spatial, false);

/* ---------- 11 种轻互动小道具 + 左下角可展开快捷胶囊 ---------- */
const toyTrayEl = document.getElementById('toyTray');
const toyDockToggleEl = document.getElementById('toyDockToggle');
const toyDockIconEl = document.getElementById('toyDockIcon');
const toyDockLabelEl = document.getElementById('toyDockLabel');
const toyDockClearEl = document.getElementById('toyDockClear');
const petToyGridEl = document.getElementById('petToyGrid');
const decorTrayEl = document.getElementById('decorTray');
const decorTrayGridEl = document.getElementById('decorTrayGrid');
const decorTrayTabsEl = document.getElementById('decorTrayTabs');
const decorTrayCountEl = document.getElementById('decorTrayCount');
let decorTrayCat = 'all';
const decorClearAllEl = document.getElementById('decorClearAll');
const decorDockToggleEl = document.getElementById('decorDockToggle');
const decorDockIconEl = document.getElementById('decorDockIcon');
const decorDockLabelEl = document.getElementById('decorDockLabel');
const decorDockCountEl = document.getElementById('decorDockCount');
const decorDockClearEl = document.getElementById('decorDockClear');

let toyTrayOpen = false;
let decorTrayOpen = false;

function setToyTrayOpen(open) {
  if (!toyTrayEl || !toyDockToggleEl) return;
  const next = !!open;
  if (next) setDecorTrayOpen(false);
  toyTrayOpen = next;
  toyTrayEl.dataset.open = String(toyTrayOpen);
  toyTrayEl.inert = !toyTrayOpen;
  toyDockToggleEl.setAttribute('aria-expanded', String(toyTrayOpen));
  toyDockEl?.classList.toggle('open', toyTrayOpen);
}

function setDecorTrayOpen(open) {
  if (!decorTrayEl || !decorDockToggleEl) return;
  const next = !!open;
  if (next && toyTrayOpen) {
    toyTrayOpen = false;
    if (toyTrayEl) {
      toyTrayEl.dataset.open = 'false';
      toyTrayEl.inert = true;
    }
    toyDockToggleEl?.setAttribute('aria-expanded', 'false');
    toyDockEl?.classList.remove('open');
  }
  decorTrayOpen = next;
  decorTrayEl.dataset.open = String(decorTrayOpen);
  decorTrayEl.inert = !decorTrayOpen;
  decorDockToggleEl.setAttribute('aria-expanded', String(decorTrayOpen));
  toyDockEl?.classList.toggle('decor-open', decorTrayOpen);
}

function syncDecorDockUi() {
  const n = decorState.items.length;
  if (decorTrayCountEl) decorTrayCountEl.textContent = `${n}/${MAX_SCENE_DECORS}`;
  if (decorDockCountEl) {
    decorDockCountEl.textContent = String(n);
    decorDockCountEl.hidden = n === 0 || !!state.decor;
  }
  if (decorClearAllEl) decorClearAllEl.disabled = n === 0;
}

function renderDecorTrayGrid() {
  if (!decorTrayGridEl) return;
  const list = decorTrayCat === 'all'
    ? DECOR_DEFS
    : DECOR_DEFS.filter(def => def.cat === decorTrayCat);
  decorTrayGridEl.replaceChildren(...list.map(def => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'toy-dock-btn';
    b.dataset.decor = def.id;
    b.setAttribute('aria-pressed', String(state.decor === def.id));
    b.title = def.hint;
    b.innerHTML = `<svg class="icon" aria-hidden="true"><use href="#${def.icon}"/></svg><span>${def.name}</span>`;
    b.addEventListener('click', () => setDecorMode(def.id));
    return b;
  }));
}

function buildToyButtons() {
  const makeBtn = (def, cls) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = cls;
    b.dataset.toy = def.id;
    b.setAttribute('aria-pressed', 'false');
    b.title = def.hint;
    b.innerHTML = `<svg class="icon" aria-hidden="true"><use href="#${def.icon}"/></svg><span>${def.name}</span>`;
    b.addEventListener('click', () => setToyMode(def.id));
    return b;
  };
  if (petToyGridEl) {
    petToyGridEl.replaceChildren(...TOY_DEFS.map(d => makeBtn(d, 'toy-btn')));
  }
  if (toyTrayEl) {
    toyTrayEl.replaceChildren(...TOY_DEFS.map(d => makeBtn(d, 'toy-dock-btn')));
  }
  renderDecorTrayGrid();
  syncDecorDockUi();
}
buildToyButtons();

decorTrayTabsEl?.addEventListener('click', e => {
  const btn = e.target.closest('button[data-decor-cat]');
  if (!btn) return;
  decorTrayCat = btn.dataset.decorCat || 'all';
  decorTrayTabsEl.querySelectorAll('button[data-decor-cat]').forEach(b => {
    b.setAttribute('aria-selected', String(b === btn));
  });
  renderDecorTrayGrid();
  if (decorTrayGridEl) {
    decorTrayGridEl.classList.remove('cat-switching');
    void decorTrayGridEl.offsetWidth;
    decorTrayGridEl.classList.add('cat-switching');
  }
});

toyDockToggleEl?.addEventListener('click', () => setToyTrayOpen(!toyTrayOpen));
toyDockClearEl?.addEventListener('click', () => setToyMode(null));
decorDockToggleEl?.addEventListener('click', () => setDecorTrayOpen(!decorTrayOpen));
decorDockClearEl?.addEventListener('click', () => setDecorMode(null));
decorClearAllEl?.addEventListener('click', () => clearSceneDecors());
document.addEventListener('pointerdown', e => {
  if (!toyDockEl?.contains(e.target)) {
    if (toyTrayOpen) setToyTrayOpen(false);
    if (decorTrayOpen) setDecorTrayOpen(false);
  }
});

function setToyMode(toy) {
  const next = state.toy === toy ? null : toy;
  if (next && state.decor) setDecorMode(null);
  state.toy = next;
  document.querySelectorAll('[data-toy]').forEach(b => b.setAttribute('aria-pressed', b.dataset.toy === next));
  const def = next ? TOY_DEFS.find(t => t.id === next) : null;
  if (toyDockIconEl) toyDockIconEl.setAttribute('href', '#' + (def ? def.icon : 'i-toolbox'));
  if (toyDockLabelEl) toyDockLabelEl.textContent = def ? def.name : '小道具';
  if (toyDockClearEl) toyDockClearEl.hidden = !def;
  setToyTrayOpen(false);
  updateTip();
}

function setDecorMode(decorId) {
  const next = state.decor === decorId ? null : decorId;
  if (next && state.toy) setToyMode(null);
  state.decor = next;
  document.querySelectorAll('[data-decor]').forEach(b => b.setAttribute('aria-pressed', b.dataset.decor === next));
  const def = next ? DECOR_BY_ID[next] : null;
  if (decorDockIconEl) decorDockIconEl.setAttribute('href', '#' + (def ? def.icon : 'i-decor'));
  if (decorDockLabelEl) decorDockLabelEl.textContent = def ? def.name : '小摆件';
  if (decorDockClearEl) decorDockClearEl.hidden = !def;
  setDecorTrayOpen(false);
  syncDecorDockUi();
  updateTip();
}

/* ---------- 心情配方 · 收藏 · 随机摇一摇 · 分享码 ---------- */
const recipePopover = document.getElementById('recipePopover');
const sharePopover = document.getElementById('sharePopover');
const presetListEl = document.getElementById('presetList');
const savedRecipeListEl = document.getElementById('savedRecipeList');
const recipeNameInput = document.getElementById('recipeNameInput');
const shareCodeOut = document.getElementById('shareCodeOut');
const importRecipeInput = document.getElementById('importRecipeInput');
let savedRecipes = loadSavedRecipes();

function captureCurrentRecipe(name) {
  const sounds = {};
  const tracks = {};
  for (const it of items) {
    sounds[it.def.id] = [it.on ? 1 : 0, Math.round(it.vol * 100) / 100, it.pinned ? 1 : 0];
    const group = recordingGroup(it.def);
    if (group?.selected) tracks[it.def.id] = group.selected;
  }
  const petsMap = {};
  for (const p of pets) {
    petsMap[p.spr] = [p.on ? 1 : 0, Math.round(p.x), Math.round(p.y)];
  }
  const active = activePet();
  return {
    id: 'u-' + Date.now().toString(36),
    name: (name || '').trim() || (scene.name + ' · ' + (scene.daynight ? dayPart(state.clock) : '此刻')),
    scene: scene.id,
    clock: Math.round(state.clock * 60) / 60,
    season: Math.round(farmSeasonPosition(state.season)) % 4,
    clockMode: state.clockMode,
    mode: state.mode,
    spatial: state.spatial,
    volume: Math.round(state.volume * 100) / 100,
    muted: !!state.muted,
    roam: !!state.roam,
    activePet: active ? active.spr : '',
    planet: scene.id === 'space' ? fx.environment?.orbit?.current : undefined,
    sounds,
    tracks: Object.keys(tracks).length ? tracks : undefined,
    pets: Object.keys(petsMap).length ? petsMap : undefined,
  };
}

function applyRecipe(recipe, label) {
  if (!recipe || !SCENES.some(s => s.id === recipe.scene)) {
    showToast('无法识别该配方对应的场景');
    return false;
  }
  if (scene?.id !== recipe.scene) loadScene(recipe.scene);
  setClockMode(recipe.clockMode || 'fixed', false);
  if (scene.daynight && Number.isFinite(recipe.clock) && state.clockMode !== 'realtime') setClock(recipe.clock);
  if (scene.seasons && Number.isFinite(recipe.season)) {
    state.season = seasonTarget = ((Math.round(recipe.season) % 4) + 4) % 4;
    displayedSeason = -1;
    syncSeason();
  }
  if (scene.id === 'space' && recipe.planet && fx.environment?.orbit && orbitDestinations[recipe.planet]) {
    jumpOrbit(fx.environment.orbit, recipe.planet);
  }
  /* 还原声音全局设置：听觉模式、双耳声场、总音量与静音 */
  if (recipe.mode) setMode(recipe.mode);
  if (recipe.spatial) setSpatialMode(recipe.spatial, false);
  if (Number.isFinite(recipe.volume) || typeof recipe.muted === 'boolean') {
    if (Number.isFinite(recipe.volume)) state.volume = clamp(recipe.volume, 0, 1);
    if (typeof recipe.muted === 'boolean') state.muted = recipe.muted;
    syncMasterVolume(true);
  }
  /* 还原每个声源的音轨版本、独立音量、图钉固定与开关 */
  let tracksChanged = false;
  if (recipe.tracks) {
    for (const it of items) {
      const targetTrack = recipe.tracks[it.def.id];
      const group = targetTrack && recordingGroup(it.def);
      if (group && selectRecordingTrack(group, targetTrack)) tracksChanged = true;
    }
  }
  if (tracksChanged) buildMixer();
  if (recipe.sounds) {
    for (const it of items) {
      const entry = recipe.sounds[it.def.id];
      if (!entry) continue;
      const [on, vol, pin] = entry;
      if (Number.isFinite(vol)) {
        it.vol = clamp(vol, 0, 1);
        if (it.vol > 0) sourceVolumes[scene.id + ':' + it.def.id] = it.vol;
      }
      it.pinned = !!pin;
      setItemOn(it, !!on, true);
    }
  }
  /* 还原全部宠物设置：自由活动开关、每只宠物显示/位置、当前选中听觉宠物 */
  if (typeof recipe.roam === 'boolean') {
    state.roam = recipe.roam;
    const roamInput = document.getElementById('roam');
    if (roamInput) roamInput.checked = state.roam;
  }
  if (recipe.pets) {
    for (const p of pets) {
      const entry = recipe.pets[p.spr];
      if (!entry) continue;
      const [on, pxPos, pyPos] = entry;
      setPetOn(p, !!on);
      if (Number.isFinite(pxPos) && Number.isFinite(pyPos)) {
        const s = settle(pxPos, pyPos);
        standPet(p);
        p.x = s.x; p.y = s.y; p.target = null; p.state = 'idle'; p.timer = rand(1.5, 3);
      }
    }
  }
  if (typeof recipe.activePet === 'string') {
    if (recipe.activePet) {
      const idx = pets.findIndex(p => p.spr === recipe.activePet && p.on);
      if (idx >= 0) setActive(idx);
    } else if (!activePet()) {
      setActive(-1);
    }
    const act = activePet();
    if (act) { state.ear.x = act.x; state.ear.y = act.y; }
  }
  if (label) showToast('✨ 已还原现场：' + label);
  return true;
}

function renderSavedRecipes() {
  if (!savedRecipeListEl) return;
  savedRecipeListEl.innerHTML = '';
  if (!savedRecipes.length) {
    const empty = document.createElement('span');
    empty.className = 'saved-empty';
    empty.textContent = '暂无收藏，调好声音与宠物后点下方完整收藏';
    savedRecipeListEl.appendChild(empty);
    return;
  }
  const modeTxt = { pet: '宠物听觉', free: '手动音量' };
  const spTxt = { mono: '居中', stereo: '立体声', binaural: '双耳3D' };
  for (const r of savedRecipes) {
    const chip = document.createElement('div');
    chip.className = 'saved-chip';
    const applyBtn = document.createElement('button');
    applyBtn.type = 'button';
    applyBtn.className = 'saved-chip-apply';
    applyBtn.textContent = r.name;
    const sceneMeta = SCENES.find(s => s.id === r.scene);
    const onPets = r.pets ? Object.values(r.pets).filter(a => a[0]).length : null;
    const parts = [
      sceneMeta?.name || r.scene,
      modeTxt[r.mode] || '',
      spTxt[r.spatial] || '',
      onPets !== null ? `${onPets}只宠物` : '',
      Number.isFinite(r.volume) ? `音量${Math.round(r.volume * 100)}%` : '',
    ].filter(Boolean);
    applyBtn.title = parts.join(' · ');
    applyBtn.addEventListener('click', () => {
      applyRecipe(r, r.name);
      if (recipePopover?.matches(':popover-open')) recipePopover.hidePopover();
    });
    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'saved-chip-del';
    delBtn.setAttribute('aria-label', '删除' + r.name);
    delBtn.textContent = '×';
    delBtn.addEventListener('click', () => {
      savedRecipes = savedRecipes.filter(x => x.id !== r.id);
      saveSavedRecipes(savedRecipes);
      renderSavedRecipes();
    });
    chip.append(applyBtn, delBtn);
    savedRecipeListEl.appendChild(chip);
  }
}

if (presetListEl) {
  for (const preset of MOOD_PRESETS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'preset-card';
    btn.innerHTML = `<strong>${preset.name}</strong><small>${preset.tag}</small>`;
    btn.addEventListener('click', () => {
      applyRecipe(preset, preset.name);
      if (recipePopover?.matches(':popover-open')) recipePopover.hidePopover();
    });
    presetListEl.appendChild(btn);
  }
}
renderSavedRecipes();

document.getElementById('saveRecipeBtn')?.addEventListener('click', () => {
  const recipe = captureCurrentRecipe(recipeNameInput?.value);
  savedRecipes.unshift(recipe);
  saveSavedRecipes(savedRecipes);
  if (recipeNameInput) recipeNameInput.value = '';
  renderSavedRecipes();
  showToast('💾 已收藏配方：' + recipe.name);
});

function shuffleMood() {
  const pool = SCENES.filter(s => s.id !== scene?.id);
  const picked = pool[Math.floor(Math.random() * pool.length)] || SCENES[0];
  const slots = [7.5, 10.5, 14.5, 17.75, 20.5, 22.75];
  const pickClock = slots[Math.floor(Math.random() * slots.length)];
  const pickSeason = Math.floor(Math.random() * 4);
  loadScene(picked.id);
  if (scene.daynight) {
    setClockMode('fixed', false);
    setClock(pickClock);
  }
  if (scene.seasons) {
    state.season = seasonTarget = pickSeason;
    displayedSeason = -1;
    syncSeason();
  }
  /* 随机组合 2~4 个有层次的声源，保证声音自然不吵杂 */
  const shuffled = [...items].sort(() => Math.random() - 0.5);
  const activeCount = Math.min(items.length, Math.max(2, Math.min(4, Math.ceil(items.length * 0.5))));
  shuffled.forEach((it, idx) => {
    const on = idx < activeCount;
    it.vol = on ? Math.round(rand(0.45, 0.92) * 100) / 100 : it.vol;
    if (on) sourceVolumes[scene.id + ':' + it.def.id] = it.vol;
    setItemOn(it, on, true);
  });
  const seasonTxt = scene.seasons ? farmSeasons[pickSeason].name + ' · ' : '';
  const timeTxt = scene.daynight ? dayPart(pickClock) + ' · ' : '';
  showToast('🎲 ' + seasonTxt + timeTxt + scene.name);
}
document.getElementById('shuffleButton')?.addEventListener('click', shuffleMood);

function refreshShareCode() {
  if (!shareCodeOut || !scene) return;
  shareCodeOut.value = encodeRecipeCode(captureCurrentRecipe());
}
sharePopover?.addEventListener('toggle', e => { if (e.newState === 'open') refreshShareCode(); });

async function copyText(text, okMsg) {
  try {
    await navigator.clipboard.writeText(text);
    showToast(okMsg);
  } catch (e) {
    shareCodeOut?.select();
    try { document.execCommand('copy'); showToast(okMsg); } catch (err) { showToast('请手动选中上方分享码复制'); }
  }
}
document.getElementById('copyRecipeCode')?.addEventListener('click', () => {
  refreshShareCode();
  copyText(shareCodeOut.value, '🔗 已复制氛围分享码');
});
document.getElementById('copyRecipeLink')?.addEventListener('click', () => {
  refreshShareCode();
  const url = new URL(location.href);
  url.searchParams.set('recipe', shareCodeOut.value);
  url.hash = '#' + scene.id;
  copyText(url.toString(), '🔗 已复制配方分享链接');
});
document.getElementById('importRecipeBtn')?.addEventListener('click', () => {
  const decoded = decodeRecipeCode(importRecipeInput?.value);
  if (!decoded) {
    showToast('分享码格式无效，请检查后重试');
    return;
  }
  if (applyRecipe(decoded, '好友配方')) {
    if (importRecipeInput) importRecipeInput.value = '';
    if (sharePopover?.matches(':popover-open')) sharePopover.hidePopover();
  }
});

bindMomentControls();

/* ==================== 乡间小院 2D / 3D 像素箱庭切换与参数面板 ==================== */
const view3dCanvas = document.getElementById('view3d');
const view3dToggle = document.getElementById('view3dToggle');
const view3dLabel = document.getElementById('view3dLabel');
const view3dPanelToggle = document.getElementById('view3dPanelToggle');
const view3dPanel = document.getElementById('view3dPanel');
const v3dModeBadge = document.getElementById('v3dModeBadge');
const v3dResInfo = document.getElementById('v3dResInfo');
const v3dStat = document.getElementById('v3dStat');
const v3dOutlineBtn = document.getElementById('v3dOutline');
const v3dDitherBtn = document.getElementById('v3dDither');
const v3dSpinBtn = document.getElementById('v3dSpin');
const v3dBrightInput = document.getElementById('v3dBright');
const v3dBrightInfo = document.getElementById('v3dBrightInfo');
let view3dPanelOpen = false;

function collectFarm3dPets() {
  const out = [];
  for (let i = 0; i < pets.length; i++) {
    const p = pets[i];
    if (!p || p.vis < 0.02) continue;
    const frames = SPR[p.spr];
    if (!frames || !frames.length) continue;
    let f = 0, yo = 0;
    if (p.state === 'walk') {
      f = Math.floor(p.anim * 8) % 2;
      if (p.spr === 'petRabbit') yo = -Math.round(2 * Math.sin(p.anim * Math.PI * 4) ** 2);
      else if (p.spr === 'petFrog') yo = -Math.round((fx.rainI > 0.2 ? 3.5 : 2.6) * Math.sin(p.anim * Math.PI * 4) ** 2);
      else if (p.spr === 'petTit') yo = -Math.round(2.1 * Math.sin(p.anim * Math.PI * 5) ** 2);
      else if (p.spr === 'petSquirrel') yo = -Math.round(1.6 * Math.sin(p.anim * Math.PI * 4.5) ** 2);
      else if (p.spr === 'petDuck' || p.spr === 'petPenguin' || p.spr === 'petSheep') yo = -f;
    } else if (p.state === 'sit' && frames[2]) {
      f = frames[3] && (time + p.x * 0.04) % 2.8 < 0.28 ? 3 : 2;
    } else if (p.state === 'idle' && frames[4] && Math.floor(time * 9) % 15 < 4) {
      f = Math.floor(time * 9) % 2 ? 4 : 0;
    } else if (p.state === 'react' && Math.floor(time * 10) % 2) {
      yo = -1;
    }
    if (p.joyT > 0) yo -= Math.round(Math.abs(Math.sin(p.joyT * Math.PI * 3.5)) * 2.4);
    if (p.munchT > 0) yo += Math.floor(p.munchT * 14) % 2;
    const own = p.interaction;
    if (own && !own.stop && (own.kind === 'nap' || own.kind === 'shelter') && frames[3]) f = 3;
    if (petDecorSleepFrame(p) && frames[3]) f = 3;
    const pose = petRenderPose(p);
    if (pose.hidden) continue;
    const off = petInteractionOffset(p);
    const k = p.vis < 1 ? Math.max(0.12, p.vis * p.vis * (3 - 2 * p.vis)) : 1;
    out.push({
      spr: p.spr,
      frame: f,
      x: pose.x + off.dx,
      y: pose.y + off.dy,
      facing: p.facing,
      scale: k,
      hopY: yo,
      bounce: scene===GLOW_GROVE && momentActor(p)?.job.def.id==='bounce-mushroom' ? Math.max(0,(p.y-pose.y)/37) : 0,
      seat: p.seat?.caster,
      active: i === state.active,
    });
  }
  if (scene===CABIN) {
    for (const n of itemById.cat.npcs) {
      const frame=n.state==='sleep' ? 2 : n.cabinPose==='jump' ? 1 :
        n.state==='walk' ? Math.floor(time*8)%2 : n.cabinPose==='stretch' ? 3 : 4;
      out.push({spr:'cabinCat',frame,x:n.x,y:n.y,seat:n.seat?.caster,facing:n.flip?-1:1,scale:1.08});
    }
    for (const animal of fx.animals) {
      if (animal.home.type!=='penguin') continue;
      const pose=animal.kind.pose(animal,fx);
      out.push({spr:'cabinPenguin',frame:penguinFrames.indexOf(pose.img),x:pose.x,y:pose.y,
        facing:pose.flip?-1:1,scale:1.13});
    }
  }
  if (scene===GARDEN) {
    for (const animal of fx.animals) {
      if (animal.home.type!=='chameleon') continue;
      const pose=animal.kind.pose(animal,fx);
      const color=animal.turn%2;
      out.push({spr:'gardenChameleon',frame:color*2+chameleonFrames[color].indexOf(pose.img),
        x:pose.x,y:pose.y,facing:1,scale:.81});
    }
    for (const n of itemById.birds.npcs) {
      const frame=n.gardenFlight ? 3+Math.floor(time*12)%2 :
        n.state==='sleep' ? 2 : Math.floor(n.anim*1.7)%4===0 ? 1 : 0;
      out.push({spr:n.spr,frame,x:n.x,y:n.y,facing:n.flip?-1:1,scale:.88});
    }
    for (const n of itemById.frogs.npcs) {
      const jump=n.gardenRoute?.jump;
      const height=jump ? Math.sin(Math.PI*jump.age/jump.duration)*10 : 0;
      const frame=n.gardenLeap ? 3 : n.gardenWet ? 4 : n.state==='sleep' ? 2 :
        Math.floor(time*4+n.phase)%8===0 ? 1 : 0;
      out.push({spr:'gardenFrog',frame,x:n.x,y:n.y+height,hopY:-height,
        facing:n.flip?-1:1,scale:.81});
    }
  }
  // 场景鸟类沿用 2D 的精灵与睡眠状态，不加入可选宠物列表。
  const birds = scene.id === 'camp' ? itemById.owl : scene.id === 'sea' ? itemById.gulls : null;
  if (birds) for (const n of birds.npcs) {
    const owl = n.spr === 'owl';
    let frame = 0;
    if (n.state === 'sleep') frame = SLEEP_FRAME[n.spr];
    else if (owl) frame = n.anim % 1.65 < .065 ? 1 : 0;
    else if (n.state === 'walk') frame = Math.floor(n.anim) % 2;
    else if (n.state === 'peck') frame = 1;
    out.push({ spr: n.spr, frame, x: n.x, y: n.y, facing: n.flip ? -1 : 1, scale: owl ? .86 : .95 });
  }
  return out;
}

function syncFarm3dLive(preview = false) {
  if (!window.Farm3D || (!preview && !window.Farm3D.isEnabled())) return;
  const data={
    clock: state.clock,
    season: state.season,
    fireOn: Boolean(itemById.fire?.on || itemById.bonfire?.on || itemById.hearth?.on || itemById.stove?.on || itemById.boiler?.on || itemById.bbq?.on || scene?.id === 'airship'),
    rainOn: Boolean((weather?.on && (scene?.rain || scene?.weather === 'rain')) || itemById.rain?.on),
    rainStrength: fx?.rainI ?? .65,
    // The station's snow switch only enables precipitation during the cold season.
    snowOn: scene===WEATHERSTATION ? (fx.season?.snowfall??0)>.035 : Boolean(itemById.snow?.on),
    chimeOn: !!itemById.chime?.on,
    beaconOn: !!itemById.foghorn?.on,
    shore: scene===SEA ? {waves:itemById.waves.vis, boat:fx.environment.fishing.pose,
      ball:fx.environment.beachBall, crab:fx.environment.crab, wind:fx.environment.wind} : null,
    planet: scene.id==='space' ? fx.environment?.orbit?.current : undefined,
    armOn: !!itemById.arm?.on,
    trainOn: Boolean(itemById.train?.on || itemById.rail?.on),
    grotto: scene===KARST ? {flow:fx.environment.flow,water:itemById.water.vis,drips:itemById.drips.vis,
      rims:itemById.rims.vis,lamp:!!itemById.lantern.on,echo:time-fx.environment.echoAt,
      page:sceneWorkshopPull(fx,'karst-survey-map',.29,.45,.57,.75)}:null,
    roof: scene===KITE_ROOF ? {age:fx.environment.windAge,flight:fx.environment.flight,
      cloth:itemById.cloth.vis,birds:itemById.birds.vis} : null,
    hall: scene===GLASS_HALL ? {
      opening:fx.environment.opening*(.72+.18*Math.sin(time*.75)),
      prism:hallPrismAngle(fx.environment,time),keys:time-fx.environment.organAt<.83,
      page:fx.environment.bookPage,turn:smooth01((time-fx.environment.bookFlipAt)/.94),
      candles:fx.environment.candleCount,west:fx.environment.sconceOn[0],east:fx.environment.sconceOn[1]
    }:null,
    loft: scene===CLOCK_TOWER ? {angle:fx.environment.angle,pendulum:fx.environment.pendulum,
      small:fx.environment.smallTime,key:sceneWorkshopPull(fx,'wind-the-small-clock',.16,.36,.69,.87)*time*3.8}:null,
    glade: scene===GLOW_GROVE ? {lamp:!!itemById.lantern.on,dew:itemById.dew.vis,insects:itemById.insects.vis,
      wind:itemById.wind.vis,burst:time-fx.environment.sporesAt}:null,
    polar: scene===AURORA_LAKE ? {wind:itemById.wind.vis,bell:Math.max(itemById.trailBell.vis,itemById.trailBell.aT||0),
      lamp:!!itemById.shelter.on,ice:!!itemById.ice.on,tracks:fx.environment.tracks,edge:aurShoreHeight}:null,
    mill: scene===WATERMILL ? {spin:fx.environment.spin,flow:fx.environment.flow,gate:fx.environment.gate,
      lamp:fx.environment.roadLightsOn,river:itemById.river.vis,stone:!!itemById.stone.on}:null,
    alpine: scene===WEATHERSTATION ? {spin:fx.environment.spin,wind:itemById.wind.vis,
      lamp:!!itemById.station.on,mark:fx.environment.mark}:null,
    cinema: scene===PROJECTION ? {speed:fx.environment.speed,index:fx.environment.filmIndex,age:fx.environment.filmAge,
      show:projectionShowing(itemById,fx.environment),lights:fx.environment.ceilingOn,vent:!!itemById.vent.on}:null,
    letterpress: scene===PRINTSHOP ? {reel:fx.environment.reel,pendulum:fx.environment.pendulum,
      proof:fx.environment.proof,sealed:fx.environment.sealed,lamp:!!itemById.lamp?.on,
      pull:sceneWorkshopPull(fx,'print-a-proof',.25,.45,.61,.82),
      stamp:sceneWorkshopPull(fx,'stamp-a-proof',.25,.48,.53,.72)}:null,
    abyss: scene===DEEP_TUNNEL ? {age:fx.environment.currentAge,valve:fx.environment.valve,vent:fx.environment.vent,
      drone:time-fx.environment.droneAt,light:!!itemById.light?.on,sonar:!!itemById.sonar?.on,
      bubble:!!itemById.bubble?.on,current:!!itemById.current?.on}:null,
    wharf: scene===NIGHTFERRY ? {travel:fx.environment.travel,boat:!!itemById.ferry?.on,
      water:!!itemById.water?.on,lamp:!!itemById.lamp?.on,buoy:!!itemById.bellBuoy?.on,fog:!!itemById.fog?.on}:null,
    onsen: scene===HOTSPRING ? {current:!!itemById.current?.on, bubbles:!!itemById.bubbles?.on,
      steam:!!itemById.steam?.on, stove:!!itemById.teaStove?.on} : null,
    caravan: scene===DESERT ? {wind:!!itemById.wind?.on, cloth:!!itemById.cloth?.on,
      chime:!!itemById.copperChime?.on, jar:!!itemById.jar?.on, lamp:!!itemById.lamp?.on} : null,
    fanOn: scene===GREENHOUSE ? !!itemById.vent?.on : itemById.fan ? !!itemById.fan.on : true,
    garden: scene===GARDEN ? {tube:gardenShishiPose(itemById.knock), fish:fx.koi,
      flow:itemById.stream.vis, breeze:itemById.wind.vis, drops:itemById.rainChain.vis, chain:fx.environment.chain,
      kettle:itemById.kettle.vis} : null,
    cabin: scene===CABIN ? {chair:itemById.chair.vis, kettle:itemById.kettle.vis,
      radio:itemById.radio.vis, curtain:smooth01(fx.environment.curtain.travel)} : null,
    clockOn: itemById.clock ? !!itemById.clock.on : true,
    cafeOn: !!itemById.cafe?.on,
    bakeryOn: !!itemById.bell?.on,
    pets: collectFarm3dPets(),
    decors: collectFarm3dDecors(),
    festival: typeof activeSceneFestival === 'function' ? activeSceneFestival() : 'none',
  };
  window.Farm3D.syncFromApp(data);
  if(typeof NativeWall!=='undefined' && NativeWall.active())NativeWall.update(data);
}

function syncView3dControls() {
  if (!window.Farm3D) return;
  const c = window.Farm3D.getConfig();
  if (pendingStyle?.restore) c.mode = c.preferredMode;
  const photo = c.mode === 'photo';
  for (const btn of view3dPanel.querySelectorAll('[data-val="blender"],[data-val="photo"]')) {
    btn.hidden = !sceneSupports3d(scene?.id);
  }
  document.getElementById('orbitCredit').hidden = scene?.id !== 'space' || !(photo || c.mode === 'blender');
  const photoPets = document.getElementById('v3dPhotoPets');
  photoPets.hidden = !photo;
  photoPets.setAttribute('aria-pressed', String(c.photoPets));
  photoPets.parentElement.style.gridTemplateColumns = photo ? 'repeat(2,1fr)' : '';
  v3dOutlineBtn.hidden = v3dDitherBtn.hidden = photo;
  document.getElementById('v3dEffectLabel').textContent = photo ? '实景显示' : '像素风格后处理';
  document.getElementById('v3dHelp').textContent = photo && !c.photoPets ? '拖拽旋转 · 滚轮缩放' : '拖拽旋转 · 点击地面唤宠';
  view3dPanel?.querySelectorAll('.v3d-seg[data-v3d-group]').forEach(seg => {
    const g = seg.dataset.v3dGroup;
    const cur = String(c[g]);
    seg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.val === cur)));
  });
  v3dOutlineBtn?.setAttribute('aria-pressed', String(!!c.outline));
  v3dDitherBtn?.setAttribute('aria-pressed', String(!!c.dither));
  v3dSpinBtn?.setAttribute('aria-pressed', String(!!c.spin));
  if (v3dBrightInput) {
    const pct = Math.round(c.bright * 100);
    const lo = Number(v3dBrightInput.min), hi = Number(v3dBrightInput.max);
    v3dBrightInput.value = pct;
    v3dBrightInput.style.setProperty('--pos', ((pct - lo) / (hi - lo) * 100).toFixed(2) + '%');
    if (v3dBrightInfo) v3dBrightInfo.textContent = pct + '%';
  }
  if (v3dModeBadge) v3dModeBadge.textContent = photo ? '实景 · PBR' : c.mode === 'blender' ? 'Blender' : c.mode === 'cuboid' ? 'Blockbench' : 'Pixel Splats';
}

function setView3dPanelVisible(open) {
  if (!view3dPanel) return;
  const visible = !!open;
  view3dPanel.dataset.open = String(visible);
  view3dPanel.inert = !visible;
}

const FARM3D_SUPPORTED_SCENES = new Set([
  'farm', 'town', 'camp', 'sea', 'cabin', 'garden', 'study', 'pond', 'train', 'space',
  'airship', 'laundry', 'bamboo', 'desert', 'nightferry', 'greenhouse', 'hotspring',
  'deep', 'printshop', 'karst', 'projection', 'weatherstation', 'watermill',
  'aurora', 'glowgrove', 'clocktower', 'glasshall', 'kiteroof',
]);
let farm3dMounted = false;
let farm3dLoadPromise = null;

function sceneSupports3d(id) {
  if (!id) return false;
  return window.Farm3D ? Boolean(window.Farm3D.supportsScene?.(id)) : FARM3D_SUPPORTED_SCENES.has(id);
}

function mountFarm3dIfNeeded() {
  if (farm3dMounted || !window.Farm3D || !view3dCanvas) return Boolean(window.Farm3D);
  farm3dMounted = true;
  window.Farm3D.mount(view3dCanvas, st => {
    if (v3dResInfo && st.w && st.h) v3dResInfo.textContent = `${st.w}×${st.h}`;
    if (v3dStat) {
      v3dStat.textContent = ['blender','photo'].includes(st.mode) ? `三角面：${st.triangles.toLocaleString()}` : st.mode === 'cuboid'
        ? `方块构件：${st.cuboidCount}`
        : `点云：${st.splatCount.toLocaleString()}`;
    }
  }, (px, py) => {
    const L = activePet();
    if (L && !L.interaction?.holdForDrag) {
      const s = settle(px, py);
      interruptPetInteractions(L);
      standPet(L);
      L.target = { x: s.x, y: s.y };
      L.react = 0;
      marker = { x: s.x, y: s.y, t: 0 };
    }
  });
  return true;
}

function ensureFarm3dLoaded() {
  if (window.Farm3D) {
    mountFarm3dIfNeeded();
    return Promise.resolve(window.Farm3D);
  }
  if (farm3dLoadPromise) return farm3dLoadPromise;
  farm3dLoadPromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'farm3d.js';
    script.onload = () => {
      if (window.Farm3D) {
        mountFarm3dIfNeeded();
        resolve(window.Farm3D);
      } else {
        reject(new Error('3D 像素引擎初始化失败'));
      }
    };
    script.onerror = () => reject(new Error('无法加载 3D 像素引擎'));
    document.head.appendChild(script);
  }).catch(err => {
    farm3dLoadPromise = null;
    throw err;
  });
  return farm3dLoadPromise;
}

let farm3dPreparation = null;
let farm3dRequest = 0;
let pendingStyle = null;

function clearPendingStyle() {
  if (!pendingStyle) return;
  const {button, label} = pendingStyle;
  button.disabled = false;
  button.textContent = label;
  pendingStyle = null;
}

async function select3dStyle(mode, restore = false) {
  const engine = window.Farm3D;
  clearPendingStyle();
  if (mode === 'blender' || mode === 'photo') {
    const button = view3dPanel.querySelector(`[data-val="${mode}"]`);
    const request = pendingStyle = {button, label: button.textContent, restore};
    button.disabled = true;
    button.textContent = '加载中…';
    if (restore) syncView3dControls();
    try {
      await engine.loadCourtyard(mode);
    } catch (err) {
      if (pendingStyle !== request) return;
      clearPendingStyle();
      console.warn('场景模型加载失败', err);
      syncView3dControls();
      engine.renderOnce();
      showToast(restore ? '模型加载失败，暂时显示像素风格，可点击重试' : '场景模型加载失败，已保留当前风格');
      return;
    }
    // A new map, another selection or returning to 2D invalidates the request.
    if (pendingStyle !== request) return;
    clearPendingStyle();
  }
  engine.setConfig({mode});
  engine.renderOnce();
  syncView3dControls();
}

function restore3dStyle() {
  const {mode, preferredMode} = window.Farm3D.getConfig();
  if (mode !== preferredMode) select3dStyle(preferredMode, true);
  else syncView3dControls();
}

function prepareCurrent3d() {
  if (farm3dPreparation) return farm3dPreparation;
  farm3dPreparation = ensureFarm3dLoaded().then(async engine => {
    while (!engine.isEnabled() && sceneSupports3d(scene?.id)) {
      const id = scene.id;
      engine.setScene(id, true);
      syncFarm3dLive(true);
      if (engine.isPrepared(id) || !(await engine.prepare())) break;
      if (scene?.id === id) break;
    }
  }).finally(() => { farm3dPreparation = null; });
  return farm3dPreparation;
}

function setView3dEnabled(on, silent = false, prepared = false) {
  if (!view3dToggle) return;
  const can3d = sceneSupports3d(scene?.id);
  const target = Boolean(on && can3d);
  const request = ++farm3dRequest;
  if (target && !prepared && !window.Farm3D?.isPrepared(scene.id)) {
    view3dToggle.setAttribute('aria-busy', 'true');
    if (view3dLabel) view3dLabel.textContent = '准备中 · 取消';
    prepareCurrent3d().then(() => {
      if (request !== farm3dRequest) return;
      view3dToggle.removeAttribute('aria-busy');
      if (view3dLabel) view3dLabel.textContent = '3D像素';
      setView3dEnabled(true, silent, true);
    }).catch(err => {
      if (request !== farm3dRequest) return;
      view3dToggle.removeAttribute('aria-busy');
      if (view3dLabel) view3dLabel.textContent = '3D像素';
      console.warn('3D 初始化失败', err);
      if (!silent) showToast('3D 像素引擎加载失败，已保持 2D 模式');
    });
    return;
  }
  view3dToggle.removeAttribute('aria-busy');
  if (!window.Farm3D) {
    if (view3dLabel) view3dLabel.textContent = '3D像素';
    return;
  }
  mountFarm3dIfNeeded();
  if (target) {
    window.Farm3D.setScene?.(scene.id);
    const ok = window.Farm3D.setEnabled(true);
    if (!ok) {
      if (!silent) showToast('当前浏览器不支持 WebGL2，已保持 2D 像素模式');
      return;
    }
    syncFarm3dLive();
  } else {
    window.Farm3D.setEnabled(false);
  }
  const active = window.Farm3D.isEnabled();
  document.getElementById('orbitControls').hidden = active || scene.id !== 'space';
  if (!active) clearPendingStyle();
  view3dToggle.setAttribute('aria-pressed', String(active));
  if (view3dLabel) view3dLabel.textContent = active ? '返回2D' : '3D像素';
  if (view3dPanelToggle) {
    view3dPanelToggle.hidden = !active;
    view3dPanelToggle.setAttribute('aria-expanded', String(active && view3dPanelOpen));
  }
  setView3dPanelVisible(active && view3dPanelOpen);
  const dock = document.getElementById('toyDock');
  if (dock) dock.hidden = active;
  if (active) {
    const tip = document.getElementById('tip');
    if (tip) { tip.style.opacity = '0'; tip.classList.remove('show'); }
    restore3dStyle();
    trimScenePaintCache(1);
    window.Farm3D.setLowMemory?.(memoryTargetLow);
    window.Farm3D.setPaused(playbackHidden(), playbackHidden());
    // 用当前宠物位置、时间和天气刷新预热画面，不等下一次限帧回调。
    window.Farm3D.renderOnce();
    if (!silent) showToast(`已切换到${scene?.name || '当前场景'} 3D 场景（拖拽可 360° 观察）`);
  } else if (!silent && can3d) {
    renderStaticFrameIfAudioOnly();
    showToast('已切换回原版 2D 像素风');
  }
}

function syncView3dForScene(id) {
  clearPendingStyle();
  const can3d = sceneSupports3d(id);
  if (view3dToggle) view3dToggle.hidden = !can3d;
  if (can3d && window.Farm3D?.isEnabled()) {
    window.Farm3D.setScene?.(id);
    syncFarm3dLive();
    restore3dStyle();
  } else if (window.Farm3D?.isEnabled()) {
    setView3dEnabled(false, true);
  }
}

if (view3dCanvas) {
  mountFarm3dIfNeeded();
  // 空闲时只预热启动场景。浏览其他 2D 场景时不批量生成网格。
  const idlePrefetch = () => {
    if (playbackHidden() || !sceneSupports3d(scene?.id) ||
        window.Farm3D?.isEnabled() || window.Farm3D?.isPrepared(scene.id)) return;
    prepareCurrent3d().catch(err => console.warn('3D 预热未完成', err));
  };
  // WebView2 holds a GPU process, shaders and framebuffers after prewarming.
  // Desktop starts on intent (hover, focus or click), including keyboard/touch.
  if (!window.__TAURI__) setTimeout(() => {
    if (typeof requestIdleCallback === 'function') requestIdleCallback(idlePrefetch, {timeout: 1200});
    else idlePrefetch();
  }, 350);
  view3dToggle?.addEventListener('pointerenter', idlePrefetch);
  view3dToggle?.addEventListener('focus', idlePrefetch);
  view3dToggle?.addEventListener('click', () => setView3dEnabled(!view3dToggle.hasAttribute('aria-busy') && !window.Farm3D?.isEnabled()));
  view3dPanelToggle?.addEventListener('click', () => {
    view3dPanelOpen = !view3dPanelOpen;
    setView3dPanelVisible(view3dPanelOpen);
    view3dPanelToggle.setAttribute('aria-expanded', String(view3dPanelOpen));
  });
  view3dPanel?.querySelectorAll('.v3d-seg[data-v3d-group]').forEach(seg => {
    const g = seg.dataset.v3dGroup;
    seg.addEventListener('click', e => {
      const btn = e.target.closest('button');
      if (!btn || !window.Farm3D) return;
      const v = g === 'res' ? Number(btn.dataset.val) : btn.dataset.val;
      if (g === 'mode') return select3dStyle(v);
      window.Farm3D.setConfig({ [g]: v });
      syncView3dControls();
    });
  });
  document.getElementById('v3dPhotoPets')?.addEventListener('click', () => {
    const engine = window.Farm3D;
    engine.setConfig({ photoPets: !engine.getConfig().photoPets });
    syncView3dControls();
    engine.renderOnce();
  });
  v3dOutlineBtn?.addEventListener('click', () => {
    if (!window.Farm3D) return;
    window.Farm3D.setConfig({ outline: !window.Farm3D.getConfig().outline });
    syncView3dControls();
  });
  v3dDitherBtn?.addEventListener('click', () => {
    if (!window.Farm3D) return;
    window.Farm3D.setConfig({ dither: !window.Farm3D.getConfig().dither });
    syncView3dControls();
  });
  v3dSpinBtn?.addEventListener('click', () => {
    if (!window.Farm3D) return;
    window.Farm3D.setConfig({ spin: !window.Farm3D.getConfig().spin });
    syncView3dControls();
  });
  v3dBrightInput?.addEventListener('input', () => {
    if (!window.Farm3D) return;
    window.Farm3D.setConfig({ bright: Number(v3dBrightInput.value) / 100 });
    syncView3dControls();
  });
}

const userRecordingsReady = loadUserRecordings();
{
  const hashScene = location.hash.slice(1);
  let savedScene = '';
  try { savedScene = localStorage.getItem('wn-last-scene') || ''; } catch (e) {}
  const initialScene = SCENES.some(s => s.id === hashScene)
    ? hashScene
    : (window.__TAURI__?.core && SCENES.some(s => s.id === savedScene) ? savedScene : 'farm');
  loadScene(initialScene);
}
{
  const qs = new URLSearchParams(location.search);
  const recipeParam = qs.get('recipe');
  if (recipeParam) {
    const decoded = decodeRecipeCode(recipeParam);
    if (decoded && Object.values(decoded.tracks ?? {}).some(id => id.startsWith('user-audio-'))) {
      userRecordingsReady.then(() => applyRecipe(decoded, '分享配方'));
    } else if (decoded) applyRecipe(decoded, '分享配方');
  }
  /* 桌面版默认跳过欢迎遮罩，直接进入上次场景并开始播放（可通过设置关闭或 ?gate=1 强制显示） */
  if (window.__TAURI__?.core && qs.get('gate') !== '1' && !location.search.includes('nogate')) {
    let autoEnter = true;
    try { autoEnter = localStorage.getItem('wn-auto-enter') !== '0'; } catch (e) {}
    if(window.__wnResume)NativeLoops.reopen();
    else if (autoEnter) enterWorld({ instant: true });
  }
}
if (location.search.includes('nogate')) {
  /* 截图核对用：&raw=倍数 表示只显示画布本身（见 style.css 的 html.raw） */
  const rm = location.search.match(/raw=(\d+)/);
  if (rm) {
    document.documentElement.classList.add('raw');
    canvas.style.width = W * +rm[1] + 'px'; canvas.style.height = H * +rm[1] + 'px';
  }
  /* 截图自检用：跳过入口、直接启动音频，并把运行时错误写进标题 */
  addEventListener('error', e => { (window.__errs = window.__errs || []).push(e.message + ' @' + e.lineno); });
  /* 先不启动音频，快进模拟三分钟，检查宠物游走和互动逻辑 */
  let bad = 0, reacts = 0, near = 0, tgt = 0, lastT = null;
  const byId = {}, arrive = [];
  try {
    for (let i = 0; i < 5400; i++) {
      const P0 = activePet(), hadT = P0 && P0.target;
      update(1 / 30);
      const L = activePet();
      if (L && L.target && L.target !== lastT) tgt++;
      lastT = L && L.target;
      if (hadT && L && !L.target && !L.stuck) {
        let best = null;
        items.forEach(it => { if (!it.def.ambient && (!best || it.prox > best.prox)) best = it; });
        if (best) arrive.push(best.def.id + ':' + best.prox.toFixed(2));
      }
      items.forEach(it => { if (it.excite > 1.39) byId[it.def.id] = (byId[it.def.id] || 0) + 1; });
      if (items.some(it => !it.def.ambient && it.prox > 0.78)) near++;
      pets.forEach(p => { if (!p.seat && !walkable(p.x, p.y)) bad++; if (p.react > 1.39) reacts++; });
    }
  } catch (e) { (window.__errs = window.__errs || []).push('sim: ' + e.message); }
  enterWorld();
  /* 把当前场景的每种音效各触发一次，确认合成代码都能跑通 */
  items.forEach(it => it.src && it.src.acc.forEach(a => ACCENTS[a.type](it.src.gain, AE.ctx.currentTime + 0.05, { item: it, state: it.src.state })));
  /* 开关自检：全部关掉跑 25 秒、再全部打开跑 15 秒，每一步都画一帧（仅 3D 快速截图跳过 2D 压测） */
  const v3pQuick = new URLSearchParams(location.search);
  const fast3dShot = v3pQuick.get('v3d') === '1';
  const run = n => { for (let i = 0; i < n; i++) { update(1 / 30); if (!fast3dShot) render(); } };
  const errs = window.__errs = window.__errs || [];
  let tog = '', petTog = '', modeTog = '', dayRep = '';
  try {
    if (!fast3dShot) {
    /* 宠物开关自检：逐只隐藏到全空，确认鼠标接管听觉；再全部放出来 */
    const vis = () => pets.map(p => p.vis.toFixed(2)).join(',');
    pets.forEach(p => { setPetOn(p, false); run(12); });
    const half = vis() + ' active=' + state.active;
    run(30);
    state.px = 40; state.py = 150; run(30);
    const mouseEar = ' ear=' + state.ear.x.toFixed(0) + ',' + state.ear.y.toFixed(0) + ' L=' + (activePet() ? 'pet' : 'mouse');
    const none = vis();
    pets.forEach(p => { setPetOn(p, true); run(4); });
    run(30);
    petTog = 'PET hiding[' + half + '] none[' + none + mouseEar + '] back[' + vis() + ' active=' + state.active + ']';
    /* 听觉模式自检：手动模式下调两个滑块、再挪动听觉位置，音量只跟滑块走；切回宠物模式后恢复跟着宠物 */
    const lv = () => items.map(it => (it.level / it.def.base).toFixed(2)).join(',');
    const fire0 = itemById.fire || items[1];
    setMode('free'); state.px = 300; state.py = 170; run(20);
    const allFull = lv();
    setSourceVolume(fire0, 0.3); run(90);
    const slider = lv();
    state.ear.x = 20; state.ear.y = 150;
    if (activePet()) { standPet(activePet()); activePet().x = 20; activePet().y = 150; }
    run(10);
    const movedEar = lv();
    /* 拖到最左 = 关；再点开 = 恢复到上次的 30%；点关再点开也恢复 30% */
    setSourceVolume(fire0, 0); run(30);
    const dragOff = fire0.on + '/' + lv();
    setItemOn(fire0, true); run(90);
    const reOn = fire0.on + '/' + lv();
    setItemOn(fire0, false); run(90); setItemOn(fire0, true); run(90);
    const clickCycle = fire0.on + '/' + lv() + ' v=' + fire0.vol;
    /* 真实指针事件：在进度条正中按下，音量应约为 50% */
    const soundPanel = document.getElementById('soundPanel');
    soundPanel.hidden = false;
    const mEl = fire0.ui.slider, mr = mEl.getBoundingClientRect();
    if (mr.width) mEl.dispatchEvent(new PointerEvent('pointerdown', { clientX: mr.left + mr.width * 0.5, pointerId: 7, bubbles: true }));
    soundPanel.hidden = true;
    run(90);
    const pointer = mr.width ? 'on=' + fire0.on + ' v=' + fire0.vol.toFixed(2) + ' w=' + mr.width.toFixed(0) : 'hidden';
    setMode('pet'); run(120);
    const nearFire = proxOf(fire0.def, state.ear.x, state.ear.y);
    modeTog = 'MODE free[' + allFull + '] bar[' + slider + '] moved[' + movedEar + '] dragOff[' + dragOff + '] reOn[' + reOn + '] click[' + clickCycle + '] pointer[' + pointer + '] pet[' + lv() + '] fireProx=' + nearFire.toFixed(2);
    /* 截图用：?pets=豆豆,墨墨 表示截图里只显示这几只 */
    const pm = decodeURIComponent(location.search).match(/pets=([\u4e00-\u9fa5\w,]+)/);
    if (pm) { pets.forEach(p => setPetOn(p, pm[1].split(',').includes(p.name))); run(20); }
    items.forEach(it => setItemOn(it, false)); run(750);
    const off = 'wet=' + fx.wet.toFixed(2) + ' rain=' + fx.rainI.toFixed(2) + ' vis=' + items.map(it => it.vis.toFixed(2)).join(',');
    items.forEach(it => setItemOn(it, true)); run(450);
    items.forEach(it => it.src && it.src.acc.forEach(a => accentFx(a.type, it))); run(5);
    const on = items.map(it => it.def.id + ':' + it.vis.toFixed(2) + (it.def.fire ? '/ember' + it.ember.toFixed(2) : '')).join(',');
    tog = 'OFF[' + off + '] ON[' + on + ']';
    /* 昼夜自检：把时间拨到各个时刻，确认天色、日月、阴影每一档都能画出来 */
    if (scene.daynight) {
      const rep = [];
      for (const h of [0, 5.5, 8, 9, 12, 15, 17, 18, 19, 22]) {
        setClock(h); run(2);
        const d = state.dn;
        rep.push(h + '→d' + d.day.toFixed(2) + ' sun' + d.sun.x.toFixed(0) + ',' + d.sun.y.toFixed(0) + 'k' + d.sun.k.toFixed(2)
          + ' moon' + d.moon.x.toFixed(0) + ',' + d.moon.y.toFixed(0) + 'k' + d.moon.k.toFixed(2)
          + ' ' + d.shadow.src + d.shadow.x.toFixed(0) + 'a' + d.shadow.alpha.toFixed(2) + ' sub=' + (state.sub || ''));
      }
      /* 放晴后再测一次白天：没有雨的时候太阳应该完整可见、影子最浓 */
      if (weather) { setItemOn(weather, false); run(330); }
      for (const h of [8, 12, 15, 18]) {
        setClock(h); run(2);
        const d = state.dn;
        rep.push('晴' + h + ' sun' + d.sun.x.toFixed(0) + ',' + d.sun.y.toFixed(0) + 'k' + d.sun.k.toFixed(2)
          + ' ' + d.shadow.src + d.shadow.x.toFixed(0) + 'a' + d.shadow.alpha.toFixed(2));
      }
      dayRep = 'DAY ' + rep.join(' | ');
      setClock(15);
    }
    }
    /* 截图用：?off=rain,fire 表示截图中这些声源是关闭的，不传就全部打开。
       tt=秒数：截开关后第几秒的画面，用来核对过渡过程；不传就跑满 30 秒，让雨势、天色都稳定下来 */
    const m = location.search.match(/off=([\w,]+)/);
    const secs = parseFloat((location.search.match(/tt=([\d.]+)/) || [])[1] || (fast3dShot ? '2' : '30'));
    items.forEach(it => setItemOn(it, m ? !m[1].split(',').includes(it.def.id) : true)); run(Math.round(secs * 30));
    /* 截图用：&mode=free 表示截手动音量模式的画面 */
    const mm = location.search.match(/mode=(\w+)/);
    if (mm) { setMode(mm[1]); run(10); }
    /* 截图用：&t=21.5 表示截晚上 9 点半的画面 */
    const tm = location.search.match(/(?:^|[?&])t=([\d.]+)/);
    if (tm) { setClock(parseFloat(tm[1])); run(30); }
    /* 截图用：&season=0..3 指定四季（0春/1夏/2秋/3冬） */
    const sm = location.search.match(/(?:^|[?&])season=([0-3])/);
    if (sm && scene.seasons) {
      state.season = seasonTarget = Number(sm[1]);
      displayedSeason = -1;
      syncSeason();
      run(10);
    }
    /* 截图用：&v3d=1 开启当前支持场景的 3D 像素模式 */
    const v3p = new URLSearchParams(location.search);
    if (v3p.get('v3d') === '1' && window.Farm3D && window.Farm3D.supportsScene?.(scene.id)) {
      const patch = {};
      if (v3p.get('v3dMode')) patch.mode = v3p.get('v3dMode');
      if (v3p.get('v3dCam')) patch.cam = v3p.get('v3dCam');
      if (v3p.get('v3dTod')) patch.tod = v3p.get('v3dTod');
      if (v3p.has('v3dRes')) patch.res = Number(v3p.get('v3dRes'));
      if (v3p.has('v3dBright')) patch.bright = Number(v3p.get('v3dBright')) / 100;
      if (v3p.has('v3dPanel')) view3dPanelOpen = v3p.get('v3dPanel') === '1';
      window.Farm3D.setConfig(patch);
      setView3dEnabled(true, true);
    }
    /* 截图之后各个声源的实际状态，方便确认截图截到的是不是想要的状态 */
    tog = 'FINAL wet=' + fx.wet.toFixed(2) + ' rain=' + fx.rainI.toFixed(2) + ' on=' + items.map(it => it.def.id + ':' + (it.on ? 1 : 0)).join(',');
  } catch (e) { errs.push('toggle: ' + e.message + ' ' + (e.stack || '').split('\n')[1]); }
  setTimeout(() => {
    document.title = 'F' + frames + ' audio=' + (AE.ctx ? AE.ctx.state : 'none')
      + ' sim bad=' + bad + ' reacts=' + reacts + ' near=' + near + ' tgt=' + tgt
      + ' by=' + JSON.stringify(byId) + ' arrive=' + arrive.slice(0, 14).join(',')
      + ' ' + petTog + ' ' + modeTog + ' ' + dayRep + ' ' + tog + ' errs=' + errs.join('|');
  }, 1500);
}
syncPlaybackVisibility();
