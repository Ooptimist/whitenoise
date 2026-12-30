'use strict';
/* ---------- 画面：动态效果全部由程序生成 ---------- */
// 相同 RGB 只查找一次最近颜色；重复颜色仍取调色板中首次出现的位置。
const quantizedColors = new Map();
PAL_RGB.forEach((p, k) => {
  const rgb = (p[0] << 16) | (p[1] << 8) | p[2];
  if (!quantizedColors.has(rgb)) quantizedColors.set(rgb, k);
});
// Preserve the original index pass's last-match semantics for palette aliases.
const paletteIndex = PAL_RGB.map((rgb, i) =>
  PAL_RGB.findLastIndex(p => p[0] === rgb[0] && p[1] === rgb[1] && p[2] === rgb[2]));
function readBackdrop(g) {
  const img = g.getImageData(0, 0, W, H), d = img.data;
  const idx = new Uint16Array(W * H), alpha = new Uint8Array(W * H);
  for (let i = 0, n = 0; i < d.length; i += 4, n++) {
    const opaque = d[i + 3] >= 128;
    const rgb = opaque ? (d[i] << 16) | (d[i + 1] << 8) | d[i + 2] : 0;
    let best = quantizedColors.get(rgb);
    if (best === undefined) {
      const r = rgb >> 16, green = rgb >> 8 & 255, b = rgb & 255;
      let bd = Infinity;
      for (let k = 0; k < PAL_RGB.length; k++) {
        const p = PAL_RGB[k];
        const dd = (p[0]-r)**2 + (p[1]-green)**2 + (p[2]-b)**2;
        if (dd < bd) { bd = dd; best = k; }
      }
      if (quantizedColors.size < 65536) quantizedColors.set(rgb, best);
    }
    idx[n] = paletteIndex[best];
    alpha[n] = opaque ? 255 : 0;
  }
  return [alpha,idx];
}

/* ---------- 底图：雨天 / 晴天各一张 ----------
   默认用 4x4 有序抖动切换。使用连续天色的场景直接混合雨晴颜色。
   画完后把每个像素记成「调色板第几号」，这样换时刻只需要换一张颜色表（见 40_daynight.js） */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const bg = makeCanvas(W, H), bgWet = makeCanvas(W, H), bgDry = makeCanvas(W, H);
/* skyLayer：太阳、月亮、星星先画在这里，再用 skyMask（物品部分不透明）把被挡住的地方擦掉，最后叠到底图上 */
const skyLayer = makeCanvas(W, H), skyMask = makeCanvas(W, H);
let wetAlpha = null, dryAlpha = null, wetIdx = null, dryIdx = null, outImg = null, bgKey = '';
let skyPixels = null;
// 前台保留最近四个场景的静态底图，昼夜、天气和季节仍由 drawBg 实时计算。
const scenePaintCache = new Map();

// A scene also owns shadow and pet masks outside the backdrop map. Otherwise
// traversing the catalog leaves every canvas and per-pixel mask alive.
function trimScenePaintCache(limit) {
  while (scenePaintCache.size > limit) {
    const oldest = scenePaintCache.keys().next().value;
    scenePaintCache.delete(oldest);
    if (oldest.petOcclusion) oldest.petMasks = null;
    for (const c of oldest.casters || []) c.own = c.block = c.xs = c.ys = null;
    // A rebuilt seasonal silhouette must repopulate the new mask arrays.
    if (oldest === FARM) farmSeasonCasterCrown = null;
    if (oldest === CAMP) campSeasonTreePose = '';
    if (oldest === GARDEN || oldest === POND) seasonTreePose = '';
  }
}

function paintScene(scene) {
  const cached = scenePaintCache.get(scene);
  if (cached) {
    scenePaintCache.delete(scene);
    scenePaintCache.set(scene, cached);
    ({ wetAlpha, dryAlpha, wetIdx, dryIdx, skyPixels } = cached);
    if (cached.mask) skyMask.g.putImageData(cached.mask, 0, 0);
    bgKey = '';
    return;
  }
  const R = () => seeded(scene.seed);
  bgWet.g.clearRect(0, 0, W, H);
  scene.paint(bgWet.g, R(), false);
  [wetAlpha,wetIdx] = readBackdrop(bgWet.g);
  if (scene.wetBg) {
    bgDry.g.clearRect(0, 0, W, H);
    scene.paint(bgDry.g, R(), true);
    [dryAlpha,dryIdx] = readBackdrop(bgDry.g);
  } else {
    dryAlpha = wetAlpha;
    dryIdx = wetIdx;
  }
  /* 有昼夜的场景：再画一张只有物品、没有天空的图当遮罩，太阳月亮画在它后面 */
  if (scene.daynight) {
    skyMask.g.clearRect(0, 0, W, H);
    scene.paint(skyMask.g, R(), true, 'mask');
  }
  const mask = scene.daynight || scene.skyGradient ? skyMask.g.getImageData(0, 0, W, H) : null;
  skyPixels = scene.skyGradient ? mask.data : null;
  buildCasters(scene);
  if (scene.petOcclusion && !scene.petMasks) {
    scene.petMasks = buildPetMasks(scene).filter(mask => !scene.seasons || mask.id !== 'tree');
  }
  scenePaintCache.set(scene, { wetAlpha, dryAlpha, wetIdx, dryIdx, skyPixels, mask });
  trimScenePaintCache(4);
  bgKey = '';
}
/* level：0 全晴，16 全雨。table 是这个时刻的颜色表（tkey 用来判断表有没有变），不传就用调色板原色 */
function drawBg(scene, level, table, tkey, skyRain = level / 16, dn) {
  const skyStep = scene.skyGradient ? Math.round(skyRain * 64) : 0;
  const key = level + '|' + (table ? tkey : '') + '|' + skyStep;
  if (key === bgKey) return;
  bgKey = key;
  const T = table ? table : IDENT;
  const snow = dn?.snowTable;
  const rain = level / 16;
  const gradient = scene.skyGradient;
  const skyColors = dn?.outside?.table ?? T;
  const stops = gradient && gradient.dry.map((key, i) => {
    const d = PAL_KEYS.indexOf(key) * 3, w = PAL_KEYS.indexOf(gradient.wet[i]) * 3;
    return [0, 1, 2].map(c => lerp(skyColors[d + c], skyColors[w + c], skyStep / 64));
  });
  outImg = outImg || bg.g.createImageData(W, H);
  const o = outImg.data, a = wetAlpha, b = dryAlpha;
  for (let y = 0, i = 0, n = 0; y < H; y++) {
    const row = (y & 3) * 4;
    let sky;
    if (stops) {
      const top = gradient.y0 ?? 0, bottom = gradient.y1 ?? scene.groundY;
      const t = clamp((y - top) / (bottom - top), 0, 1) * 2;
      const segment = Math.min(1, Math.floor(t));
      sky = stops[segment].map((c, channel) => lerp(c, stops[segment + 1][channel], t - segment));
    }
    for (let x = 0; x < W; x++, i += 4, n++) {
      if (sky && (!a[n] || !b[n] || !skyPixels[i + 3] || wetIdx[n] !== dryIdx[n])) {
        const dryColors=snow?snowMaterialTable(dn,dryIdx[n],n):T;
        const wetColors=snow?snowMaterialTable(dn,wetIdx[n],n):T;
        for (let c = 0; c < 3; c++) {
          o[i + c] = lerp(b[n] ? dryColors[dryIdx[n] * 3 + c] : sky[c],
            a[n] ? wetColors[wetIdx[n] * 3 + c] : sky[c], rain);
        }
        o[i + 3] = 255;
        continue;
      }
      const wet = level > BAYER[row + (x & 3)], s = wet ? wetIdx[n] : dryIdx[n];
      const colors=snow?snowMaterialTable(dn,s,n):T;
      o[i] = colors[s * 3]; o[i + 1] = colors[s * 3 + 1]; o[i + 2] = colors[s * 3 + 2]; o[i + 3] = wet ? a[n] : b[n];
    }
  }
  bg.g.putImageData(outImg, 0, 0);
}

/* ---------- 每个场景一份的效果状态 ---------- */
function createEffects(scene) {
  const rain=scene.sources.find(def=>def.id==='rain');
  const wet=rain&&rain.defaultOn!==false?1:0;
  const fx = { drops: [], splashes: [], sparks: [], smoke: [], flies: [], leaves: [], ripples: [], notes: [], chirps: [], snow: [], petals: [], koi: [], wet, rainI: wet, windI: 1 };
  fx.snowfall=0;fx.weatherView=createWeatherView(scene.weatherProfile);
  fx.animals = createSceneAnimals(scene.animals);
  if (scene.id === 'farm') {
    fx.rainI = 0;
    fx.farm = {
      flowers: farmSeasonFlowerPoints.map(([x, y]) => ({ x, y, bend: 0, target: 0 })),
      splashes: [], puddles: scene.puddles.map(() => .22), roofWet: .16, cloudCover: .12, runoff: [],
      eaves: scene.rainRoofs.flatMap((roof, i) => roof.floors.map((floor, j) => ({
        roof, floor, side: j === 0 ? -1 : 1, puddle: j === 1 ? roof.puddle : undefined,
        timer: .2 * i + .55 * j,
      }))),
      wind: 0, chimeBend: 0, chimeCooldown: 0, wellAge: 0, shelter: 0,
      cat: { window: 0, wait: farmCatWait(), route: null },
      worm: { x: 273, y: 130, visible: false, wait: farmWormWait(), hunter: null },
      yard: createFarmYard(),
    };
  }
  if (scene.environment) {
    fx.environment = scene.environment.create();
    if (fx.environment.cloudCover !== undefined) fx.rainI = 0;
  }
  if (scene.rain) for (let i = 0; i < 120; i++) fx.drops.push(newDrop(true, i));
  /* 雪花落在 scene.snow [x, y, 宽, 高] 这块区域里（比如木屋的窗户） */
  if (scene.snow) for (let i = 0; i < 110; i++) fx.snow.push(newFlake(true, i, scene.snow));
  /* 落樱：有风才会有新的花瓣，没风时剩下的花瓣落完就停 */
  if (scene.petals) for (let i = 0; i < 46; i++) fx.petals.push(newPetal(true));
  /* 锦鲤在 scene.koi { cx, cy, rx, ry } 这片水面里游 */
  if (scene.koi) for (let i = 0; i < (scene.koi.n || 3); i++) fx.koi.push({ x: scene.koi.cx + rand(-20, 20), y: scene.koi.cy + rand(-6, 6), a: rand(TAU), da: rand(-.6, .6), sp: rand(3, 7), t: rand(3), kind: i % 3 });
  /* 萤火虫在 scene.flies [最上面一行, 最下面一行] 这片区域里飞，天黑才看得见 */
  fx.fliesBox = scene.flies || [100, 156];
  if (scene.flies) for (let i = 0; i < (scene.flyCount ?? 22); i++) fx.flies.push({ x: rand(10, W - 10), y: rand(scene.flies[0], scene.flies[1]), p: rand(TAU), f: rand(0.6, 1.4) });
  /* th：每片叶子起风阈值，风越小能吹动的叶子越少 */
  if (scene.wind) for (let i = 0; i < 12; i++) fx.leaves.push({ x: rand(W), y: rand(40, 150), vy: rand(8, 14), p: rand(TAU), th: i / 12 });
  return fx;
}
/* 新雨滴停在云里（y 为负），轮到它才会往下落：这样下雨是从天上开始、雨停是地面先停 */
function newDrop(inAir, i) {
  return { i, x: rand(-10, W), y: inAir ? rand(-H, H) : -rand(5, 70), len: randi(3, 6), sp: rand(190, 260), gy: rand(96, 176) };
}
/* 雪花：坐标是相对 snow 区域的，规则和雨滴一样（y 为负 = 还在天上等着） */
function newFlake(inAir, i, box) {
  return { i, x: rand(0, box[2]), y: inAir ? rand(-box[3], box[3]) : -rand(2, box[3]), v: rand(9, 20), p: rand(TAU) };
}
function newPetal(inAir) {
  return { x: rand(-6, W), y: inAir ? rand(-20, 160) : -rand(2, 40), v: rand(9, 15), p: rand(TAU), gy: rand(96, 172), kind: Math.random() < 0.5 ? 0 : 1 };
}

function updateEffects(fx, scene, dt, t, paint2d = true) {
  // Persistent 2D particles can wait. Still expire transient effects queued
  // by audio events and scene scripts while the canvas is hidden.
  if (paint2d && scene.rain) {
    const n = Math.round(fx.drops.length * fx.rainI);
    for (const d of fx.drops) {
      if (d.i >= n && d.y < 0) continue;
      d.y += d.sp * dt; d.x += d.sp * 0.12 * dt;
      if (d.y > d.gy) {
        if (d.i < n && Math.random() < 0.35) fx.splashes.push({ x: d.x, y: d.gy, t: 0 });
        Object.assign(d, newDrop(false, d.i));
      }
    }
  }
  for (let i = fx.splashes.length - 1; i >= 0; i--) if ((fx.splashes[i].t += dt) > 0.24) fx.splashes.splice(i, 1);
  if (paint2d && fx.snow.length) {
    const box = scene.snow, n = Math.round(fx.snow.length * fx.snowfall);
    for (const f of fx.snow) {
      if (f.i >= n && f.y < 0) continue;
      if (f.i < n && f.y < -box[3]) Object.assign(f, newFlake(false, f.i, box));
      f.y += f.v * dt; f.x += (Math.sin(t * 2 + f.p) * 4 + fx.windI * 9) * dt;
      if (f.x > box[2] + 2) f.x -= box[2] + 4;
      if (f.y > box[3]) Object.assign(f, f.i < n ? newFlake(false, f.i, box) : { y: -999 });
    }
  }
  if (paint2d && fx.petals.length) {
    /* 落樱：风越大花瓣越多、飘得越斜；落到地上的那一片换成新的从枝头飘下来，没风就不再补（停在枝头等风） */
    const n = Math.round(fx.petals.length * fx.windI);
    for (let i = 0; i < fx.petals.length; i++) {
      const p = fx.petals[i];
      if (p.y < -50) { if (i < n) Object.assign(p, newPetal(false)); else continue; }
      if (p.y > p.gy || p.x > W + 6) { Object.assign(p, i < n ? newPetal(false) : { y: -999 }); continue; }
      p.y += p.v * dt; p.x += (5 + Math.sin(t * 1.8 + p.p) * 11) * dt;
    }
  }
  for (const k of fx.koi) {
    /* 锦鲤：慢悠悠地拐弯，快游到水边就转回来 */
    const q = scene.koi;
    k.t -= dt;
    if (k.t <= 0) { k.t = rand(1, 4); k.da = rand(-1.2, 1.2); }
    const ex = (k.x - q.cx) / q.rx, ey = (k.y - q.cy) / q.ry;
    if (ex * ex + ey * ey > 0.6) k.a = Math.atan2(-ey, -ex) + rand(-0.4, 0.4);
    else k.a += k.da * dt;
    k.x += Math.cos(k.a) * k.sp * dt; k.y += Math.sin(k.a) * k.sp * dt * 0.5;
  }
  for (let i = fx.sparks.length - 1; i >= 0; i--) {
    const s = fx.sparks[i];
    s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy -= 6 * dt;
    if (s.t > s.life) fx.sparks.splice(i, 1);
  }
  for (let i = fx.smoke.length - 1; i >= 0; i--) {
    const s = fx.smoke[i];
    s.t += dt; s.y -= s.vy * dt;
    s.x += (Math.sin(t * 1.5 + s.p) * 3 + (fx.farm?.wind ?? fx.environment?.wind ?? 0) * 14) * dt;
    if (s.t > s.life) fx.smoke.splice(i, 1);
  }
  if (paint2d) for (const f of fx.flies) {
    f.p += dt * f.f; f.x += Math.sin(f.p * 0.9) * 6 * dt; f.y += Math.cos(f.p * 1.3) * 4 * dt;
    f.x = clamp(f.x, 8, W - 8); f.y = clamp(f.y, fx.fliesBox[0], fx.fliesBox[1]);
  }
  /* 没有风时叶子只会往下飘、落地，不再有新的叶子 */
  if (paint2d) for (const l of fx.leaves) {
    if (l.y > 158) {
      if (l.th < fx.windI) { l.y = rand(20, 60); l.x = rand(-20, W - 40); }
      continue;
    }
    const k = l.th < fx.windI ? 1 : 0.15;
    l.y += l.vy * (l.th < fx.windI ? 1 : 1.6) * dt; l.x += (10 + Math.sin(t * 2 + l.p) * 8) * k * dt;
    if (l.x > W + 4) l.y = 999;
  }
  for (let i = fx.notes.length - 1; i >= 0; i--) {
    const n = fx.notes[i];
    n.t += dt; n.y -= 7 * dt; n.x += Math.sin(n.t * 4) * 5 * dt;
    if (n.t > 2.2) fx.notes.splice(i, 1);
  }
  for (let i = fx.chirps.length - 1; i >= 0; i--) if ((fx.chirps[i].t += dt) > 0.4) fx.chirps.splice(i, 1);
  for (let i = fx.ripples.length - 1; i >= 0; i--) {
    const r = fx.ripples[i];
    r.r += 14 * dt; r.a -= 1.6 * dt;
    if (r.a <= 0 || r.r > r.max) fx.ripples.splice(i, 1);
  }
}

/* k：火势 0~1，越小火苗越矮 */
function drawFlame(g, x, y, t, big, k) {
  const n = big ? 9 : 7, amp = (big ? 17 : 12) * k;
  for (let i = 0; i < n; i++) {
    const off = i - (n - 1) / 2, kk = 1 - Math.abs(off) / ((n - 1) / 2);
    const h = Math.max(1, Math.round(amp * (0.35 + 0.65 * kk) * (0.75 + 0.25 * Math.sin(t * 9 + i * 1.7) + 0.12 * Math.sin(t * 23 + i))));
    const cx = x + off, hO = Math.round(h * 0.55), hY = Math.round(h * 0.3);
    rect(g, cx, y - h, 1, h, PAL.r);
    if (hO > 0) rect(g, cx, y - hO, 1, hO, PAL.e);
    if (hY > 0) rect(g, cx, y - hY, 1, hY, PAL.y);
  }
  return amp;
}
function drawFire(g, x, y, t, big, fx, rate, dt, k) {
  const amp = drawFlame(g, x, y, t, big, k);
  if (Math.random() < rate * dt) fx.sparks.push({ x: x + rand(-2, 2) * (big ? 1.6 : 1), y: y - amp * 0.6, vx: rand(-6, 6), vy: -rand(18, 30), t: 0, life: rand(0.6, 1.3) });
  for (const s of fx.sparks) if (s.x > x - 20 && s.x < x + 20 && s.y > y - 60 && s.y < y + 5) px(g, s.x, s.y, s.t > s.life * 0.6 ? PAL.e : PAL.y);
}
/* 柴堆上的炭火：ember 1 是烧得正旺，逐渐降到 0 就冷成灰 */
function drawEmbers(g, x, y, ember, t) {
  const pts = [[-4, -1], [2, -2], [5, -1], [-1, -2], [1, 0], [-6, 0]];
  pts.forEach(([ox, oy], i) => {
    let c;
    if (ember <= 0.03) c = (i % 2) ? PAL.n : PAL.m;
    else {
      const hot = (0.5 + 0.5 * Math.sin(t * (2 + i * 0.7) + i * 2.1)) * ember;
      c = hot > 0.6 ? PAL.y : hot > 0.3 ? PAL.e : PAL.r;
    }
    px(g, x + ox, y + oy, c);
  });
}

function drawEffects(g, scene, fx, t) {
  if (scene.rain) {
    const n = Math.round(fx.drops.length * fx.rainI);
    g.fillStyle = 'rgba(205,220,235,0.45)';
    for (const d of fx.drops) if (d.i < n) g.fillRect(d.x | 0, d.y | 0, 1, d.len);
    g.fillStyle = PAL.c;
    for (const s of fx.splashes) {
      const k = s.t < 0.12 ? 1 : 2;
      g.fillRect((s.x - k) | 0, s.y | 0, 1, 1); g.fillRect((s.x + k) | 0, s.y | 0, 1, 1);
    }
  }
  if (scene.wind) {
    g.fillStyle = scene.leafColor || PAL.l;
    for (const l of fx.leaves) if (l.y <= 158) g.fillRect(l.x | 0, l.y | 0, (Math.sin(t * 4 + l.p) > 0) ? 2 : 1, 1);
  }
  /* 虫鸣时草丛里闪的小光点 */
  for (const c of fx.chirps) {
    if (c.t < 0) continue;
    g.globalAlpha = clamp(1 - c.t / 0.4, 0, 1);
    px(g, c.x, c.y - c.t * 8, PAL.l);
  }
  g.globalAlpha = 1;
}

function drawSmoke(g, fx) {
  for (const s of fx.smoke) {
    g.globalAlpha = clamp(1 - s.t / s.life, 0, 1) * 0.6 * (s.a || 1);
    g.fillStyle = s.c || PAL.m;
    const sz = s.t < s.life * 0.5 ? 1 : 2;
    g.fillRect(s.x | 0, s.y | 0, sz, sz);
  }
  g.globalAlpha = 1;
}

/* 咖啡馆飘出的音符 */
function drawNotes(g, fx) {
  for (const n of fx.notes) {
    g.globalAlpha = clamp(1 - n.t / 2.2, 0, 1) * (n.t < 0 ? 0 : 1);
    drawSpr(g, SPR.noteLit, n.x, n.y, false);
  }
  g.globalAlpha = 1;
}

/* vis：水还在不在流。停水后只剩底图里静止的水面 */
function drawStream(g, y0, y1, t, sceneId, vis) {
  if (vis < 0.02) return;
  g.fillStyle = PAL.c;
  g.globalAlpha = 0.5 * vis;
  for (let i = 0; i < 26; i++) {
    if (i / 26 > vis) continue;
    const row = y0 + (i * 7) % (y1 - y0);
    const x = ((i * 53 + t * (sceneId === 'camp' ? 26 : 40) * vis) % (W + 20)) - 20;
    g.fillRect(x | 0, row, 3 + (i % 3), 1);
  }
  g.globalAlpha = 1;
}

function drawChime(g, x, y, t, swing, bend = 0) {
  rect(g, x, y - 4, 1, 5, PAL.o);
  const a = Math.sin(t * 1.3) * swing + bend;
  for (let i = 0; i < 4; i++) {
    const len = 5 + i * 2, ox = Math.round(Math.sin(a) * len);
    rect(g, x + ox, y + 1 + (i >> 1) * 2, 1, len, (i % 2) ? PAL.m : PAL.w);
    px(g, x + ox, y + 1 + (i >> 1) * 2 + len, PAL.y);
  }
}

const townTrainSprite = (() => {
  const carLength = 42, cars = 3;
  const { c, g: layer } = makeCanvas(carLength * cars, 10);
  rect(layer, 4, 7, c.width - 8, 2, PAL.dk2);
  for (let i = 0; i < cars; i++) {
    const x = i * carLength, front = i === cars - 1;
    rect(layer, x + 2, 0, front ? 36 : 37, 1, PAL.tr3);
    rect(layer, x, 1, front ? 40 : 41, 7, PAL.tr1);
    rect(layer, x, 6, front ? 40 : 41, 2, PAL.rg8);
    rect(layer, x + 1, 8, 38, 1, PAL.dk2);
    for (const dx of [5, 11, 17, 23, 29, 35]) {
      rect(layer, x + dx, 2, 4, 3, front && dx === 35 ? PAL.se2 : PAL.fb2);
      rect(layer, x + dx, 2, 3, 1, PAL.m);
    }
    for (const dx of [6, 32]) rect(layer, x + dx, 9, 4, 1, PAL.N);
    if (front) {
      rect(layer, x + 39, 3, 3, 4, PAL.tr1);
      rect(layer, x + 40, 6, 2, 2, PAL.rg8);
      px(layer, x + 41, 5, PAL.f);
    } else if (i === 0) px(layer, x, 5, PAL.e);
  }
  return { c, pixels: layer.getImageData(0, 0, c.width, c.height).data };
})();

let townRailMasks;
function getTownRailMasks(scene) {
  if (townRailMasks) return townRailMasks;
  const foreground = makeCanvas(W, H);
  for (const fg of scene.petMasks) {
    if (fg.id === 'cafe' || fg.id === 'bakery' || fg.id === 'lamp1' || fg.id === 'lamp2' || fg.id === 'railFixtures') {
      foreground.g.drawImage(fg.masks[0].image, 0, 0);
    }
  }
  const track = makeCanvas(W, H);
  rect(track.g, 0, townTrack.top, W, townTrack.bottom - townTrack.top, PAL.w);
  track.g.globalCompositeOperation = 'destination-out';
  track.g.drawImage(foreground.c, 0, 0);
  return townRailMasks = { foreground: foreground.c, pixels: foreground.g.getImageData(0, 0, W, H).data, track: track.c };
}

function townTrainX(scene, remaining) {
  const progress = clamp(1 - remaining / scene.train.duration, 0, 1);
  return Math.round(lerp(-townTrainSprite.c.width - 2, W + 2, progress));
}

function townTrainHit(scene, x, y, remaining) {
  if (y < scene.train.y || y >= townTrack.bottom) return false;
  if (getTownRailMasks(scene).pixels[(y * W + x) * 4 + 3]) return false;
  const [sx, sy] = scene.signal;
  if (y >= townTrack.top || (y >= sy - 5 && y < sy + 2 && x === sx) ||
      (y >= sy - 5 && y < sy - 3 && Math.abs(x - sx) <= 1)) return true;
  if (remaining <= 0) return false;
  const { c, pixels } = townTrainSprite;
  const dx = x - townTrainX(scene, remaining), dy = y - scene.train.y;
  return dx >= 0 && dx < c.width && dy < c.height && pixels[(dy * c.width + dx) * 4 + 3] > 0;
}

const townTrainLayer = makeCanvas(W, H);
function drawTownTrain(g, scene, remaining) {
  const { c, g: layer } = townTrainLayer;
  layer.clearRect(0, 0, W, H);
  layer.drawImage(townTrainSprite.c, townTrainX(scene, remaining), scene.train.y);
  layer.globalCompositeOperation = 'destination-out';
  layer.drawImage(getTownRailMasks(scene).foreground, 0, 0);
  layer.globalCompositeOperation = 'source-over';
  g.drawImage(c, 0, 0);
}

function drawTownFace(g, x, y, facing, hair, skin = PAL.rg7) {
  rect(g, x - 2, y, 5, 1, hair);
  rect(g, x - 3, y + 1, 7, 3, hair);
  rect(g, x - 2, y + 2, 5, 4, skin);
  rect(g, x - 3, y + 3, 7, 2, skin);
  rect(g, x - 2, y + 6, 5, 1, PAL.T);
  rect(g, x - 3 + (facing < 0 ? 4 : 0), y + 2, 3, 2, hair);
  px(g, x + facing * 2, y + 4, PAL.dk2);
  px(g, x + facing, y + 5, PAL.ct1);
  px(g, x + facing * 3, y + 4, skin);
}

function drawTownGuest(g, x, baseline, facing, coat, hair, nod = 0) {
  const head = baseline - 7 + nod;
  rect(g, x - 2, baseline - 3, 5, 3, coat);
  px(g, x + facing, baseline - 2, PAL.rg7);
  rect(g, x - 1, head, 3, 1, hair);
  rect(g, x - 2, head + 1, 5, 2, hair);
  rect(g, x - (facing < 0 ? 2 : 1), head + 2, 4, 2, PAL.rg7);
  px(g, x + facing, head + 2, PAL.dk2);
  rect(g, x - 1, head + 4, 3, 1, PAL.T);
}

function drawTownCafeTable(g, x, y, t, guests) {
  const left = x + 4, right = x + 17, baseline = y + 12;
  const sipLeft = t % 11.4 > 9.7, sipRight = (t + 3.6) % 13.1 > 11.4;
  for (const chair of [left - 3, right + 2]) rect(g, chair, y + 9, 2, 5, PAL.wd2);
  if (guests > .02) {
    g.save();
    g.globalAlpha *= guests;
    drawTownGuest(g, left, baseline, 1, PAL.ct2, PAL.wd3, sipLeft ? 1 : 0);
    drawTownGuest(g, right, baseline, -1, PAL.fb2, PAL.dk2, sipRight ? 1 : 0);
    px(g, left + 2, y + (sipLeft ? 9 : 11), PAL.T);
    px(g, right - 2, y + (sipRight ? 9 : 11), PAL.T);
    g.restore();
  }
  rect(g, x + 10, y + 12, 2, 3, PAL.wd3);
  rect(g, x + 6, y + 12, 10, 1, PAL.wd1);
  rect(g, x + 7, y + (guests > .55 && sipLeft ? 8 : 10), 2, 2, PAL.frm);
  rect(g, x + 13, y + (guests > .55 && sipRight ? 8 : 10), 2, 2, PAL.rg7);
}

function drawTownBakeryGuests(g, x, y, t, guests) {
  if (guests <= .02) return;
  const reaches = (t + 2.4) % 10.8 > 9.1;
  g.save();
  g.globalAlpha *= guests;
  drawTownGuest(g, x + 9, y + 12, 1, PAL.fb2, PAL.wd3);
  rect(g, x + 7, y + 5, 5, 1, PAL.frm);
  rect(g, x + 8, y + 4, 3, 1, PAL.rg7);
  drawTownGuest(g, x + 20, y + 12, -1, PAL.rg1, PAL.dk2, reaches ? 1 : 0);
  rect(g, x + (reaches ? 15 : 13), y + (reaches ? 8 : 9), 3, 3, PAL.sn2);
  rect(g, x + (reaches ? 15 : 13), y + (reaches ? 8 : 9), 3, 1, PAL.frm);
  g.restore();
}

/* 店铺的窗跟着声源开关亮灭，帘下的门扇只在雨棚下方活动。 */
function drawTownGlass(g, scene, byId, t, darkK, hours) {
  const night = darkK > 0.5;
  for (const { x, y, w, h, item, display, guests } of scene.glass) {
    const people = guests ? byId[guests].vis : 0;
    const v = Math.max(byId[item].vis, people);
    const lit = v > 0.5 && (v > 0.96 || Math.floor(t * 18) % 3 !== 0);
    rect(g, x, y, w, h, lit ? (night ? PAL.y : PAL.k) : PAL.n);
    rect(g, x, y, w, 3, lit ? (night ? PAL.q : PAL.m) : PAL.k);
    if (lit && !night) {
      rect(g, x + 3, y + 3, 1, 4, PAL.m);
      rect(g, x + 5, y + 3, 1, 2, PAL.L);
    }
    rect(g, x, y + h - 2, w, 2, PAL.wd3);
    if (display === 'music') {
      rect(g, x + 5, y + 8, 11, 5, PAL.wd3);
      rect(g, x + 6, y + 9, 9, 3, lit ? PAL.wd1 : PAL.wd2);
      rect(g, x + 7, y + 6, 7, 2, lit ? PAL.ck1 : PAL.wd1);
      rect(g, x + 6, y + 8, 9, 1, lit ? PAL.br1 : PAL.ck2);
      px(g, x + 10, y + 10, lit ? PAL.y : PAL.ck1);
      rect(g, x + 15, y + 9, 3, 1, PAL.st2);
      px(g, x + 17, y + 8, lit ? PAL.frm : PAL.st1);
    } else if (display === 'cafe') {
      drawTownCafeTable(g, x, y, t, people);
    } else {
      drawTownBakeryGuests(g, x, y, t, people);
      for (let dx = 3; dx + 5 < w; dx += 7) {
        rect(g, x + dx, y + h - 4, 5, 2, lit ? PAL.wd1 : PAL.wd3);
        rect(g, x + dx + 1, y + h - 5, 3, 1, lit ? PAL.br1 : PAL.wd2);
      }
    }
  }
  const bell = byId.bell;
  const { x, y, w, h } = scene.door;
  const swing = Math.sin(Math.PI * clamp(bell.doorT / .9, 0, 1));
  const leaf = w - Math.round((w - 4) * swing);
  rect(g, x, y, w, h - 1, bell.vis > .5 && night ? PAL.wd2 : PAL.dk2);
  rect(g, x, y, leaf, h - 1, PAL.wd1);
  rect(g, x + leaf - 1, y, 1, h - 1, PAL.wd3);
  rect(g, x + 1, y + 2, leaf - 2, 7, bell.vis > .5 ? (night ? PAL.y : PAL.k) : PAL.n);
  rect(g, x + 1, y + 13, leaf - 2, 5, PAL.wd2);
  px(g, x + leaf - 3, y + 11, PAL.br1);
  drawTownClockHands(g, hours);
  drawTownSignal(g, scene.signal, byId.train, t);
}
function drawTownSignal(g, [x, y], train, t) {
  rect(g, x, y - 5, 1, 7, PAL.n);
  rect(g, x - 1, y - 5, 3, 2, train?.on && Math.floor(t * 2) % 2 ? PAL.r : PAL.x);
}

const light = makeCanvas(W, H);
/* 带 item 的光源会跟随那个声源的开关：篝火熄灭、店铺打烊，光就跟着暗下去。
   带 dark 的光源（窗户）只在夜里亮，darkK 是天黑的程度。
   rx / ry：光可以是扁的（比如从窗户照进来的月光）。haloK、haloA：暖色光晕的大小和浓度 */
function drawLights(g, scene, t, byId, night, darkK, fx) {
  if (!(night > 0.003)) return;
  const lg = light.g;
  lg.globalCompositeOperation = 'source-over';
  lg.clearRect(0, 0, W, H);
  lg.fillStyle = `rgba(8,10,40,${night})`;
  lg.fillRect(0, 0, W, H);
  lg.globalCompositeOperation = 'destination-out';
  const power = l => {
    const it = l.item ? byId[l.item] : null, m = l.min || 0;
    return (it ? m + (1 - m) * Math.max(it.vis, (l.ember || 0) * (it.ember || 0)) : 1) * (l.dark ? darkK : 1) *
      (l.strength?.(fx) ?? 1);
  };
  const flicker = (l, f) => l.flicker
    ? 1 + (byId[l.item]?.vis ?? f) * (.05 * Math.sin(t * 11 + l.x) + .04 * Math.sin(t * 27 + l.x))
    : 1;
  for (const l of scene.lights) {
    const f = power(l);
    if (f < 0.02) continue;
    if (l.groundCaster) {
      lg.globalAlpha = l.a * f;
      lg.drawImage(townGroundLamp(scene, l).field, 0, 0);
      lg.globalAlpha = 1;
      continue;
    }
    const pulse = flicker(l, f), r = (l.rx || l.r) * f * pulse;
    lg.save();
    if (l.rx) { lg.translate(l.x, l.y); lg.scale(1, l.ry / l.rx); lg.translate(-l.x, -l.y); }
    const gr = lg.createRadialGradient(l.x, l.y, r * 0.15, l.x, l.y, r);
    const opacity = (l.a || .95) * f * (l.soft ? pulse : 1);
    gr.addColorStop(0, `rgba(0,0,0,${opacity})`);
    if (l.soft) gr.addColorStop(.48, `rgba(0,0,0,${opacity * .41})`);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    lg.fillStyle = gr;
    lg.fillRect(l.x - r, l.y - r, r * 2, r * 2);
    lg.restore();
  }
  if (typeof punchDecorLights === 'function') punchDecorLights(lg, t, darkK);
  if (typeof punchFestivalLights === 'function') punchFestivalLights(lg, t, darkK);
  g.drawImage(light.c, 0, 0);
  g.globalCompositeOperation = 'lighter';
  for (const l of scene.lights) {
    if (!l.halo) continue;
    const f = power(l);
    if (f < 0.05) continue;
    if (l.groundCaster) {
      g.globalAlpha = l.haloA * f;
      g.drawImage(townGroundLamp(scene, l).warm, 0, 0);
      g.globalAlpha = 1;
      continue;
    }
    const pulse = l.soft ? flicker(l, f) : 1;
    const r = l.r * (l.haloK || 0.7) * f * pulse;
    g.save();
    if (l.rx) { g.translate(l.x, l.y); g.scale(1, l.ry / l.rx); g.translate(-l.x, -l.y); }
    const gr = g.createRadialGradient(l.x, l.y, 0, l.x, l.y, r);
    const opacity = (l.haloA || .16) * f * pulse;
    gr.addColorStop(0, `rgba(255,170,90,${opacity})`);
    if (l.soft) gr.addColorStop(.44, `rgba(255,170,90,${opacity * .34})`);
    gr.addColorStop(1, 'rgba(255,170,90,0)');
    g.fillStyle = gr;
    g.fillRect(l.x - r, l.y - r, r * 2, r * 2);
    g.restore();
  }
  g.globalCompositeOperation = 'source-over';
}
