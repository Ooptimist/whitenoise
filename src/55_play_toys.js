'use strict';
/* ---------- 11 种轻互动小道具：抚摸 / 零食 / 许愿 / 毛线球 / 泡泡 / 木哨 / 孔明灯 / 萤火棒 / 烟花 / 四季微风 / 风铃琴 ---------- */
const TOY_DEFS = [
  { id: 'pet', name: '抚摸', icon: 'i-heart', hint: '轻滑或点击宠物，冒出像素爱心' },
  { id: 'treat', name: '零食', icon: 'i-cookie', hint: '点击空地抛小零食吸引宠物来吃' },
  { id: 'wish', name: '许愿', icon: 'i-star', hint: '点击天空放出许愿流星与星尘' },
  { id: 'ball', name: '毛线球', icon: 'i-ball', hint: '扔出彩色毛线球，宠物会追着踢来踢去' },
  { id: 'bubble', name: '吹泡泡', icon: 'i-bubble', hint: '点击或拖动吹泡泡，点泡泡可“啵”戳破' },
  { id: 'whistle', name: '小木哨', icon: 'i-whistle', hint: '吹响木哨，召集全部宠物围过来坐下' },
  { id: 'lantern', name: '孔明灯', icon: 'i-lantern', hint: '夜放暖光孔明灯，白天放飞彩色气球' },
  { id: 'sparkler', name: '萤火棒', icon: 'i-wand', hint: '点击或轻划挥洒仙女火花与像素萤火虫' },
  { id: 'firework', name: '小烟花', icon: 'i-firework', hint: '点击天空绽放温柔像素小烟花' },
  { id: 'bigfirework', name: '大烟花', icon: 'i-bigfirework', hint: '点击天空绽放盛大多层像素烟花' },
  { id: 'breeze', name: '四季风', icon: 'i-breeze', hint: '吹起随四季变化的花瓣、枫叶或雪花风' },
  { id: 'chime', name: '风铃琴', icon: 'i-music', hint: '点击画面任意高度奏出治愈五声音阶' },
];

const toyState = {
  hearts: [],
  treats: [],
  crumbs: [],
  wishes: [],
  sparkles: [],
  balls: [],
  bubbles: [],
  whistles: [],
  lanterns: [],
  fireflies: [],
  rockets: [],
  fwParticles: [],
  fwFlashes: [],
  petals: [],
  notes: [],
  lastPetSound: 0,
  lastStrokeAt: 0,
  lastStrokeX: 0,
  lastStrokeY: 0,
  lastDragToyAt: 0,
};

function clearToyEffects() {
  for (const key of ['hearts', 'treats', 'crumbs', 'wishes', 'sparkles', 'balls', 'bubbles', 'whistles', 'lanterns', 'fireflies', 'rockets', 'fwParticles', 'fwFlashes', 'petals', 'notes']) {
    toyState[key].length = 0;
  }
}

function drawPixelHeart(g, cx, cy, main, hi, small = false) {
  const x = Math.round(cx), y = Math.round(cy);
  if (small) {
    px(g, x - 1, y - 1, main); px(g, x + 1, y - 1, main);
    rect(g, x - 1, y, 3, 1, main);
    px(g, x, y + 1, main);
    px(g, x - 1, y - 1, hi);
    return;
  }
  rect(g, x - 2, y - 2, 2, 1, main); rect(g, x + 1, y - 2, 2, 1, main);
  rect(g, x - 2, y - 1, 5, 2, main);
  rect(g, x - 1, y + 1, 3, 1, main);
  px(g, x, y + 2, main);
  px(g, x - 1, y - 1, hi);
}

function spawnPetHearts(x, y, count = 3) {
  const colors = [
    ['#ff6f91', '#ffd6e2'],
    ['#ff8fa3', '#fff0f4'],
    ['#f78fb3', '#ffe5ec'],
  ];
  for (let i = 0; i < count; i++) {
    const [main, hi] = colors[Math.floor(Math.random() * colors.length)];
    toyState.hearts.push({
      x: x + rand(-5, 5),
      y: y + rand(-4, 1),
      vy: rand(11, 18),
      vx: rand(-3, 3),
      phase: rand(TAU),
      age: 0,
      life: rand(0.95, 1.45),
      main,
      hi,
      small: i > 0 && Math.random() < 0.45,
    });
  }
  if (toyState.hearts.length > 42) toyState.hearts.splice(0, toyState.hearts.length - 42);
}

function petTouchReaction(pet, strong = false) {
  if (!pet || !pet.on) return;
  const img = SPR[pet.spr][0];
  const pose = petRenderPose(pet);
  pet.joyT = Math.max(pet.joyT || 0, strong ? 0.92 : 0.62);
  spawnPetHearts(pose.x, pose.y - img.height - 2, strong ? 3 : 2);
  const now = performance.now();
  if (now - toyState.lastPetSound > (strong ? 260 : 420)) {
    toyState.lastPetSound = now;
    AE.playPannedAccent('petHappy', pose.x);
  }
}

/* ---------- 2. 抛小零食 ---------- */
function summonPetsToTreat(treat) {
  if (!pets || !pets.length) return;
  const candidates = pets
    .filter(p => p.on && p.vis > 0.45 && dragPet !== p && !p.interaction?.holdForDrag && !p.treatTarget)
    .map(p => ({ p, d: Math.hypot(p.x - treat.tx, p.y - treat.ty) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, 2);
  for (const { p } of candidates) {
    interruptPetInteractions(p);
    standPet(p);
    p.treatTarget = treat;
    p.target = { x: treat.tx, y: treat.ty };
    p.react = 0;
    p.joyT = Math.max(p.joyT || 0, 0.35);
  }
}

function tossToyTreat(targetX, targetY, fromBag = false) {
  if (!scene) return null;
  const kinds = ['cookie', 'fish', 'berry'];
  const kind = kinds[Math.floor(Math.random() * kinds.length)];
  let sx, sy, s, startZ, arcZ, flight;
  if (fromBag) {
    /* 严格从袋口坐标 (targetX, targetY) 出发，顺着向左下倾斜的袋口按重力抛物线自然滑落到下方地面 */
    s = settle(targetX - rand(10, 16), targetY + rand(12, 18));
    sx = clamp(targetX, 6, W - 6);
    sy = s.y;
    startZ = clamp(Math.max(4, s.y - targetY), 4, 42);
    arcZ = 0;
    flight = clamp(0.20 + Math.sqrt(startZ) * 0.045, 0.24, 0.50);
  } else {
    s = settle(targetX, targetY);
    const fromLeft = s.x >= W / 2;
    sx = clamp(s.x + (fromLeft ? -36 : 36), 8, W - 8);
    sy = clamp(s.y - 10, 12, H - 8);
    startZ = 8;
    arcZ = 26;
    flight = 0.42;
  }
  const treat = {
    kind, x: sx, y: sy, tx: s.x, ty: s.y, sx, sy,
    z: startZ, startZ, arcZ, pour: fromBag,
    t: 0, flight, landed: false, bounceT: 0, age: 0, eaten: false,
  };
  toyState.treats.push(treat);
  if (toyState.treats.length > 6) {
    const old = toyState.treats.shift();
    for (const p of pets) if (p.treatTarget === old) p.treatTarget = null;
  }
  AE.playPannedAccent('treatToss', s.x);
  return treat;
}

function spawnTreatCrumbs(x, y, kind) {
  const palette = kind === 'fish' ? ['#dce9f2', '#95b2c4', '#ffffff']
    : kind === 'berry' ? ['#f0687d', '#ffb4c2', '#70bd64']
    : ['#edc07c', '#ba7d43', '#fff0c8'];
  for (let i = 0; i < 8; i++) {
    const a = rand(TAU), spd = rand(12, 34);
    toyState.crumbs.push({
      x, y: y - 2, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd * 0.45 - rand(10, 24),
      age: 0, life: rand(0.32, 0.56), color: palette[i % palette.length],
    });
  }
}

/* ---------- 3. 天空许愿 ---------- */
function launchSkyWish(clickX, clickY, dn) {
  const night = !dn || dn.dark > 0.22 || dn.lit > 0.25 || (scene?.night ?? 0) > 0.2;
  const x = clickX ?? rand(55, W - 75);
  const y = clickY ?? rand(14, 44);
  const dir = x > W * 0.55 ? -1 : 1;
  const vx = dir * rand(night ? 92 : 42, night ? 132 : 66);
  const vy = rand(night ? 26 : 10, night ? 46 : 22);
  toyState.wishes.push({
    x, y, vx, vy, night, age: 0, life: night ? rand(0.82, 1.12) : rand(1.0, 1.3), trail: [], burst: false,
  });
  const seedCount = night ? 10 : 9;
  for (let i = 0; i < seedCount; i++) {
    toyState.sparkles.push({
      x: x + rand(-8, 8), y: y + rand(-5, 5),
      vx: dir * rand(4, 18) + rand(-6, 6), vy: night ? rand(-6, 12) : rand(-14, 6),
      phase: rand(TAU), age: 0, life: rand(0.8, 1.75), night, dandelion: !night && i % 2 === 0,
    });
  }
  if (toyState.wishes.length > 8) toyState.wishes.shift();
  if (toyState.sparkles.length > 84) toyState.sparkles.splice(0, toyState.sparkles.length - 84);
  AE.playPannedAccent('wishStar', x, night);
  for (const p of pets) {
    if (p.on && p.vis > 0.5 && Math.random() < 0.65) {
      p.joyT = Math.max(p.joyT || 0, 0.55);
      p.facing = x < p.x ? -1 : 1;
    }
  }
}

/* ---------- 4. 毛线球 / 弹力皮球（点击已有毛线球即可消除，点其他空地则生成新球） ---------- */
function hitYarnBallAt(x, y) {
  for (let i = toyState.balls.length - 1; i >= 0; i--) {
    const b = toyState.balls[i];
    if (Math.hypot(x - b.x, y - (b.y - b.z - 3)) <= 9.5) return i;
  }
  return -1;
}

function dismissYarnBall(index) {
  const b = toyState.balls[index];
  if (!b) return false;
  toyState.balls.splice(index, 1);
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * TAU;
    toyState.crumbs.push({
      x: b.x, y: b.y - b.z - 3,
      vx: Math.cos(a) * rand(12, 24), vy: Math.sin(a) * rand(10, 20) - 8,
      age: 0, life: rand(0.24, 0.42), color: k % 2 ? b.hi : b.main,
    });
  }
  AE.playPannedAccent('bubblePop', b.x);
  return true;
}

function tossYarnBall(targetX, targetY, allowDismiss = true) {
  if (!scene) return;
  if (allowDismiss) {
    const hit = hitYarnBallAt(targetX, targetY);
    if (hit >= 0) {
      dismissYarnBall(hit);
      return;
    }
  }
  const s = settle(targetX, targetY);
  const palettes = [
    ['#e8647c', '#ff9eb0', '#a8364e'],
    ['#5bb5e8', '#a3deff', '#2e74a3'],
    ['#f0be4a', '#ffe38c', '#b57b24'],
    ['#75c96e', '#b7f0ad', '#3f8a3c'],
  ];
  const [main, hi, dark] = palettes[Math.floor(Math.random() * palettes.length)];
  const ball = {
    x: s.x, y: s.y, z: 22,
    vx: rand(-34, 34), vy: rand(-10, 10), vz: 28,
    spin: 0, age: 0, kickCd: 0, main, hi, dark,
  };
  toyState.balls.push(ball);
  if (toyState.balls.length > 4) toyState.balls.shift();
  AE.playPannedAccent('ballBounce', s.x, 0.85);
}

/* ---------- 5. 吹泡泡 ---------- */
function spawnSoapBubbles(x, y, count = 4) {
  /* 先检查是否点中已有泡泡 -> 亲手“啵”戳破！ */
  for (let i = toyState.bubbles.length - 1; i >= 0; i--) {
    const b = toyState.bubbles[i];
    if (Math.hypot(x - b.x, y - b.y) <= b.r + 5) {
      popSoapBubble(i);
      return true;
    }
  }
  const rims = ['#a5e8ff', '#ffc4e8', '#c6ffd9', '#dcd0ff'];
  for (let i = 0; i < count; i++) {
    toyState.bubbles.push({
      x: x + rand(-6, 6),
      y: y + rand(-4, 4),
      vx: rand(-9, 13),
      vy: -rand(9, 18),
      r: Math.random() < 0.4 ? 3 : 2,
      phase: rand(TAU),
      age: 0,
      life: rand(3.5, 6.2),
      rim: rims[Math.floor(Math.random() * rims.length)],
    });
  }
  if (toyState.bubbles.length > 26) toyState.bubbles.splice(0, toyState.bubbles.length - 26);
  AE.playPannedAccent('bubbleBlow', x);
  return false;
}

function popSoapBubble(index) {
  const b = toyState.bubbles[index];
  if (!b) return;
  toyState.bubbles.splice(index, 1);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + rand(-0.2, 0.2);
    toyState.crumbs.push({
      x: b.x, y: b.y, vx: Math.cos(a) * rand(14, 26), vy: Math.sin(a) * rand(14, 24) - 6,
      age: 0, life: rand(0.22, 0.38), color: k % 2 ? '#ffffff' : b.rim,
    });
  }
  AE.playPannedAccent('bubblePop', b.x);
}

/* ---------- 6. 集合小木哨 ---------- */
function blowPetWhistle(targetX, targetY) {
  if (!scene) return;
  const center = settle(targetX, targetY);
  toyState.whistles.push({ x: center.x, y: center.y - 4, age: 0, life: 0.95 });
  AE.playPannedAccent('whistleCall', center.x);
  const activePets = pets.filter(p => p.on && p.vis > 0.35 && dragPet !== p && !p.interaction?.holdForDrag);
  const total = activePets.length;
  activePets.forEach((p, idx) => {
    const ring = idx < 8 ? 0 : 1;
    const countInRing = ring === 0 ? Math.min(8, total) : Math.max(1, total - 8);
    const posInRing = ring === 0 ? idx : idx - 8;
    const angle = (posInRing / countInRing) * TAU + ring * 0.35;
    const rx = ring === 0 ? 15 : 26;
    const ry = ring === 0 ? 7 : 12;
    const dest = settle(center.x + Math.cos(angle) * rx, center.y + Math.sin(angle) * ry);
    interruptPetInteractions(p);
    standPet(p);
    p.treatTarget = null;
    p.alertT = 0.95;
    p.gatherSit = true;
    p.target = { x: dest.x, y: dest.y };
    p.react = 0;
  });
}

/* ---------- 7. 放飞孔明灯 / 气球 ---------- */
function releaseSkyLantern(x, y, dn) {
  const night = !dn || dn.dark > 0.18 || dn.lit > 0.22 || (scene?.night ?? 0) > 0.2;
  const colors = ['#ff7d8a', '#6bc6ff', '#ffd166', '#95e07b', '#cfa2ff'];
  toyState.lanterns.push({
    x: clamp(x, 14, W - 14),
    y: clamp(y, 24, H - 14),
    vx: rand(-4, 5),
    vy: -rand(7.5, 11.5),
    phase: rand(TAU),
    age: 0,
    life: rand(12, 18),
    night,
    color: colors[Math.floor(Math.random() * colors.length)],
  });
  if (toyState.lanterns.length > 10) toyState.lanterns.shift();
  AE.playPannedAccent('lanternLaunch', x);
  for (const p of pets) {
    if (p.on && p.vis > 0.5 && Math.hypot(p.x - x, p.y - y) < 85) {
      p.facing = x < p.x ? -1 : 1;
      p.joyT = Math.max(p.joyT || 0, 0.45);
    }
  }
}

/* ---------- 8. 萤火虫瓶 / 仙女棒 ---------- */
function spawnSparklerBurst(x, y, dense = true) {
  const sparkCount = dense ? 9 : 4;
  for (let i = 0; i < sparkCount; i++) {
    const a = rand(TAU), spd = rand(8, 28);
    toyState.sparkles.push({
      x: x + rand(-2, 2), y: y + rand(-2, 2),
      vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - rand(4, 12),
      phase: rand(TAU), age: 0, life: rand(0.35, 0.72), night: true, dandelion: false,
    });
  }
  const flyCount = dense ? 4 : 1;
  for (let i = 0; i < flyCount; i++) {
    toyState.fireflies.push({
      x: x + rand(-8, 8), y: y + rand(-6, 6),
      vx: rand(-12, 12), vy: rand(-8, 8),
      phase: rand(TAU), age: 0, life: rand(7, 12),
      color: Math.random() < 0.35 ? '#c4ff9e' : '#ffe885',
    });
  }
  if (toyState.fireflies.length > 28) toyState.fireflies.splice(0, toyState.fireflies.length - 28);
  const now = performance.now();
  if (now - toyState.lastDragToyAt > 110) {
    toyState.lastDragToyAt = now;
    AE.playPannedAccent('sparklerTouch', x);
  }
  /* 附近宠物好奇追光 */
  if (dense) {
    const near = pets.find(p => p.on && p.vis > 0.5 && dragPet !== p && !p.target && Math.hypot(p.x - x, p.y - y) < 75);
    if (near) {
      const s = settle(x, y);
      near.target = { x: s.x, y: s.y };
      near.joyT = Math.max(near.joyT || 0, 0.45);
    }
  }
}

/* ---------- 9. 迷你像素烟花 & 盛大多层大烟花 ---------- */
function launchMiniFirework(x, y) {
  const tx = clamp(x, 24, W - 24);
  const ty = clamp(y, 16, Math.round(H * 0.56));
  const palettes = [
    ['#ff7998', '#ffd1dc', '#fff6c4'],
    ['#75d6ff', '#d6f5ff', '#ffe285'],
    ['#ffd166', '#ff9f68', '#fff8d6'],
    ['#b892ff', '#f3c6ff', '#9ef0ff'],
    ['#86eb99', '#e5ffd6', '#ffe47a'],
  ];
  const palette = palettes[Math.floor(Math.random() * palettes.length)];
  const shapes = ['ring', 'willow', 'heart'];
  toyState.rockets.push({
    x: tx + rand(-10, 10),
    y: Math.min(H - 18, ty + rand(44, 72)),
    tx, ty,
    t: 0,
    dur: 0.26,
    sx: tx + rand(-10, 10),
    sy: Math.min(H - 18, ty + rand(44, 72)),
    palette,
    shape: shapes[Math.floor(Math.random() * shapes.length)],
    big: false,
  });
  AE.playPannedAccent('fireworkBoom', tx);
}

function launchBigFirework(x, y) {
  const tx = clamp(x, 36, W - 36);
  const ty = clamp(y, 18, Math.round(H * 0.44));
  const palettes = [
    ['#ff6b8b', '#ffd166', '#fff8d6', '#7ce8ff'],
    ['#68d4ff', '#c8a6ff', '#fff4b8', '#ff9ec4'],
    ['#ffd166', '#ff8c52', '#fffbe0', '#ff6384'],
    ['#7ef0a2', '#70d6ff', '#fff7ba', '#f5a6ff'],
    ['#c490ff', '#ff82b2', '#ffe88c', '#a8f0ff'],
  ];
  const palette = palettes[Math.floor(Math.random() * palettes.length)];
  const shapes = ['chrysanthemum', 'double', 'willow', 'heart'];
  const sx = tx + rand(-14, 14);
  const sy = Math.min(H - 12, ty + rand(62, 96));
  toyState.rockets.push({
    x: sx, y: sy, tx, ty,
    t: 0,
    dur: 0.36,
    sx, sy,
    palette,
    shape: shapes[Math.floor(Math.random() * shapes.length)],
    big: true,
  });
  AE.playPannedAccent('bigFireworkBoom', tx);
}

function explodeMiniFirework(r) {
  if (r.big) {
    /* 盛大多层大烟花：天空光晕 + 外层大花火拖尾 + 内层撞色花芯 + 延迟闪星 */
    toyState.fwFlashes.push({ x: r.tx, y: r.ty, age: 0, life: 0.48, color: r.palette[0], radius: 52 });
    const outerCount = r.shape === 'heart' ? 38 : 44;
    for (let i = 0; i < outerCount; i++) {
      let vx, vy;
      if (r.shape === 'heart') {
        const a = (i / outerCount) * TAU;
        const hx = 16 * Math.pow(Math.sin(a), 3);
        const hy = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a));
        vx = hx * 3.1;
        vy = hy * 3.1;
      } else {
        const a = (i / outerCount) * TAU + rand(-0.05, 0.05);
        const spd = r.shape === 'willow' ? rand(38, 66) : rand(48, 72);
        vx = Math.cos(a) * spd;
        vy = Math.sin(a) * spd;
      }
      toyState.fwParticles.push({
        x: r.tx, y: r.ty, vx, vy,
        age: 0, life: rand(1.25, 1.95),
        color: r.palette[i % 2],
        willow: r.shape === 'willow',
        big: true,
        trail: [],
      });
    }
    /* 内层撞色亮芯 */
    const innerCount = 20;
    for (let i = 0; i < innerCount; i++) {
      const a = (i / innerCount) * TAU + rand(-0.08, 0.08);
      const spd = r.shape === 'double' ? rand(26, 36) : rand(14, 28);
      toyState.fwParticles.push({
        x: r.tx, y: r.ty, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
        age: 0, life: rand(0.95, 1.45),
        color: r.palette[2 + (i % 2)],
        willow: false,
        big: true,
        trail: [],
      });
    }
    if (toyState.fwParticles.length > 260) toyState.fwParticles.splice(0, toyState.fwParticles.length - 260);
    for (const p of pets) {
      if (p.on && p.vis > 0.5) {
        p.facing = r.tx < p.x ? -1 : 1;
        p.joyT = Math.max(p.joyT || 0, 0.95);
      }
    }
    return;
  }
  const count = r.shape === 'heart' ? 22 : 24;
  for (let i = 0; i < count; i++) {
    let vx, vy;
    if (r.shape === 'heart') {
      const a = (i / count) * TAU;
      const hx = 16 * Math.pow(Math.sin(a), 3);
      const hy = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a));
      vx = hx * 1.45;
      vy = hy * 1.45;
    } else {
      const a = (i / count) * TAU + rand(-0.08, 0.08);
      const spd = r.shape === 'willow' ? rand(14, 32) : (i % 2 ? rand(26, 36) : rand(14, 22));
      vx = Math.cos(a) * spd;
      vy = Math.sin(a) * spd;
    }
    toyState.fwParticles.push({
      x: r.tx, y: r.ty, vx, vy,
      age: 0, life: rand(0.75, 1.35),
      color: r.palette[i % r.palette.length],
      willow: r.shape === 'willow',
      big: false,
      trail: null,
    });
  }
  if (toyState.fwParticles.length > 260) toyState.fwParticles.splice(0, toyState.fwParticles.length - 260);
  for (const p of pets) {
    if (p.on && p.vis > 0.5 && Math.random() < 0.7) {
      p.facing = r.tx < p.x ? -1 : 1;
      p.joyT = Math.max(p.joyT || 0, 0.65);
    }
  }
}

/* ---------- 10. 四季微风 ---------- */
function triggerSeasonBreeze(x, y) {
  const seasonIdx = scene?.seasons ? Math.round(farmSeasonPosition(state.season)) % 4 : 0;
  const count = 18;
  for (let i = 0; i < count; i++) {
    toyState.petals.push({
      x: x + rand(-26, 18),
      y: y + rand(-18, 18),
      vx: rand(24, 52),
      vy: rand(-12, 10),
      phase: rand(TAU),
      age: 0,
      life: rand(1.4, 2.7),
      season: seasonIdx,
      tone: i % 3,
    });
  }
  if (toyState.petals.length > 96) toyState.petals.splice(0, toyState.petals.length - 96);
  AE.playPannedAccent('breezeSweep', x);
}

/* ---------- 11. 随手风铃琴 ---------- */
function playToyChimeNote(x, y) {
  const noteIdx = Math.round((1 - clamp(y / H, 0, 1)) * 8);
  const colors = ['#ff8fa3', '#ffd166', '#8be8a8', '#7cd6ff', '#c9a4ff'];
  toyState.notes.push({
    x, y,
    vy: rand(12, 18),
    phase: rand(TAU),
    age: 0,
    life: 1.25,
    color: colors[noteIdx % colors.length],
    double: noteIdx % 2 === 1,
  });
  if (fx?.ripples) fx.ripples.push({ x, y, r: 2, max: 14, a: 0.85 });
  AE.playPannedAccent('chimePlay', x, noteIdx);
  for (const p of pets) {
    if (p.on && p.vis > 0.5 && Math.hypot(p.x - x, p.y - y) < 88) {
      p.facing = x < p.x ? -1 : 1;
      p.joyT = Math.max(p.joyT || 0, 0.52);
    }
  }
}

/* ---------- 每帧更新 ---------- */
function updateToyEffects(dt) {
  for (const p of pets) {
    if (p.joyT > 0) p.joyT = Math.max(0, p.joyT - dt);
    if (p.munchT > 0) p.munchT = Math.max(0, p.munchT - dt);
    if (p.alertT > 0) p.alertT = Math.max(0, p.alertT - dt);
    if (p.treatTarget && p.treatTarget.eaten) p.treatTarget = null;
    if (p.gatherSit && !p.target && p.state === 'idle') {
      p.gatherSit = false;
      p.state = 'sit';
      p.timer = rand(3.5, 6);
      p.joyT = Math.max(p.joyT || 0, 0.45);
    }
  }

  /* 爱心 */
  for (let i = toyState.hearts.length - 1; i >= 0; i--) {
    const h = toyState.hearts[i];
    h.age += dt;
    h.y -= h.vy * dt;
    h.x += (h.vx + Math.sin(h.age * 6 + h.phase) * 5) * dt;
    if (h.age >= h.life) toyState.hearts.splice(i, 1);
  }

  /* 零食 */
  for (let i = toyState.treats.length - 1; i >= 0; i--) {
    const tr = toyState.treats[i];
    tr.age += dt;
    if (!tr.landed) {
      tr.t = Math.min(1, tr.t + dt / tr.flight);
      const u = tr.t;
      tr.x = lerp(tr.sx, tr.tx, tr.pour ? Math.pow(u, 0.72) : u);
      tr.y = lerp(tr.sy, tr.ty, u);
      tr.z = tr.pour
        ? tr.startZ * (1 - u * u)
        : Math.sin(u * Math.PI) * (tr.arcZ ?? 26) + (1 - u) * (tr.startZ ?? 8);
      if (u >= 1) {
        tr.landed = true; tr.z = 0; tr.bounceT = tr.pour ? 0.20 : 0.24;
        summonPetsToTreat(tr);
      }
    } else {
      if (tr.bounceT > 0) {
        tr.bounceT = Math.max(0, tr.bounceT - dt);
        tr.z = Math.sin((1 - tr.bounceT / 0.24) * Math.PI) * 4;
      } else tr.z = 0;
      for (const p of pets) {
        if (!p.on || p.vis < 0.45 || dragPet === p) continue;
        if (Math.hypot(p.x - tr.x, p.y - tr.y) <= 9.5) {
          tr.eaten = true;
          p.facing = tr.x < p.x ? -1 : 1;
          p.target = null; p.treatTarget = null; p.state = 'idle'; p.timer = rand(1.4, 2.6);
          p.joyT = 0.95; p.munchT = 0.65;
          spawnTreatCrumbs(tr.x, tr.y, tr.kind);
          const pose = petRenderPose(p);
          spawnPetHearts(pose.x, pose.y - SPR[p.spr][0].height - 2, 3);
          AE.playPannedAccent('treatMunch', tr.x);
          break;
        }
      }
    }
    if (tr.eaten || tr.age > 26) {
      for (const p of pets) if (p.treatTarget === tr) p.treatTarget = null;
      toyState.treats.splice(i, 1);
    }
  }

  /* 毛线球：弹跳物理 + 宠物追踢接力 */
  for (let i = toyState.balls.length - 1; i >= 0; i--) {
    const b = toyState.balls[i];
    b.age += dt;
    b.kickCd = Math.max(0, b.kickCd - dt);
    const nx = b.x + b.vx * dt;
    const ny = b.y + b.vy * dt;
    if (walkable(nx, ny)) {
      b.x = nx; b.y = ny;
    } else {
      if (walkable(nx, b.y)) { b.x = nx; b.vy = -b.vy * 0.65; }
      else if (walkable(b.x, ny)) { b.y = ny; b.vx = -b.vx * 0.65; }
      else { b.vx = -b.vx * 0.65; b.vy = -b.vy * 0.65; }
    }
    if (b.z > 0 || b.vz > 0) {
      b.vz -= 160 * dt;
      b.z += b.vz * dt;
      if (b.z <= 0) {
        b.z = 0;
        if (Math.abs(b.vz) > 16) {
          b.vz = -b.vz * 0.56;
          AE.playPannedAccent('ballBounce', b.x, clamp(Math.abs(b.vz) / 60, 0.25, 0.8));
        } else b.vz = 0;
      }
    } else {
      const drag = Math.exp(-dt * 2.1);
      b.vx *= drag; b.vy *= drag;
    }
    b.spin += b.vx * dt * 0.3;

    /* 宠物追球 & 踢飞球 */
    let chasers = 0;
    for (const p of pets) {
      if (!p.on || p.vis < 0.45 || dragPet === p || p.interaction?.holdForDrag) continue;
      const dist = Math.hypot(p.x - b.x, p.y - b.y);
      if (dist <= 9 && b.z <= 5 && b.kickCd <= 0) {
        const dir = p.x <= b.x ? 1 : -1;
        b.vx = dir * rand(38, 66);
        b.vy = rand(-18, 18);
        b.vz = rand(26, 46);
        b.kickCd = 0.55;
        b.age = Math.min(b.age, 12);
        p.facing = dir;
        p.joyT = 0.65;
        spawnPetHearts(p.x, p.y - 12, 1);
        AE.playPannedAccent('ballBounce', b.x, 0.78);
      } else if (dist < 75 && chasers < 2 && !p.target && !p.treatTarget && b.age < 20) {
        chasers++;
        standPet(p);
        p.target = { x: b.x, y: b.y };
      }
    }
    if (b.age > 26) toyState.balls.splice(i, 1);
  }

  /* 泡泡：飘浮 + 宠物追拍 */
  for (let i = toyState.bubbles.length - 1; i >= 0; i--) {
    const b = toyState.bubbles[i];
    b.age += dt;
    b.x += (b.vx + Math.sin(b.age * 3 + b.phase) * 7) * dt;
    b.y += b.vy * dt;
    b.vx *= 0.99;
    let popped = false;
    for (const p of pets) {
      if (!p.on || p.vis < 0.45) continue;
      if (Math.hypot(p.x - b.x, (p.y - 8) - b.y) < 10 && b.age > 0.35) {
        p.joyT = Math.max(p.joyT || 0, 0.55);
        popSoapBubble(i);
        popped = true;
        break;
      }
    }
    if (!popped && (b.age >= b.life || b.y < -6)) {
      if (b.age >= b.life) popSoapBubble(i);
      else toyState.bubbles.splice(i, 1);
    }
  }

  /* 木哨声波 */
  for (let i = toyState.whistles.length - 1; i >= 0; i--) {
    toyState.whistles[i].age += dt;
    if (toyState.whistles[i].age >= toyState.whistles[i].life) toyState.whistles.splice(i, 1);
  }

  /* 孔明灯 / 气球 */
  for (let i = toyState.lanterns.length - 1; i >= 0; i--) {
    const l = toyState.lanterns[i];
    l.age += dt;
    l.x += (l.vx + Math.sin(l.age * 1.4 + l.phase) * 3.5) * dt;
    l.y += l.vy * dt;
    if (l.age >= l.life || l.y < -12) toyState.lanterns.splice(i, 1);
  }

  /* 萤火虫 */
  for (let i = toyState.fireflies.length - 1; i >= 0; i--) {
    const f = toyState.fireflies[i];
    f.age += dt;
    f.vx += Math.sin(f.age * 2.4 + f.phase) * 14 * dt;
    f.vy += Math.cos(f.age * 2.1 + f.phase * 1.3) * 10 * dt;
    f.vx = clamp(f.vx, -16, 16);
    f.vy = clamp(f.vy, -12, 12);
    f.x = clamp(f.x + f.vx * dt, 6, W - 6);
    f.y = clamp(f.y + f.vy * dt, 10, H - 8);
    if (f.age >= f.life) toyState.fireflies.splice(i, 1);
  }

  /* 烟花升空 + 绽放粒子 */
  for (let i = toyState.rockets.length - 1; i >= 0; i--) {
    const r = toyState.rockets[i];
    r.t += dt / r.dur;
    const u = Math.min(1, r.t);
    r.x = lerp(r.sx, r.tx, u);
    r.y = lerp(r.sy, r.ty, 1 - (1 - u) * (1 - u));
    if (Math.random() < 0.7) {
      toyState.sparkles.push({
        x: r.x, y: r.y + 1, vx: rand(-5, 5), vy: rand(6, 16),
        phase: rand(TAU), age: 0, life: 0.28, night: true, dandelion: false,
      });
    }
    if (u >= 1) {
      explodeMiniFirework(r);
      toyState.rockets.splice(i, 1);
    }
  }
  for (let i = toyState.fwFlashes.length - 1; i >= 0; i--) {
    toyState.fwFlashes[i].age += dt;
    if (toyState.fwFlashes[i].age >= toyState.fwFlashes[i].life) toyState.fwFlashes.splice(i, 1);
  }
  for (let i = toyState.fwParticles.length - 1; i >= 0; i--) {
    const p = toyState.fwParticles[i];
    p.age += dt;
    if (p.trail) {
      p.trail.unshift({ x: p.x, y: p.y });
      if (p.trail.length > (p.willow ? 7 : 5)) p.trail.pop();
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= p.big ? (p.willow ? 0.965 : 0.955) : (p.willow ? 0.96 : 0.94);
    p.vy = p.vy * (p.big ? 0.955 : 0.95) + (p.willow ? 26 : 18) * dt;
    if (p.age >= p.life) toyState.fwParticles.splice(i, 1);
  }

  /* 四季微风花瓣/落叶/雪花 */
  for (let i = toyState.petals.length - 1; i >= 0; i--) {
    const pt = toyState.petals[i];
    pt.age += dt;
    pt.x += (pt.vx + Math.sin(pt.age * 4 + pt.phase) * 9) * dt;
    pt.y += (pt.vy + Math.cos(pt.age * 3.2 + pt.phase) * 10 + 8) * dt;
    pt.vx *= 0.992;
    if (pt.age >= pt.life || pt.x > W + 8 || pt.y > H + 6) toyState.petals.splice(i, 1);
  }

  /* 风铃琴音符 */
  for (let i = toyState.notes.length - 1; i >= 0; i--) {
    const n = toyState.notes[i];
    n.age += dt;
    n.y -= n.vy * dt;
    n.x += Math.sin(n.age * 5 + n.phase) * 6 * dt;
    if (n.age >= n.life) toyState.notes.splice(i, 1);
  }

  /* 碎屑与星尘 */
  for (let i = toyState.crumbs.length - 1; i >= 0; i--) {
    const c = toyState.crumbs[i];
    c.age += dt;
    c.vy += 88 * dt;
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    if (c.age >= c.life) toyState.crumbs.splice(i, 1);
  }
  for (let i = toyState.wishes.length - 1; i >= 0; i--) {
    const w = toyState.wishes[i];
    w.age += dt;
    w.x += w.vx * dt;
    w.y += w.vy * dt;
    w.trail.unshift({ x: w.x, y: w.y });
    if (w.trail.length > (w.night ? 14 : 9)) w.trail.pop();
    if (Math.random() < dt * 26) {
      toyState.sparkles.push({
        x: w.x + rand(-1.5, 1.5), y: w.y + rand(-1.5, 1.5),
        vx: -w.vx * 0.08 + rand(-4, 4), vy: rand(-3, 7),
        phase: rand(TAU), age: 0, life: rand(0.42, 0.88), night: w.night, dandelion: false,
      });
    }
    if (!w.burst && w.age >= w.life * 0.85) {
      w.burst = true;
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * TAU;
        toyState.sparkles.push({
          x: w.x, y: w.y, vx: Math.cos(a) * rand(9, 18), vy: Math.sin(a) * rand(9, 18),
          phase: rand(TAU), age: 0, life: rand(0.45, 0.8), night: w.night, dandelion: false,
        });
      }
    }
    if (w.age >= w.life) toyState.wishes.splice(i, 1);
  }
  for (let i = toyState.sparkles.length - 1; i >= 0; i--) {
    const s = toyState.sparkles[i];
    s.age += dt;
    if (s.dandelion) {
      s.x += (s.vx + Math.sin(s.age * 3 + s.phase) * 7) * dt;
      s.y += (s.vy * 0.4 + Math.cos(s.age * 2.2 + s.phase) * 4) * dt;
    } else {
      s.x += s.vx * dt; s.y += s.vy * dt;
      s.vx *= 0.96; s.vy *= 0.96;
    }
    if (s.age >= s.life) toyState.sparkles.splice(i, 1);
  }
}

/* ---------- 地面层绘制（参与深度排序：零食 & 毛线球） ---------- */
function drawToyTreat(g, tr) {
  const x = Math.round(tr.x), y = Math.round(tr.y - tr.z);
  groundShadow(tr.x, tr.y + 1, tr.z > 8 ? 4 : 6, g);
  if (tr.kind === 'cookie') {
    rect(g, x - 2, y - 3, 5, 3, '#e8b873');
    rect(g, x - 1, y - 4, 3, 1, '#f5d293');
    rect(g, x - 1, y, 3, 1, '#b57b42');
    px(g, x - 1, y - 2, '#6a3e1f');
    px(g, x + 1, y - 3, '#6a3e1f');
    px(g, x, y - 1, '#6a3e1f');
  } else if (tr.kind === 'fish') {
    rect(g, x - 2, y - 2, 4, 2, '#c8dce8');
    px(g, x + 2, y - 3, '#89a8bc'); px(g, x + 2, y - 1, '#89a8bc');
    px(g, x - 1, y - 2, '#3d586e'); px(g, x, y - 2, '#eef7fc');
  } else {
    rect(g, x - 1, y - 3, 3, 3, '#e45c72');
    px(g, x - 1, y - 3, '#ffb8c5');
    px(g, x, y - 4, '#62b35b'); px(g, x + 1, y - 4, '#8ad176');
  }
}

function drawToyBall(g, b) {
  const x = Math.round(b.x), y = Math.round(b.y - b.z);
  groundShadow(b.x, b.y + 1, b.z > 10 ? 4 : 7, g);
  rect(g, x - 2, y - 5, 5, 5, b.main);
  rect(g, x - 1, y - 6, 3, 1, b.main);
  rect(g, x - 1, y, 3, 1, b.dark);
  rect(g, x - 3, y - 4, 1, 3, b.main);
  rect(g, x + 3, y - 4, 1, 3, b.dark);
  /* 滚动毛线纹理 */
  const s = Math.floor(Math.abs(b.spin)) % 3;
  px(g, x - 1 + s, y - 4, b.hi);
  px(g, x - 2 + s, y - 3, b.hi);
  px(g, x + 1 - (s % 2), y - 2, b.dark);
  px(g, x - 1, y - 5, '#ffffff');
}

/* ---------- 顶层发光与漂浮特效绘制 ---------- */
function drawToyWishesAndHearts(g) {
  g.save();
  /* 孔明灯（带真实暖光晕）与白天彩色气球 */
  for (const l of toyState.lanterns) {
    const fade = 1 - smooth01((l.age - l.life * 0.75) / (l.life * 0.25));
    const lx = Math.round(l.x), ly = Math.round(l.y);
    const shrink = l.age > l.life * 0.55;
    if (l.night) {
      const grad = g.createRadialGradient(lx, ly - 4, 1, lx, ly - 4, shrink ? 11 : 19);
      grad.addColorStop(0, `rgba(255, 208, 118, ${(0.36 * fade).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(255, 155, 65, 0)');
      g.fillStyle = grad;
      g.fillRect(lx - 19, ly - 23, 38, 38);
      g.globalAlpha = fade;
      if (shrink) {
        /* 远去缩小后仍保持上宽下略窄的柔美梯形（上5px -> 下3px） */
        rect(g, lx - 1, ly - 6, 3, 1, '#c95c24');
        rect(g, lx - 2, ly - 5, 5, 2, '#eb8038');
        rect(g, lx - 1, ly - 5, 3, 2, '#ffc366');
        rect(g, lx - 1, ly - 3, 3, 2, '#e37730');
        px(g, lx, ly - 2, '#fff4bd');
        rect(g, lx - 1, ly - 1, 3, 1, '#7a3c20');
      } else {
        /* 精致上宽下略窄梯形孔明灯（顶部圆顶5px -> 上半部7px -> 下半部5px，差距自然优雅） */
        rect(g, lx - 2, ly - 8, 5, 1, '#c95c24');
        rect(g, lx - 3, ly - 7, 7, 3, '#e87c34');
        rect(g, lx - 2, ly - 7, 5, 1, '#f59c48');
        rect(g, lx - 2, ly - 6, 5, 1, '#ffb559');
        rect(g, lx - 2, ly - 5, 5, 1, '#ffc96e');
        px(g, lx, ly - 5, '#ffe599');
        rect(g, lx - 2, ly - 4, 5, 3, '#e3742e');
        rect(g, lx - 1, ly - 4, 3, 1, '#ffd57a');
        rect(g, lx - 1, ly - 3, 3, 1, '#ffe89e');
        rect(g, lx - 1, ly - 2, 3, 1, '#fff6c9');
        px(g, lx, ly - 2, '#ffffff');
        rect(g, lx - 2, ly - 1, 5, 1, '#7a3c20');
        px(g, lx, ly - 1, '#ffbc5e');
      }
    } else {
      g.globalAlpha = fade;
      rect(g, lx - 2, ly - 5, 5, 4, l.color);
      rect(g, lx - 1, ly - 6, 3, 1, l.color);
      rect(g, lx - 1, ly - 1, 3, 1, l.color);
      px(g, lx - 1, ly - 5, '#ffffff');
      px(g, lx, ly, '#e6e8ec');
      px(g, lx, ly + 1, '#c5cbd4');
      px(g, lx + (Math.sin(l.age * 4) > 0 ? 1 : 0), ly + 2, '#c5cbd4');
    }
  }

  /* 大烟花盛放时的天空柔光晕 */
  for (const fl of toyState.fwFlashes) {
    const k = 1 - fl.age / fl.life;
    const rad = fl.radius * (0.6 + 0.5 * (fl.age / fl.life));
    const grad = g.createRadialGradient(fl.x, fl.y, 2, fl.x, fl.y, rad);
    grad.addColorStop(0, `rgba(255, 248, 224, ${(0.42 * k).toFixed(3)})`);
    grad.addColorStop(0.5, `rgba(255, 210, 170, ${(0.18 * k).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(255, 200, 160, 0)');
    g.fillStyle = grad;
    g.fillRect(fl.x - rad, fl.y - rad, rad * 2, rad * 2);
  }
  /* 迷你烟花 & 大烟花火箭与绽放花火 */
  for (const r of toyState.rockets) {
    g.globalAlpha = 1;
    px(g, r.x, r.y, '#ffffff');
    px(g, r.x, r.y + 1, r.palette[0]);
    if (r.big) {
      px(g, r.x - 1, r.y, '#fff5cc'); px(g, r.x + 1, r.y, '#fff5cc');
      px(g, r.x, r.y + 2, r.palette[1]);
    }
  }
  for (const p of toyState.fwParticles) {
    const k = 1 - p.age / p.life;
    const blink = p.age > p.life * 0.52 ? (Math.sin(p.age * 35) > 0 ? 1 : 0.28) : 1;
    if (p.trail) {
      for (let tIdx = p.trail.length - 1; tIdx >= 0; tIdx--) {
        const tp = p.trail[tIdx];
        const tk = (1 - tIdx / p.trail.length) * k * 0.65;
        g.globalAlpha = clamp(tk * blink, 0, 1);
        px(g, tp.x, tp.y, p.color);
      }
    }
    g.globalAlpha = clamp(k * blink, 0, 1);
    px(g, p.x, p.y, p.color);
    if (p.big && p.age < 0.35) {
      px(g, p.x, p.y - 1, '#ffffff');
      px(g, p.x + 1, p.y, p.color);
    } else if (p.age < 0.25) {
      px(g, p.x, p.y - 1, '#ffffff');
    }
  }

  /* 许愿流星 */
  for (const w of toyState.wishes) {
    const fade = 1 - smooth01((w.age - w.life * 0.65) / (w.life * 0.35));
    const headColor = w.night ? '#fffef0' : '#fff7c2';
    const midColor = w.night ? '#ffe38c' : '#ffd573';
    const tailColor = w.night ? '#9ad7ff' : '#fff5da';
    for (let i = w.trail.length - 1; i >= 0; i--) {
      const pt = w.trail[i];
      const k = 1 - i / Math.max(1, w.trail.length);
      g.globalAlpha = fade * k * (w.night ? 0.92 : 0.72);
      const col = i < 3 ? headColor : i < 8 ? midColor : tailColor;
      px(g, pt.x, pt.y, col);
      if (i < 4) px(g, pt.x, pt.y - 1, midColor);
    }
    g.globalAlpha = fade;
    const hx = Math.round(w.x), hy = Math.round(w.y);
    px(g, hx, hy, '#ffffff');
    px(g, hx - 1, hy, headColor); px(g, hx + 1, hy, headColor);
    px(g, hx, hy - 1, headColor); px(g, hx, hy + 1, headColor);
    if (w.age < w.life * 0.8) {
      g.globalAlpha = fade * 0.55;
      px(g, hx - 2, hy, midColor); px(g, hx + 2, hy, midColor);
      px(g, hx, hy - 2, midColor); px(g, hx, hy + 2, midColor);
    }
  }

  /* 萤火棒撒出的像素萤火虫 */
  for (const f of toyState.fireflies) {
    const fade = 1 - smooth01((f.age - f.life * 0.75) / (f.life * 0.25));
    const pulse = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(f.age * 5.2 + f.phase));
    const fx0 = Math.round(f.x), fy0 = Math.round(f.y);
    g.globalAlpha = fade * pulse * 0.35;
    rect(g, fx0 - 1, fy0 - 1, 3, 3, f.color);
    g.globalAlpha = fade * pulse;
    px(g, fx0, fy0, '#ffffff');
  }

  /* 星尘与蒲公英 */
  for (const s of toyState.sparkles) {
    const k = 1 - s.age / s.life;
    const twinkle = 0.55 + 0.45 * Math.sin(s.age * 16 + s.phase);
    g.globalAlpha = clamp(k * twinkle, 0, 1);
    const sx = Math.round(s.x), sy = Math.round(s.y);
    if (s.dandelion) {
      px(g, sx, sy, '#ffffff'); px(g, sx, sy + 1, '#f4ecc8');
      px(g, sx - 1, sy - 1, '#fffef5'); px(g, sx + 1, sy - 1, '#fffef5');
    } else {
      px(g, sx, sy, s.night ? '#fff4be' : '#ffffff');
    }
  }

  /* 四季微风花瓣/落叶/雪花 */
  const breezeColors = [
    ['#ffb3c6', '#ffd6e2', '#ff8fab'],
    ['#ffffff', '#eef7d4', '#fff5ba'],
    ['#e67346', '#f2b149', '#d14b3e'],
    ['#ffffff', '#d8efff', '#b8deff'],
  ];
  for (const pt of toyState.petals) {
    const fade = 1 - smooth01((pt.age - pt.life * 0.7) / (pt.life * 0.3));
    g.globalAlpha = clamp(fade, 0, 1);
    const col = breezeColors[pt.season][pt.tone];
    const px0 = Math.round(pt.x), py0 = Math.round(pt.y);
    px(g, px0, py0, col);
    if (pt.season === 2 || pt.season === 0) px(g, px0 + 1, py0 + (Math.sin(pt.age * 7) > 0 ? 1 : 0), col);
  }

  /* 肥皂泡泡 */
  for (const b of toyState.bubbles) {
    const bx = Math.round(b.x), by = Math.round(b.y);
    const r = b.r;
    g.globalAlpha = 0.24;
    rect(g, bx - r + 1, by - r + 1, r * 2 - 1, r * 2 - 1, b.rim);
    g.globalAlpha = 0.85;
    rect(g, bx - r + 1, by - r, r * 2 - 1, 1, b.rim);
    rect(g, bx - r + 1, by + r, r * 2 - 1, 1, b.rim);
    rect(g, bx - r, by - r + 1, 1, r * 2 - 1, b.rim);
    rect(g, bx + r, by - r + 1, 1, r * 2 - 1, b.rim);
    g.globalAlpha = 1;
    px(g, bx - r + 1, by - r + 1, '#ffffff');
  }

  /* 木哨扩音声波 + 宠物头顶感叹号 */
  for (const w of toyState.whistles) {
    const k = w.age / w.life;
    g.globalAlpha = (1 - k) * 0.8;
    g.strokeStyle = '#fff5b8';
    g.lineWidth = 1;
    g.beginPath();
    g.arc(w.x, w.y, 4 + k * 28, 0, TAU);
    g.stroke();
  }
  for (const p of pets) {
    if (!p.on || p.vis < 0.4 || !(p.alertT > 0)) continue;
    const pose = petRenderPose(p);
    const ax = Math.round(pose.x), ay = Math.round(pose.y - SPR[p.spr][0].height - 6);
    g.globalAlpha = clamp(p.alertT * 2, 0, 1);
    rect(g, ax, ay - 3, 1, 3, '#fff5a8');
    px(g, ax, ay + 1, '#fff5a8');
  }

  /* 彩色像素音符 */
  for (const n of toyState.notes) {
    const fade = 1 - smooth01((n.age - n.life * 0.65) / (n.life * 0.35));
    g.globalAlpha = clamp(fade, 0, 1);
    const nx = Math.round(n.x), ny = Math.round(n.y);
    rect(g, nx, ny - 4, 1, 4, n.color);
    rect(g, nx - 1, ny - 1, 2, 2, n.color);
    if (n.double) {
      rect(g, nx + 1, ny - 4, 3, 1, n.color);
      rect(g, nx + 3, ny - 3, 1, 3, n.color);
      rect(g, nx + 2, ny, 2, 2, n.color);
    } else {
      px(g, nx + 1, ny - 4, n.color);
      px(g, nx + 2, ny - 3, n.color);
    }
  }

  /* 零食碎屑 */
  for (const c of toyState.crumbs) {
    g.globalAlpha = clamp(1 - c.age / c.life, 0, 1);
    px(g, c.x, c.y, c.color);
  }

  /* 漂浮像素爱心 */
  for (const h of toyState.hearts) {
    const fadeIn = smooth01(h.age / 0.14);
    const fadeOut = 1 - smooth01((h.age - h.life * 0.6) / (h.life * 0.4));
    g.globalAlpha = clamp(fadeIn * fadeOut, 0, 1);
    drawPixelHeart(g, h.x, h.y, h.main, h.hi, h.small);
  }
  g.restore();
}
