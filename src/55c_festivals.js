'use strict';
/* ---------- 乡间小院的节日装扮 ---------- */
const FESTIVAL_STORAGE_KEY = 'wn-festival-mode-v1';

const FESTIVAL_DEFS = [
  { id: 'newyear',    name: '元旦', icon: '🔔', tip: '蓝银星灯与新年钟、点击敲钟迎新年' },
  { id: 'spring',     name: '春节', icon: '🏮', tip: '红宫灯、春联福字、年宵金桔、点落地长鞭炮放烟花、宠物系红围巾' },
  { id: 'lantern',    name: '元宵', icon: '🍡', tip: '彩灯纸谜、门前热汤圆、点谜签猜灯谜、再点揭晓谜底' },
  { id: 'qingming',   name: '清明', icon: '🪁', tip: '门边柳枝与青团、点击线轴牵起纸鸢' },
  { id: 'laborday',   name: '劳动节', icon: '🌱', tip: '木框苗圃与园艺工具、点击水壶给菜苗浇水' },
  { id: 'dragonboat', name: '端午', icon: '🎋', tip: '艾草菖蒲、五彩香囊、小龙舟与五彩绳、点击粽子篮尝鲜' },
  { id: 'qixi',       name: '七夕', icon: '🌌', tip: '星月串灯、乞巧许愿树、夜空银紫银河与双星流星、宠物戴小星发卡' },
  { id: 'midautumn',  name: '中秋', icon: '🌕', tip: '玉兔纸灯、满树金桂飘瓣、超大满月与孔明灯、点茶几放飞孔明灯' },
  { id: 'nationalday', name: '国庆', icon: '🎉', tip: '红金彩旗与门前花坛、点击纪念牌放烟花' },
  { id: 'chongyang',  name: '重阳', icon: '🌼', tip: '秋菊与重阳糕、点击糕盘赏菊听秋' },
  { id: 'halloween',  name: '万圣', icon: '🎃', tip: '蝙蝠彩旗、笑脸南瓜群、提灯小幽灵与紫光蘑菇、宠物戴小巫师帽' },
  { id: 'christmas',  name: '圣诞', icon: '🎄', tip: '圣诞花环、屋旁彩灯小松树、点礼盒让松树亮起来、宠物戴圣诞帽' },
];
const FESTIVAL_BY_ID = Object.fromEntries(FESTIVAL_DEFS.map(f => [f.id, f]));
// 2D 装饰和 3D 材质共用，桌面端的两个绘制模块可独立按需加载。
const sceneFestivalColors = {
  newyear:     ['#557b9c', '#303f62', '#d1e9f1'],
  spring:      ['#ae3d40', '#6c2e37', '#f0cb73'],
  lantern:     ['#c66b85', '#744a72', '#ffe2a1'],
  qingming:    ['#769576', '#405f55', '#d5e4c0'],
  laborday:    ['#6e8158', '#494e3d', '#ddc78c'],
  dragonboat:  ['#56917d', '#375f59', '#e6c17c'],
  qixi:        ['#8c75a9', '#574773', '#ebbbd5'],
  midautumn:   ['#c58d49', '#745337', '#f5d989'],
  nationalday: ['#c15249', '#813736', '#f9d47d'],
  chongyang:   ['#bd964b', '#73593b', '#f2de9c'],
  halloween:   ['#b76d3a', '#5c4360', '#f7c87b'],
  christmas:   ['#5e8269', '#3d5352', '#e1c380'],
};

/* 2025~2036 年传统节日公历日期。清明与重阳核对香港天文台逐年公曆與農曆對照表。 */
const LUNAR_FESTIVAL_DATES = {
  // 正月初一（春节：-3..+12；元宵：+13..+15）
  cny: [
    [2025, 1, 29], [2026, 2, 17], [2027, 2, 6], [2028, 1, 26],
    [2029, 2, 13], [2030, 2, 3], [2031, 1, 23], [2032, 2, 11],
    [2033, 1, 31], [2034, 2, 19], [2035, 2, 8], [2036, 1, 28],
  ],
  // 端午（五月初五，前后 1 天）
  dragonboat: [
    [2025, 5, 31], [2026, 6, 19], [2027, 6, 9], [2028, 5, 28],
    [2029, 6, 16], [2030, 6, 5], [2031, 6, 24], [2032, 6, 12],
    [2033, 6, 1], [2034, 6, 20], [2035, 6, 10], [2036, 5, 30],
  ],
  // 七夕（七月初七，前后 1 天）
  qixi: [
    [2025, 8, 29], [2026, 8, 19], [2027, 8, 8], [2028, 8, 26],
    [2029, 8, 16], [2030, 8, 5], [2031, 8, 24], [2032, 8, 12],
    [2033, 8, 1], [2034, 8, 20], [2035, 8, 10], [2036, 8, 28],
  ],
  // 中秋（八月十五，前后 2 天）
  midautumn: [
    [2025, 10, 6], [2026, 9, 25], [2027, 9, 15], [2028, 10, 3],
    [2029, 9, 22], [2030, 9, 12], [2031, 10, 1], [2032, 9, 19],
    [2033, 9, 8], [2034, 9, 27], [2035, 9, 16], [2036, 10, 4],
  ],
  qingming: [
    [2025, 4, 4], [2026, 4, 5], [2027, 4, 5], [2028, 4, 4],
    [2029, 4, 4], [2030, 4, 5], [2031, 4, 5], [2032, 4, 4],
    [2033, 4, 4], [2034, 4, 5], [2035, 4, 5], [2036, 4, 4],
  ],
  // 农历九月初九
  chongyang: [
    [2025, 10, 29], [2026, 10, 18], [2027, 10, 8], [2028, 10, 26],
    [2029, 10, 16], [2030, 10, 5], [2031, 10, 24], [2032, 10, 12],
    [2033, 10, 1], [2034, 10, 20], [2035, 10, 9], [2036, 10, 27],
  ],
};

const LANTERN_RIDDLES = [
  ['圆滚滚，白胖胖，热汤里翻跟斗。打一食物。', '汤圆'],
  ['小时穿黑衣，长大穿绿袍，田里唱歌呱呱叫。打一动物。', '青蛙'],
  ['一面镜子亮晶晶，走遍天下照古今。打一自然物。', '月亮'],
  ['有马能行千里，有水能养鱼虾，有人便成你我。打一字。', '也'],
];

const festInk = {
  o: '#362c38', // 统一柔和暖紫炭描边
  R: '#8f252c', // 深绛红
  r: '#c9383b', // 喜庆正红
  P: '#e8584a', // 透光绯红
  F: '#f49a52', // 暖橙透光
  O: '#de6f2e', // 万圣南瓜橙
  K: '#9c4520', // 南瓜深棱
  g: '#9b6e2d', // 暗鎏金
  G: '#d4a13f', // 复古金
  y: '#f5da7d', // 亮金/金桂/金星
  H: '#fff8dc', // 灯芯炽白暖光
  W: '#f6efe4', // 雪白/汤圆白/圣诞毛边
  s: '#c8d6e4', // 淡雪影/蛛网银灰
  e: '#386242', // 松枝/艾草深绿
  v: '#5d925c', // 嫩叶绿/粽叶绿
  V: '#98c98a', // 浅竹绿
  p: '#b46242', // 陶盆/暖木棕
  k: '#6b3b2c', // 深木/陶影
  u: '#5a8ab8', // 天青花灯/许愿签蓝
  U: '#a6d6f0', // 浅冰蓝/星辉蓝
  d: '#c86084', // 樱粉花灯/七夕粉
  D: '#f2a4be', // 浅桃粉
  B: '#ffdce8', // 柔粉高光
  z: '#583f84', // 万圣巫师深紫
  Z: '#9a76d4', // 星河/万圣亮紫
  X: '#decaff', // 极光淡紫高光
};

// 树枝不随风平移，只有挂饰的垂绳和灯身会摆动。
const farmFestivalBoughs = [farmWinterBoughs[1][2], farmWinterBoughs[3][2], farmWinterBoughs[9][1], farmWinterBoughs[6][2]];
const farmFestivalRibbons = [farmWinterBoughs[0][1], farmWinterBoughs[4][1], farmWinterBoughs[7][1]];
const farmRiddleStand = { x: 227, y: 111, w: 23, h: 23 };
const farmZongziBasket = { x: 74, y: 104 };
const farmZongziPlate = { x: 33, y: 110 };
const farmChristmasTrees = [[10, 105, 19], [79, 112, 16]];
const farmChristmasSnowman = { x: 135, y: 136 };
const farmFirecrackerBurn = 2.5;
const farmFirecrackerSegments = [
  ...Array.from({ length: 22 }, (_, i) => [86, 57 + 2 * i]),
  [86, 101], [88, 102], [91, 103], [94, 103], [97, 102],
];

const festivalState = {
  mode: (() => {
    try {
      const s = localStorage.getItem(FESTIVAL_STORAGE_KEY);
      if (s === 'auto' || s === 'off' || FESTIVAL_BY_ID[s]) return s;
    } catch (e) {}
    return 'auto';
  })(),
  firecrackers: { burnT: 0, popTick: 0 },
  burstT: 0,        // 通用彩蛋亮闪计时（圣诞彩灯波/南瓜跳/茶几波等）
  riddleIdx: 0,
  riddleOpen: false,
  particles: [],    // 纸屑、火花、桂花瓣、雪星、蒸汽、萤火等
  fireworks: [],    // 春节远山烟花
  skyLanterns: [],  // 中秋/元宵升空孔明灯
  shootingStars: [],// 七夕双星流星
  skyPasser: null,  // 万圣蝙蝠/女巫、圣诞驯鹿雪橇、七夕双喜鹊
  ghostPop: null,   // 万圣点击南瓜飘出的笑脸小幽灵
  autoTimer: 3.5,
  petalTimer: 0.6,
};

function detectCalendarFestival(now = new Date()) {
  const y = now.getFullYear();
  const m = now.getMonth() + 1;
  const d = now.getDate();
  const todayMid = new Date(y, m - 1, d).getTime();
  const DAY = 86400000;
  const diffDays = list => {
    for (const [cy, cm, cd] of list) {
      if (cy !== y) continue;
      return Math.round((todayMid - new Date(cy, cm - 1, cd).getTime()) / DAY);
    }
    return 999;
  };
  const cnyD = diffDays(LUNAR_FESTIVAL_DATES.cny);
  if (cnyD >= -3 && cnyD <= 12) return 'spring';
  if (cnyD >= 13 && cnyD <= 15) return 'lantern';
  const dbD = diffDays(LUNAR_FESTIVAL_DATES.dragonboat);
  if (dbD >= -1 && dbD <= 1) return 'dragonboat';
  const qxD = diffDays(LUNAR_FESTIVAL_DATES.qixi);
  if (qxD >= -1 && qxD <= 1) return 'qixi';
  const qmD = diffDays(LUNAR_FESTIVAL_DATES.qingming);
  if (Math.abs(qmD) <= 1) return 'qingming';
  const maD = diffDays(LUNAR_FESTIVAL_DATES.midautumn);
  const cyD = diffDays(LUNAR_FESTIVAL_DATES.chongyang);
  // 国庆装扮期间，仍可在中秋或重阳的正日看见各自的装扮。
  if (maD === 0) return 'midautumn';
  if (cyD === 0) return 'chongyang';
  if (m === 10 && d <= 7) return 'nationalday';
  if (maD >= -2 && maD <= 2) return 'midautumn';
  if (Math.abs(cyD) <= 1) return 'chongyang';
  if (m === 1 && d <= 3) return 'newyear';
  if (m === 5 && d <= 2) return 'laborday';
  if ((m === 10 && d >= 29) || (m === 11 && d <= 1)) return 'halloween';
  if (m === 12 && d >= 22 && d <= 26) return 'christmas';
  return 'none';
}

let festivalDecorLoadPromise = null;
function ensureFestivalDecorLoaded() {
  if (typeof drawSceneFestivalArt === 'function') return Promise.resolve(true);
  if (festivalDecorLoadPromise) return festivalDecorLoadPromise;
  if (typeof document === 'undefined') return Promise.resolve(false);
  festivalDecorLoadPromise = new Promise(resolve => {
    const s = document.createElement('script');
    s.src = 'festival-decor.js';
    s.async = true;
    s.onload = () => {
      if (typeof renderStaticFrameIfAudioOnly === 'function') renderStaticFrameIfAudioOnly();
      resolve(typeof drawSceneFestivalArt === 'function');
    };
    s.onerror = () => {
      festivalDecorLoadPromise = null;
      resolve(false);
    };
    document.head.appendChild(s);
  });
  return festivalDecorLoadPromise;
}

function sceneSupportsFestival(sceneId) {
  if (!sceneId) return false;
  if (sceneId === 'farm') return true;
  if (typeof SCENE_FESTIVAL_ART === 'object' && SCENE_FESTIVAL_ART) {
    return Object.hasOwn(SCENE_FESTIVAL_ART, sceneId);
  }
  return true;
}

function activeSceneFestival(sceneId = scene?.id) {
  if (!sceneSupportsFestival(sceneId)) return 'none';
  const mode = festivalState.mode;
  const fest = mode === 'auto' ? detectCalendarFestival() : mode === 'off' ? 'none' : mode;
  if (fest !== 'none' && sceneId !== 'farm' && typeof drawSceneFestivalArt !== 'function') {
    ensureFestivalDecorLoaded();
  }
  return fest;
}

function resetFestivalEffects() {
  festivalState.particles.length = 0;
  festivalState.fireworks.length = 0;
  festivalState.skyLanterns.length = 0;
  festivalState.shootingStars.length = 0;
  festivalState.skyPasser = null;
  festivalState.ghostPop = null;
  festivalState.burstT = 0;
  festivalState.firecrackers.burnT = 0;
  festivalState.riddleOpen = false;
  festivalState.autoTimer = 2.6;
}

function setFestivalMode(mode, persist = true) {
  const next = (mode === 'auto' || mode === 'off' || FESTIVAL_BY_ID[mode]) ? mode : 'auto';
  festivalState.mode = next;
  resetFestivalEffects();
  if (persist) {
    try { localStorage.setItem(FESTIVAL_STORAGE_KEY, next); } catch (e) {}
  }
  if (typeof syncFestivalUi === 'function') syncFestivalUi();
}

/* ---------- 柔和节日互动音效（保持助眠白噪音基调，清脆温润不刺耳） ---------- */
function playFestivalSfx(kind, x = W * 0.5) {
  if (!AE || !AE.ctx || AE.ctx.state !== 'running') return;
  const ctxA = AE.ctx;
  const now = ctxA.currentTime;
  const panVal = clamp((x / W) * 2 - 1, -0.85, 0.85);
  const out = ctxA.createGain();
  if (typeof ctxA.createStereoPanner === 'function') {
    const pan = ctxA.createStereoPanner();
    pan.pan.value = panVal * 0.5;
    out.connect(pan);
    pan.connect(AE.bus);
  } else {
    out.connect(AE.bus);
  }

  const tone = (f0, f1, dur, peak, type = 'sine', delay = 0) => {
    const osc = ctxA.createOscillator();
    const g = ctxA.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, now + delay);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(40, f1), now + delay + dur);
    g.gain.setValueAtTime(0.0001, now + delay);
    g.gain.linearRampToValueAtTime(peak, now + delay + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
    osc.connect(g);
    g.connect(out);
    osc.start(now + delay);
    osc.stop(now + delay + dur + 0.02);
  };

  if (kind === 'pop') {
    const bufLen = Math.floor(ctxA.sampleRate * 0.045);
    const buf = ctxA.createBuffer(1, bufLen, ctxA.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufLen, 2.6);
    const src = ctxA.createBufferSource();
    src.buffer = buf;
    const flt = ctxA.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.value = 1100 + Math.random() * 550;
    flt.Q.value = 1.4;
    const g = ctxA.createGain();
    g.gain.setValueAtTime(0.065, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
    src.connect(flt); flt.connect(g); g.connect(out);
    src.start(now);
  } else if (kind === 'sleigh') {
    [1046.5, 1318.5, 1568.0, 2093.0].forEach((f, i) => tone(f, f * 1.002, 0.28, 0.022, 'sine', i * 0.06));
  } else if (kind === 'spooky') {
    tone(520, 680, 0.16, 0.032, 'triangle', 0);
    tone(680, 440, 0.26, 0.028, 'sine', 0.10);
  } else if (kind === 'guzheng') {
    [523.25, 587.33, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, f * 1.003, 0.42, 0.024, 'sine', i * 0.065));
  } else if (kind === 'harp') {
    [659.25, 783.99, 987.77, 1318.51].forEach((f, i) => tone(f, f * 1.004, 0.46, 0.024, 'sine', i * 0.055));
  } else if (kind === 'bell') {
    tone(783.99, 786, 0.34, 0.030, 'sine', 0);
    tone(1174.66, 1178, 0.38, 0.022, 'sine', 0.07);
  } else if (kind === 'steam') {
    tone(392, 523.25, 0.16, 0.026, 'triangle', 0);
    tone(523.25, 659.25, 0.22, 0.022, 'sine', 0.08);
  }
}

/* ---------- 天空特效生成器（烟花 / 孔明灯 / 双星流星 / 掠空剪影） ---------- */
const FEST_FW_PALETTES = [
  ['#fff6d2', '#f7cf6c', '#e66c4c'],
  ['#fff4e0', '#f69eb0', '#d8586e'],
  ['#fff9e4', '#f8df8a', '#e8a84e'],
  ['#f2f8ff', '#a8d8ff', '#e498d8'],
];

function spawnFestivalFirework(tx = rand(104, 246), ty = rand(14, 34), bright = false) {
  const pal = FEST_FW_PALETTES[Math.floor(Math.random() * FEST_FW_PALETTES.length)];
  festivalState.fireworks.push({
    phase: 'rise', x: tx + rand(-8, 8), y: 60, tx, ty,
    age: 0, riseDur: rand(0.55, 0.85), pal, bright, sparks: [],
  });
}

function spawnSkyLantern(x = rand(102, 248), y = 62, col = null) {
  festivalState.skyLanterns.push({
    x, y, vx: rand(-2.2, 2.2), vy: rand(-7.2, -4.6),
    phase: rand(TAU), age: 0, life: rand(8.5, 13.5),
    col: col || festInk.F,
  });
}

function spawnTwinShootingStar() {
  const sx = rand(95, 195), sy = rand(9, 22);
  festivalState.shootingStars.push(
    { x: sx, y: sy, vx: 62, vy: 22, age: 0, life: 0.95, col: festInk.H },
    { x: sx - 9, y: sy + 5, vx: 60, vy: 21, age: -0.10, life: 0.95, col: festInk.D },
  );
}

function cheerNearbyPets(cx, cy, radius = 95) {
  if (typeof pets === 'undefined' || !Array.isArray(pets)) return;
  for (const p of pets) {
    if (!p.on || p.vis < 0.5) continue;
    if (Math.hypot(p.x - cx, p.y - cy) < radius) {
      p.joyT = Math.max(p.joyT || 0, 0.95);
      if (typeof spawnPetHearts === 'function') spawnPetHearts(p.x, p.y - 12, 1);
    }
  }
}

function farmFestivalLanternSway(t, i) {
  const wind = fx?.farm?.wind || 0;
  return Math.sin(t * 2.3 + i * 1.17) * (.65 + Math.abs(wind) * .55) + wind * .45;
}

/* ---------- 节日互动热区与触发 ---------- */
function hitFestivalAction(pxX, pxY) {
  if (scene.id !== 'farm') return null;
  const fest = activeSceneFestival();
  if (fest === 'none') return null;
  const hitBox = (x, y, w, h) => pxX >= x && pxX <= x + w && pxY >= y && pxY <= y + h;

  if (fest === 'spring') {
    const [x, y] = farmFirecrackerSegments[0];
    if (hitBox(x - 3, y - 4, 6, 5) || farmFirecrackerSegments.some(([sx, sy]) => hitBox(sx - 4, sy - 1, 8, 3))) {
      return {
        id: 'fest-spring-fc', name: '落地长鞭炮',
        tip: () => '点击点燃长鞭炮',
        activate: () => triggerFestivalFirecrackers(),
        outline: g => drawFarmFirecrackers(g, time),
      };
    }
  } else if (fest === 'christmas') {
    if (hitBox(35, 86, 12, 11) || hitBox(63, 86, 12, 11)) {
      const gx = pxX < 54 ? 36 : 64;
      return {
        id: 'fest-xmas-gift', name: '圣诞礼物堆',
        tip: () => '点击摇晃礼盒并点亮圣诞树彩灯',
        activate: () => triggerFestivalEasterEgg('christmas', gx + 4, 90),
        outline: g => rect(g, gx, 87, 9, 9, '#fff'),
      };
    }
    const { x, y } = farmChristmasSnowman;
    if (hitBox(x - 6, y - 27, 12, 13) || hitBox(x - 13, y - 14, 26, 14)) {
      return {
        id: 'fest-xmas-snowman', name: '院中小雪人',
        tip: () => '点击拍拍小雪人摇响雪橇铃',
        activate: () => triggerFestivalEasterEgg('christmas', x, y - 13),
        outline: g => drawFarmSnowman(g, false),
      };
    }
  } else if (fest === 'halloween') {
    if (hitBox(63, 87, 13, 11) || hitBox(34, 88, 11, 10)) {
      const px0 = pxX > 54 ? 64 : 35;
      return {
        id: 'fest-hw-pumpkin', name: '笑脸南瓜灯',
        tip: () => '点击叫出顽皮小幽灵',
        activate: () => triggerFestivalEasterEgg('halloween', px0 + 5, 92),
        outline: g => rect(g, px0, 88, 10, 9, '#fff'),
      };
    }
  } else if (fest === 'midautumn') {
    if (hitBox(66, 86, 16, 12)) {
      return {
        id: 'fest-ma-table', name: '赏月月饼茶几',
        tip: () => '点击放飞一盏暖光孔明灯',
        activate: () => triggerFestivalEasterEgg('midautumn', 74, 90),
        outline: g => rect(g, 67, 88, 14, 9, '#fff'),
      };
    }
  } else if (fest === 'lantern') {
    const branch = farmFestivalBoughs.findIndex(([lx, ly], i) =>
      hitBox(Math.round(lx + farmFestivalLanternSway(time, i)) - 4, ly, 8, 15));
    const { x, y, w, h } = farmRiddleStand;
    const atStand = hitBox(x - (w >> 1), y - h, w, h);
    if (branch >= 0 || atStand || hitBox(64, 88, 12, 10)) {
      return {
        id: 'fest-ln-riddle', name: branch >= 0 ? '树梢灯谜' : atStand ? '猜灯谜摊' : '热腾腾小汤圆',
        tip: () => festivalState.riddleOpen ? '再点一下揭晓谜底' : '点击读一道灯谜',
        activate: () => triggerFestivalEasterEgg('lantern', pxX, pxY),
        outline: g => {
          if (branch >= 0) drawFarmTreeLantern(g, time, 1, branch, lanternFestivalStyles[branch], true);
          else if (atStand) drawFarmRiddleStand(g);
          else rect(g, 65, 89, 10, 8, '#fff');
        },
      };
    }
  } else if (fest === 'dragonboat') {
    const { x, y } = farmZongziBasket;
    const plate = farmZongziPlate;
    const atPlate = hitBox(plate.x - 8, plate.y - 8, 16, 10);
    if (hitBox(x - 9, y - 13, 18, 15) || atPlate) {
      return {
        id: 'fest-db-zongzi', name: atPlate ? '刚剥开的粽子' : '青叶粽子篮',
        tip: () => '点击尝尝新蒸的粽子',
        activate: () => triggerFestivalEasterEgg('dragonboat', atPlate ? plate.x : x, (atPlate ? plate.y : y) - 4),
        outline: g => atPlate ? drawFarmZongziPlate(g, plate.x, plate.y) : drawFarmZongziBasket(g, x, y),
      };
    }
  } else if (fest === 'qixi') {
    if (hitBox(252, 43, 60, 36) || hitBox(49, 74, 11, 12)) {
      return {
        id: 'fest-qx-wish', name: '乞巧许愿树',
        tip: () => '点击许愿召唤双星流星',
        activate: () => triggerFestivalEasterEgg('qixi', 284, 64),
        outline: g => rect(g, 280, 44, 7, 12, '#fff'),
      };
    }
  }
  return hitFarmCalendarFestival(fest, pxX, pxY);
}

function triggerFestivalFirecrackers() {
  if (activeSceneFestival() !== 'spring') return false;
  const fc = festivalState.firecrackers;
  if (fc.burnT > 0) return false;
  const [x, y] = farmFirecrackerSegments.at(-1);
  fc.burnT = farmFirecrackerBurn;
  fc.popTick = 0;
  playFestivalSfx('pop', x);
  spawnFestivalFirework(rand(114, 178), rand(15, 29), true);
  setTimeout(() => {
    if (activeSceneFestival() === 'spring') spawnFestivalFirework(rand(184, 242), rand(17, 31), true);
  }, 420);
  cheerNearbyPets(x, y, 85);
  if (typeof showToast === 'function') showToast('🧨 劈里啪啦！小院放起新春小喜炮');
  return true;
}

function triggerFestivalEasterEgg(fest, x, y) {
  festivalState.burstT = 2.4;
  if (fest === 'christmas') {
    playFestivalSfx('sleigh', x);
    const cols = [festInk.r, festInk.y, festInk.W, festInk.V];
    for (let i = 0; i < 12; i++) {
      festivalState.particles.push({
        kind: 'confetti', x: x + rand(-5, 5), y: y - 4,
        vx: rand(-22, 22), vy: rand(-28, -10), age: 0, life: rand(0.7, 1.3),
        color: cols[i % cols.length],
      });
    }
    festivalState.skyPasser = { kind: 'sleigh', x: -24, y: rand(14, 26), vx: 22, age: 0 };
    cheerNearbyPets(x, y, 120);
    if (typeof showToast === 'function') showToast('🎄 叮当叮当！圣诞树彩灯齐齐亮起来啦');
  } else if (fest === 'halloween') {
    playFestivalSfx('spooky', x);
    festivalState.ghostPop = { x, y: y - 6, age: 0, life: 2.4 };
    const cols = [festInk.O, festInk.y, festInk.Z, festInk.X];
    for (let i = 0; i < 10; i++) {
      festivalState.particles.push({
        kind: 'spark', x: x + rand(-4, 4), y: y - 5,
        vx: rand(-18, 18), vy: rand(-24, -8), age: 0, life: rand(0.55, 1.05),
        color: cols[i % cols.length],
      });
    }
    cheerNearbyPets(x, y, 110);
    if (typeof showToast === 'function') showToast('🎃 嘻嘻！南瓜灯里蹦出一只顽皮小幽灵');
  } else if (fest === 'midautumn') {
    playFestivalSfx('guzheng', x);
    spawnSkyLantern(rand(92, 165), 68, festInk.F);
    spawnSkyLantern(rand(175, 240), 74, festInk.y);
    for (let i = 0; i < 8; i++) {
      festivalState.particles.push({
        kind: 'float', x: x + rand(-5, 5), y: y - 4,
        vx: rand(-6, 6), vy: rand(-14, -6), age: 0, life: rand(0.9, 1.5),
        color: i % 2 ? festInk.H : festInk.y,
      });
    }
    cheerNearbyPets(x, y, 120);
    if (typeof showToast === 'function') showToast('🌕 放飞一盏中秋孔明灯，愿月圆人安');
  } else if (fest === 'lantern') {
    playFestivalSfx('bell', x);
    const [question, answer] = LANTERN_RIDDLES[festivalState.riddleIdx % LANTERN_RIDDLES.length];
    if (!festivalState.riddleOpen) {
      festivalState.riddleOpen = true;
      showToast(`🏮 ${question} 再点揭晓`, 8500);
      return;
    }
    festivalState.riddleOpen = false;
    festivalState.riddleIdx++;
    if (scene.id === 'farm') spawnSkyLantern(rand(120, 230), 66, festInk.D);
    const cols = [festInk.D, festInk.y, festInk.U, festInk.H];
    for (let i = 0; i < 10; i++) {
      festivalState.particles.push({
        kind: 'float', x: x + rand(-5, 5), y: y - 3,
        vx: rand(-10, 10), vy: rand(-16, -6), age: 0, life: rand(0.8, 1.35),
        color: cols[i % cols.length],
      });
    }
    cheerNearbyPets(x, y, 110);
    showToast(`🏮 谜底是${answer}。`, 4500);
  } else if (fest === 'dragonboat') {
    playFestivalSfx('steam', x);
    for (let i = 0; i < 9; i++) {
      festivalState.particles.push({
        kind: i < 5 ? 'steam' : 'float', x: x + rand(-5, 5), y: y - 4,
        vx: rand(-4, 4), vy: rand(-12, -5), age: 0, life: rand(0.85, 1.45),
        color: i < 5 ? festInk.W : (i % 2 ? festInk.V : festInk.y),
      });
    }
    cheerNearbyPets(x, y, 115);
    if (typeof showToast === 'function') showToast('🎋 竹叶青青粽飘香，小宠们都馋醒啦');
  } else if (fest === 'qixi') {
    playFestivalSfx('harp', x);
    spawnTwinShootingStar();
    const cols = [festInk.X, festInk.D, festInk.U, festInk.H];
    for (let i = 0; i < 12; i++) {
      festivalState.particles.push({
        kind: 'float', x: x + rand(-12, 12), y: y + rand(-6, 6),
        vx: rand(-8, 8), vy: rand(-14, -4), age: 0, life: rand(0.9, 1.6),
        color: cols[i % cols.length],
      });
    }
    cheerNearbyPets(160, 130, 220);
    if (typeof showToast === 'function') showToast('🌌 银河双星划过，小院的愿望都收到啦');
  }
}

/* ---------- 每帧更新节日动态特效 ---------- */
function updateFestival(dt) {
  const fest = activeSceneFestival();
  if (festivalState.burstT > 0) festivalState.burstT = Math.max(0, festivalState.burstT - dt);

  for (let i = festivalState.particles.length - 1; i >= 0; i--) {
    const pt = festivalState.particles[i];
    pt.age += dt;
    if (pt.age >= pt.life) { festivalState.particles.splice(i, 1); continue; }
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    if (pt.kind === 'confetti') { pt.vy += 22 * dt; pt.vx *= Math.pow(0.45, dt); }
    else if (pt.kind === 'spark') { pt.vy += 34 * dt; }
    else if (pt.kind === 'petal') { pt.x += Math.sin(pt.age * 4 + pt.life * 7) * 7 * dt; }
    else if (pt.kind === 'float' || pt.kind === 'steam') { pt.vx *= Math.pow(0.65, dt); }
  }

  // 节日烟花更新
  for (let i = festivalState.fireworks.length - 1; i >= 0; i--) {
    const fw = festivalState.fireworks[i];
    fw.age += dt;
    if (fw.phase === 'rise') {
      const k = clamp(fw.age / fw.riseDur, 0, 1);
      const ease = 1 - (1 - k) * (1 - k);
      fw.cy = lerp(fw.y, fw.ty, ease);
      fw.cx = lerp(fw.x, fw.tx, ease);
      if (k >= 1) {
        fw.phase = 'burst';
        fw.age = 0;
        const count = fw.bright ? 18 : 14;
        for (let s = 0; s < count; s++) {
          const a = (s / count) * TAU + rand(-0.12, 0.12);
          const spd = rand(14, fw.bright ? 27 : 21);
          fw.sparks.push({ x: fw.tx, y: fw.ty, px: fw.tx, py: fw.ty, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, life: rand(1.05, 1.65), ci: s % 3 });
        }
        for (let s = 0; s < 8; s++) {
          const a = (s / 8) * TAU + 0.2;
          const spd = rand(7, 11);
          fw.sparks.push({ x: fw.tx, y: fw.ty, px: fw.tx, py: fw.ty, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, life: rand(0.75, 1.15), ci: 0 });
        }
      }
    } else {
      let alive = false;
      for (const sp of fw.sparks) {
        sp.px = sp.x; sp.py = sp.y;
        sp.x += sp.vx * dt; sp.y += sp.vy * dt;
        sp.vx *= Math.pow(0.32, dt);
        sp.vy = sp.vy * Math.pow(0.34, dt) + 8.5 * dt;
        if (fw.age < sp.life) alive = true;
      }
      if (!alive) festivalState.fireworks.splice(i, 1);
    }
  }

  // 孔明灯更新
  for (let i = festivalState.skyLanterns.length - 1; i >= 0; i--) {
    const sl = festivalState.skyLanterns[i];
    sl.age += dt;
    sl.x += (sl.vx + Math.sin(sl.age * 1.4 + sl.phase) * 2.2) * dt;
    sl.y += sl.vy * dt;
    if (sl.age >= sl.life || sl.y < -8) festivalState.skyLanterns.splice(i, 1);
  }

  // 七夕双星流星更新
  for (let i = festivalState.shootingStars.length - 1; i >= 0; i--) {
    const st = festivalState.shootingStars[i];
    st.age += dt;
    if (st.age > 0) { st.x += st.vx * dt; st.y += st.vy * dt; }
    if (st.age >= st.life) festivalState.shootingStars.splice(i, 1);
  }

  // 掠空小剪影（圣诞雪橇 / 万圣蝙蝠女巫 / 七夕喜鹊）
  if (festivalState.skyPasser) {
    const sp = festivalState.skyPasser;
    sp.age += dt;
    sp.x += sp.vx * dt;
    if (sp.x > W + 36 || sp.x < -40) festivalState.skyPasser = null;
  }

  // 万圣点击南瓜蹦出的笑脸小幽灵
  if (festivalState.ghostPop) {
    festivalState.ghostPop.age += dt;
    if (festivalState.ghostPop.age >= festivalState.ghostPop.life) festivalState.ghostPop = null;
  }

  const isFarm = scene.id === 'farm';
  const hasOutdoorSky = isFarm || (typeof SCENE_FESTIVAL_LAYOUTS !== 'undefined' && !!SCENE_FESTIVAL_LAYOUTS[scene.id]?.outdoor);
  if (fest === 'none' || !hasOutdoorSky) return;

  // 春节门檐小鞭炮燃放（乡间小院专属）
  if (isFarm && fest === 'spring') {
    const fc = festivalState.firecrackers;
    if (fc.burnT > 0) {
      fc.popTick -= dt;
      if (fc.popTick <= 0) {
        fc.popTick = rand(0.085, 0.145);
        const [px, py] = farmFirecrackerSegments[Math.max(0, farmFirecrackerVisibleSegments() - 1)];
        playFestivalSfx('pop', px);
        for (let k = 0; k < 4; k++) {
          festivalState.particles.push({
            kind: k < 2 ? 'spark' : 'confetti',
            x: px + rand(-2, 2), y: py + rand(-1, 1),
            vx: rand(-20, 20), vy: rand(-18, -3), age: 0,
            life: k < 2 ? rand(0.25, 0.45) : rand(0.7, 1.25),
            color: k === 0 ? festInk.H : k === 1 ? festInk.y : (k === 2 ? festInk.r : festInk.P),
          });
        }
      }
      fc.burnT = Math.max(0, fc.burnT - dt);
    }
  }

  // 中秋金桂飘瓣 & 端午微光萤火 & 圣诞微雪星点（乡间小院专属）
  if (isFarm && (fest === 'midautumn' || fest === 'dragonboat')) {
    festivalState.petalTimer -= dt;
    if (festivalState.petalTimer <= 0) {
      festivalState.petalTimer = fest === 'midautumn' ? rand(0.45, 0.95) : rand(0.65, 1.25);
      if (fest === 'midautumn') {
        festivalState.particles.push({
          kind: 'petal', x: rand(258, 312), y: rand(46, 68),
          vx: rand(-6, -1), vy: rand(6, 11), age: 0, life: rand(2.6, 4.2),
          color: Math.random() < 0.6 ? festInk.y : festInk.F,
        });
      } else {
        festivalState.particles.push({
          kind: 'float', x: rand(140, 260), y: rand(105, 140),
          vx: rand(-4, 4), vy: rand(-6, -2), age: 0, life: rand(1.4, 2.3),
          color: Math.random() < 0.5 ? festInk.V : festInk.y,
        });
      }
    }
  }

  // 入夜后各节日自动天空氛围（安静克制）
  const lit = state?.dn?.lit || 0;
  if (lit > 0.30) {
    festivalState.autoTimer -= dt;
    if (festivalState.autoTimer <= 0) {
      if (fest === 'spring' || fest === 'nationalday') {
        festivalState.autoTimer = rand(5.2, 9.2);
        if (festivalState.fireworks.length < 2) spawnFestivalFirework(rand(78, 248), rand(14, 34), false);
      } else if (fest === 'midautumn' || fest === 'lantern') {
        festivalState.autoTimer = rand(4.5, 8.0);
        if (festivalState.skyLanterns.length < 3) {
          spawnSkyLantern(rand(96, 250), 66, fest === 'lantern' ? (Math.random() < 0.5 ? festInk.D : festInk.y) : festInk.F);
        }
      } else if (fest === 'halloween') {
        festivalState.autoTimer = rand(9.0, 15.0);
        if (!festivalState.skyPasser) {
          festivalState.skyPasser = { kind: Math.random() < 0.45 ? 'witch' : 'bats', x: -18, y: rand(14, 28), vx: 18, age: 0 };
        }
      } else if (fest === 'christmas') {
        festivalState.autoTimer = rand(12.0, 20.0);
        if (!festivalState.skyPasser) {
          festivalState.skyPasser = { kind: 'sleigh', x: -24, y: rand(13, 25), vx: 20, age: 0 };
        }
      } else if (fest === 'qixi') {
        festivalState.autoTimer = rand(7.0, 13.0);
        if (Math.random() < 0.55) spawnTwinShootingStar();
        else if (!festivalState.skyPasser) festivalState.skyPasser = { kind: 'magpies', x: -16, y: rand(16, 30), vx: 16, age: 0 };
      } else {
        festivalState.autoTimer = 8.0;
      }
    }
  }
}

/* ---------- 天空节日层（在 skyLayer 上、skyMask 擦除之前，自然落于屋顶与大树之后） ---------- */
function drawFestivalSkyFireworks(g, dn) {
  const hasOutdoorSky = scene.id === 'farm' || (typeof SCENE_FESTIVAL_LAYOUTS !== 'undefined' && !!SCENE_FESTIVAL_LAYOUTS[scene.id]?.outdoor);
  if (!hasOutdoorSky) return;
  const fest = activeSceneFestival();
  if (fest === 'none') return;
  const lit = dn?.lit || 0;
  const nightBoost = clamp(lit * 0.8 + 0.35, 0.35, 1.0);

  // 1) 中秋超大鎏金满月（夜晚高悬天际）
  if (fest === 'midautumn' && lit > 0.15) {
    const mx = 176, my = 22;
    g.save();
    g.globalAlpha = lit * 0.28;
    const gr = g.createRadialGradient(mx, my, 4, mx, my, 24);
    gr.addColorStop(0, 'rgba(255, 240, 180, 1)');
    gr.addColorStop(0.45, 'rgba(255, 208, 120, 0.35)');
    gr.addColorStop(1, 'rgba(255, 208, 120, 0)');
    g.fillStyle = gr;
    g.beginPath(); g.arc(mx, my, 24, 0, TAU); g.fill();
    g.globalAlpha = clamp(lit * 1.15, 0, 0.96);
    pixCircle(g, mx, my, 8, festInk.y);
    pixCircle(g, mx - 1, my - 1, 6, festInk.H);
    // 淡淡月面云纹阴影
    px(g, mx + 2, my + 1, festInk.G); px(g, mx + 3, my + 2, festInk.G);
    px(g, mx - 3, my + 2, festInk.y);
    g.restore();
  }

  // 2) 七夕淡紫银色像素银河（斜跨夜空）
  if (fest === 'qixi' && lit > 0.22) {
    g.save();
    for (let i = 0; i < 42; i++) {
      const bx = 56 + i * 5.2;
      const by = 44 - i * 0.85 + Math.sin(i * 0.45) * 3;
      if (by < 2 || by > 52) continue;
      g.globalAlpha = lit * (0.14 + 0.08 * Math.sin(time * 1.8 + i));
      rect(g, bx - 2, by - 2, 5, 4, i % 3 === 0 ? festInk.D : festInk.Z);
      if (i % 2 === 0) {
        g.globalAlpha = lit * (0.45 + 0.35 * Math.sin(time * 3.1 + i * 1.7));
        px(g, Math.round(bx + Math.sin(i * 3) * 2), Math.round(by + Math.cos(i * 2) * 2), i % 4 === 0 ? festInk.H : festInk.X);
      }
    }
    g.restore();
  }

  // 3) 升空孔明灯（中秋 & 元宵）
  if (festivalState.skyLanterns.length) {
    g.save();
    for (const sl of festivalState.skyLanterns) {
      const a = clamp(Math.min(sl.age * 2, (sl.life - sl.age) * 0.7), 0, 1);
      const sx = Math.round(sl.x), sy = Math.round(sl.y);
      g.globalAlpha = a * 0.30;
      rect(g, sx - 2, sy - 2, 7, 7, sl.col);
      g.globalAlpha = a * 0.92;
      rect(g, sx, sy, 3, 4, sl.col);
      px(g, sx + 1, sy + 2, festInk.H);
      px(g, sx + 1, sy + 3, festInk.y);
    }
    g.restore();
  }

  // 4) 春节远山小烟花
  if (festivalState.fireworks.length) {
    g.save();
    for (const fw of festivalState.fireworks) {
      if (fw.phase === 'rise') {
        const rx = Math.round(fw.cx ?? fw.x), ry = Math.round(fw.cy ?? fw.y);
        g.globalAlpha = 0.85 * nightBoost; px(g, rx, ry, fw.pal[0]);
        g.globalAlpha = 0.45 * nightBoost; px(g, rx, ry + 1, fw.pal[1]); px(g, rx, ry + 2, fw.pal[2]);
      } else {
        if (fw.age < 0.22) {
          g.globalAlpha = (1 - fw.age / 0.22) * 0.65 * nightBoost;
          rect(g, Math.round(fw.tx) - 1, Math.round(fw.ty) - 1, 3, 3, fw.pal[0]);
        }
        for (const sp of fw.sparks) {
          if (fw.age >= sp.life) continue;
          const a = clamp(1 - fw.age / sp.life, 0, 1);
          const blink = fw.age > sp.life * 0.55 ? (Math.sin(fw.age * 28 + sp.x) > -0.2 ? 1 : 0.35) : 1;
          const alpha = a * a * blink * (fw.bright ? 0.95 : 0.80) * nightBoost;
          const col = fw.age < 0.28 ? fw.pal[0] : (sp.ci === 0 ? fw.pal[1] : fw.pal[2]);
          g.globalAlpha = alpha * 0.45; px(g, Math.round(sp.px), Math.round(sp.py), fw.pal[2]);
          g.globalAlpha = alpha; px(g, Math.round(sp.x), Math.round(sp.y), col);
        }
      }
    }
    g.restore();
  }

  // 5) 七夕双星流星
  if (festivalState.shootingStars.length) {
    g.save();
    for (const st of festivalState.shootingStars) {
      if (st.age <= 0) continue;
      const a = clamp(1 - st.age / st.life, 0, 1);
      const x = Math.round(st.x), y = Math.round(st.y);
      g.globalAlpha = a * 0.95;
      px(g, x, y, festInk.H);
      for (let k = 1; k <= 6; k++) {
        g.globalAlpha = a * (1 - k / 7) * 0.7;
        px(g, Math.round(st.x - k * 1.9), Math.round(st.y - k * 0.7), st.col);
      }
    }
    g.restore();
  }

  // 6) 掠空小剪影（圣诞雪橇 / 万圣女巫与蝙蝠 / 七夕双喜鹊）
  if (festivalState.skyPasser) {
    const sp = festivalState.skyPasser;
    const x = Math.round(sp.x), y = Math.round(sp.y + Math.sin(sp.age * 3) * 1.5);
    g.save();
    g.globalAlpha = 0.82;
    if (sp.kind === 'sleigh') {
      // 小雪橇 + 两只跃动驯鹿 + 淡金星尘尾迹
      rect(g, x, y, 5, 2, festInk.r); px(g, x + 1, y - 1, festInk.W);
      rect(g, x + 5, y + 1, 4, 1, festInk.y);
      rect(g, x + 9, y, 3, 2, festInk.G); px(g, x + 11, y - 1, festInk.y);
      rect(g, x + 14, y - 1, 3, 2, festInk.G); px(g, x + 16, y - 2, festInk.r); // 红鼻鲁道夫
      for (let k = 1; k <= 5; k++) {
        g.globalAlpha = 0.65 - k * 0.11;
        px(g, x - k * 3, y + (k % 2), festInk.y);
      }
    } else if (sp.kind === 'witch') {
      rect(g, x, y + 2, 8, 1, festInk.G);
      rect(g, x + 3, y, 3, 2, festInk.o);
      px(g, x + 4, y - 1, festInk.z); px(g, x + 4, y - 2, festInk.Z);
      px(g, x - 1, y + 2, festInk.y);
    } else if (sp.kind === 'bats') {
      const flap = Math.floor(sp.age * 9) % 2;
      for (const [ox, oy] of [[0, 0], [9, 4]]) {
        px(g, x + ox, y + oy, festInk.o);
        px(g, x + ox - 1, y + oy - flap, festInk.o);
        px(g, x + ox + 1, y + oy - flap, festInk.o);
      }
    } else if (sp.kind === 'magpies') {
      const flap = Math.floor(sp.age * 8) % 2;
      for (const [ox, oy] of [[0, 0], [7, -2]]) {
        px(g, x + ox, y + oy, festInk.U);
        px(g, x + ox - 1, y + oy - flap, festInk.H);
        px(g, x + ox + 1, y + oy - flap, festInk.H);
      }
    }
    g.restore();
  }
}

/* ---------- 2D 通用像素小件绘制积木 ---------- */
function farmFirecrackerVisibleSegments() {
  const { burnT } = festivalState.firecrackers;
  return burnT > 0 ? Math.ceil(burnT / farmFirecrackerBurn * farmFirecrackerSegments.length) : farmFirecrackerSegments.length;
}

function drawFarmFirecrackers(g, t) {
  const [x, y] = farmFirecrackerSegments[0];
  rect(g, x, y - 4, 1, 4, festInk.o);
  rect(g, x - 2, y - 3, 5, 2, festInk.R);
  px(g, x, y - 2, festInk.y);
  const count = farmFirecrackerVisibleSegments();
  for (let i = 0; i < count; i++) {
    const [sx, sy] = farmFirecrackerSegments[i];
    const off = i % 2 ? 1 : -1;
    if (i > 0) townPixelLine(g, ...farmFirecrackerSegments[i - 1], sx, sy, festInk.g);
    rect(g, sx - 2, sy, 5, 2, festInk.R);
    rect(g, sx - 1, sy, 3, 1, festInk.r);
    px(g, sx + off, sy + 1, festInk.P);
    px(g, sx, sy, festInk.G);
  }
  if (festivalState.firecrackers.burnT > 0) {
    const [sx, sy] = farmFirecrackerSegments[count - 1];
    rect(g, sx - 1, sy + 1, 3, 2, Math.floor(t * 24) % 2 ? festInk.H : festInk.y);
  }
}

function drawPixelLantern(g, cx, topY, size, sway, litK, bodyCol = festInk.r, hiCol = festInk.P, darkCol = festInk.R, hasSlip = false) {
  const lx = Math.round(cx + sway);
  const ty = Math.round(topY);
  townPixelLine(g, Math.round(cx), ty, lx, ty + 2, festInk.o);
  px(g, lx, ty + 1, festInk.G);

  if (size === 'big') {
    rect(g, lx - 2, ty + 2, 5, 1, festInk.o);
    rect(g, lx - 1, ty + 2, 3, 1, festInk.y);
    rect(g, lx - 3, ty + 3, 7, 5, festInk.o);
    rect(g, lx - 4, ty + 4, 9, 3, festInk.o);
    rect(g, lx - 3, ty + 4, 7, 3, darkCol);
    rect(g, lx - 2, ty + 3, 5, 5, bodyCol);
    rect(g, lx - 2, ty + 4, 5, 3, hiCol);
    rect(g, lx - 1, ty + 4, 3, 3, litK > 0.25 ? festInk.F : hiCol);
    px(g, lx, ty + 5, litK > 0.2 ? festInk.H : festInk.y);
    rect(g, lx - 2, ty + 8, 5, 1, festInk.o);
    rect(g, lx - 1, ty + 8, 3, 1, festInk.G);
    const tSway = Math.round(sway * 1.25);
    px(g, lx, ty + 9, festInk.y);
    rect(g, lx + tSway, ty + 10, 1, 2, bodyCol);
    px(g, lx + tSway, ty + 12, darkCol);
  } else {
    rect(g, lx - 1, ty + 2, 3, 1, festInk.y);
    rect(g, lx - 2, ty + 3, 5, 4, festInk.o);
    rect(g, lx - 3, ty + 4, 7, 2, festInk.o);
    rect(g, lx - 2, ty + 4, 5, 2, bodyCol);
    rect(g, lx - 1, ty + 3, 3, 4, hiCol);
    px(g, lx, ty + 4, litK > 0.2 ? festInk.H : festInk.y);
    px(g, lx, ty + 5, litK > 0.25 ? festInk.y : hiCol);
    rect(g, lx - 1, ty + 7, 3, 1, festInk.G);
    const tSway = Math.round(sway * 1.2);
    if (hasSlip) {
      // 元宵灯谜飘动白纸条
      rect(g, lx + tSway, ty + 8, 2, 4, festInk.W);
      px(g, lx + tSway, ty + 9, bodyCol);
      px(g, lx + tSway + 1, ty + 11, festInk.y);
    } else {
      px(g, lx + tSway, ty + 8, festInk.y);
      px(g, lx + tSway, ty + 9, bodyCol);
    }
  }
}

const lanternFestivalStyles = [
  [festInk.d, festInk.D, festInk.R], [festInk.G, festInk.y, festInk.g],
  [festInk.u, festInk.U, festInk.o], [festInk.r, festInk.P, festInk.R],
];

function drawFarmTreeLantern(g, t, lit, i, colors, slip = false) {
  const [x, y] = farmFestivalBoughs[i];
  drawPixelLantern(g, x, y, 'small', farmFestivalLanternSway(t, i), lit,
    colors?.[0], colors?.[1], colors?.[2], slip);
}

function drawFarmRiddleStand(g) {
  const { x, y } = farmRiddleStand;
  const { o, k, p, g: gold, G, y: yellow, W, d, u, r } = festInk;
  farmOval(g, x, y, 12, 2, PAL.u);
  for (const dx of [-9, 9]) {
    rect(g, x + dx - 1, y - 19, 3, 19, o);
    rect(g, x + dx, y - 18, 1, 17, p);
  }
  rect(g, x - 8, y - 15, 17, 1, k);
  for (const [i, dx] of [-6, -1, 4].entries()) {
    const yy = y - 14 + (i === 1 ? 1 : 0);
    const ink = [d, r, u][i];
    rect(g, x + dx, yy, 4, 8, W);
    px(g, x + dx + 1, yy, ink);
    rect(g, x + dx + 1, yy + 2, 2, 1, gold);
    px(g, x + dx + 1, yy + 4, gold);
    px(g, x + dx + 2, yy + 6, ink);
  }
  rect(g, x - 11, y - 22, 23, 4, o);
  rect(g, x - 10, y - 23, 21, 3, d);
  rect(g, x - 10, y - 21, 21, 2, r);
  for (const dx of [-9, -3, 3, 9]) px(g, x + dx, y - 19, yellow);
  rect(g, x - 2, y - 19, 5, 2, k);
  rect(g, x - 1, y - 18, 3, 1, yellow);
  rect(g, x - 10, y - 5, 21, 2, k);
  rect(g, x - 9, y - 5, 19, 1, G);
}

function drawFarmZongzi(g, x, y, w, h) {
  for (let row = 0; row < h; row++) {
    const half = Math.min(w, Math.floor(row * (w + 1) / (h - 1)));
    rect(g, x - half, y + row, 2 * half + 1, 1, festInk.o);
    if (half > 0) {
      rect(g, x - half + 1, y + row, 2 * half - 1, 1, festInk.e);
      rect(g, x - half + 1, y + row, half, 1, row < h - 1 ? festInk.v : festInk.e);
    }
  }
  townPixelLine(g, x - w + 1, y + h - 2, x + w - 2, y + h - 3, festInk.y);
  px(g, x, y + h - 3, festInk.H);
}

function drawFarmZongziBasket(g, x, y) {
  const { o, k, p, G, y: yellow } = festInk;
  farmOval(g, x, y, 9, 2, PAL.u);
  farmOval(g, x, y - 5, 9, 3, o);
  drawFarmZongzi(g, x - 4, y - 13, 4, 8);
  drawFarmZongzi(g, x + 4, y - 11, 4, 7);
  drawFarmZongzi(g, x, y - 9, 3, 6);
  rect(g, x - 8, y - 5, 17, 2, G);
  rect(g, x - 7, y - 3, 15, 2, p);
  rect(g, x - 6, y - 1, 13, 1, k);
  for (let dx = -6; dx <= 7; dx += 2) px(g, x + dx, y - 3, yellow);
}

function drawFarmZongziPlate(g, x, y) {
  farmOval(g, x, y - 1, 8, 2, festInk.o);
  farmOval(g, x, y - 2, 7, 2, festInk.U);
  drawFarmZongzi(g, x - 3, y - 8, 4, 7);
  rect(g, x, y - 5, 6, 3, festInk.v);
  rect(g, x + 1, y - 6, 4, 3, festInk.W);
  px(g, x + 3, y - 5, festInk.G);
}

function drawFarmDragonBoat(g) {
  const x = 190, y = 109;
  farmOval(g, x, y, 11, 2, PAL.u);
  // 暖木支架
  rect(g, x - 6, y - 2, 2, 2, '#5a3a2d');
  rect(g, x + 5, y - 2, 2, 2, '#5a3a2d');
  rect(g, x - 7, y - 3, 15, 1, '#7c533e');
  // 柔和朱漆与鎏金船身（无生硬粗黑框）
  rect(g, x - 9, y - 6, 19, 3, '#5c312b');
  rect(g, x - 10, y - 7, 21, 2, '#a8423b');
  rect(g, x - 8, y - 6, 17, 1, '#d2a85a');
  for (const dx of [-6, -2, 2, 6]) townPixelLine(g, x + dx, y - 8, x + dx - 1, y - 4, '#d8c28e');
  // 细巧青玉龙头与翘尾
  rect(g, x + 8, y - 11, 3, 5, '#3f6d52');
  rect(g, x + 9, y - 12, 3, 3, '#6c9c6b');
  px(g, x + 11, y - 11, '#d2a85a');
  px(g, x + 10, y - 13, '#e5c97a');
  townPixelLine(g, x - 10, y - 7, x - 13, y - 10, '#3f6d52');
  px(g, x - 13, y - 11, '#84b07e');
}

function drawFarmChristmasTree(g, x, y, h, t, lit) {
  farmOval(g, x, y, 7, 2, PAL.u);
  rect(g, x - 2, y - 4, 5, 4, festInk.k);
  rect(g, x - 3, y - 4, 7, 2, festInk.p);
  for (const [top, width] of [[y - h + 6, 7], [y - h + 3, 6], [y - h, 4]]) {
    for (let row = 0; row <= width; row++) {
      rect(g, x - row, top + row, row * 2 + 1, 1, row === width ? festInk.o : festInk.e);
      if (row > 1 && row < width) rect(g, x - row + 1, top + row, row, 1, festInk.v);
    }
  }
  rect(g, x - 1, y - h - 1, 3, 1, festInk.y);
  rect(g, x, y - h - 2, 1, 3, lit > .3 ? festInk.H : festInk.y);
  for (const [i, [dx, dy, ink]] of [[-2, 4, festInk.r], [3, 6, festInk.y], [-4, 10, festInk.U], [1, 11, festInk.r], [5, 12, festInk.D]].entries()) {
    const pulse = festivalState.burstT > 0 ? t * 12 : t * 2.6;
    px(g, x + dx, y - h + dy, Math.floor(pulse + i) % 3 === 0 ? festInk.G : ink);
  }
}

function drawFarmRabbitLantern(g, x, y) {
  const { o, G, W, y: gold, R, D } = festInk;
  farmOval(g, x, y, 7, 2, PAL.u);
  rect(g, x - 5, y - 2, 11, 2, o);
  rect(g, x - 4, y - 2, 9, 1, G);
  farmOval(g, x - 1, y - 5, 5, 3, o);
  farmOval(g, x - 1, y - 5, 4, 2, W);
  pixCircle(g, x + 3, y - 8, 3, o); pixCircle(g, x + 3, y - 8, 2, W);
  rect(g, x + 1, y - 14, 2, 5, W); rect(g, x + 4, y - 13, 2, 4, W);
  px(g, x + 2, y - 13, D); px(g, x + 4, y - 12, D);
  px(g, x + 4, y - 8, R); px(g, x - 1, y - 5, gold);
}

function drawFarmSnowman(g, ground = true) {
  const { x, y } = farmChristmasSnowman;
  const edge = '#526481', snow = '#f6f9fd', shade = '#c0d4e5';
  const hat = '#2b3243', hatLight = '#4c536c';
  if (ground) {
    farmOval(g, x + 1, y, 9, 2, edge);
    farmOval(g, x - 1, y - 1, 8, 1, shade);
  }

  // 两根树枝手臂露出雪团两侧。
  townPixelLine(g, x - 5, y - 9, x - 12, y - 14, festInk.k);
  townPixelLine(g, x - 9, y - 12, x - 9, y - 15, festInk.k);
  townPixelLine(g, x + 5, y - 9, x + 12, y - 12, festInk.k);
  townPixelLine(g, x + 10, y - 11, x + 11, y - 14, festInk.k);

  pixCircle(g, x, y - 7, 7, edge);
  pixCircle(g, x, y - 7, 6, shade);
  pixCircle(g, x - 1, y - 8, 5, snow);
  pixCircle(g, x, y - 17, 5, edge);
  pixCircle(g, x, y - 17, 4, shade);
  pixCircle(g, x, y - 18, 4, snow);

  rect(g, x - 4, y - 27, 8, 6, hat);
  rect(g, x - 3, y - 26, 2, 3, hatLight);
  rect(g, x - 4, y - 23, 8, 2, festInk.r);
  rect(g, x - 6, y - 22, 13, 2, hat);
  rect(g, x - 5, y - 22, 4, 1, hatLight);

  px(g, x - 2, y - 18, hat); px(g, x + 2, y - 18, hat);
  rect(g, x, y - 17, 4, 1, festInk.O);
  rect(g, x, y - 16, 2, 1, festInk.F);
  px(g, x - 2, y - 16, festInk.D);
  px(g, x - 1, y - 15, hat); px(g, x + 1, y - 15, hat); px(g, x, y - 14, hat);

  rect(g, x - 5, y - 13, 11, 3, festInk.R);
  rect(g, x - 4, y - 13, 9, 2, festInk.r);
  rect(g, x + 3, y - 11, 4, 6, festInk.R);
  rect(g, x + 3, y - 11, 3, 5, festInk.r);
  rect(g, x + 3, y - 7, 4, 1, festInk.G);
  px(g, x + 3, y - 5, festInk.P); px(g, x + 5, y - 5, festInk.P);
  px(g, x, y - 8, hat); px(g, x, y - 5, hat);
}

const farmFestivalGroundProps = {
  lantern: [{ y: farmRiddleStand.y, draw: drawFarmRiddleStand }],
  dragonboat: [
    { y: farmZongziBasket.y, draw: g => drawFarmZongziBasket(g, farmZongziBasket.x, farmZongziBasket.y) },
    { y: farmZongziPlate.y, draw: g => drawFarmZongziPlate(g, farmZongziPlate.x, farmZongziPlate.y) },
    { y: 109, draw: drawFarmDragonBoat },
  ],
  christmas: [
    ...farmChristmasTrees.map(([x, y, h]) => ({ y, draw: (g, t, lit) => drawFarmChristmasTree(g, x, y, h, t, lit) })),
    { y: farmChristmasSnowman.y, draw: g => drawFarmSnowman(g) },
  ],
  midautumn: [{ y: 99, draw: g => drawFarmRabbitLantern(g, 37, 99) }],
};

function drawKumquatPot(g, cx, by) {
  rect(g, cx - 3, by - 3, 6, 3, festInk.o);
  rect(g, cx - 2, by - 2, 4, 2, festInk.p);
  rect(g, cx + 1, by - 2, 1, 2, festInk.k);
  rect(g, cx - 3, by - 4, 6, 1, festInk.G);
  rect(g, cx - 3, by - 8, 6, 4, festInk.o);
  rect(g, cx - 2, by - 9, 4, 1, festInk.o);
  rect(g, cx - 2, by - 8, 4, 4, festInk.e);
  rect(g, cx - 2, by - 8, 3, 2, festInk.v);
  px(g, cx - 2, by - 7, festInk.y); px(g, cx + 1, by - 8, festInk.y);
  px(g, cx, by - 6, festInk.F); px(g, cx + 1, by - 5, festInk.y);
}

function drawMiniPumpkin(g, cx, by, big, litK, expr = 0) {
  if (big) {
    px(g, cx, by - 9, festInk.v); px(g, cx + 1, by - 8, festInk.e);
    rect(g, cx - 4, by - 7, 9, 6, festInk.o);
    rect(g, cx - 5, by - 6, 11, 4, festInk.o);
    rect(g, cx - 4, by - 6, 9, 4, festInk.K);
    rect(g, cx - 3, by - 7, 7, 6, festInk.O);
    rect(g, cx - 1, by - 7, 3, 6, festInk.F);
    const glowC = litK > 0.2 ? festInk.H : festInk.y;
    // 表情（0 笑脸, 1 眨眼, 2 俏皮露齿）
    px(g, cx - 2, by - 5, glowC);
    px(g, cx + 2, by - 5, expr === 1 ? festInk.K : glowC);
    rect(g, cx - 2, by - 3, 5, 1, glowC);
    if (expr === 2) px(g, cx, by - 3, festInk.K);
  } else {
    px(g, cx, by - 6, festInk.v);
    rect(g, cx - 3, by - 5, 7, 4, festInk.o);
    rect(g, cx - 2, by - 4, 5, 3, festInk.O);
    px(g, cx - 1, by - 3, litK > 0.2 ? festInk.H : festInk.y);
    px(g, cx + 1, by - 3, litK > 0.2 ? festInk.H : festInk.y);
    rect(g, cx - 1, by - 2, 3, 1, festInk.y);
  }
}

function drawGiftStack(g, cx, by, c1, c2) {
  // 下层大礼盒 + 上层小礼盒 + 丝带蝴蝶结
  rect(g, cx - 4, by - 6, 8, 6, festInk.o);
  rect(g, cx - 3, by - 5, 6, 4, c1);
  rect(g, cx - 1, by - 5, 2, 4, festInk.y);
  rect(g, cx - 3, by - 3, 6, 1, festInk.y);
  rect(g, cx - 2, by - 9, 5, 4, festInk.o);
  rect(g, cx - 1, by - 8, 3, 2, c2);
  px(g, cx, by - 9, festInk.y);
  px(g, cx - 1, by - 10, festInk.y);
  px(g, cx + 1, by - 10, festInk.y);
}

/* ---------- 2D 乡间小院节日场景绘制 ---------- */
function drawFarmFestivalDecor(g, t, dn) {
  const fest = activeSceneFestival();
  if (fest === 'none') return;
  const dark = dn ? dn.dark : 0;
  const lit = dn ? dn.lit : 0;
  const wind = (fx?.farm?.wind || 0) * 1.5;
  const burst = festivalState.burstT > 0;
  drawFarmCalendarTrim(g, fest, t, lit);

  if (fest === 'spring') {
    // 门楣横批 + 左右春联 + 菱形福字 + 窗花 + 金桔 + 可点击鞭炮 + 屋檐/狗屋/大树红灯笼
    rect(g, 46, 59, 17, 5, festInk.o);
    rect(g, 47, 60, 15, 3, festInk.r);
    px(g, 47, 60, festInk.G); px(g, 61, 60, festInk.G);
    px(g, 47, 62, festInk.G); px(g, 61, 62, festInk.G);
    for (const gx of [49, 52, 55, 58]) { rect(g, gx, 61, 2, 1, festInk.y); px(g, gx + (gx % 2), 60, festInk.G); }

    for (const cx of [42, 64]) {
      rect(g, cx, 66, 3, 23, festInk.o);
      rect(g, cx + 1, 67, 1, 21, festInk.r);
      px(g, cx + 1, 67, festInk.G); px(g, cx + 1, 87, festInk.G);
      for (let gy = 69; gy <= 85; gy += 2) px(g, cx + 1, gy, (gy % 4 === 1) ? festInk.y : festInk.G);
    }

    const fx0 = 54, fy0 = 80;
    for (let dy = -4; dy <= 4; dy++) {
      const hw = 4 - Math.abs(dy);
      rect(g, fx0 - hw, fy0 + dy, hw * 2 + 1, 1, festInk.o);
      if (hw > 0) rect(g, fx0 - hw + 1, fy0 + dy, hw * 2 - 1, 1, festInk.r);
    }
    px(g, fx0, fy0 - 2, festInk.y); rect(g, fx0 - 1, fy0 - 1, 3, 1, festInk.y);
    px(g, fx0 - 2, fy0, festInk.G); rect(g, fx0 - 1, fy0, 3, 1, festInk.y); px(g, fx0 + 2, fy0, festInk.G);
    rect(g, fx0 - 1, fy0 + 1, 3, 1, festInk.y); px(g, fx0, fy0 + 2, festInk.y); px(g, fx0, fy0, festInk.R);

    const cutCol = lit > 0.35 ? festInk.P : festInk.r;
    const cutCore = lit > 0.35 ? festInk.y : festInk.R;
    for (const [wx, wy] of [[24, 63], [33, 63], [70, 63], [76, 63]]) {
      px(g, wx + 1, wy, cutCol); rect(g, wx, wy + 1, 3, 1, cutCol); px(g, wx + 1, wy + 2, cutCol); px(g, wx + 1, wy + 1, cutCore);
    }
    drawKumquatPot(g, 40, 96);
    drawKumquatPot(g, 68, 96);

    drawFarmFirecrackers(g, t);

    drawPixelLantern(g, 18, 53, 'big', Math.sin(t * 2.1 + 0.4) * (0.65 + Math.abs(wind) * 0.65) + wind * 0.4, lit);
    drawPixelLantern(g, 82, 53, 'big', Math.sin(t * 2.1 + 1.9) * (0.65 + Math.abs(wind) * 0.65) + wind * 0.4, lit);
    rect(g, 106, 110, 5, 3, festInk.o); rect(g, 107, 111, 3, 1, festInk.r); px(g, 108, 111, festInk.y);
    drawPixelLantern(g, 123, 112, 'small', Math.sin(t * 2.5 + 1.1) * (0.6 + Math.abs(wind) * 0.55), lit);

    farmFestivalBoughs.forEach((_, i) => drawFarmTreeLantern(g, t, lit, i));
    for (const [i, [x, y]] of farmFestivalRibbons.entries()) {
      let prevX = x;
      px(g, x, y, festInk.G);
      for (let k = 1; k <= 5; k++) {
        const rx = x + Math.round(Math.sin(t * 3.4 + i * 1.2 - k * .55) * (.4 + k * .16) + wind * k * .12);
        townPixelLine(g, prevX, y + k - 1, rx, y + k, k === 5 ? festInk.y : k % 2 ? festInk.r : festInk.P);
        prevX = rx;
      }
    }
  } else if (fest === 'christmas') {
    // 1) 屋檐松枝彩灯串（红/金/暖白/嫩绿交替闪烁）
    const bulbCols = [festInk.r, festInk.y, festInk.H, festInk.V];
    for (let x = 12; x <= 88; x += 2) {
      const sag = Math.round(Math.sin(((x - 12) % 19) / 19 * Math.PI) * 2);
      px(g, x, 54 + sag, festInk.e); px(g, x + 1, 54 + sag, festInk.v);
    }
    for (let i = 0; i < 10; i++) {
      const bx = 14 + i * 8, sag = Math.round(Math.sin(((bx - 12) % 19) / 19 * Math.PI) * 2);
      const on = burst ? (Math.floor(t * 12 + i) % 2 === 0) : (Math.floor(t * 2.6 + i) % 3 !== 0);
      px(g, bx, 55 + sag, on ? bulbCols[i % 4] : festInk.G);
      if (on && (lit > 0.2 || burst)) px(g, bx, 56 + sag, festInk.H);
    }
    // 2) 木门正中松枝圣诞花环（红蝴蝶结 + 金果）
    const wx0 = 54, wy0 = 79;
    pixCircle(g, wx0, wy0, 5, festInk.o);
    pixCircle(g, wx0, wy0, 4, festInk.e);
    pixCircle(g, wx0, wy0, 2, festInk.k);
    px(g, wx0 - 3, wy0 - 1, festInk.v); px(g, wx0 + 2, wy0 - 2, festInk.v);
    px(g, wx0 - 2, wy0 + 2, festInk.y); px(g, wx0 + 2, wy0 + 1, festInk.r);
    rect(g, wx0 - 2, wy0 - 4, 5, 2, festInk.r); px(g, wx0, wy0 - 4, festInk.y);
    // 3) 玻璃窗雪花冰晶贴
    for (const [sx, sy] of [[25, 64], [33, 64], [71, 64], [76, 64]]) {
      px(g, sx, sy, festInk.W); px(g, sx - 1, sy, festInk.U); px(g, sx + 1, sy, festInk.U);
      px(g, sx, sy - 1, festInk.U); px(g, sx, sy + 1, festInk.U);
    }
    // 4) 门口红绿彩带礼物堆 + 拐杖糖
    const bounce = burst ? -Math.abs(Math.round(Math.sin(t * 16) * 2)) : 0;
    drawGiftStack(g, 40, 96 + bounce, festInk.r, festInk.v);
    drawGiftStack(g, 68, 96 + bounce, festInk.v, festInk.r);
    // 5) 狗屋迷你花环
    rect(g, 106, 109, 5, 4, festInk.o); rect(g, 107, 110, 3, 2, festInk.v); px(g, 108, 110, festInk.r);
  } else if (fest === 'halloween') {
    // 1) 屋檐蝙蝠紫橘彩旗 + 小蛛网 + 橘紫小串灯
    for (let i = 0; i < 10; i++) {
      const bx = 14 + i * 8;
      rect(g, bx - 1, 54, 3, 2, i % 2 ? festInk.O : festInk.z);
      px(g, bx, 56, i % 2 ? festInk.y : festInk.Z);
    }
    // 左右屋檐小蛛网
    for (const [cx, dir] of [[15, 1], [84, -1]]) {
      for (let k = 0; k < 5; k++) { px(g, cx + dir * k, 54 + k, festInk.s); px(g, cx + dir * k, 54, festInk.s); px(g, cx, 54 + k, festInk.s); }
    }
    // 2) 门阶三只不同表情发光笑脸南瓜灯
    const hop = burst ? -Math.abs(Math.round(Math.sin(t * 14) * 2)) : 0;
    drawMiniPumpkin(g, 39, 96, false, lit, 0);
    drawMiniPumpkin(g, 69, 96 + hop, true, lit, burst ? 1 : 0);
    drawMiniPumpkin(g, 25, 96, false, lit, 2);
    // 3) 狗屋顶迷你发光小南瓜
    drawMiniPumpkin(g, 122, 114, false, lit, 0);
    // 4) 大橡树提灯小幽灵挂饰 + 南瓜小灯 + 树根紫光蘑菇
    for (const i of [0, 2, 3]) {
      const [gx, top] = farmFestivalBoughs[i], gy = top + 3;
      const x = Math.round(gx + farmFestivalLanternSway(t, i));
      townPixelLine(g, gx, top, x, gy, festInk.s);
      rect(g, x - 2, gy, 5, 5, festInk.o);
      rect(g, x - 1, gy + 1, 3, 4, festInk.W);
      px(g, x - 1, gy + 2, festInk.o); px(g, x + 1, gy + 2, festInk.o);
      px(g, x, gy + 5, festInk.X);
    }
    drawFarmTreeLantern(g, t, lit, 1, [festInk.O, festInk.F, festInk.K]);
    // 树脚两簇微光紫蘑菇
    for (const [mx, my] of [[274, 105], [297, 105]]) {
      rect(g, mx - 2, my - 4, 5, 3, festInk.o); rect(g, mx - 1, my - 3, 3, 2, festInk.Z);
      px(g, mx, my - 3, festInk.X); rect(g, mx - 1, my - 1, 2, 2, festInk.W);
    }
    // 点击南瓜蹦出的顽皮笑脸小幽灵
    if (festivalState.ghostPop) {
      const gp = festivalState.ghostPop;
      const a = clamp(Math.min(gp.age * 3, (gp.life - gp.age) * 1.2), 0, 1);
      const gx = Math.round(gp.x + Math.sin(gp.age * 4.5) * 8);
      const gy = Math.round(gp.y - gp.age * 11);
      g.save();
      g.globalAlpha = a * 0.92;
      rect(g, gx - 3, gy - 3, 7, 6, festInk.o);
      rect(g, gx - 2, gy - 2, 5, 5, festInk.W);
      px(g, gx - 1, gy - 1, festInk.o); px(g, gx + 1, gy - 1, festInk.o);
      px(g, gx, gy + 1, festInk.D);
      g.restore();
    }
  } else if (fest === 'midautumn') {
    // 1) 屋檐一对暖黄玉兔纸灯笼 + 木门圆月金牌
    drawPixelLantern(g, 18, 53, 'big', Math.sin(t * 2.0) * 0.65, lit, festInk.G, festInk.y, festInk.g);
    drawPixelLantern(g, 82, 53, 'big', Math.sin(t * 2.0 + 1.5) * 0.65, lit, festInk.G, festInk.y, festInk.g);
    // 门心满月金牌
    pixCircle(g, 54, 79, 4, festInk.o); pixCircle(g, 54, 79, 3, festInk.y);
    px(g, 53, 78, festInk.H); px(g, 55, 79, festInk.G);
    // 2) 门阶右侧赏月小木茶几（月饼 + 热茶壶，点击放孔明灯！）
    const tx0 = 74, ty0 = 96;
    rect(g, tx0 - 6, ty0 - 5, 13, 2, festInk.o); rect(g, tx0 - 5, ty0 - 4, 11, 1, festInk.p);
    rect(g, tx0 - 5, ty0 - 3, 2, 3, festInk.k); rect(g, tx0 + 4, ty0 - 3, 2, 3, festInk.k);
    // 一盘月饼 + 白瓷茶壶
    rect(g, tx0 - 4, ty0 - 7, 5, 2, festInk.W); px(g, tx0 - 3, ty0 - 7, festInk.y); px(g, tx0 - 1, ty0 - 7, festInk.F);
    rect(g, tx0 + 1, ty0 - 8, 4, 3, festInk.o); rect(g, tx0 + 2, ty0 - 7, 2, 2, festInk.W); px(g, tx0 + 4, ty0 - 7, festInk.G);
    // 3) 狗屋暖黄圆月灯
    drawPixelLantern(g, 123, 112, 'small', Math.sin(t * 2.3) * 0.55, lit, festInk.G, festInk.y, festInk.g);
    // 4) 大橡树点缀满树金桂 + 4 盏暖黄圆月灯笼
    for (const [x, y] of [farmWinterBoughs[0][2], farmWinterBoughs[2][1], farmWinterBoughs[4][2], farmWinterBoughs[8][1], farmWinterBoughs[9][2], farmWinterBoughs[10][1]]) {
      px(g, x, y, festInk.y);
      px(g, x + 1, y + 1, festInk.F);
    }
    farmFestivalBoughs.forEach((_, i) => drawFarmTreeLantern(g, t, lit, i, [festInk.G, festInk.y, festInk.g]));
  } else if (fest === 'lantern') {
    // 1) 屋檐多彩游园花灯串（粉/鹅黄/天青/绯红）
    [[18, 53, 0], [38, 54, 1], [62, 54, 2], [82, 53, 3]].forEach(([lx, ly, si]) => {
      drawPixelLantern(g, lx, ly, si === 0 || si === 3 ? 'big' : 'small', Math.sin(t * 2.2 + si) * 0.6, lit, ...lanternFestivalStyles[si]);
    });
    // 2) 门阶旁热腾腾小汤圆碗
    const bx = 70, by = 96;
    rect(g, bx - 4, by - 4, 9, 4, festInk.o); rect(g, bx - 3, by - 3, 7, 2, festInk.u);
    px(g, bx - 2, by - 4, festInk.W); px(g, bx, by - 5, festInk.W); px(g, bx + 2, by - 4, festInk.D);
    // 3) 狗屋粉兔灯 + 大树 4 盏带灯谜纸条的彩色花灯
    drawPixelLantern(g, 123, 112, 'small', Math.sin(t * 2.3) * 0.55, lit, festInk.d, festInk.D, festInk.R, true);
    farmFestivalBoughs.forEach((_, i) => drawFarmTreeLantern(g, t, lit, i, lanternFestivalStyles[i], true));
  } else if (fest === 'dragonboat') {
    // 1) 木门两侧青绿艾草菖蒲束（红丝线扎紧）
    for (const ax of [43, 65]) {
      rect(g, ax - 1, 71, 3, 11, festInk.o);
      rect(g, ax, 72, 1, 9, festInk.e);
      px(g, ax - 1, 73, festInk.v); px(g, ax + 1, 74, festInk.V);
      px(g, ax - 1, 78, festInk.v); px(g, ax + 1, 79, festInk.v);
      rect(g, ax - 1, 76, 3, 1, festInk.r); // 红绳结
    }
    // 2) 门楣五彩香囊
    px(g, 54, 60, festInk.y);
    rect(g, 52, 61, 5, 4, festInk.o); rect(g, 53, 62, 3, 2, festInk.r);
    px(g, 54, 62, festInk.y); px(g, 54, 63, festInk.v); px(g, 54, 65, festInk.u);
    // 屋檐与枝头的五彩长命缕，留出院中粽篮和小龙舟的空间。
    const fiveC = [festInk.r, festInk.y, festInk.u, festInk.W, festInk.v];
    for (const [i, [rx, ry]] of [[18, 54], [82, 54], ...farmFestivalRibbons].entries()) {
      px(g, rx, ry, festInk.y);
      let prevX = rx;
      for (let k = 0; k < 5; k++) {
        const x = rx + Math.round(Math.sin(t * 3.1 + i - k * .5) * (.5 + k * .2) + wind * k * .15);
        townPixelLine(g, prevX, ry + k, x, ry + k + 1, fiveC[k]);
        prevX = x;
      }
    }
    for (const i of [1, 3]) drawFarmTreeLantern(g, t, lit, i, [festInk.e, festInk.V, festInk.o]);
  } else if (fest === 'qixi') {
    // 1) 屋檐樱粉星月串灯
    for (let x = 12; x <= 88; x += 2) {
      const sag = Math.round(Math.sin(((x - 12) % 19) / 19 * Math.PI) * 2);
      px(g, x, 54 + sag, festInk.z);
    }
    for (let i = 0; i < 10; i++) {
      const bx = 14 + i * 8, sag = Math.round(Math.sin(((bx - 12) % 19) / 19 * Math.PI) * 2);
      const tw = Math.sin(t * 3.4 + i * 1.3) > -0.2 || burst;
      px(g, bx, 55 + sag, tw ? (i % 2 ? festInk.B : festInk.X) : festInk.D);
    }
    // 2) 木门同心星结
    rect(g, 52, 77, 5, 5, festInk.o); rect(g, 53, 78, 3, 3, festInk.d);
    px(g, 54, 79, festInk.H); px(g, 54, 82, festInk.D);
    // 3) 后院木栅栏粉蓝许愿签
    for (let i = 0; i < 6; i++) {
      const fx0 = 114 + i * 20;
      const sw = Math.round(Math.sin(t * 3 + i) * 0.6);
      rect(g, fx0 + sw, 87, 2, 4, i % 2 ? festInk.D : festInk.U);
      px(g, fx0 + sw, 87, festInk.y);
    }
    // 4) 大橡树变身乞巧许愿树：4 盏星光球灯 + 5 条粉/蓝/金许愿签
    for (const [idx] of farmFestivalBoughs.entries()) {
      const cB = idx % 2 ? festInk.Z : festInk.d;
      const cH = idx % 2 ? festInk.X : festInk.B;
      drawFarmTreeLantern(g, t, lit, idx, [cB, cH, festInk.z], true);
    }
    for (const [idx, [rx, ry]] of farmFestivalRibbons.entries()) {
      const sw = Math.round(Math.sin(t * 3.2 + idx) * 0.7);
      townPixelLine(g, rx, ry, rx + sw, ry + 2, festInk.g);
      rect(g, rx + sw, ry + 2, 2, 5, idx % 2 ? festInk.D : festInk.U);
      px(g, rx + sw, ry + 2, festInk.y);
    }
  }

  // 非发光建筑贴纸深夜略柔暗
  if (dark > 0.15 && (fest === 'spring' || fest === 'dragonboat')) {
    g.save();
    g.fillStyle = `rgba(18, 22, 46, ${(dark * 0.14).toFixed(3)})`;
    g.fillRect(42, 59, 25, 31);
    g.restore();
  }
}

/* ---------- 节日夜景光晕 ---------- */
function getFestivalLanternLights(t) {
  const fest = activeSceneFestival();
  if (fest === 'none') return [];
  if (scene.id !== 'farm') {
    return typeof getSceneFestivalLights === 'function' ? getSceneFestivalLights(scene.id, fest, t) : [];
  }
  const b = festivalState.burstT > 0 ? 1.22 : 1.0;
  const branchLight = (i, colors, r = 16, dy = 5) => {
    const [x, y] = farmFestivalBoughs[i];
    return { x: Math.round(x + farmFestivalLanternSway(t, i)), y: y + dy, r, punchR: r + 4, coreR: 5, big: false, ...colors };
  };

  if (fest === 'newyear') {
    const { x, y } = farmCalendarFestivalProps.newyear;
    const silver = { core: '233,245,255', inner: '162,211,247', mid: '107,158,226', outer: '75,110,188' };
    return [23, 55, 79].map(x => ({ x, y: 58, r: 13, punchR: 16, coreR: 3, big: false, ...silver })).concat(
      { x, y: y - 17, r: 15 * b, punchR: 18 * b, coreR: 4, big: false, ...silver });
  }

  if (fest === 'spring') {
    const col = { core: '255,240,190', inner: '255,166,112', mid: '238,92,74', outer: '196,48,52' };
    return [
      { x: 18, y: 59, r: 22, punchR: 28, coreR: 7, big: true, ...col },
      { x: 82, y: 59, r: 22, punchR: 28, coreR: 7, big: true, ...col },
      { x: 123, y: 117, r: 15, punchR: 19, coreR: 4.5, big: false, ...col },
      ...farmFestivalBoughs.map((_, i) => branchLight(i, col)),
    ];
  }
  if (fest === 'christmas') {
    const gold = { core: '255,250,214', inner: '255,222,138', mid: '246,174,82', outer: '216,118,46' };
    const red = { core: '255,234,196', inner: '255,152,118', mid: '234,88,82', outer: '188,48,56' };
    return [
      ...farmChristmasTrees.map(([x, y, h]) => ({ x, y: y - h + 6, r: 16 * b, punchR: 20 * b, coreR: 4 * b, big: false, ...gold })),
      { x: 26, y: 55, r: 18 * b, punchR: 22, coreR: 5, big: false, ...red },
      { x: 54, y: 55, r: 18 * b, punchR: 22, coreR: 5, big: false, ...gold },
      { x: 80, y: 55, r: 18 * b, punchR: 22, coreR: 5, big: false, ...red },
    ];
  }
  if (fest === 'halloween') {
    const org = { core: '255,238,176', inner: '255,176,78', mid: '238,112,38', outer: '196,64,22' };
    const vio = { core: '244,230,255', inner: '186,136,255', mid: '132,78,216', outer: '86,42,162' };
    return [
      { x: 69, y: 92, r: 24 * b, punchR: 30 * b, coreR: 7.5 * b, big: true, ...org },
      { x: 39, y: 93, r: 17, punchR: 22, coreR: 5, big: false, ...org },
      { x: 122, y: 112, r: 15, punchR: 19, coreR: 4.5, big: false, ...org },
      branchLight(1, org, 18),
      { x: 274, y: 102, r: 17, punchR: 22, coreR: 5, big: false, ...vio },
      { x: 297, y: 102, r: 17, punchR: 22, coreR: 5, big: false, ...vio },
      branchLight(2, vio, 16, 7),
    ];
  }
  if (fest === 'midautumn') {
    const moon = { core: '255,250,218', inner: '255,222,144', mid: '246,178,86', outer: '212,126,48' };
    return [
      { x: 18, y: 59, r: 22, punchR: 28, coreR: 7, big: true, ...moon },
      { x: 82, y: 59, r: 22, punchR: 28, coreR: 7, big: true, ...moon },
      { x: 123, y: 117, r: 15, punchR: 19, coreR: 4.5, big: false, ...moon },
      { x: 36, y: 94, r: 14, punchR: 18, coreR: 4, big: false, ...moon },
      ...farmFestivalBoughs.map((_, i) => branchLight(i, moon, 17)),
    ];
  }
  if (fest === 'lantern') {
    const pink = { core: '255,242,248', inner: '255,176,208', mid: '234,112,158', outer: '184,66,116' };
    const gold = { core: '255,248,212', inner: '255,216,132', mid: '242,166,76', outer: '204,114,42' };
    const cyan = { core: '236,252,255', inner: '154,224,252', mid: '92,168,224', outer: '56,112,178' };
    return [
      { x: 18, y: 59, r: 21, punchR: 26, coreR: 6.5, big: true, ...pink },
      { x: 38, y: 59, r: 15, punchR: 19, coreR: 4.5, big: false, ...gold },
      { x: 62, y: 59, r: 15, punchR: 19, coreR: 4.5, big: false, ...cyan },
      { x: 82, y: 59, r: 21, punchR: 26, coreR: 6.5, big: true, ...gold },
      { x: 123, y: 117, r: 15, punchR: 19, coreR: 4.5, big: false, ...pink },
      { x: farmRiddleStand.x, y: farmRiddleStand.y - 16, r: 11, punchR: 13, coreR: 2.5, big: false, ...gold },
      ...[pink, gold, cyan, pink].map((color, i) => branchLight(i, color)),
    ];
  }
  if (fest === 'dragonboat') {
    const jade = { core: '236,255,232', inner: '154,232,148', mid: '88,186,104', outer: '48,128,72' };
    return [1, 3].map(i => branchLight(i, jade, 14));
  }
  if (fest === 'qixi') {
    const lav = { core: '246,238,255', inner: '198,162,255', mid: '146,104,226', outer: '94,62,178' };
    const rose = { core: '255,240,248', inner: '255,176,216', mid: '232,114,172', outer: '176,68,128' };
    return [
      { x: 28, y: 55, r: 17 * b, punchR: 22, coreR: 5, big: false, ...rose },
      { x: 74, y: 55, r: 17 * b, punchR: 22, coreR: 5, big: false, ...lav },
      ...[rose, lav, rose, lav].map((color, i) => branchLight(i, color, 17 * b)),
    ];
  }
  return [];
}

function punchFestivalLights(lg, t, darkK = 1) {
  const lights = getFestivalLanternLights(t);
  if (!lights.length) return;
  for (const l of lights) {
    const flk = 1 + 0.04 * Math.sin(t * 8.5 + l.x);
    const r = l.punchR * flk;
    const power = clamp(darkK * (l.big ? 0.82 : 0.68), 0, 0.85);
    if (power < 0.05) continue;
    const gr = lg.createRadialGradient(l.x, l.y, 0, l.x, l.y, r);
    gr.addColorStop(0, `rgba(0,0,0,${power.toFixed(3)})`);
    gr.addColorStop(0.28, `rgba(0,0,0,${(power * 0.65).toFixed(3)})`);
    gr.addColorStop(0.60, `rgba(0,0,0,${(power * 0.22).toFixed(3)})`);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    lg.fillStyle = gr;
    lg.fillRect(l.x - r, l.y - r, r * 2, r * 2);
  }
}

function drawFestivalGlows(g, nightK = 0) {
  const lights = getFestivalLanternLights(time);
  if (!lights.length) return;
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (const l of lights) {
    const flk = 1 + 0.04 * Math.sin(time * 9 + l.x);
    const str = (l.big ? 0.16 : 0.11) + nightK * (l.big ? 0.44 : 0.34);
    const r = l.r * flk;
    const outer = g.createRadialGradient(l.x, l.y, 0, l.x, l.y, r);
    outer.addColorStop(0.00, `rgba(${l.inner}, ${(str * 0.56).toFixed(3)})`);
    outer.addColorStop(0.26, `rgba(${l.mid}, ${(str * 0.30).toFixed(3)})`);
    outer.addColorStop(0.58, `rgba(${l.outer}, ${(str * 0.10).toFixed(3)})`);
    outer.addColorStop(1.00, `rgba(${l.outer}, 0)`);
    g.fillStyle = outer;
    g.beginPath(); g.arc(l.x, l.y, r, 0, TAU); g.fill();

    const core = g.createRadialGradient(l.x, l.y, 0, l.x, l.y, l.coreR * flk);
    core.addColorStop(0.00, `rgba(${l.core}, ${(Math.min(0.75, str * 0.68)).toFixed(3)})`);
    core.addColorStop(0.50, `rgba(${l.inner}, ${(str * 0.24).toFixed(3)})`);
    core.addColorStop(1.00, `rgba(${l.mid}, 0)`);
    g.fillStyle = core;
    g.beginPath(); g.arc(l.x, l.y, l.coreR * flk, 0, TAU); g.fill();
  }
  g.restore();
}

function drawFestivalParticles(g) {
  if (!festivalState.particles.length) return;
  g.save();
  for (const pt of festivalState.particles) {
    const a = clamp(1 - pt.age / pt.life, 0, 1);
    const x = Math.round(pt.x), y = Math.round(pt.y);
    g.globalAlpha = pt.kind === 'steam' ? a * 0.55 : a;
    if (pt.kind === 'steam') rect(g, x, y, 2, 2, pt.color);
    else px(g, x, y, pt.color);
  }
  g.restore();
}

/* ---------- 18 只宠物 7 大节日专属装扮（颈部围巾/五彩绳 + 头顶帽子/花饰，逐像素校准，2D/3D 共用！） ---------- */
const PET_SCARF_DEFS = {
  petA:        { band: [[2,5,'r'],[3,5,'r'],[4,5,'r'],[5,5,'P'],[6,5,'r'],[7,5,'r'],[3,6,'R'],[4,6,'R'],[6,6,'R']], bell: [5,6], tail: [[1,6,'r'],[0,7,'y']], frameOff: [[0,0],[0,0],[0,0]] },
  petB:        { band: [[2,5,'r'],[3,5,'r'],[4,5,'r'],[5,5,'P'],[6,5,'r'],[7,5,'r'],[3,6,'R'],[4,6,'R'],[6,6,'R']], bell: [5,6], tail: [[1,6,'r'],[0,7,'y']], frameOff: [[0,0],[0,0],[0,0]] },
  petRabbit:   { band: [[5,6,'r'],[6,6,'r'],[6,7,'R'],[7,7,'r'],[8,7,'P'],[9,7,'r']], bell: [9,8], tail: [[4,7,'r'],[3,8,'y']], frameOff: [[0,0],[0,0],[0,1],[0,1]] },
  petCorgi:    { band: [[8,4,'r'],[8,5,'r'],[9,5,'P'],[9,6,'r'],[10,6,'P'],[11,6,'r']], bell: [11,7], tail: [[7,5,'r'],[6,6,'y']], frameOff: [[0,0],[0,0],[0,1],[0,1],[0,0]] },
  petRedPanda: { band: [[8,6,'r'],[9,6,'r'],[10,6,'P'],[11,6,'r'],[12,6,'r'],[9,7,'R'],[10,7,'R']], bell: [11,7], tail: [[7,6,'r'],[6,7,'y']], frameOff: [[0,0],[0,0],[0,1],[0,1]] },
  petHedgehog: { band: [[7,3,'r'],[7,4,'r'],[7,5,'R'],[8,5,'r'],[8,6,'P'],[9,6,'r']], bell: [10,6], tail: [[6,5,'r'],[5,6,'y']], frameOff: [[0,0],[0,0],[0,1],[0,1]] },
  petFerret:   { band: [[8,4,'r'],[9,4,'R'],[9,5,'r'],[10,5,'P'],[11,5,'r'],[12,5,'r']], bell: [12,6], tail: [[7,5,'r'],[6,6,'y']], frameOff: [[0,0],[0,0],[0,1],[0,1]] },
  petDuck:     { band: [[5,5,'r'],[6,5,'r'],[7,5,'P'],[8,5,'r'],[6,6,'R'],[7,6,'R']], bell: [8,6], tail: [[4,5,'r'],[3,6,'y']], frameOff: [[0,0],[0,0],[0,1]] },
  petCapybara: { band: [[7,4,'r'],[8,5,'r'],[9,5,'R'],[9,6,'r'],[10,6,'P'],[10,7,'r']], bell: [11,7], tail: [[6,5,'r'],[5,6,'y']], frameOff: [[0,0],[0,0],[0,1],[0,1]] },
  petPanda:    { band: [[5,6,'r'],[6,6,'r'],[7,6,'r'],[8,6,'P'],[9,6,'r'],[10,6,'r'],[7,7,'R'],[8,7,'R']], bell: [9,7], tail: [[4,6,'r'],[3,7,'y']], frameOff: [[0,0],[0,0],[-1,1],[-1,1]] },
  petFox:      { band: [[7,5,'r'],[8,5,'R'],[8,6,'r'],[9,6,'P'],[10,6,'r'],[11,6,'r']], bell: [11,7], tail: [[6,6,'r'],[5,7,'y']], frameOff: [[0,0],[0,0],[-1,1],[-1,1]] },
  petPenguin:  { band: [[2,5,'r'],[3,5,'r'],[4,5,'r'],[5,5,'P'],[6,5,'r'],[7,5,'r'],[3,6,'R'],[4,6,'R'],[5,6,'R']], bell: [6,6], tail: [[1,6,'r'],[0,7,'y']], frameOff: [[0,0],[0,0],[0,1],[0,1]] },
  petSquirrel: { band: [[8,6,'r'],[9,6,'r'],[10,6,'P'],[11,6,'r'],[9,7,'R'],[10,7,'R']], bell: [11,7], tail: [[7,6,'r'],[6,7,'y']], frameOff: [[0,0],[0,0],[0,1],[0,1]] },
  petOtter:    { band: [[7,5,'r'],[8,5,'r'],[9,5,'P'],[10,5,'r'],[11,5,'r'],[8,6,'R'],[9,6,'R']], bell: [10,6], tail: [[6,5,'r'],[5,6,'y']], frameOff: [[0,0],[0,0],[-1,1],[-1,1]] },
  petSheep:    { band: [[8,4,'r'],[8,5,'r'],[8,6,'R'],[9,6,'r'],[10,6,'P']], bell: [10,7], tail: [[7,5,'r'],[6,6,'y']], frameOff: [[0,0],[0,0],[0,1],[0,1]] },
  petFrog:     { band: [[8,7,'r'],[9,7,'R'],[9,8,'r'],[10,8,'P'],[11,8,'r']], bell: [11,9], tail: [[7,8,'r'],[6,9,'y']], frameOff: [[0,0],[1,-3],[0,0],[0,0]] },
  petTit:      { band: [[6,4,'r'],[7,4,'r'],[8,4,'P'],[9,4,'r'],[10,4,'r'],[7,5,'R'],[8,5,'R']], bell: [9,5], tail: [[5,5,'r'],[4,6,'y']], frameOff: [[0,0],[0,-1],[0,1],[0,1]] },
  petTurtle:   { band: [[10,4,'r'],[11,4,'P'],[12,4,'r'],[10,5,'R'],[11,5,'r']], bell: [12,5], tail: [[9,4,'r'],[8,5,'y']], frameOff: [[0,0],[0,1],[0,1],[0,1]] },
};

/* 18 只宠物的精准头顶锚点（用于圣诞帽、巫师帽、中秋金桂、元宵小汤圆、七夕小星发卡） */
const PET_HEAD_ANCHORS = {
  petA:        { x: 5,  y: 1, frameOff: [[0,0],[0,0],[0,0]] },
  petB:        { x: 4,  y: 2, frameOff: [[0,0],[0,0],[0,0]] },
  petRabbit:   { x: 8,  y: 3, frameOff: [[0,0],[0,0],[0,1],[0,1]] },
  petCorgi:    { x: 9,  y: 3, frameOff: [[0,0],[0,0],[0,1],[0,1],[0,0]] },
  petRedPanda: { x: 10, y: 2, frameOff: [[0,0],[0,0],[0,1],[0,1]] },
  petHedgehog: { x: 9,  y: 3, frameOff: [[0,0],[0,0],[0,1],[0,1]] },
  petFerret:   { x: 10, y: 2, frameOff: [[0,0],[0,0],[0,1],[0,1]] },
  petDuck:     { x: 6,  y: 1, frameOff: [[0,0],[0,0],[0,1]] },
  petCapybara: { x: 9,  y: 3, frameOff: [[0,0],[0,0],[0,1],[0,2]] },
  petPanda:    { x: 9,  y: 2, frameOff: [[0,0],[0,0],[-1,1],[-1,1]] },
  petFox:      { x: 10, y: 3, frameOff: [[0,0],[0,0],[-1,1],[-1,1]] },
  petPenguin:  { x: 5,  y: 1, frameOff: [[0,0],[0,0],[0,1],[0,1]] },
  petSquirrel: { x: 11, y: 3, frameOff: [[0,0],[0,0],[0,1],[0,1]] },
  petOtter:    { x: 9,  y: 2, frameOff: [[0,0],[0,0],[-1,1],[-1,1]] },
  petSheep:    { x: 11, y: 4, frameOff: [[0,0],[0,0],[0,1],[0,1]] },
  petFrog:     { x: 9,  y: 5, frameOff: [[0,0],[1,-3],[0,0],[0,0]] },
  petTit:      { x: 8,  y: 1, frameOff: [[0,0],[0,0],[0,1],[0,1]] },
  petTurtle:   { x: 12, y: 1, frameOff: [[0,0],[0,1],[0,1],[0,2]] },
};

function drawPetFestivalGear(g, p, img, frameIdx = 0, forceFest = null) {
  const fest = forceFest || activeSceneFestival();
  if (!fest || fest === 'none' || !img) return;
  const x0 = -(img.width >> 1);
  const y0 = -img.height;

  // 颈部类装扮：春节红围巾 / 端午五彩长命绳
  if (fest === 'spring' || fest === 'dragonboat') {
    const def = PET_SCARF_DEFS[p.spr];
    if (!def) return;
    const fo = def.frameOff[frameIdx] || def.frameOff[0] || [0, 0];
    const dx = fo[0], dy = fo[1];
    const fiveC = [festInk.r, festInk.y, festInk.u, festInk.W, festInk.v];
    def.band.forEach(([cx, cy, ck], idx) => {
      const col = fest === 'dragonboat' ? fiveC[idx % fiveC.length] : festInk[ck];
      px(g, x0 + cx + dx, y0 + cy + dy, col);
    });
    if (def.bell) {
      px(g, x0 + def.bell[0] + dx, y0 + def.bell[1] + dy, fest === 'dragonboat' ? festInk.v : festInk.y);
    }
    const flutter = p.state === 'walk' ? (Math.floor((p.anim || 0) * 8) % 2) : 0;
    def.tail.forEach(([tx, ty, tk], idx) => {
      const col = fest === 'dragonboat' ? (idx === 0 ? festInk.r : festInk.u) : festInk[tk];
      px(g, x0 + tx + dx, y0 + ty + dy - flutter, col);
    });
    return;
  }

  // 头顶类装扮：圣诞帽 / 万圣巫师帽 / 中秋小桂花 / 元宵小汤圆 / 七夕星发卡
  const head = PET_HEAD_ANCHORS[p.spr];
  if (!head) return;
  const fo = head.frameOff[frameIdx] || head.frameOff[0] || [0, 0];
  const hx = x0 + head.x + fo[0];
  const hy = y0 + head.y + fo[1];

  if (fest === 'christmas') {
    // 软乎乎红白毛球圣诞小帽
    rect(g, hx - 2, hy - 1, 5, 1, festInk.W);
    rect(g, hx - 1, hy - 2, 3, 1, festInk.r);
    rect(g, hx - 1, hy - 3, 2, 1, festInk.P);
    px(g, hx - 2, hy - 2, festInk.W); // 垂落毛球
  } else if (fest === 'halloween') {
    // 紫黑金扣尖尖小巫师帽
    rect(g, hx - 3, hy - 1, 7, 1, festInk.o);
    rect(g, hx - 2, hy - 2, 5, 1, festInk.z);
    px(g, hx, hy - 2, festInk.y); // 小金扣
    rect(g, hx - 1, hy - 3, 3, 1, festInk.Z);
    px(g, hx - 1, hy - 4, festInk.z);
  } else if (fest === 'midautumn') {
    // 耳旁/头顶一朵淡金小桂花（水豚头上已有橘子则贴在耳侧一点）
    const ox = p.spr === 'petCapybara' ? -2 : 0;
    px(g, hx + ox, hy - 1, festInk.e);
    px(g, hx + ox - 1, hy - 1, festInk.y);
    px(g, hx + ox, hy - 2, festInk.H);
    px(g, hx + ox + 1, hy - 1, festInk.y);
  } else if (fest === 'lantern') {
    // 圆滚滚小汤圆配粉花瓣发饰
    const ox = p.spr === 'petCapybara' ? -2 : 0;
    rect(g, hx + ox - 1, hy - 2, 3, 2, festInk.W);
    px(g, hx + ox, hy - 2, festInk.H);
    px(g, hx + ox + 1, hy - 2, festInk.D);
  } else if (fest === 'qixi') {
    // 微光银金小星发卡
    const ox = p.spr === 'petCapybara' ? -2 : 0;
    px(g, hx + ox, hy - 2, festInk.X);
    px(g, hx + ox - 1, hy - 1, festInk.D);
    px(g, hx + ox, hy - 1, festInk.H);
    px(g, hx + ox + 1, hy - 1, festInk.U);
  }
}

// Console artwork is also drawn before the decoration bundle arrives.
function sceneFestivalMark(g, x, y, fest, size = 1, ink = sceneFestivalColors[fest][2]) {
  const p = (dx, dy, w = 1, h = 1) => rect(g, x + dx * size, y + dy * size, w * size, h * size, ink);
  switch (fest) {
    case 'newyear': p(-2, 0, 5); p(0, -2, 1, 5); break;
    case 'spring': p(-2, -2); p(2, -2); p(-1, -1, 3, 3); p(-2, 2); p(2, 2); break;
    case 'lantern': p(-1, -2, 3, 1); p(-2, -1, 5, 2); p(-1, 1, 3, 1); p(0, 2, 1, 2); break;
    case 'qingming': p(-1, -2, 1, 3); p(0, 0, 1, 3); p(1, -1, 1, 3); p(2, -2, 1, 1); break;
    case 'laborday': p(-2, -2, 2, 2); p(1, -1, 2, 2); p(0, -1, 1, 4); break;
    case 'dragonboat': p(-3, 0, 7); p(-2, 1, 5); p(-1, 2, 3); p(2, -2, 2, 2); break;
    case 'qixi': p(-3, -1, 3, 2); p(1, -1, 3, 2); p(0, 0); p(-1, 2); p(1, 2); break;
    case 'midautumn': p(-1, -2, 3, 5); p(-2, -1, 5, 3); break;
    case 'nationalday': p(-3, -1, 2, 3); p(-2, 2); p(0, -1, 2, 3); p(1, 2); p(3, -1, 2, 3); break;
    case 'chongyang': p(-2, -1, 5, 3); p(-1, -2, 3, 5); p(-2, 2); p(2, -2); break;
    case 'halloween': p(-3, -2); p(3, -2); p(-2, -1, 5, 2); p(-1, 1, 3); break;
    case 'christmas': p(0, -3); p(-1, -1, 3); p(-2, 1, 5); p(0, 2); break;
  }
}
