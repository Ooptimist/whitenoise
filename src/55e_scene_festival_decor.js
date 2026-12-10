'use strict';

/* ==========================================================================
   全 27 个扩展场景的专属节日装扮（12 大节日独立像素道具 + 夜景光晕 + 彩蛋互动）
   ========================================================================== */

// 供深海声呐、放映胶片、彩窗玻璃、风筝材质复用的节令色板与微标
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

/* ---------- 灯光色板（供夜景 punchFestivalLights / drawFestivalGlows 复用） ---------- */
const FEST_LIGHT_PAL = {
  red:    { core: '255,240,190', inner: '255,162,108', mid: '236,88,72',  outer: '190,46,50' },
  gold:   { core: '255,250,214', inner: '255,222,138', mid: '246,174,82', outer: '212,118,46' },
  pink:   { core: '255,242,248', inner: '255,176,210', mid: '234,112,160', outer: '180,66,118' },
  cyan:   { core: '236,252,255', inner: '154,224,252', mid: '92,168,224', outer: '56,112,178' },
  silver: { core: '235,246,255', inner: '164,214,250', mid: '108,160,228', outer: '72,110,188' },
  orange: { core: '255,238,176', inner: '255,176,78',  mid: '238,112,38', outer: '192,62,22' },
  violet: { core: '246,232,255', inner: '192,146,255', mid: '138,84,220', outer: '88,44,168' },
  jade:   { core: '236,255,232', inner: '154,232,148', mid: '88,186,104', outer: '48,128,72' },
};

/* ==========================================================================
   第一层：12 大节日独立像素道具绘制库（绝不换色敷衍，每个节日都有标志性剪影）
   ========================================================================== */

function festSway(t, seed = 0, amp = 0.8) {
  return Math.sin(t * 2.1 + seed * 1.37) * amp;
}

// 1) 菱形红底金福字（可贴门、窗、柱、板）
function drawFestFuDiamond(g, cx, cy, big = false) {
  const r = big ? 4 : 3;
  for (let dy = -r; dy <= r; dy++) {
    const hw = r - Math.abs(dy);
    rect(g, cx - hw, cy + dy, hw * 2 + 1, 1, Math.abs(dy) === r ? festInk.o : festInk.r);
  }
  px(g, cx - r, cy, festInk.o); px(g, cx + r, cy, festInk.o);
  if (big) {
    rect(g, cx - 1, cy - 2, 3, 1, festInk.y);
    rect(g, cx, cy - 2, 1, 5, festInk.y);
    rect(g, cx - 2, cy, 5, 1, festInk.y);
    px(g, cx - 1, cy + 1, festInk.y); px(g, cx + 1, cy + 1, festInk.y);
  } else {
    rect(g, cx - 1, cy - 1, 3, 1, festInk.y);
    rect(g, cx, cy - 1, 1, 3, festInk.y);
    px(g, cx - 1, cy + 1, festInk.y); px(g, cx + 1, cy + 1, festInk.y);
  }
}

// 2) 门框红春联 + 横批 + 福字
function drawFestCouplets(g, lx, rx, topY, h, fuX, fuY) {
  for (const x of [lx, rx]) {
    rect(g, x - 1, topY - 1, 4, h + 2, festInk.o);
    rect(g, x, topY, 2, h, festInk.r);
    for (let y = topY + 2; y < topY + h - 1; y += 3) {
      px(g, x, y, festInk.y);
      px(g, x + 1, y + 1, festInk.G);
    }
  }
  const midX = Math.round((lx + rx) / 2);
  const bw = Math.min(16, Math.max(9, rx - lx - 4));
  rect(g, midX - (bw >> 1) - 1, topY - 4, bw + 2, 4, festInk.o);
  rect(g, midX - (bw >> 1), topY - 3, bw, 2, festInk.r);
  for (let dx = -(bw >> 1) + 2; dx <= (bw >> 1) - 2; dx += 3) px(g, midX + dx, topY - 2, festInk.y);
  if (fuX != null) drawFestFuDiamond(g, fuX, fuY, false);
}

// 3) 年宵金桔盆栽（绿叶累累金果）
function drawFestKumquatPot(g, x, y) {
  farmOval(g, x, y, 6, 2, PAL.u);
  rect(g, x - 4, y - 5, 9, 5, festInk.o);
  rect(g, x - 3, y - 4, 7, 4, festInk.R);
  rect(g, x - 3, y - 4, 7, 1, festInk.r);
  rect(g, x - 2, y - 3, 5, 1, festInk.G); // 盆口金边
  rect(g, x - 1, y - 8, 2, 3, festInk.k);
  pixCircle(g, x, y - 11, 5, festInk.o);
  pixCircle(g, x, y - 11, 4, festInk.e);
  pixCircle(g, x - 1, y - 12, 3, festInk.v);
  for (const [dx, dy] of [[-2, -12], [2, -13], [0, -10], [-3, -9], [3, -10], [0, -14]]) {
    px(g, x + dx, y + dy, festInk.O);
    px(g, x + dx, y + dy - 1, festInk.y);
  }
}

// 4) 瓷瓶寒梅（室内案头春节雅饰）
function drawFestPlumVase(g, x, y) {
  rect(g, x - 3, y - 6, 7, 6, festInk.o);
  rect(g, x - 2, y - 5, 5, 5, festInk.u);
  rect(g, x - 1, y - 7, 3, 2, festInk.U);
  px(g, x - 1, y - 4, festInk.W);
  townPixelLine(g, x, y - 7, x - 4, y - 14, festInk.k);
  townPixelLine(g, x, y - 8, x + 5, y - 13, festInk.k);
  townPixelLine(g, x - 2, y - 11, x + 1, y - 16, festInk.k);
  for (const [dx, dy] of [[-4, -14], [-1, -12], [1, -16], [4, -13], [5, -11], [-3, -10]]) {
    rect(g, x + dx - 1, y + dy, 2, 2, festInk.P);
    px(g, x + dx, y + dy, festInk.B);
  }
}

// 5) 垂挂小鞭炮串
function drawFestFirecrackerStr(g, x, topY, len = 14) {
  rect(g, x - 1, topY, 3, 2, festInk.y);
  for (let i = 0; i < len; i += 2) {
    const off = (i >> 1) % 2 ? 1 : -1;
    rect(g, x - 2, topY + 2 + i, 5, 2, festInk.R);
    rect(g, x - 1 + off, topY + 2 + i, 3, 1, festInk.r);
    px(g, x, topY + 2 + i, festInk.G);
  }
  px(g, x, topY + 2 + len, festInk.y);
}

// 6) 彩灯悬垂串（春节红宫灯 / 元宵彩灯+谜签 / 中秋暖金灯 / 万圣紫橙灯 / 国庆红金灯）
function drawFestLanternLine(g, x0, x1, y, count, t, lit, fest, size = 'small') {
  const n = Math.max(2, count);
  townPixelLine(g, x0, y, x1, y, festInk.o);
  for (let i = 0; i < n; i++) {
    const cx = Math.round(x0 + (x1 - x0) * (i + 0.5) / n);
    const sw = festSway(t, cx * 0.17 + i, 0.7);
    if (fest === 'spring' || fest === 'nationalday') {
      drawPixelLantern(g, cx, y, size, sw, lit, festInk.r, festInk.P, festInk.R, false);
    } else if (fest === 'lantern') {
      const pal = lanternFestivalStyles[i % lanternFestivalStyles.length];
      drawPixelLantern(g, cx, y, size, sw, lit, pal[0], pal[1], pal[2], true);
    } else if (fest === 'midautumn') {
      drawPixelLantern(g, cx, y, size, sw, lit, festInk.G, festInk.y, festInk.g, false);
    } else if (fest === 'halloween') {
      const odd = i % 2 === 1;
      drawPixelLantern(g, cx, y, size, sw, lit, odd ? festInk.Z : festInk.O, odd ? festInk.X : festInk.F, odd ? festInk.z : festInk.K, false);
    }
  }
}

// 7) 垂挂星月/彩灯串（元旦蓝银星灯 / 七夕粉紫星月 / 圣诞松枝彩灯）
function drawFestStringLights(g, x0, x1, y, sag, t, lit, fest) {
  const span = Math.max(8, x1 - x0);
  const wireCol = fest === 'christmas' ? festInk.e : fest === 'qixi' ? festInk.z : festInk.u;
  for (let x = x0; x <= x1; x++) {
    const u = (x - x0) / span;
    const yy = Math.round(y + Math.sin(u * Math.PI) * sag);
    px(g, x, yy, wireCol);
    if (fest === 'christmas') {
      px(g, x, yy + 1, (x & 1) ? festInk.v : festInk.e);
    }
  }
  const step = Math.max(8, Math.min(13, Math.floor(span / 5)));
  const pulse = festivalState.burstT > 0 ? 11 : 3.2;
  for (let x = x0 + 4, i = 0; x <= x1 - 4; x += step, i++) {
    const u = (x - x0) / span;
    const yy = Math.round(y + Math.sin(u * Math.PI) * sag) + 2;
    const on = lit > 0.15 ? Math.sin(t * pulse + i * 1.4) > -0.45 : true;
    if (fest === 'newyear') {
      const c = on ? (i % 2 ? festInk.H : festInk.U) : festInk.u;
      px(g, x, yy - 1, c); rect(g, x - 1, yy, 3, 1, c); px(g, x, yy + 1, c);
    } else if (fest === 'qixi') {
      const c = i % 3 === 0 ? festInk.D : i % 3 === 1 ? festInk.X : festInk.y;
      if (i % 3 === 2) {
        // 小弯月挂饰
        px(g, x, yy - 1, festInk.y); px(g, x - 1, yy, festInk.H); px(g, x, yy + 1, festInk.y);
      } else {
        px(g, x, yy, on ? festInk.H : c);
        px(g, x - 1, yy, c); px(g, x + 1, yy, c); px(g, x, yy + 1, c);
      }
    } else {
      const cols = [festInk.r, festInk.y, festInk.U, festInk.D];
      const c = on ? cols[i % cols.length] : festInk.G;
      rect(g, x, yy, 2, 2, c);
      if (on && lit > 0.2) px(g, x, yy, festInk.H);
    }
  }
}

// 8) 元旦新年铜钟架
function drawFestNewYearBell(g, x, y, t) {
  farmOval(g, x, y, 10, 2, PAL.u);
  for (const dx of [-7, 7]) {
    rect(g, x + dx - 1, y - 16, 3, 16, festInk.o);
    rect(g, x + dx, y - 15, 1, 14, festInk.u);
    rect(g, x + dx - 2, y - 2, 5, 2, festInk.u);
  }
  rect(g, x - 9, y - 18, 19, 3, festInk.o);
  rect(g, x - 8, y - 18, 17, 2, festInk.u);
  rect(g, x - 7, y - 18, 15, 1, festInk.U);
  const swing = Math.round(Math.sin(t * 14) * Math.min(2, festivalState.burstT));
  townPixelLine(g, x, y - 16, x + swing, y - 13, festInk.g);
  pixCircle(g, x + swing, y - 10, 3, festInk.g);
  pixCircle(g, x + swing - 1, y - 11, 2, festInk.G);
  rect(g, x + swing - 4, y - 9, 9, 2, festInk.g);
  rect(g, x + swing - 3, y - 9, 7, 1, festInk.y);
  px(g, x + swing, y - 6, festInk.H);
}

// 9) 元旦发光倒计时牌「26★」
function drawFestYearPlaque(g, x, y, lit) {
  rect(g, x - 11, y - 6, 23, 11, festInk.o);
  rect(g, x - 10, y - 5, 21, 9, '#1f3154');
  outlineRect(g, x - 10, y - 5, 21, 9, festInk.u);
  const c = lit > 0.2 ? festInk.H : festInk.U;
  // "2"
  rect(g, x - 7, y - 3, 4, 1, c); px(g, x - 4, y - 2, c);
  rect(g, x - 7, y - 1, 4, 1, c); px(g, x - 7, y, c); rect(g, x - 7, y + 1, 4, 1, c);
  // "6"
  rect(g, x - 1, y - 3, 4, 1, c); rect(g, x - 1, y - 3, 1, 5, c);
  rect(g, x - 1, y - 1, 4, 1, c); px(g, x + 2, y, c); rect(g, x - 1, y + 1, 4, 1, c);
  // 金星
  px(g, x + 6, y - 2, festInk.y); rect(g, x + 5, y - 1, 3, 1, festInk.y); px(g, x + 6, y, festInk.H);
}

// 10) 元宵热汤圆碗（带飘升热气）
function drawFestTangyuanBowl(g, x, y, t) {
  farmOval(g, x, y, 7, 2, PAL.u);
  rect(g, x - 5, y - 4, 11, 4, festInk.o);
  rect(g, x - 4, y - 4, 9, 3, festInk.u);
  rect(g, x - 3, y - 2, 7, 1, festInk.U);
  rect(g, x - 4, y - 5, 9, 2, festInk.W);
  for (const [dx, dy, c] of [[-2, -6, festInk.W], [1, -6, festInk.D], [3, -5, festInk.W], [-1, -5, festInk.H]]) {
    rect(g, x + dx, y + dy, 2, 2, c);
  }
  const st = Math.floor(t * 4) % 4;
  px(g, x - 2 + (st & 1), y - 8 - st, festInk.W);
  px(g, x + 2 - (st & 1), y - 9 - ((st + 2) % 4), festInk.s);
}

// 11) 元宵鲤鱼花灯（悬垂游鱼造型）
function drawFestFishLantern(g, x, topY, t, lit) {
  const sw = Math.round(festSway(t, x * 0.2, 1.1));
  const fx = x + sw, fy = topY + 6;
  townPixelLine(g, x, topY, fx, fy - 2, festInk.G);
  // 鱼身
  rect(g, fx - 5, fy - 2, 9, 5, festInk.o);
  rect(g, fx - 4, fy - 1, 7, 3, festInk.r);
  rect(g, fx - 3, fy - 1, 5, 2, lit > 0.2 ? festInk.F : festInk.P);
  px(g, fx - 2, fy, festInk.H);
  px(g, fx + 2, fy - 1, festInk.o); // 鱼眼
  // 鱼尾与鳍
  rect(g, fx - 7, fy - 2, 2, 2, festInk.y);
  rect(g, fx - 7, fy + 1, 2, 2, festInk.P);
  px(g, fx, fy - 3, festInk.y);
  px(g, fx, fy + 3, festInk.y);
}

// 12) 清明垂挂嫩柳枝
function drawFestWillowTwig(g, x, topY, t, len = 14) {
  const sw = festSway(t, x * 0.13, 1.5);
  for (let i = 0; i < len; i++) {
    const lx = Math.round(x + sw * (i / len));
    const ly = topY + i;
    px(g, lx, ly, festInk.e);
    if (i > 1 && i % 3 === 0) {
      rect(g, lx - 2, ly, 2, 1, festInk.v);
      px(g, lx + 1, ly + 1, festInk.V);
    }
  }
}

// 13) 清明翠绿青团碟
function drawFestQingtuanPlate(g, x, y) {
  farmOval(g, x, y, 7, 2, festInk.o);
  farmOval(g, x, y - 1, 6, 2, festInk.W);
  rect(g, x - 4, y - 2, 9, 2, festInk.v); // 箬叶垫底
  for (const [dx, dy] of [[-3, -3], [3, -3], [0, -5]]) {
    pixCircle(g, x + dx, y + dy, 2, festInk.o);
    pixCircle(g, x + dx, y + dy, 1, festInk.e);
    px(g, x + dx - 1, y + dy - 1, festInk.V);
  }
}

// 14) 清明落地纸鸢 + 线轴
function drawFestKiteProp(g, x, y) {
  // 菱形彩纸鸢斜靠地面
  for (let row = 0; row < 11; row++) {
    const half = row < 5 ? row : Math.floor((10 - row) * 0.85);
    rect(g, x - half, y - 13 + row, half * 2 + 1, 1, festInk.o);
    if (half > 0) rect(g, x - half + 1, y - 13 + row, half * 2 - 1, 1, row < 5 ? festInk.U : festInk.d);
  }
  rect(g, x, y - 12, 1, 9, festInk.W);
  rect(g, x - 3, y - 9, 7, 1, festInk.y);
  // 彩带飘尾 + 线轴
  townPixelLine(g, x, y - 2, x + 5, y, festInk.D);
  townPixelLine(g, x + 5, y, x + 8, y - 2, festInk.y);
  pixCircle(g, x - 6, y - 2, 2, festInk.p);
  px(g, x - 6, y - 2, festInk.W);
}

// 15) 空中放飞纸鸢（带牵线）
function drawFestFlyingKite(g, kx, ky, ax, ay, t) {
  const dx = Math.round(Math.sin(t * 1.5 + kx) * 4);
  const dy = Math.round(Math.sin(t * 2.2) * 2 - festivalState.burstT * 3);
  const x = kx + dx, y = ky + dy;
  townPixelLine(g, ax, ay, x - 6, y + 8, festInk.s);
  townPixelLine(g, x - 6, y + 8, x, y, festInk.s);
  for (let row = 0; row < 11; row++) {
    const half = row < 5 ? row : Math.floor((10 - row) * 0.8);
    rect(g, x - half, y - 5 + row, half * 2 + 1, 1, festInk.o);
    if (half > 0) rect(g, x - half + 1, y - 5 + row, half * 2 - 1, 1, row < 5 ? festInk.U : festInk.d);
  }
  rect(g, x, y - 4, 1, 9, festInk.W);
  townPixelLine(g, x, y + 6, x + 4, y + 10, festInk.D);
  townPixelLine(g, x + 4, y + 10, x + 2, y + 14, festInk.y);
}

// 16) 劳动节木框育苗箱
function drawFestSproutBox(g, x, y) {
  farmOval(g, x, y, 11, 2, PAL.u);
  rect(g, x - 9, y - 6, 19, 6, festInk.o);
  rect(g, x - 8, y - 5, 17, 4, festInk.p);
  rect(g, x - 8, y - 3, 17, 1, festInk.k);
  rect(g, x - 8, y - 6, 17, 2, festInk.k); // 沃土
  for (const dx of [-6, -2, 2, 6]) {
    rect(g, x + dx, y - 9, 1, 4, festInk.e);
    px(g, x + dx - 1, y - 9, festInk.v);
    px(g, x + dx + 1, y - 10, festInk.V);
  }
}

// 17) 劳动节天蓝铁皮浇水壶
function drawFestWateringCan(g, x, y) {
  farmOval(g, x, y, 5, 1, PAL.u);
  rect(g, x - 3, y - 6, 7, 6, festInk.o);
  rect(g, x - 2, y - 5, 5, 4, festInk.u);
  rect(g, x - 1, y - 5, 3, 1, festInk.U);
  townPixelLine(g, x - 3, y - 3, x - 7, y - 6, festInk.U);
  px(g, x - 8, y - 6, festInk.W); // 莲蓬喷头
  rect(g, x + 4, y - 5, 2, 3, festInk.o);
  px(g, x + 4, y - 4, festInk.u);
}

// 18) 劳动节麦秆草帽
function drawFestStrawHat(g, x, y) {
  farmOval(g, x, y - 1, 7, 2, festInk.o);
  farmOval(g, x, y - 2, 6, 2, festInk.y);
  rect(g, x - 3, y - 5, 7, 3, festInk.G);
  rect(g, x - 2, y - 5, 5, 2, festInk.y);
  rect(g, x - 3, y - 3, 7, 1, festInk.e); // 绿帽带
  px(g, x + 3, y - 3, festInk.v);
}

// 19) 端午艾草菖蒲挂束（红绳扎束）
function drawFestMugwort(g, x, topY) {
  townPixelLine(g, x, topY, x - 3, topY + 10, festInk.e);
  townPixelLine(g, x, topY, x, topY + 12, festInk.v);
  townPixelLine(g, x, topY, x + 3, topY + 10, festInk.e);
  px(g, x - 2, topY + 5, festInk.V); px(g, x + 2, topY + 6, festInk.V);
  px(g, x - 1, topY + 9, festInk.v); px(g, x + 1, topY + 10, festInk.v);
  rect(g, x - 2, topY + 2, 5, 2, festInk.r); // 红绳结
  px(g, x, topY + 3, festInk.y);
}

// 20) 端午五彩香囊
function drawFestSachet(g, x, topY, t, idx = 0) {
  const sw = Math.round(festSway(t, idx + x * 0.1, 0.7));
  const sx = x + sw;
  townPixelLine(g, x, topY, sx, topY + 3, festInk.y);
  rect(g, sx - 2, topY + 3, 5, 4, festInk.o);
  rect(g, sx - 1, topY + 4, 3, 2, idx % 2 ? festInk.r : festInk.v);
  px(g, sx, topY + 4, festInk.y);
  px(g, sx - 1, topY + 7, festInk.u);
  px(g, sx, topY + 8, festInk.r);
  px(g, sx + 1, topY + 7, festInk.y);
}

// 21) 端午水面划桨彩绘龙舟（动态划行！）
function drawFestWaterDragonBoat(g, cx, y, range, t) {
  const x = Math.round(cx + Math.sin(t * 0.58) * range);
  const dir = Math.cos(t * 0.58) >= 0 ? 1 : -1;
  // 水波倒影
  townPixelLine(g, x - 11, y + 4, x + 12, y + 4, festInk.U);
  // 船身
  bambooPolygon(g, [[x - 10, y], [x + 10, y], [x + 8, y + 3], [x - 8, y + 3]], festInk.o);
  rect(g, x - 9, y, 19, 2, festInk.r);
  rect(g, x - 8, y + 1, 17, 1, festInk.G);
  // 龙头（朝行进方向）
  const hx = x + dir * 10;
  rect(g, hx - 1, y - 5, 3, 6, festInk.e);
  rect(g, hx - 1 + dir, y - 6, 4, 3, festInk.v);
  px(g, hx + dir * 2, y - 5, festInk.y);
  // 龙尾
  const tx = x - dir * 10;
  townPixelLine(g, tx, y, tx - dir * 3, y - 4, festInk.e);
  px(g, tx - dir * 3, y - 4, festInk.V);
  // 船鼓与动态船桨
  rect(g, x - 1, y - 2, 3, 2, festInk.y);
  const stroke = Math.round(Math.sin(t * 5.2) * 2);
  for (const dx of [-6, -2, 2, 6]) {
    townPixelLine(g, x + dx, y - 2, x + dx - dir * (2 + stroke), y + 3, festInk.W);
  }
}

// 22) 室内迷你木雕龙舟摆件
function drawFestTableDragonBoat(g, x, y) {
  rect(g, x - 7, y - 2, 15, 2, festInk.k);
  rect(g, x - 8, y - 5, 17, 3, festInk.o);
  rect(g, x - 7, y - 5, 15, 2, festInk.r);
  rect(g, x - 6, y - 4, 13, 1, festInk.G);
  rect(g, x + 7, y - 9, 3, 5, festInk.e);
  rect(g, x + 8, y - 10, 3, 2, festInk.v);
  px(g, x + 9, y - 9, festInk.y);
  townPixelLine(g, x - 8, y - 5, x - 10, y - 8, festInk.v);
  for (const dx of [-4, 0, 4]) px(g, x + dx, y - 6, festInk.y);
}

// 23) 七夕乞巧许愿竹（挂满彩色许愿签）
function drawFestWishBamboo(g, x, y, t) {
  farmOval(g, x, y, 5, 2, PAL.u);
  rect(g, x - 3, y - 5, 7, 5, festInk.o);
  rect(g, x - 2, y - 4, 5, 4, festInk.k);
  rect(g, x - 2, y - 4, 5, 1, festInk.p);
  // 竹竿与竹枝
  rect(g, x, y - 22, 1, 18, festInk.e);
  townPixelLine(g, x, y - 15, x - 7, y - 21, festInk.v);
  townPixelLine(g, x, y - 17, x + 7, y - 22, festInk.v);
  townPixelLine(g, x, y - 11, x + 6, y - 15, festInk.e);
  // 随风轻摇的粉/蓝/金/紫许愿签
  const strips = [[-6, -20, festInk.D], [-3, -18, festInk.U], [3, -20, festInk.y], [6, -15, festInk.X], [1, -13, festInk.d]];
  strips.forEach(([dx, dy, c], i) => {
    const sw = Math.round(festSway(t, i, 0.7));
    rect(g, x + dx + sw, y + dy, 2, 5, c);
    px(g, x + dx + sw, y + dy, festInk.W);
  });
}

// 24) 七夕成双喜鹊
function drawFestMagpies(g, x, y, t) {
  const bob = Math.floor(t * 2) % 2;
  for (const [dx, dir] of [[-5, 1], [5, -1]]) {
    const bx = x + dx, by = y - bob;
    rect(g, bx - 2, by - 3, 5, 3, festInk.o);
    rect(g, bx - 1, by - 2, 3, 2, festInk.W);
    px(g, bx + dir * 2, by - 4, festInk.o);
    px(g, bx + dir * 3, by - 4, festInk.y); // 喙
    townPixelLine(g, bx - dir * 2, by - 1, bx - dir * 5, by, festInk.u); // 尾羽
  }
  px(g, x, y - 6, festInk.D); // 中间微光小心心
}

// 25) 中秋月饼茶案（广式月饼 + 紫砂壶 + 茶杯热气）
function drawFestMooncakeTea(g, x, y, t) {
  farmOval(g, x, y, 9, 2, PAL.u);
  rect(g, x - 8, y - 3, 17, 3, festInk.o);
  rect(g, x - 7, y - 3, 15, 2, festInk.p);
  // 紫砂壶
  rect(g, x - 6, y - 7, 5, 4, festInk.k);
  rect(g, x - 5, y - 8, 3, 1, festInk.p);
  px(g, x - 1, y - 6, festInk.k);
  // 金黄月饼碟
  rect(g, x + 1, y - 4, 6, 1, festInk.W);
  rect(g, x + 1, y - 6, 3, 2, festInk.G); px(g, x + 2, y - 6, festInk.y);
  rect(g, x + 4, y - 6, 3, 2, festInk.F); px(g, x + 5, y - 6, festInk.H);
  const st = Math.floor(t * 3.5) % 3;
  px(g, x - 4, y - 9 - st, festInk.W);
}

// 26) 中秋金桂盆景
function drawFestOsmanthusPot(g, x, y) {
  farmOval(g, x, y, 6, 2, PAL.u);
  rect(g, x - 4, y - 5, 9, 5, festInk.o);
  rect(g, x - 3, y - 4, 7, 4, festInk.k);
  rect(g, x - 3, y - 4, 7, 1, festInk.p);
  pixCircle(g, x, y - 10, 5, festInk.o);
  pixCircle(g, x, y - 10, 4, festInk.e);
  for (const [dx, dy] of [[-3, -11], [0, -13], [3, -10], [-1, -8], [2, -12], [-2, -13], [1, -9]]) {
    px(g, x + dx, y + dy, festInk.y);
    px(g, x + dx + 1, y + dy, festInk.F);
  }
}

// 27) 水面漂浮荷花河灯（中秋/元宵/七夕水域点睛！）
function drawFestWaterLantern(g, x, y, t, lit, petalCol = festInk.D) {
  const bx = Math.round(x + Math.sin(t * 0.9 + x) * 2.5);
  const by = Math.round(y + Math.sin(t * 1.6 + x) * 0.6);
  // 水波暖倒影
  rect(g, bx - 4, by + 1, 9, 1, festInk.F);
  rect(g, bx - 2, by + 2, 5, 1, festInk.G);
  // 荷叶托盘 + 莲瓣 + 烛芯
  rect(g, bx - 4, by, 9, 1, festInk.e);
  rect(g, bx - 3, by - 2, 7, 2, petalCol);
  rect(g, bx - 2, by - 3, 5, 2, festInk.B);
  rect(g, bx - 1, by - 4, 3, 2, lit > 0.15 ? festInk.H : festInk.y);
}

// 28) 国庆红金三角彩旗串
function drawFestRedGoldBunting(g, x0, x1, y, sag = 3) {
  const span = Math.max(8, x1 - x0);
  for (let x = x0; x <= x1; x++) {
    const u = (x - x0) / span;
    px(g, x, Math.round(y + Math.sin(u * Math.PI) * sag), festInk.G);
  }
  for (let x = x0 + 3, i = 0; x < x1 - 4; x += 8, i++) {
    const u = (x - x0) / span;
    const yy = Math.round(y + Math.sin(u * Math.PI) * sag);
    const c = i % 2 ? festInk.y : festInk.r;
    const edge = i % 2 ? festInk.G : festInk.R;
    rect(g, x, yy + 1, 5, 2, c);
    rect(g, x + 1, yy + 3, 3, 1, c);
    px(g, x + 2, yy + 4, edge);
  }
}

// 29) 国庆红金盛开花坛槽
function drawFestFlowerTrough(g, x, y, w = 20) {
  const hw = w >> 1;
  farmOval(g, x, y, hw + 2, 2, PAL.u);
  rect(g, x - hw, y - 5, w, 5, festInk.o);
  rect(g, x - hw + 1, y - 4, w - 2, 3, festInk.R);
  rect(g, x - hw + 1, y - 4, w - 2, 1, festInk.G);
  for (let dx = -hw + 2, i = 0; dx <= hw - 2; dx += 3, i++) {
    rect(g, x + dx, y - 8, 1, 3, festInk.e);
    const c = i % 3 === 0 ? festInk.r : i % 3 === 1 ? festInk.y : festInk.P;
    rect(g, x + dx - 1, y - 10 + (i % 2), 3, 2, c);
    px(g, x + dx, y - 10 + (i % 2), festInk.H);
  }
}

// 30) 重阳九层花糕（插小彩旗）
function drawFestChongyangCake(g, x, y) {
  farmOval(g, x, y, 7, 2, festInk.o);
  farmOval(g, x, y - 1, 6, 2, festInk.u);
  rect(g, x - 4, y - 4, 9, 3, festInk.F);
  rect(g, x - 3, y - 6, 7, 2, festInk.W);
  rect(g, x - 2, y - 8, 5, 2, festInk.D);
  for (const dx of [-2, 0, 2]) px(g, x + dx, y - 5, festInk.r); // 红枣点缀
  rect(g, x + 1, y - 13, 1, 6, festInk.g);
  rect(g, x + 2, y - 13, 4, 2, festInk.r);
  px(g, x + 5, y - 12, festInk.y);
}

// 31) 重阳金秋菊花盆栽
function drawFestChrysanthemum(g, x, y, variant = 0) {
  const cols = variant % 2 === 0 ? [festInk.F, festInk.y, festInk.W] : [festInk.y, festInk.W, festInk.F];
  drawCalendarFlowerPot(g, x, y, cols);
}

// 32) 万圣节发光笑脸杰克南瓜灯
function drawFestJackOLantern(g, x, y, big = true, t = 0, lit = 0.5) {
  const flk = lit > 0.15 ? (Math.sin(t * 9 + x) > -0.6 ? festInk.H : festInk.y) : festInk.y;
  if (big) {
    farmOval(g, x, y, 6, 2, PAL.u);
    rect(g, x - 1, y - 10, 2, 2, festInk.e); // 绿蒂
    rect(g, x - 5, y - 8, 11, 8, festInk.o);
    rect(g, x - 4, y - 8, 9, 7, festInk.K);
    rect(g, x - 3, y - 8, 7, 7, festInk.O);
    rect(g, x - 1, y - 8, 3, 7, festInk.F);
    // 发光三角眼与锯齿大笑
    px(g, x - 2, y - 6, flk); px(g, x + 2, y - 6, flk);
    px(g, x - 3, y - 3, flk); px(g, x - 1, y - 2, flk); px(g, x + 1, y - 2, flk); px(g, x + 3, y - 3, flk);
  } else {
    farmOval(g, x, y, 4, 1, PAL.u);
    px(g, x, y - 7, festInk.e);
    rect(g, x - 3, y - 6, 7, 6, festInk.o);
    rect(g, x - 2, y - 5, 5, 4, festInk.O);
    px(g, x - 1, y - 4, flk); px(g, x + 1, y - 4, flk);
    rect(g, x - 1, y - 2, 3, 1, flk);
  }
}

// 33) 万圣角落蛛网 + 垂吊小蜘蛛
function drawFestSpiderweb(g, x, y, dirX = 1, size = 10, t = 0) {
  const s = size;
  townPixelLine(g, x, y, x + dirX * s, y, festInk.s);
  townPixelLine(g, x, y, x, y + s, festInk.s);
  townPixelLine(g, x, y, x + dirX * Math.round(s * 0.72), y + Math.round(s * 0.72), festInk.s);
  townPixelLine(g, x + dirX * Math.round(s * 0.45), y, x, y + Math.round(s * 0.45), festInk.s);
  townPixelLine(g, x + dirX * Math.round(s * 0.82), y, x, y + Math.round(s * 0.82), festInk.s);
  // 悬垂小蜘蛛
  const drop = 4 + Math.round(Math.sin(t * 1.8 + x) * 2);
  const sx = x + dirX * Math.round(s * 0.52);
  townPixelLine(g, sx, y + 2, sx, y + 2 + drop, festInk.s);
  rect(g, sx - 1, y + 2 + drop, 2, 2, festInk.o);
}

// 34) 万圣小蝙蝠悬垂串（带自然弧度）
function drawFestBatGarland(g, x0, x1, y, t) {
  const span = Math.max(8, x1 - x0);
  for (let x = x0; x <= x1; x++) {
    const yy = Math.round(y + Math.sin(((x - x0) / span) * Math.PI) * 3);
    px(g, x, yy, festInk.z);
  }
  const flap = Math.floor(t * 7) % 2;
  for (let x = x0 + 6, i = 0; x < x1 - 4; x += 14, i++) {
    const wy = Math.round(y + Math.sin(((x - x0) / span) * Math.PI) * 3);
    const by = wy + 3 + (i % 2) * 2;
    px(g, x, wy + 1, festInk.s); px(g, x, wy + 2, festInk.s);
    rect(g, x - 1, by, 3, 2, festInk.o);
    rect(g, x - 3, by - flap, 2, 1, festInk.z);
    rect(g, x + 2, by - flap, 2, 1, festInk.z);
    px(g, x, by, festInk.y); // 亮黄小眼
  }
}

// 35) 万圣飘浮微笑小幽灵
function drawFestMiniGhost(g, x, y, t) {
  const gx = Math.round(x + Math.sin(t * 1.7 + x) * 2);
  const gy = Math.round(y + Math.sin(t * 2.8 + x) * 1.6);
  g.save();
  g.globalAlpha = 0.88;
  rect(g, gx - 3, gy - 7, 7, 6, festInk.W);
  rect(g, gx - 2, gy - 8, 5, 1, festInk.W);
  px(g, gx - 3, gy - 1, festInk.s); px(g, gx, gy - 1, festInk.s); px(g, gx + 3, gy - 1, festInk.s);
  px(g, gx - 1, gy - 6, festInk.o); px(g, gx + 1, gy - 6, festInk.o);
  px(g, gx - 2, gy - 5, festInk.D); px(g, gx + 2, gy - 5, festInk.D);
  g.restore();
}

// 36) 万圣发光紫魔法药水瓶 / 紫光蘑菇簇
function drawFestWitchPotion(g, x, y, t) {
  const glow = Math.sin(t * 4 + x) > 0 ? festInk.X : festInk.Z;
  rect(g, x - 3, y - 5, 7, 5, festInk.o);
  rect(g, x - 2, y - 4, 5, 3, festInk.z);
  rect(g, x - 2, y - 3, 5, 2, glow);
  rect(g, x - 1, y - 7, 3, 2, festInk.s);
  px(g, x, y - 8, festInk.p); // 软木塞
  px(g, x - 1, y - 3, festInk.H);
}

// 37) 圣诞冬青红结花环
function drawFestXmasWreath(g, x, y) {
  pixCircle(g, x, y, 5, festInk.o);
  pixCircle(g, x, y, 4, festInk.e);
  pixCircle(g, x, y, 2, festInk.o);
  // 中心留空感（用深色小孔）
  px(g, x, y, festInk.k);
  // 亮绿松针与小红果
  px(g, x - 3, y - 2, festInk.v); px(g, x + 3, y - 1, festInk.v); px(g, x - 2, y + 3, festInk.v);
  px(g, x - 3, y + 1, festInk.r); px(g, x + 3, y + 2, festInk.y); px(g, x + 2, y - 3, festInk.r);
  // 顶部大红蝴蝶结
  rect(g, x - 2, y - 5, 5, 2, festInk.r);
  px(g, x, y - 4, festInk.y);
  px(g, x - 1, y - 3, festInk.P); px(g, x + 1, y - 3, festInk.P);
}

// 38) 圣诞彩带礼物堆
function drawFestGiftPile(g, x, y) {
  farmOval(g, x, y, 8, 2, PAL.u);
  // 左侧红金大礼盒
  rect(g, x - 7, y - 7, 8, 7, festInk.o);
  rect(g, x - 6, y - 6, 6, 5, festInk.r);
  rect(g, x - 4, y - 6, 2, 5, festInk.y);
  rect(g, x - 6, y - 4, 6, 1, festInk.y);
  px(g, x - 4, y - 7, festInk.y); px(g, x - 3, y - 7, festInk.H);
  // 右侧松绿小礼盒
  rect(g, x + 1, y - 5, 6, 5, festInk.o);
  rect(g, x + 2, y - 4, 4, 3, festInk.e);
  rect(g, x + 3, y - 4, 1, 3, festInk.W);
  rect(g, x + 2, y - 3, 4, 1, festInk.P);
  px(g, x + 3, y - 5, festInk.r);
}

// 39) 圣诞壁炉/梁上圣诞袜
function drawFestStockings(g, xs, y) {
  xs.forEach((x, i) => {
    const col = i % 2 === 1 ? festInk.e : festInk.r;
    const hi = i % 2 === 1 ? festInk.v : festInk.P;
    rect(g, x - 2, y, 5, 2, festInk.W); // 白毛边
    rect(g, x - 1, y + 2, 4, 5, col);
    rect(g, x - 3, y + 5, 6, 3, col);
    px(g, x - 2, y + 6, hi);
    px(g, x + 1, y + 3, festInk.y);
  });
}

// 40) 迷你红围巾雪人
function drawFestMiniSnowman(g, x, y) {
  farmOval(g, x, y, 6, 2, PAL.u);
  pixCircle(g, x, y - 5, 5, festInk.o);
  pixCircle(g, x, y - 5, 4, festInk.W);
  pixCircle(g, x, y - 11, 3, festInk.o);
  pixCircle(g, x, y - 11, 2, festInk.W);
  // 围巾
  rect(g, x - 3, y - 9, 7, 2, festInk.r);
  rect(g, x + 2, y - 7, 2, 3, festInk.P);
  // 眼睛与胡萝卜鼻
  px(g, x - 1, y - 12, festInk.o); px(g, x + 1, y - 12, festInk.o);
  rect(g, x, y - 11, 2, 1, festInk.O);
  // 小礼帽
  rect(g, x - 3, y - 14, 7, 1, festInk.o);
  rect(g, x - 2, y - 16, 5, 2, festInk.o);
  rect(g, x - 2, y - 15, 5, 1, festInk.r);
}

/* ==========================================================================
   第二层：27 个场景坐标精准锚点配置（全部按 320×180 实拍参考图逐场景校准！）
   ========================================================================== */

/*
  每个场景声明自己的自然结构锚点：
  - eaves:     [[x0, x1, y, count?], ...]          屋檐/横梁/窗框上沿（挂灯笼、星灯串、蝙蝠串、彩旗、松枝灯）
  - doorway:   { lx, rx, topY, h, fuX, fuY }       门框/立柱（贴春联福字、挂圣诞花环、悬艾草菖蒲）
  - fuSpot:    [x, y, big?]                        单福字/花环焦点位（若无门框则贴玻璃/木墙/布告栏）
  - hero:      [x, y, h?]                          主摆件落位（圣诞树/新年钟/许愿竹/花坛/育苗箱，带互动热区）
  - table:     [x, y]                              案几/桌台/凳面（月饼茶案、热汤圆碗、青团碟、重阳糕、粽子篮、龙舟摆件、药水瓶）
  - accent:    [x, y]                              次装饰落位（金桔盆栽、金桂盆栽、秋菊、小雪人、礼物堆、南瓜灯、纸鸢）
  - accent2:   [x, y]                              第三对称落位（双门灯、双南瓜、双菊盆等）
  - web:       [x, y, dirX, size]                  万圣节角落蛛网位置
  - willow:    [[x, topY, len], ...]               清明垂柳位置
  - water:     { cx, y, range, lanterns:[[x,y],..] } 有水域的场景（动态划桨龙舟 + 漂浮荷花河灯！）
  - kiteSky:   [kx, ky, ax, ay]                    室外空旷天空放飞纸鸢坐标
  - outdoor:   true/false                          是否拥有开放天空（支持远山烟花、超大满月、银河流星、驯鹿雪橇等）
  - indoorVase:true                                室内场景春节用瓷瓶寒梅替代室外大鞭炮
  - signSpot:  [x, y]                              元旦发光「26★」倒计时牌位
  - stockings: [xs, y]                             壁炉/横梁挂圣诞袜位
  - custom:    (g, fest, t, lit, fx) => void       该场景独有的高光彩蛋（如活字印坊晾纸绳节令版画、雪山木屋壁炉松枝等）
*/

const SCENE_FESTIVAL_LAYOUTS = {
  town: {
    name: '街角双铺的节令店招、灯饰与外摆',
    outdoor: true,
    eaves: [[10, 102, 72, 4], [212, 302, 72, 4], [120, 178, 91, 3]],
    doorway: { lx: 233, rx: 263, topY: 79, h: 17, fuX: 249, fuY: 85 },
    fuSpot: [56, 85, false],
    hero: [195, 114, 19],
    table: [53, 106],
    accent: [96, 108],
    accent2: [278, 108],
    web: [11, 73, 1, 10],
    willow: [[12, 73, 13], [100, 73, 12], [214, 73, 13]],
    kiteSky: [164, 34, 126, 92],
    signSpot: [149, 86],
  },
  camp: {
    name: '林间帐篷灯串、营火野餐与溪面花灯',
    outdoor: true,
    eaves: [[32, 92, 74, 3], [228, 290, 75, 3]],
    fuSpot: [58, 104, false],
    hero: [118, 128, 18],
    table: [192, 135],
    accent: [86, 127],
    accent2: [232, 128],
    web: [42, 96, 1, 9],
    willow: [[24, 70, 15], [292, 72, 15]],
    water: { cx: 162, y: 168, range: 26, lanterns: [[78, 166], [236, 169]] },
    kiteSky: [196, 36, 258, 94],
  },
  sea: {
    name: '灯塔栏台灯饰、沙滩节礼与海上龙舟',
    outdoor: true,
    eaves: [[253, 279, 64, 3], [112, 132, 109, 2]],
    fuSpot: [266, 113, false],
    hero: [212, 128, 18],
    table: [186, 138],
    accent: [244, 126],
    accent2: [94, 146],
    web: [254, 65, 1, 9],
    willow: [[52, 86, 14], [78, 92, 13]],
    water: { cx: 164, y: 92, range: 32, lanterns: [[132, 97], [204, 96]] },
    kiteSky: [176, 36, 112, 108],
  },
  cabin: {
    name: '雪山木屋壁炉松枝、圣诞树与暖窗灯饰',
    outdoor: false,
    indoorVase: true,
    eaves: [[46, 110, 44, 3], [216, 282, 81, 4]],
    fuSpot: [249, 62, true],
    hero: [200, 132, 20],
    table: [182, 142],
    accent: [294, 134],
    accent2: [38, 135],
    web: [47, 46, 1, 10],
    willow: [[49, 46, 13], [107, 46, 13]],
    signSpot: [249, 61],
    stockings: [[231, 249, 267], 84],
  },
  garden: {
    name: '樱花枝头灯笼、竹篱饰物与锦鲤池河灯',
    outdoor: true,
    eaves: [[228, 314, 68, 4], [126, 214, 65, 3]],
    doorway: { lx: 256, rx: 288, topY: 72, h: 17, fuX: 272, fuY: 79 },
    hero: [218, 106, 17],
    table: [98, 104],
    accent: [244, 98],
    accent2: [298, 98],
    web: [122, 62, 1, 10],
    willow: [[34, 58, 14], [84, 64, 14], [170, 65, 11]],
    water: { cx: 102, y: 141, range: 18, lanterns: [[78, 138], [130, 145]] },
    kiteSky: [182, 30, 118, 86],
  },
  study: {
    name: '自习室暖窗灯串、书桌节令小景与布告栏',
    outdoor: false,
    indoorVase: true,
    eaves: [[188, 306, 28, 4], [62, 142, 34, 3]],
    fuSpot: [102, 58, true],
    hero: [268, 112, 16],
    table: [96, 112],
    accent: [216, 112],
    accent2: [56, 138],
    web: [188, 30, 1, 10],
    willow: [[194, 30, 13], [300, 30, 13]],
    signSpot: [102, 58],
  },
  pond: {
    name: '柳荫栈桥彩灯、池面龙舟与漂浮荷花灯',
    outdoor: true,
    eaves: [[18, 134, 148, 4], [196, 308, 148, 4]],
    fuSpot: [198, 126, false],
    hero: [186, 148, 16],
    table: [160, 146],
    accent: [140, 148],
    accent2: [288, 154],
    web: [188, 122, 1, 9],
    willow: [[30, 72, 18], [76, 78, 17], [100, 82, 15]],
    water: { cx: 118, y: 124, range: 20, lanterns: [[102, 130], [218, 126]] },
    kiteSky: [224, 34, 152, 108],
    custom(g, fest, t, lit) {
      if (fest === 'spring' || fest === 'lantern' || fest === 'midautumn') {
        const pal = fest === 'midautumn' ? [festInk.G, festInk.y, festInk.g]
          : fest === 'lantern' ? lanternFestivalStyles[0] : [festInk.r, festInk.P, festInk.R];
        drawPixelLantern(g, 38, 86, 'small', festSway(t, 1, 0.9), lit, pal[0], pal[1], pal[2], fest === 'lantern');
        drawPixelLantern(g, 84, 92, 'small', festSway(t, 2, 0.9), lit, pal[0], pal[1], pal[2], fest === 'lantern');
      }
    },
  },
  train: {
    name: '车厢行李架挂灯、窗花剪纸与窗台节礼',
    outdoor: false,
    indoorVase: true,
    eaves: [[16, 250, 24, 6]],
    fuSpot: [148, 56, true],
    hero: [148, 86, 15],
    table: [52, 86],
    accent: [228, 86],
    accent2: [275, 90],
    web: [14, 36, 1, 10],
    willow: [[22, 26, 12], [116, 26, 12], [208, 26, 12]],
    signSpot: [275, 42],
    custom(g, fest) {
      if (fest === 'spring') {
        // 三扇车窗贴精致红窗花
        drawFestFuDiamond(g, 52, 56, false);
        drawFestFuDiamond(g, 228, 56, false);
      } else if (fest === 'christmas') {
        drawFestXmasWreath(g, 298, 82);
      }
    },
  },
  space: {
    name: '星际观景舷窗星灯、零重力饰件与节令终端',
    outdoor: false,
    indoorVase: true,
    eaves: [[98, 222, 26, 5]],
    fuSpot: [160, 20, false],
    hero: [274, 146, 16],
    table: [48, 146],
    accent: [236, 146],
    accent2: [76, 146],
    web: [98, 28, 1, 11],
    willow: [[102, 28, 12], [218, 28, 12]],
    signSpot: [268, 120],
  },
  airship: {
    name: '云海飞艇缆绳彩灯、甲板圣诞树与云端风筝',
    outdoor: true,
    eaves: [[102, 234, 118, 5], [14, 84, 86, 3]],
    fuSpot: [82, 114, false],
    hero: [194, 140, 18],
    table: [122, 134],
    accent: [152, 140],
    accent2: [296, 140],
    web: [16, 88, 1, 10],
    willow: [[106, 54, 15], [228, 56, 14]],
    kiteSky: [212, 46, 156, 118],
  },
  laundry: {
    name: '深夜洗衣房玻璃窗灯饰、顶柜小景与长凳节礼',
    outdoor: false,
    indoorVase: true,
    eaves: [[10, 96, 26, 3], [108, 232, 65, 4]],
    fuSpot: [68, 66, true],
    hero: [268, 80, 15],
    table: [170, 82],
    accent: [126, 65],
    accent2: [216, 65],
    web: [8, 28, 1, 10],
    willow: [[14, 28, 14], [90, 28, 13]],
    signSpot: [270, 52],
  },
  bamboo: {
    name: '竹林禅院飞檐宫灯、殿门春联与竹池河灯',
    outdoor: true,
    eaves: [[28, 100, 70, 3], [198, 308, 78, 4]],
    doorway: { lx: 226, rx: 278, topY: 86, h: 24, fuX: 252, fuY: 98 },
    hero: [170, 132, 18],
    table: [116, 134],
    accent: [210, 126],
    accent2: [296, 126],
    web: [30, 72, 1, 10],
    willow: [[36, 70, 15], [92, 70, 14], [202, 78, 14]],
    water: { cx: 52, y: 158, range: 16, lanterns: [[32, 156], [80, 162]] },
    kiteSky: [154, 24, 114, 116],
  },
  greenhouse: {
    name: '雨后温室铁艺顶梁灯串、花门花环与工作台摆设',
    outdoor: false,
    indoorVase: true,
    eaves: [[36, 128, 44, 3], [188, 282, 44, 3]],
    fuSpot: [157, 78, true],
    hero: [162, 122, 16],
    table: [134, 122],
    accent: [188, 122],
    accent2: [104, 138],
    web: [134, 60, 1, 10],
    willow: [[52, 44, 14], [262, 44, 14]],
    signSpot: [157, 66],
  },
  desert: {
    name: '绿洲布棚挂灯、土墙门饰与庭院水池河灯',
    outdoor: true,
    eaves: [[26, 180, 107, 5], [92, 224, 72, 4]],
    doorway: { lx: 189, rx: 223, topY: 100, h: 26, fuX: 206, fuY: 112 },
    hero: [284, 136, 19],
    table: [112, 138],
    accent: [176, 136],
    accent2: [236, 136],
    web: [28, 108, 1, 10],
    willow: [[34, 108, 12], [174, 108, 12]],
    water: { cx: 246, y: 152, range: 14, lanterns: [[232, 151], [260, 153]] },
    kiteSky: [136, 34, 62, 118],
  },
  hotspring: {
    name: '雪地汤屋飞檐灯笼、池面漂浮托盘与雪岸小景',
    outdoor: true,
    eaves: [[236, 314, 92, 4], [60, 196, 94, 4]],
    fuSpot: [272, 106, false],
    hero: [222, 128, 18],
    table: [252, 132],
    accent: [28, 154],
    accent2: [294, 150],
    web: [238, 94, 1, 10],
    willow: [[240, 94, 13], [310, 94, 13]],
    water: { cx: 136, y: 124, range: 24, lanterns: [[96, 120], [178, 128]] },
    kiteSky: [148, 34, 64, 114],
  },
  nightferry: {
    name: '候船棚彩灯、渡轮檐灯与港湾龙舟河灯',
    outdoor: true,
    eaves: [[12, 112, 96, 4], [228, 272, 102, 2]],
    doorway: { lx: 22, rx: 102, topY: 100, h: 24, fuX: 62, fuY: 108 },
    hero: [124, 138, 18],
    table: [62, 136],
    accent: [276, 144],
    accent2: [16, 138],
    web: [14, 98, 1, 10],
    willow: [[16, 98, 13], [108, 98, 13]],
    water: { cx: 184, y: 120, range: 22, lanterns: [[164, 124], [210, 126]] },
    kiteSky: [172, 36, 114, 102],
  },
  deep: {
    name: '深海观测窗灯带、实验台节礼与声呐徽标',
    outdoor: false,
    indoorVase: true,
    eaves: [[74, 246, 35, 5]],
    fuSpot: [160, 32, false],
    hero: [276, 122, 16],
    table: [218, 115],
    accent: [46, 114],
    accent2: [296, 156],
    web: [72, 38, 1, 11],
    willow: [[78, 36, 13], [242, 36, 13]],
    signSpot: [160, 29],
  },
  printshop: {
    name: '活字印坊晾纸绳节令版画、暖窗灯饰与印台摆件',
    outdoor: false,
    indoorVase: true,
    eaves: [[24, 146, 24, 4]],
    fuSpot: [198, 56, false],
    hero: [46, 92, 16],
    table: [124, 114],
    accent: [88, 92],
    accent2: [286, 142],
    web: [24, 26, 1, 10],
    willow: [[30, 26, 14], [142, 26, 13]],
    signSpot: [198, 56],
    custom(g, fest) {
      // 晾纸绳上的专属手印节令版画（不同节日不同版画样式！）
      for (const [i, x] of [238, 254, 270, 286].entries()) {
        const bg = fest === 'spring' || fest === 'nationalday' ? festInk.r
          : fest === 'halloween' ? festInk.z
          : fest === 'newyear' ? '#243c64' : '#eadbc0';
        const ink = fest === 'spring' || fest === 'nationalday' ? festInk.y
          : fest === 'halloween' ? festInk.O
          : fest === 'newyear' ? festInk.U : sceneFestivalColors[fest][0];
        rect(g, x - 4, 37, 9, 14, festInk.o);
        rect(g, x - 3, 38, 7, 12, bg);
        sceneFestivalMark(g, x, 43, fest, 1, ink);
        rect(g, x - 2, 48, 5, 1, i % 2 ? festInk.G : ink);
      }
    },
  },
  karst: {
    name: '溶洞石钟乳彩灯、暗河荷花灯与栈道节礼',
    outdoor: false,
    eaves: [[72, 152, 48, 3], [166, 246, 50, 3]],
    fuSpot: [46, 118, false],
    hero: [266, 138, 17],
    table: [106, 135],
    accent: [168, 136],
    accent2: [64, 138],
    web: [74, 52, 1, 11],
    willow: [[80, 52, 14], [240, 52, 14]],
    water: { cx: 152, y: 112, range: 28, lanterns: [[108, 116], [198, 114]] },
  },
  projection: {
    name: '怀旧放映厅顶梁灯饰、胶片室小景与节日片头',
    outdoor: false,
    indoorVase: true,
    eaves: [[88, 296, 34, 5]],
    fuSpot: [128, 66, true],
    hero: [294, 138, 17],
    table: [268, 104],
    accent: [168, 156],
    accent2: [214, 104],
    web: [88, 36, 1, 10],
    willow: [[94, 36, 13], [290, 36, 13]],
    signSpot: [272, 66],
  },
  weatherstation: {
    name: '山顶气象站屋檐彩灯、缆线旗饰与观景台摆设',
    outdoor: true,
    eaves: [[36, 144, 94, 4], [146, 256, 82, 4]],
    doorway: { lx: 81, rx: 99, topY: 102, h: 24, fuX: 90, fuY: 112 },
    hero: [198, 144, 18],
    table: [156, 128],
    accent: [54, 138],
    accent2: [248, 144],
    web: [38, 96, 1, 9],
    willow: [[38, 96, 12], [142, 96, 12]],
    kiteSky: [218, 36, 182, 82],
    signSpot: [118, 86],
  },
  watermill: {
    name: '溪谷水磨坊屋檐灯笼、春联门饰与溪面龙舟河灯',
    outdoor: true,
    eaves: [[30, 140, 92, 4]],
    doorway: { lx: 85, rx: 107, topY: 106, h: 20, fuX: 96, fuY: 114 },
    hero: [138, 146, 18],
    table: [52, 140],
    accent: [228, 146],
    accent2: [286, 148],
    web: [32, 94, 1, 10],
    willow: [[34, 94, 13], [136, 94, 13], [250, 118, 12]],
    water: { cx: 214, y: 114, range: 22, lanterns: [[190, 116], [242, 118]] },
    kiteSky: [224, 34, 148, 96],
  },
  aurora: {
    name: '极光雪岸圣诞树、雪地灯架与长椅热饮节礼',
    outdoor: true,
    eaves: [[84, 114, 120, 2]],
    fuSpot: [98, 128, false],
    hero: [154, 152, 20],
    table: [236, 144],
    accent: [60, 152],
    accent2: [284, 154],
    web: [84, 120, 1, 9],
    willow: [[86, 120, 12], [112, 120, 12]],
    water: { cx: 158, y: 114, range: 24, lanterns: [[118, 118], [206, 116]] },
    kiteSky: [168, 38, 98, 122],
  },
  glowgrove: {
    name: '荧光菌林巨伞悬灯、林间精灵小树与菌台节礼',
    outdoor: false,
    eaves: [[22, 88, 72, 3], [220, 290, 76, 3]],
    fuSpot: [56, 62, false],
    hero: [188, 144, 18],
    table: [156, 142],
    accent: [82, 142],
    accent2: [234, 148],
    web: [24, 72, 1, 11],
    willow: [[28, 72, 15], [84, 72, 14], [228, 76, 15], [284, 76, 14]],
    water: { cx: 156, y: 136, range: 8, lanterns: [[148, 136], [164, 138]] },
  },
  clocktower: {
    name: '钟楼机芯顶梁星灯、齿轮栏灯笼与长桌节礼',
    outdoor: false,
    indoorVase: true,
    eaves: [[48, 282, 28, 5], [164, 268, 108, 4]],
    fuSpot: [298, 94, false],
    hero: [50, 140, 18],
    table: [106, 142],
    accent: [22, 132],
    accent2: [292, 144],
    web: [12, 38, 1, 10],
    willow: [[166, 108, 13], [264, 108, 13]],
    signSpot: [216, 104],
  },
  glasshall: {
    name: '彩窗花厅拱顶灯串、中庭花树与花厅节庆案台',
    outdoor: false,
    indoorVase: true,
    eaves: [[36, 94, 26, 2], [126, 194, 24, 3], [224, 282, 26, 2]],
    fuSpot: [160, 22, false],
    hero: [108, 138, 20],
    table: [246, 132],
    accent: [36, 140],
    accent2: [278, 148],
    web: [128, 26, 1, 11],
    willow: [[40, 28, 15], [276, 28, 15]],
    signSpot: [246, 112],
  },
  kiteroof: {
    name: '风筝屋顶栏墙彩灯、手作案台节礼与天台风筝',
    outdoor: true,
    eaves: [[18, 116, 126, 3], [124, 302, 112, 5]],
    fuSpot: [68, 132, false],
    hero: [200, 148, 18],
    table: [152, 134],
    accent: [56, 150],
    accent2: [284, 148],
    web: [20, 126, 1, 10],
    willow: [[22, 126, 13], [112, 126, 13]],
    kiteSky: [214, 34, 152, 130],
  },
};

/* ==========================================================================
   第三层：统一绘制调度（每个节日组合本场景专属的立体像素道具）
   ========================================================================== */

function drawSceneFestivalProps(g, id, fest, t, lit, fx) {
  const cfg = SCENE_FESTIVAL_LAYOUTS[id];
  if (!cfg || fest === 'none') return;
  const [hx, hy, hh = 18] = cfg.hero;
  const [tx, ty] = cfg.table;
  const [ax, ay] = cfg.accent;
  const [a2x, a2y] = cfg.accent2;

  if (fest === 'newyear') {
    for (const [x0, x1, y] of cfg.eaves) drawFestStringLights(g, x0, x1, y, 2, t, lit, 'newyear');
    drawFestNewYearBell(g, hx, hy, t);
    if (cfg.signSpot) drawFestYearPlaque(g, cfg.signSpot[0], cfg.signSpot[1], lit);
    drawFestTangyuanBowl(g, tx, ty, t); // 跨年热茶/年糕小碗暖场
    drawCalendarFlowerPot(g, ax, ay, [festInk.U, festInk.W, festInk.y]);
  } else if (fest === 'spring') {
    for (const [x0, x1, y, cnt] of cfg.eaves) drawFestLanternLine(g, x0, x1, y, cnt || 3, t, lit, 'spring', 'small');
    if (cfg.doorway) {
      const d = cfg.doorway;
      drawFestCouplets(g, d.lx, d.rx, d.topY, d.h, d.fuX, d.fuY);
      if (!cfg.indoorVase) drawFestFirecrackerStr(g, d.rx + 6, d.topY, 12);
    } else if (cfg.fuSpot) {
      drawFestFuDiamond(g, cfg.fuSpot[0], cfg.fuSpot[1], !!cfg.fuSpot[2]);
    }
    drawFestKumquatPot(g, hx, hy);
    if (cfg.indoorVase) drawFestPlumVase(g, tx, ty);
    else drawFestKumquatPot(g, ax, ay);
    drawFestPlumVase(g, a2x, a2y);
  } else if (fest === 'lantern') {
    for (const [x0, x1, y, cnt] of cfg.eaves) drawFestLanternLine(g, x0, x1, y, cnt || 3, t, lit, 'lantern', 'small');
    const firstEave = cfg.eaves[0];
    if (firstEave) drawFestFishLantern(g, Math.round((firstEave[0] + firstEave[1]) / 2), firstEave[2], t, lit);
    drawFarmRabbitLantern(g, hx, hy);
    drawFestTangyuanBowl(g, tx, ty, t);
    if (cfg.water) {
      for (const [wx, wy] of cfg.water.lanterns) drawFestWaterLantern(g, wx, wy, t, lit, festInk.D);
    } else {
      drawFestPlumVase(g, ax, ay);
    }
  } else if (fest === 'qingming') {
    for (const [wx, wy, len] of cfg.willow || []) drawFestWillowTwig(g, wx, wy, t, len);
    if (cfg.kiteSky) drawFestFlyingKite(g, cfg.kiteSky[0], cfg.kiteSky[1], cfg.kiteSky[2], cfg.kiteSky[3], t);
    drawFestKiteProp(g, hx, hy);
    drawFestQingtuanPlate(g, tx, ty);
    drawCalendarFlowerPot(g, ax, ay, [festInk.V, festInk.W, festInk.U]);
  } else if (fest === 'laborday') {
    drawFestSproutBox(g, hx, hy);
    drawFestWateringCan(g, tx, ty);
    drawFestStrawHat(g, ax, ay);
    drawCalendarFlowerPot(g, a2x, a2y, [festInk.v, festInk.y, festInk.V]);
  } else if (fest === 'dragonboat') {
    if (cfg.doorway) {
      drawFestMugwort(g, cfg.doorway.lx, cfg.doorway.topY);
      drawFestMugwort(g, cfg.doorway.rx, cfg.doorway.topY);
    } else if (cfg.eaves[0]) {
      drawFestMugwort(g, cfg.eaves[0][0] + 6, cfg.eaves[0][2]);
      drawFestMugwort(g, cfg.eaves[0][1] - 6, cfg.eaves[0][2]);
    }
    for (const [x0, x1, y, cnt] of cfg.eaves) {
      const n = Math.max(2, cnt || 3);
      for (let i = 0; i < n; i++) {
        drawFestSachet(g, Math.round(x0 + (x1 - x0) * (i + 0.5) / n), y, t, i);
      }
    }
    drawFarmZongziBasket(g, hx, hy);
    drawFarmZongziPlate(g, tx, ty);
    if (cfg.water) {
      drawFestWaterDragonBoat(g, cfg.water.cx, cfg.water.y, cfg.water.range, t);
    } else {
      drawFestTableDragonBoat(g, ax, ay);
    }
  } else if (fest === 'qixi') {
    for (const [x0, x1, y] of cfg.eaves) drawFestStringLights(g, x0, x1, y, 3, t, lit, 'qixi');
    drawFestWishBamboo(g, hx, hy, t);
    drawFestMagpies(g, tx, ty - 4, t);
    if (cfg.water) {
      for (const [wx, wy] of cfg.water.lanterns) drawFestWaterLantern(g, wx, wy, t, lit, festInk.X);
    } else {
      drawFestPlumVase(g, ax, ay);
    }
  } else if (fest === 'midautumn') {
    for (const [x0, x1, y, cnt] of cfg.eaves) drawFestLanternLine(g, x0, x1, y, cnt || 3, t, lit, 'midautumn', 'small');
    drawFarmRabbitLantern(g, hx, hy);
    drawFestMooncakeTea(g, tx, ty, t);
    drawFestOsmanthusPot(g, ax, ay);
    drawFestOsmanthusPot(g, a2x, a2y);
    if (cfg.water) {
      for (const [wx, wy] of cfg.water.lanterns) drawFestWaterLantern(g, wx, wy, t, lit, festInk.y);
    }
  } else if (fest === 'nationalday') {
    for (const [x0, x1, y] of cfg.eaves) drawFestRedGoldBunting(g, x0, x1, y, 2);
    if (cfg.eaves[0]) {
      drawPixelLantern(g, cfg.eaves[0][0] + 4, cfg.eaves[0][2], 'small', festSway(t, 1, 0.6), lit, festInk.r, festInk.P, festInk.R, false);
      drawPixelLantern(g, cfg.eaves[0][1] - 4, cfg.eaves[0][2], 'small', festSway(t, 2, 0.6), lit, festInk.r, festInk.P, festInk.R, false);
    }
    drawFestFlowerTrough(g, hx, hy, 20);
    drawCalendarFlowerPot(g, ax, ay, [festInk.r, festInk.y, festInk.P]);
    drawCalendarFlowerPot(g, a2x, a2y, [festInk.y, festInk.r, festInk.P]);
  } else if (fest === 'chongyang') {
    drawFestChrysanthemum(g, hx, hy, 0);
    drawFestChongyangCake(g, tx, ty);
    drawFestChrysanthemum(g, ax, ay, 1);
    drawFestChrysanthemum(g, a2x, a2y, 0);
  } else if (fest === 'halloween') {
    for (const [x0, x1, y] of cfg.eaves) drawFestBatGarland(g, x0, x1, y, t);
    if (cfg.web) drawFestSpiderweb(g, cfg.web[0], cfg.web[1], cfg.web[2], cfg.web[3], t);
    drawFestJackOLantern(g, hx, hy, true, t, lit);
    drawFestJackOLantern(g, ax, ay, false, t, lit);
    drawFestWitchPotion(g, tx, ty, t);
    drawFestMiniGhost(g, a2x, a2y - 6, t);
  } else if (fest === 'christmas') {
    for (const [x0, x1, y] of cfg.eaves) drawFestStringLights(g, x0, x1, y, 2, t, lit, 'christmas');
    if (cfg.stockings) drawFestStockings(g, cfg.stockings[0], cfg.stockings[1]);
    if (cfg.doorway) drawFestXmasWreath(g, cfg.doorway.fuX, cfg.doorway.fuY);
    else if (cfg.fuSpot) drawFestXmasWreath(g, cfg.fuSpot[0], cfg.fuSpot[1]);
    drawFarmChristmasTree(g, hx, hy, hh, t, lit);
    drawFestGiftPile(g, tx, ty);
    if (cfg.outdoor) drawFestMiniSnowman(g, ax, ay);
    else drawFestGiftPile(g, ax, ay);
  }

  if (cfg.custom) cfg.custom(g, fest, t, lit, fx);
}

// 兼容对外查询对象（用于 sceneSupportsFestival 与切换提示语）
const SCENE_FESTIVAL_ART = Object.fromEntries(
  Object.entries(SCENE_FESTIVAL_LAYOUTS).map(([id, cfg]) => [
    id,
    {
      name: cfg.name,
      paint(g, fest, t, fx) {
        const lit = state?.dn ? state.dn.lit : (scene?.night > 0.2 ? 0.75 : 0.4);
        drawSceneFestivalProps(g, id, fest, t, lit, fx);
      },
    },
  ])
);

function drawSceneFestivalArt(g, id, fest, t, fx) {
  if (fest === 'none') return;
  SCENE_FESTIVAL_ART[id]?.paint(g, fest, t, fx);
}

/* ==========================================================================
   第四层：全 27 场景节日夜景光晕自动采集
   ========================================================================== */

function getSceneFestivalLights(sceneId, fest, t) {
  const cfg = SCENE_FESTIVAL_LAYOUTS[sceneId];
  if (!cfg || fest === 'none') return [];
  const lights = [];
  const b = festivalState.burstT > 0 ? 1.2 : 1.0;
  const add = (x, y, palKey, r = 16, big = false) => {
    const col = FEST_LIGHT_PAL[palKey] || FEST_LIGHT_PAL.gold;
    lights.push({ x: Math.round(x), y: Math.round(y), r: r * b, punchR: (r + 4) * b, coreR: (big ? 5.5 : 3.8) * b, big, ...col });
  };
  const addEavePoints = (palList, r = 15, maxPts = 4) => {
    let idx = 0;
    for (const [x0, x1, y, cnt] of cfg.eaves) {
      const n = Math.min(maxPts, Math.max(2, cnt || 3));
      for (let i = 0; i < n; i++) {
        const cx = x0 + (x1 - x0) * (i + 0.5) / n;
        add(cx, y + 6, palList[idx % palList.length], r, false);
        idx++;
      }
    }
  };

  const [hx, hy, hh = 18] = cfg.hero;
  const [tx, ty] = cfg.table;
  const [ax, ay] = cfg.accent;

  if (fest === 'newyear') {
    addEavePoints(['silver', 'cyan'], 14, 3);
    add(hx, hy - 11, 'silver', 17, false);
    if (cfg.signSpot) add(cfg.signSpot[0], cfg.signSpot[1], 'cyan', 15, false);
  } else if (fest === 'spring') {
    addEavePoints(['red'], 18, 4);
    if (cfg.doorway) add(cfg.doorway.fuX, cfg.doorway.fuY, 'red', 14, false);
  } else if (fest === 'lantern') {
    addEavePoints(['pink', 'gold', 'cyan', 'red'], 17, 4);
    add(hx, hy - 6, 'gold', 17, true);
    if (cfg.water) for (const [wx, wy] of cfg.water.lanterns) add(wx, wy - 2, 'pink', 15, false);
  } else if (fest === 'qixi') {
    addEavePoints(['pink', 'violet'], 15, 4);
    add(hx, hy - 14, 'violet', 16, false);
    if (cfg.water) for (const [wx, wy] of cfg.water.lanterns) add(wx, wy - 2, 'violet', 14, false);
  } else if (fest === 'midautumn') {
    addEavePoints(['gold'], 17, 4);
    add(hx, hy - 6, 'gold', 19, true);
    if (cfg.water) for (const [wx, wy] of cfg.water.lanterns) add(wx, wy - 2, 'gold', 16, false);
  } else if (fest === 'nationalday') {
    if (cfg.eaves[0]) {
      add(cfg.eaves[0][0] + 4, cfg.eaves[0][2] + 6, 'red', 17, false);
      add(cfg.eaves[0][1] - 4, cfg.eaves[0][2] + 6, 'red', 17, false);
    }
    add(hx, hy - 6, 'gold', 14, false);
  } else if (fest === 'halloween') {
    add(hx, hy - 4, 'orange', 21, true);
    add(ax, ay - 3, 'orange', 15, false);
    add(tx, ty - 4, 'violet', 16, false);
    add(cfg.accent2[0], cfg.accent2[1] - 10, 'violet', 13, false);
  } else if (fest === 'christmas') {
    add(hx, hy - hh + 6, 'gold', 21, true);
    addEavePoints(['red', 'gold', 'cyan'], 14, 3);
  } else if (fest === 'dragonboat') {
    add(hx, hy - 6, 'jade', 13, false);
  }
  return lights;
}

/* ==========================================================================
   第五层：全 27 场景节日彩蛋点击互动（悬停描边 + 音效 + 粒子 + 温暖提示）
   ========================================================================== */

const SCENE_FEST_INTERACT_META = {
  newyear:     { name: '新年钟',     tip: '点击敲响新年钟',         sfx: 'bell',    toast: '🔔 新年钟响了，祝新的一年平安顺意。' },
  spring:      { name: '年宵金桔',   tip: '点击迎新春放烟花',       sfx: 'pop',     toast: '🏮 红灯高挂，岁岁平安大吉大利！' },
  lantern:     { name: '元宵花灯谜', tip: () => festivalState.riddleOpen ? '再点一下揭晓谜底' : '点击读一道灯谜', sfx: 'riddle' },
  qingming:    { name: '清明纸鸢',   tip: '点击牵起春风纸鸢',       sfx: 'bell',    toast: '🪁 春风拂过，纸鸢又升高了一点。' },
  laborday:    { name: '劳动育苗箱', tip: '点击给小菜苗浇水',       sfx: 'bell',    toast: '🌱 浇好水啦，静静等新芽长大。' },
  dragonboat:  { name: '箬叶粽子篮', tip: '点击尝尝新蒸的粽子',     sfx: 'bell',    toast: '🎋 清香扑鼻，端午安康！' },
  qixi:        { name: '乞巧许愿竹', tip: '点击许愿召唤双星流星',   sfx: 'wish',    toast: '🌌 许下心愿，双星划过夜空。' },
  midautumn:   { name: '中秋玉兔灯', tip: '点击放飞暖光孔明灯',     sfx: 'guzheng', toast: '🌕 放飞一盏孔明灯，但愿人长久。' },
  nationalday: { name: '国庆花坛',   tip: '点击绽放节日烟花',       sfx: 'pop',     toast: '🎉 节日烟花点亮了上空，欢度佳节！' },
  chongyang:   { name: '重阳秋菊',   tip: '点击赏秋菊品重阳糕',     sfx: 'guzheng', toast: '🌼 金菊盛开，尝一口软糯重阳糕。' },
  halloween:   { name: '笑脸南瓜灯', tip: '点击召唤顽皮小幽灵',     sfx: 'spooky',  toast: '🎃 嘿！一只爱笑的小幽灵冒出来打招呼啦。' },
  christmas:   { name: '节日圣诞树', tip: '点击点亮圣诞彩灯',       sfx: 'sleigh',  toast: '🎄 叮叮当！圣诞树的彩灯亮起来啦。' },
};

function hitSceneFestivalProp(sceneId, fest, x, y) {
  const cfg = SCENE_FESTIVAL_LAYOUTS[sceneId];
  if (!cfg || fest === 'none') return null;
  const meta = SCENE_FEST_INTERACT_META[fest];
  if (!meta) return null;

  const [hx, hy, hh = 18] = cfg.hero;
  const [tx, ty] = cfg.table;
  const hitHero = Math.abs(x - hx) <= 11 && y >= hy - hh - 3 && y <= hy + 3;
  const hitTable = Math.abs(x - tx) <= 10 && y >= ty - 12 && y <= ty + 3;
  if (!hitHero && !hitTable) return null;

  const cx = hitHero ? hx : tx;
  const cy = hitHero ? hy - 8 : ty - 5;

  return {
    id: 'fest-scene-' + sceneId + '-' + fest,
    name: meta.name,
    tip: typeof meta.tip === 'function' ? meta.tip : () => meta.tip,
    outline: g => {
      if (hitHero) rect(g, hx - 7, hy - Math.min(hh, 16), 14, Math.min(hh, 16), '#fff');
      else rect(g, tx - 7, ty - 9, 14, 9, '#fff');
    },
    activate: () => {
      if (fest === 'lantern' || fest === 'christmas' || fest === 'halloween' || fest === 'midautumn' || fest === 'dragonboat' || fest === 'qixi') {
        triggerFestivalEasterEgg(fest, cx, cy);
        return;
      }
      festivalState.burstT = 2.4;
      playFestivalSfx(meta.sfx, cx);
      if ((fest === 'spring' || fest === 'nationalday') && cfg.outdoor && festivalState.fireworks.length < 4) {
        spawnFestivalFirework(rand(76, 244), rand(14, 34), true);
        spawnFestivalFirework(rand(92, 232), rand(18, 36), true);
      }
      const pCol = fest === 'newyear' ? festInk.U
        : fest === 'qingming' ? festInk.V
        : fest === 'laborday' ? festInk.U
        : fest === 'spring' || fest === 'nationalday' ? festInk.P
        : festInk.y;
      for (let i = 0; i < 10; i++) {
        festivalState.particles.push({
          kind: fest === 'laborday' ? 'spark' : 'float',
          x: cx + rand(-6, 6), y: cy + rand(-4, 2),
          vx: rand(-12, 12), vy: rand(-16, -5),
          age: 0, life: rand(0.65, 1.25), color: i % 2 ? festInk.H : pCol,
        });
      }
      if (meta.toast) showToast(meta.toast);
    },
  };
}

// 兼容 60_app.js 中原有调用名
function hitSceneFestivalRiddle(id, fest, x, y) {
  return hitSceneFestivalProp(id, fest, x, y);
}
