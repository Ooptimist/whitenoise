'use strict';
/* ---------- 昼夜：时间 → 天色、太阳月亮的位置、阴影的方向 ----------
   底图的每个像素都取自统一调色板，所以「换时刻」只需要给每种颜色算出那一刻的颜色（调色板替换），
   不用重画底图；太阳、月亮、星星、阴影是叠在底图上的动态元素。 */

function smooth01(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
/* 白天程度：4:30 开始天亮，7:30 完全亮；16:30 开始变暗，19:30 全黑 */
function daylight(h) {
  if (h < 4.5 || h > 19.5) return 0;
  if (h < 7.5) return smooth01((h - 4.5) / 3);
  if (h > 16.5) return smooth01((19.5 - h) / 3);
  return 1;
}
/* 晨昏的暖色：日出、日落前后各一个多小时最强 */
function warmth(h) {
  const bell = c => clamp(1 - Math.abs(h - c) / 1.7, 0, 1);
  return Math.max(bell(6.1), bell(17.9));
}
function dayPart(h) {
  return h < 5 ? '凌晨' : h < 7 ? '清晨' : h < 11 ? '上午' : h < 13 ? '中午' : h < 17 ? '下午' : h < 19 ? '傍晚' : '夜晚';
}

/* 太阳 6 点从左边升起、18 点从右边落下；月亮 18 点升、6 点落。alt 是高度 0~1 */
const HORIZON = 72, SKY_ARC = 60;
function skyPath(t0, h) {
  /* 把「离升起过了几个小时」折到 -6~6 之间，这样 0 点看月亮是 18 点升起的 6 个小时后 */
  const t = clamp(((((h - t0 + 30) % 24) + 24) % 24 - 6) / 12, -0.12, 1.12);
  const alt = Math.sin(clamp(t, 0, 1) * Math.PI) + Math.min(0, t) * 4 - Math.max(0, t - 1) * 4;
  return { x: lerp(-10, W + 10, t), y: HORIZON - alt * SKY_ARC, alt };
}

/* 夜里各颜色变成什么：天空和远山单独指定，其余颜色统一压暗并偏蓝 */
const NIGHT_C = {
  E: '#121838', Z: '#1a2450', V: '#222e5e', Y: '#2c3a6e', k: '#181e44', m: '#222a56', L: '#2e3866', Q: '#243a5c', J: '#1e3450',
};
/* 晨昏时天空往橙红、紫红偏 */
const WARM_C = {
  E: [96, 84, 168], Z: [226, 140, 128], V: [246, 158, 108], Y: [255, 186, 112], k: [110, 96, 130], m: [196, 130, 128], L: [236, 160, 124],
  airSky: [110, 105, 159], airSkyMid: [201, 145, 160], airSkyRim: [248, 190, 146],
  airMist: [192, 153, 170], airCloudShade: [168, 138, 163], airCloudMid: [207, 169, 178],
  airCloudLight: [235, 193, 185], airCloudTop: [255, 222, 190],
  groveSky: [145, 143, 182], groveSkyMid: [216, 171, 162], groveSkyLow: [247, 213, 158],
};
const PAL_KEYS = Object.keys(PAL);
const NIGHT_RGB = {}, WARM_KEYS = {};
PAL_KEYS.forEach(k => { if (NIGHT_C[k]) NIGHT_RGB[k] = hexToRgb(NIGHT_C[k]); });

const IDENT = new Uint8ClampedArray(PAL_RGB.length * 3);
PAL_RGB.forEach((p, i) => { IDENT.set(p, i * 3); });

/* 这个场景里每种颜色夜里的样子：场景自带 nightC 的覆盖默认值（比如小镇的窗、路灯，天一黑自己亮成暖黄） */
function nightRgbOf(scene) {
  if (!scene._nightRgb) {
    scene._nightRgb = { ...NIGHT_RGB };
    if (scene.nightC) for (const k in scene.nightC) scene._nightRgb[k] = hexToRgb(scene.nightC[k]);
  }
  return scene._nightRgb;
}
let tableBucket = null, tableCache = null, tableScene = null;
function timeTable(h, scene) {
  /* 时间按 10 分钟一档缓存，拖动时不会每帧重算；换场景要重算（各场景夜里的颜色表不完全一样） */
  const bucket = Math.round(h * 6);
  if (bucket === tableBucket && scene === tableScene) return tableCache;
  tableBucket = bucket; tableScene = scene;
  const NC = nightRgbOf(scene);
  const day = daylight(h), warm = warmth(h), n = (1 - day) * 0.82;
  const out = tableCache = new Uint8ClampedArray(PAL_RGB.length * 3);
  PAL_RGB.forEach((p, i) => {
    const key = PAL_KEYS[i], w = WARM_C[key];
    let r, g, b;
    if (w) { r = lerp(p[0], w[0], warm); g = lerp(p[1], w[1], warm); b = lerp(p[2], w[2], warm); }
    else {
      const k = warm * 0.75;
      r = p[0] * (1 + 0.09 * k); g = p[1] * (1 - 0.03 * k); b = p[2] * (1 - 0.1 * k);
    }
    const nc = NC[key] || [p[0] * 0.36 + 10, p[1] * 0.36 + 14, p[2] * 0.36 + 48];
    out[i * 3] = lerp(r, nc[0], n); out[i * 3 + 1] = lerp(g, nc[1], n); out[i * 3 + 2] = lerp(b, nc[2], n);
  });
  return out;
}

/* 某个时刻的完整状态。rain 0~1 是雨势：阴雨天看不见日月，阴影也淡（不下雨的场景传 0） */
function dayNight(h, rain, scene) {
  const day = daylight(h), sun = skyPath(6, h), moon = skyPath(18, h);
  sun.k = smooth01((sun.alt + 0.02) / 0.14) * (1 - rain * 0.9);
  moon.k = smooth01((moon.alt + 0.02) / 0.2) * clamp((0.8 - day) / 0.5, 0, 1) * (1 - rain * 0.75);
  /* 影子跟着更亮的那个天体走：太阳的影子浓，月亮的影子淡。alpha 是影子的浓度（0~1） */
  const sA = sun.k * 0.8, mA = moon.k * 0.42;
  const src = sA >= mA ? sun : moon;
  return {
    h, day, warm: warmth(h), dark: 1 - day,
    /* lit：灯亮程度（窗户、篝火的照明）；star：星星可见程度 */
    lit: clamp((0.72 - day) / 0.4, 0, 1), star: clamp((0.45 - day) / 0.35, 0, 1) * (1 - rain * 0.8),
    sun, moon, table: timeTable(h, scene),
    shadow: { src: src === sun ? 'sun' : 'moon', x: src.x, alt: src.alt, alpha: Math.max(sA, mA), h },
  };
}

/* ---------- 天上的东西 ---------- */
const moonSpr = makeCanvas(16, 16);
(() => {
  const g = moonSpr.g;
  pixCircle(g, 8, 8, 5, PAL.w);
  px(g, 9, 6, PAL.m); px(g, 10, 9, PAL.m); px(g, 7, 10, PAL.m); rect(g, 10, 5, 1, 1, PAL.L);
  /* 挖掉一块变成月牙 */
  g.globalCompositeOperation = 'destination-out';
  pixCircle(g, 5, 7, 4, '#000');
  g.globalCompositeOperation = 'source-over';
})();
const STARS = (() => {
  const R = seeded(77), a = [];
  for (let i = 0; i < 70; i++) a.push({ x: (R() * W) | 0, y: 2 + ((R() * 50) | 0), p: R() * TAU, big: R() < 0.12 });
  return a;
})();

/* 太阳、月亮、星星。scene.horizon(x)（有就给）是远山山脊的高度：升到山后面的部分先裁掉；
   再由调用方用 skyMask 把被房子、树、楼挡住的部分擦掉，所以每个场景的日月都是从自家地平线后面升起来的 */
function drawSkyBodies(g, scene, dn, t, showMoon = true) {
  const s = dn.sun, m = dn.moon;
  if (dn.star > 0.02) {
    g.fillStyle = scene.starColor ?? PAL.w;
    for (const st of scene.stars ?? STARS) {
      g.globalAlpha = dn.star * (st.opacity ?? 1) * (0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 1.7 + st.p)));
      g.fillRect(st.x, st.y, 1, 1);
      if (st.big) { g.fillRect(st.x - 1, st.y, 1, 1); g.fillRect(st.x + 1, st.y, 1, 1); g.fillRect(st.x, st.y - 1, 1, 1); g.fillRect(st.x, st.y + 1, 1, 1); }
    }
    g.globalAlpha = 1;
  }
  if (s.k < 0.02 && (!showMoon || m.k < 0.02)) return;
  g.save();
  if (scene.horizon) {
    g.beginPath(); g.moveTo(0, 0);
    for (let x = 0; x < W; x++) g.lineTo(x, scene.horizon(x));
    g.lineTo(W, 0); g.closePath(); g.clip();
  }
  const halo = (x, y, r, rgb, a) => {
    g.globalCompositeOperation = 'lighter';
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    g.globalCompositeOperation = 'source-over';
  };
  if (showMoon && m.k > 0.02) {
    const x = Math.round(m.x), y = Math.round(m.y);
    halo(x, y, 18, '190,210,255', 0.2 * m.k);
    g.globalAlpha = m.k; g.drawImage(moonSpr.c, x - 8, y - 8); g.globalAlpha = 1;
  }
  if (s.k > 0.02) {
    const x = Math.round(s.x), y = Math.round(s.y), low = 1 - s.alt;
    halo(x, y, 16 + low * 16, '255,196,110', (0.2 + low * 0.2) * s.k);
    g.globalAlpha = s.k;
    /* 八道光芒，长度慢慢呼吸 */
    g.fillStyle = PAL.y;
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * TAU + 0.2, r = 6.5 + (i % 2) * 1.5 + Math.sin(t * 1.6 + i * 1.3) * 0.7;
      g.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r), 1, 1);
    }
    pixCircle(g, x, y, 4, PAL.y); pixCircle(g, x, y, 2, PAL.f);
    g.globalAlpha = 1;
  }
  g.restore();
}

/* ---------- 投影 ----------
   scene.casters 列出会投影的东西（id、脚底所在的行 y）。buildCasters 把每一件的像素剪影记下来，
   drawShadows 再把剪影沿光线方向「推倒」在地上：剪影上离脚底越高的像素，推得越远。
   太阳在右就往左下倒，在左就往右下倒，越接近日落倒得越长 —— 所以影子的轮廓就是物品自己的轮廓
   （屋檐的斜边、狗屋放宽的屋顶、压扁的树冠），和参考图一个做法。
   影子用「正片叠底」压在地面上：草地变深绿、小路变深棕，影子里的小花小草仍然看得见 */
const SHADOW_C = { day: [134, 174, 208], dusk: [118, 114, 184], moon: [104, 126, 186] };
const shadowCv = makeCanvas(W, H), shadowImg = shadowCv.g.createImageData(W, H);
const shadow32 = new Uint32Array(shadowImg.data.buffer);
const casterCv = makeCanvas(W, H);
let shadowKey = '';

function buildCasters(scene) {
  if (!scene.casters || scene.casters[0].xs) return;
  for (const c of scene.casters) {
    casterCv.g.clearRect(0, 0, W, H);
    scene.paint(casterCv.g, seeded(scene.seed), true, c.id);
    const d = casterCv.g.getImageData(0, 0, W, H).data;
    const own = new Uint8Array(W * H), xs = [], ys = [];
    for (let i = 3, n = 0; i < d.length; i += 4, n++) {
      if (d[i] > 0) { own[n] = 1; xs.push(n % W); ys.push((n / W) | 0); }
    }
    c.own = own; c.xs = Int16Array.from(xs); c.ys = Int16Array.from(ys);
  }
  /* 遮挡表：影子落到自己身上、或者落到排在更前面（y 更大）的东西上时，不画 */
  for (const c of scene.casters) {
    const b = new Uint8Array(W * H);
    for (const o of scene.casters) if (o.y >= c.y) {
      for (let j = 0; j < o.xs.length; j++) b[o.ys[j] * W + o.xs[j]] = 1;
    }
    c.block = b;
  }
}

/* 天体在弧线上的位置 → 方位角（正前方为 0，偏右为正）；高度 → 影长。
   画面里的太阳在观众正前方，所以影子一律朝观众这边倒（屏幕下方），再按方位角偏左或偏右 */
function lightVector(sh) {
  const t = clamp((sh.x + 10) / (W + 20), 0, 1), az = (t - 0.5) * Math.PI;
  const len = Math.min(2.1, 1 / Math.tan((8 + Math.max(0, sh.alt) * 58) * Math.PI / 180));
  return { t, kx: -Math.sin(az) * len, ky: Math.cos(az) * len * 0.42 };
}

function drawShadows(g, scene, sh, lampLevel = 0, byId) {
  if (!sh || !scene.casters || sh.alpha < 0.02) return;
  const v = lightVector(sh), C = SHADOW_C;
  /* 影子的颜色：白天偏冷蓝，晨昏偏紫，月光下更深 */
  const a = sh.src === 'moon' ? C.moon : C.day, k = warmth(sh.h) * (sh.src === 'moon' ? 0.5 : 1);
  const col = [0, 1, 2].map(i => Math.round(lerp(a[i], C.dusk[i], k)));
  /* 影子的形状只在天体位置变化时重算（按 10 分钟一档） */
  const key = scene.id + '|' + Math.round(v.kx * 300) + '|' + Math.round(v.ky * 300) + '|' + col;
  if (key !== shadowKey) {
    shadowKey = key;
    shadow32.fill(0);
    const rgb = (col[2] << 16) | (col[1] << 8) | col[0], gy = scene.groundY || 0;
    for (const c of scene.casters) {
      const xs = c.xs, ys = c.ys, block = c.block;
      const strength = Math.round((c.shadowAlpha ?? 1) * 255), u32 = (strength << 24) | rgb;
      for (let i = 0; i < xs.length; i++) {
        const z = c.y - ys[i];
        if (z <= 0) continue;
        /* 剪影上的这个点离地 z，站在脚底那一行上：它的影子落在脚底往下 z*ky、往旁边 z*kx 的地方 */
        const tx = xs[i] + Math.round(z * v.kx), ty = c.y + Math.round(z * v.ky);
        if (tx < 0 || tx >= W || ty < gy || ty >= H) continue;
        const n = ty * W + tx;
        if (!block[n] && (shadow32[n] >>> 24) < strength) shadow32[n] = u32;
      }
    }
    shadowCv.g.putImageData(shadowImg, 0, 0);
  }
  g.save();
  g.globalCompositeOperation = 'multiply';
  g.globalAlpha = sh.alpha;
  const shadow = sh.src === 'moon' && scene.moonShadow ? scene.moonShadow(scene, shadowCv.c, lampLevel, key, byId) : shadowCv.c;
  g.drawImage(shadow, 0, 0);
  g.restore();
}

/* 物体自己的明暗面：瓦屋顶、帐篷的背光面、墙面的背光一侧压暗。太阳偏得越多压得越重，正午两边一样亮 */
function drawFormShade(g, scene, sh) {
  if (!sh || sh.alpha < 0.02) return;
  const v = lightVector(sh);
  const side = v.t >= 0.5 ? -1 : 1;                       // 被压暗的一面在屋脊 / 墙的哪一边
  const k = Math.min(1, Math.abs(Math.sin((v.t - 0.5) * Math.PI)) ** 0.7 * sh.alpha);
  if (k < 0.03) return;
  g.save();
  g.globalCompositeOperation = 'multiply';
  g.globalAlpha = k;
  g.fillStyle = 'rgb(122,112,172)';
  if (scene.tents) {
    /* 帐篷：和 tent 用同一个公式逐行算半宽，背光的半个帐篷面压暗 */
    for (const [cx, baseY, w, h] of scene.tents) {
      for (let i = 0; i < h; i++) {
        const half = Math.round((i + 1) / h * (w / 2));
        g.fillRect(side < 0 ? cx - half : cx, baseY - h + i, half, 1);
      }
    }
  }
  if (scene.roofs) {
    /* 和 tileRoof 用同一个公式逐行算半宽，压暗的范围和瓦片逐像素对齐 */
    for (const [cx, top, halfW, rows] of scene.roofs) {
      for (let i = 0; i < rows; i++) {
        const half = Math.round((i + 1) / rows * halfW);
        g.fillRect(side < 0 ? cx - half : cx, top + i, half, 1);
      }
    }
  }
  if (scene.walls) {
    /* 墙面离太阳远的那一侧整体压成淡灰紫（实色，不抖动）：受光面奶白、背光面发灰，一条斜线分界，和参考图一样 */
    g.globalAlpha = k * 0.62;
    g.fillStyle = 'rgb(186,176,204)';
    for (const [x, y, w, h] of scene.walls) {
      const a = w * 0.5, b = side < 0 ? w * 0.26 : w * 0.74;
      /* 逐行填整数宽的横条：分界线是干净的像素台阶，没有抗锯齿的毛边 */
      for (let j = 0; j < h; j++) {
        const cut = Math.round(lerp(a, b, j / h));
        g.fillRect(side < 0 ? x : x + cut, y + j, side < 0 ? cut : w - cut, 1);
      }
    }
  }
  g.restore();
}
