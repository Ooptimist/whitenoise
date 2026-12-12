'use strict';

/* ==========================================================================
   全 27 个扩展场景的专属节日装扮
   - 所有挂饰（灯笼/七夕红绸与星月挂件/香囊/圣诞小饰）严格挂在真实场景物体上，绝不画悬空横线
   - 端午龙舟与地面摆件接入 Y 轴排序与 petMasksInFront 遮挡裁剪，柔和画风贴合昼夜光影
   - 自动采集夜景多色光晕 + 全部 27×12 节日可点击彩蛋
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

function festSway(t, seed = 0, amp = 0.75) {
  return Math.sin(t * 2.1 + seed * 1.37) * amp;
}

/* ==========================================================================
   第一层：12 大节日独立像素道具库（无悬空横线，柔和贴合像素美术）
   ========================================================================== */

// 1) 菱形红底金福字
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

// 3) 年宵金桔盆栽
function drawFestKumquatPot(g, x, y) {
  farmOval(g, x, y, 6, 2, PAL.u);
  rect(g, x - 4, y - 5, 9, 5, festInk.o);
  rect(g, x - 3, y - 4, 7, 4, festInk.R);
  rect(g, x - 3, y - 4, 7, 1, festInk.r);
  rect(g, x - 2, y - 3, 5, 1, festInk.G);
  rect(g, x - 1, y - 8, 2, 3, festInk.k);
  pixCircle(g, x, y - 11, 5, festInk.o);
  pixCircle(g, x, y - 11, 4, festInk.e);
  pixCircle(g, x - 1, y - 12, 3, festInk.v);
  for (const [dx, dy] of [[-2, -12], [2, -13], [0, -10], [-3, -9], [3, -10], [0, -14]]) {
    px(g, x + dx, y + dy, festInk.O);
    px(g, x + dx, y + dy - 1, festInk.y);
  }
}

// 4) 瓷瓶寒梅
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
function drawFestFirecrackerStr(g, x, topY, len = 12) {
  rect(g, x - 1, topY, 3, 2, festInk.y);
  for (let i = 0; i < len; i += 2) {
    const off = (i >> 1) % 2 ? 1 : -1;
    rect(g, x - 2, topY + 2 + i, 5, 2, festInk.R);
    rect(g, x - 1 + off, topY + 2 + i, 3, 1, festInk.r);
    px(g, x, topY + 2 + i, festInk.G);
  }
  px(g, x, topY + 2 + len, festInk.y);
}

// 6) 实体锚点挂灯笼（无任何悬空横线！直接垂挂在真实树枝/屋檐/棚沿/木梁/灯臂/钟乳石/菌伞下）
function drawFestAnchoredLanterns(g, hooks, t, lit, fest, size = 'small') {
  hooks.forEach(([cx, cy], i) => {
    const sw = festSway(t, cx * 0.17 + i, 0.7);
    if (fest === 'spring' || fest === 'nationalday') {
      drawPixelLantern(g, cx, cy, size, sw, lit, festInk.r, festInk.P, festInk.R, false);
    } else if (fest === 'lantern') {
      const pal = lanternFestivalStyles[i % lanternFestivalStyles.length];
      drawPixelLantern(g, cx, cy, size, sw, lit, pal[0], pal[1], pal[2], true);
    } else if (fest === 'midautumn') {
      drawPixelLantern(g, cx, cy, size, sw, lit, festInk.G, festInk.y, festInk.g, false);
    }
  });
}

// 7) 仅贴合真实实心横梁的星灯/圣诞松枝（绝不跨空拉线！）
function drawFestBeamLights(g, x0, x1, y, t, lit, fest) {
  const span = Math.max(8, x1 - x0);
  const step = Math.max(9, Math.min(13, Math.floor(span / 5)));
  const pulse = festivalState.burstT > 0 ? 11 : 3.2;
  if (fest === 'christmas') {
    for (let x = x0; x <= x1; x += 2) {
      const sag = Math.round(Math.sin(((x - x0) % 18) / 18 * Math.PI) * 1.5);
      px(g, x, y + sag, festInk.e);
      px(g, x + 1, y + sag, festInk.v);
    }
  }
  for (let x = x0 + 4, i = 0; x <= x1 - 4; x += step, i++) {
    const sag = Math.round(Math.sin(((x - x0) % 18) / 18 * Math.PI) * 1.5);
    const yy = y + sag + 1;
    const on = lit > 0.15 ? Math.sin(t * pulse + i * 1.4) > -0.45 : true;
    if (fest === 'newyear') {
      const c = on ? (i % 2 ? festInk.H : festInk.U) : festInk.u;
      px(g, x, yy - 1, c); rect(g, x - 1, yy, 3, 1, c); px(g, x, yy + 1, c);
    } else {
      const cols = [festInk.r, festInk.y, festInk.U, festInk.D];
      const c = on ? cols[i % cols.length] : festInk.G;
      rect(g, x, yy, 2, 2, c);
      if (on && lit > 0.2) px(g, x, yy, festInk.H);
    }
  }
}

// 8) 单个实体锚点悬挂星饰 / 圣诞小冬青果（用于无实心横梁的树木、钟乳石、菌伞、拱顶）
function drawFestHookOrnaments(g, hooks, t, lit, fest) {
  const pulse = festivalState.burstT > 0 ? 10 : 3.0;
  hooks.forEach(([cx, cy], i) => {
    const sw = Math.round(festSway(t, i + cx * 0.13, 0.7));
    const on = lit > 0.15 ? Math.sin(t * pulse + i * 1.5) > -0.4 : true;
    if (fest === 'newyear') {
      townPixelLine(g, cx, cy, cx + sw, cy + 3, festInk.u);
      const c = on ? (i % 2 ? festInk.H : festInk.U) : festInk.u;
      px(g, cx + sw, cy + 3, c); rect(g, cx + sw - 1, cy + 4, 3, 1, c); px(g, cx + sw, cy + 5, c);
    } else if (fest === 'christmas') {
      townPixelLine(g, cx, cy, cx + sw, cy + 2, festInk.e);
      const col = i % 3 === 0 ? festInk.r : i % 3 === 1 ? festInk.y : festInk.U;
      rect(g, cx + sw - 1, cy + 2, 3, 3, festInk.o);
      rect(g, cx + sw, cy + 3, 1, 1, on ? festInk.H : col);
      px(g, cx + sw - 1, cy + 3, col); px(g, cx + sw + 1, cy + 3, col);
      px(g, cx + sw, cy + 2, festInk.v);
    } else if (fest === 'halloween') {
      const flap = Math.floor(t * 7 + i) % 2;
      const by = cy + 3 + (i % 2);
      townPixelLine(g, cx, cy, cx + sw, by, festInk.s);
      rect(g, cx + sw - 1, by, 3, 2, festInk.o);
      rect(g, cx + sw - 3, by - flap, 2, 1, festInk.z);
      rect(g, cx + sw + 2, by - flap, 2, 1, festInk.z);
      px(g, cx + sw, by, festInk.y);
    }
  });
}

// 9) 七夕实体挂饰：直接系在树枝/屋檐/窗框/绳索/菌伞上的红绸彩签与星月小风铃（绝无横线！）
function drawFestQixiHook(g, cx, cy, t, lit, idx) {
  const sw = Math.round(festSway(t, idx * 1.3 + cx * 0.11, 0.85));
  if (idx % 2 === 0) {
    // 柔粉/天青/淡紫丝绸祈愿签 + 金结
    const cols = [festInk.D, festInk.U, festInk.X, festInk.r];
    const c = cols[(idx >> 1) % cols.length];
    px(g, cx, cy, festInk.G);
    townPixelLine(g, cx, cy + 1, cx + sw, cy + 3, festInk.g);
    rect(g, cx + sw - 1, cy + 3, 2, 5, c);
    px(g, cx + sw - 1, cy + 3, festInk.W);
    px(g, cx + sw, cy + 7, festInk.y);
  } else {
    // 悬垂星月微光小风铃
    const tw = lit > 0.15 ? Math.sin(t * 3.4 + idx * 1.6) > -0.3 : true;
    px(g, cx, cy, festInk.z);
    townPixelLine(g, cx, cy + 1, cx + sw, cy + 3, festInk.s);
    if ((idx >> 1) % 2 === 0) {
      // 小弯月
      px(g, cx + sw, cy + 3, festInk.y);
      px(g, cx + sw - 1, cy + 4, tw ? festInk.H : festInk.y);
      px(g, cx + sw, cy + 5, festInk.y);
      px(g, cx + sw, cy + 6, festInk.D);
    } else {
      // 淡紫/粉光小星灯
      const c = tw ? festInk.H : festInk.X;
      px(g, cx + sw, cy + 3, festInk.D);
      rect(g, cx + sw - 1, cy + 4, 3, 1, c);
      px(g, cx + sw, cy + 5, festInk.Z);
      px(g, cx + sw, cy + 6, festInk.D);
    }
  }
}

// 10) 七夕同心星结（挂门框/墙面/窗棂）
function drawFestQixiKnot(g, x, y) {
  rect(g, x - 2, y - 2, 5, 5, festInk.o);
  rect(g, x - 1, y - 1, 3, 3, festInk.d);
  px(g, x, y, festInk.H);
  px(g, x, y + 3, festInk.D);
  px(g, x - 1, y + 4, festInk.d);
  px(g, x + 1, y + 4, festInk.d);
}

// 11) 七夕室内/现代/太空星愿玻璃瓶（比室内插竹子更自然融合！）
function drawFestStarJar(g, x, y, t, lit) {
  farmOval(g, x, y, 5, 1, PAL.u);
  // 木瓶塞与瓶口红绳
  rect(g, x - 2, y - 10, 5, 2, festInk.p);
  rect(g, x - 3, y - 8, 7, 1, festInk.d);
  px(g, x + 3, y - 7, festInk.D);
  // 柔和半透明玻璃瓶身
  rect(g, x - 4, y - 7, 9, 7, '#2d3252');
  outlineRect(g, x - 4, y - 7, 9, 7, '#7c8db2');
  rect(g, x - 3, y - 6, 1, 5, '#b8c8e6'); // 玻璃反光
  // 瓶内闪烁的紫粉金星点
  const p1 = Math.sin(t * 3.8 + x) > 0;
  const p2 = Math.sin(t * 4.5 + x + 2) > 0;
  px(g, x - 1, y - 5, p1 ? festInk.H : festInk.D);
  px(g, x + 1, y - 3, p2 ? festInk.H : festInk.X);
  px(g, x, y - 2, lit > 0.2 ? festInk.y : festInk.U);
  px(g, x + 2, y - 5, festInk.U);
}

// 12) 七夕巧果花茶碟（放在案台/桌面上自然贴合）
function drawFestQiaoguoPlate(g, x, y) {
  farmOval(g, x, y, 6, 2, '#4a3d4c');
  farmOval(g, x, y - 1, 5, 1, festInk.W);
  rect(g, x - 3, y - 3, 3, 2, festInk.F); px(g, x - 2, y - 3, festInk.y);
  rect(g, x + 1, y - 3, 3, 2, festInk.G); px(g, x + 2, y - 3, festInk.H);
  px(g, x, y - 4, festInk.D); // 桃花瓣点缀
}

// 13) 七夕乞巧许愿竹（柔和手绘质感，用于庭院/竹林/草地等自然场景）
function drawFestWishBamboo(g, x, y, t) {
  farmOval(g, x, y, 5, 2, PAL.u);
  rect(g, x - 3, y - 4, 7, 4, '#554137');
  rect(g, x - 2, y - 4, 5, 1, '#856654');
  // 细雅竹竿与竹枝
  rect(g, x, y - 20, 1, 16, '#486b4a');
  px(g, x, y - 10, '#7ea070'); px(g, x, y - 15, '#7ea070');
  townPixelLine(g, x, y - 13, x - 6, y - 19, '#5e875b');
  townPixelLine(g, x, y - 15, x + 6, y - 20, '#5e875b');
  townPixelLine(g, x, y - 9, x + 5, y - 13, '#486b4a');
  // 柔粉/天青/米金许愿签
  const strips = [[-5, -18, '#e390a8'], [-2, -16, '#96c2de'], [3, -18, '#eed388'], [5, -13, '#c8aee8']];
  strips.forEach(([dx, dy, c], i) => {
    const sw = Math.round(festSway(t, i, 0.65));
    rect(g, x + dx + sw, y + dy, 2, 4, c);
    px(g, x + dx + sw, y + dy, festInk.W);
  });
}

// 14) 七夕成双喜鹊（必须稳稳停在真实屋脊/树枝/栏杆/窗台 perch 上！）
function drawFestMagpies(g, x, y, t) {
  const nod = Math.floor(t * 2.2) % 2;
  for (const [dx, dir] of [[-4, 1], [4, -1]]) {
    const bx = x + dx;
    // 爪子踩实支点
    px(g, bx, y - 1, '#4a3d3b');
    // 鹊身与白腹
    rect(g, bx - 2, y - 3, 4, 2, '#2d3444');
    rect(g, bx - 1, y - 2, 2, 1, '#e8e5df');
    // 鹊头与轻点喙
    px(g, bx + dir * 2, y - 4 + (dir > 0 ? nod : 0), '#2d3444');
    px(g, bx + dir * 3, y - 4 + (dir > 0 ? nod : 0), '#c9b380');
    // 蓝黑长尾
    townPixelLine(g, bx - dir * 2, y - 2, bx - dir * 4, y - 1, '#587898');
  }
}

// 15) 元旦新年铜钟架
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

// 16) 元旦发光倒计时牌「26★」
function drawFestYearPlaque(g, x, y, lit) {
  rect(g, x - 11, y - 6, 23, 11, festInk.o);
  rect(g, x - 10, y - 5, 21, 9, '#1f3154');
  outlineRect(g, x - 10, y - 5, 21, 9, festInk.u);
  const c = lit > 0.2 ? festInk.H : festInk.U;
  rect(g, x - 7, y - 3, 4, 1, c); px(g, x - 4, y - 2, c);
  rect(g, x - 7, y - 1, 4, 1, c); px(g, x - 7, y, c); rect(g, x - 7, y + 1, 4, 1, c);
  rect(g, x - 1, y - 3, 4, 1, c); rect(g, x - 1, y - 3, 1, 5, c);
  rect(g, x - 1, y - 1, 4, 1, c); px(g, x + 2, y, c); rect(g, x - 1, y + 1, 4, 1, c);
  px(g, x + 6, y - 2, festInk.y); rect(g, x + 5, y - 1, 3, 1, festInk.y); px(g, x + 6, y, festInk.H);
}

// 17) 元宵热汤圆碗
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

// 18) 元宵鲤鱼花灯
function drawFestFishLantern(g, x, topY, t, lit) {
  const sw = Math.round(festSway(t, x * 0.2, 1.0));
  const fx = x + sw, fy = topY + 6;
  townPixelLine(g, x, topY, fx, fy - 2, festInk.G);
  rect(g, fx - 5, fy - 2, 9, 5, festInk.o);
  rect(g, fx - 4, fy - 1, 7, 3, festInk.r);
  rect(g, fx - 3, fy - 1, 5, 2, lit > 0.2 ? festInk.F : festInk.P);
  px(g, fx - 2, fy, festInk.H);
  px(g, fx + 2, fy - 1, festInk.o);
  rect(g, fx - 7, fy - 2, 2, 2, festInk.y);
  rect(g, fx - 7, fy + 1, 2, 2, festInk.P);
  px(g, fx, fy - 3, festInk.y);
  px(g, fx, fy + 3, festInk.y);
}

// 19) 清明垂柳 / 青团 / 纸鸢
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

function drawFestQingtuanPlate(g, x, y) {
  farmOval(g, x, y, 7, 2, festInk.o);
  farmOval(g, x, y - 1, 6, 2, festInk.W);
  rect(g, x - 4, y - 2, 9, 2, festInk.v);
  for (const [dx, dy] of [[-3, -3], [3, -3], [0, -5]]) {
    pixCircle(g, x + dx, y + dy, 2, festInk.o);
    pixCircle(g, x + dx, y + dy, 1, festInk.e);
    px(g, x + dx - 1, y + dy - 1, festInk.V);
  }
}

function drawFestKiteProp(g, x, y) {
  for (let row = 0; row < 11; row++) {
    const half = row < 5 ? row : Math.floor((10 - row) * 0.85);
    rect(g, x - half, y - 13 + row, half * 2 + 1, 1, festInk.o);
    if (half > 0) rect(g, x - half + 1, y - 13 + row, half * 2 - 1, 1, row < 5 ? festInk.U : festInk.d);
  }
  rect(g, x, y - 12, 1, 9, festInk.W);
  rect(g, x - 3, y - 9, 7, 1, festInk.y);
  townPixelLine(g, x, y - 2, x + 5, y, festInk.D);
  townPixelLine(g, x + 5, y, x + 8, y - 2, festInk.y);
  pixCircle(g, x - 6, y - 2, 2, festInk.p);
  px(g, x - 6, y - 2, festInk.W);
}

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

// 20) 劳动节育苗箱 / 浇水壶 / 草帽
function drawFestSproutBox(g, x, y) {
  farmOval(g, x, y, 11, 2, PAL.u);
  rect(g, x - 9, y - 6, 19, 6, festInk.o);
  rect(g, x - 8, y - 5, 17, 4, festInk.p);
  rect(g, x - 8, y - 3, 17, 1, festInk.k);
  rect(g, x - 8, y - 6, 17, 2, festInk.k);
  for (const dx of [-6, -2, 2, 6]) {
    rect(g, x + dx, y - 9, 1, 4, festInk.e);
    px(g, x + dx - 1, y - 9, festInk.v);
    px(g, x + dx + 1, y - 10, festInk.V);
  }
}

function drawFestWateringCan(g, x, y) {
  farmOval(g, x, y, 5, 1, PAL.u);
  rect(g, x - 3, y - 6, 7, 6, festInk.o);
  rect(g, x - 2, y - 5, 5, 4, festInk.u);
  rect(g, x - 1, y - 5, 3, 1, festInk.U);
  townPixelLine(g, x - 3, y - 3, x - 7, y - 6, festInk.U);
  px(g, x - 8, y - 6, festInk.W);
  rect(g, x + 4, y - 5, 2, 3, festInk.o);
  px(g, x + 4, y - 4, festInk.u);
}

function drawFestStrawHat(g, x, y) {
  farmOval(g, x, y - 1, 7, 2, festInk.o);
  farmOval(g, x, y - 2, 6, 2, festInk.y);
  rect(g, x - 3, y - 5, 7, 3, festInk.G);
  rect(g, x - 2, y - 5, 5, 2, festInk.y);
  rect(g, x - 3, y - 3, 7, 1, festInk.e);
  px(g, x + 3, y - 3, festInk.v);
}

// 21) 端午艾草菖蒲 / 五彩香囊
function drawFestMugwort(g, x, topY) {
  townPixelLine(g, x, topY, x - 3, topY + 10, festInk.e);
  townPixelLine(g, x, topY, x, topY + 12, festInk.v);
  townPixelLine(g, x, topY, x + 3, topY + 10, festInk.e);
  px(g, x - 2, topY + 5, festInk.V); px(g, x + 2, topY + 6, festInk.V);
  px(g, x - 1, topY + 9, festInk.v); px(g, x + 1, topY + 10, festInk.v);
  rect(g, x - 2, topY + 2, 5, 2, festInk.r);
  px(g, x, topY + 3, festInk.y);
}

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

// 22) 端午水域柔和手绘龙舟（无刺眼黑框，随昼夜柔化色调，分远景/中景透视比例，且支持遮挡裁剪）
function drawFestWaterDragonBoat(g, x, y, dir, t, scale = 'mid', dn = null) {
  const dark = dn ? dn.dark : 0;
  const lit = dn ? dn.lit : 0.4;
  // 柔和沉稳的木漆/朱红/青玉色调（暗夜自动降温融合环境）
  const hullDk  = dark > 0.35 ? '#352225' : '#58322c';
  const hullRed = dark > 0.35 ? '#753133' : '#a8423b';
  const trimGld = dark > 0.35 ? '#9c7d48' : '#d2a85a';
  const headDk  = dark > 0.35 ? '#2d4b3b' : '#3f6d52';
  const headHi  = dark > 0.35 ? '#4c7559' : '#6c9c6b';
  const oarCol  = dark > 0.35 ? '#7f725f' : '#c6ae82';
  const hatCol  = dark > 0.35 ? '#9c8f74' : '#e0cf9e';
  const wakeCol = dark > 0.35 ? 'rgba(145,180,200,0.28)' : 'rgba(225,244,242,0.42)';
  const reflCol = dark > 0.35 ? 'rgba(20,28,42,0.34)' : 'rgba(42,66,72,0.28)';

  const bob = Math.round(Math.sin(t * 2.4 + x * 0.1) * 0.45);
  const by = y + bob;
  const stroke = Math.round(Math.sin(t * 4.6) * 1.4);

  if (scale === 'far') {
    // 远海透视版（与海边灯塔远景帆船同尺寸、同像素密度）
    g.fillStyle = reflCol;
    g.fillRect(x - 6, by + 2, 13, 1);
    g.fillStyle = wakeCol;
    g.fillRect(x - dir * 8, by + 2, 5, 1);
    rect(g, x - 6, by, 13, 2, hullRed);
    rect(g, x - 5, by + 1, 11, 1, hullDk);
    rect(g, x - 4, by, 9, 1, trimGld);
    // 细巧翘首龙头与龙尾
    px(g, x + dir * 7, by - 1, headDk);
    px(g, x + dir * 7, by - 2, headHi);
    px(g, x + dir * 8, by - 2, trimGld);
    px(g, x - dir * 7, by - 1, headDk);
    px(g, x - dir * 8, by - 2, headHi);
    // 迷你划手剪影
    for (const dx of [-3, 0, 3]) {
      px(g, x + dx, by - 1, hatCol);
      px(g, x + dx - dir * stroke, by + 2, oarCol);
    }
    if (lit > 0.25) px(g, x + dir * 6, by - 2, festInk.y);
    return;
  }

  // 中景精细版（荷塘右水道 / 夜航港湾 / 水磨坊溪流 / 溶洞暗河 / 极光冰湖）
  // 水线阴影与柔和倒影
  g.fillStyle = reflCol;
  g.fillRect(x - 10, by + 3, 21, 1);
  g.fillRect(x - 8, by + 4, 17, 1);
  // 船尾划水涟漪
  g.fillStyle = wakeCol;
  g.fillRect(x - dir * 13, by + 3, 6, 1);
  g.fillRect(x - dir * 15, by + 2, 3, 1);
  // 流线弧形船身（两侧上翘收尖，无生硬粗黑框）
  rect(g, x - 9, by, 19, 2, hullRed);
  rect(g, x - 8, by + 2, 17, 1, hullDk);
  rect(g, x - 7, by + 1, 15, 1, trimGld);
  px(g, x - 10, by, hullDk); px(g, x + 10, by, hullDk);
  // 优雅弯曲青玉龙头
  const hx = x + dir * 10;
  px(g, hx, by - 1, headDk);
  rect(g, hx, by - 3, 2, 2, headDk);
  rect(g, hx + dir, by - 4, 2, 2, headHi);
  px(g, hx + dir * 2, by - 3, trimGld); // 龙须高光
  if (lit > 0.22) px(g, hx + dir, by - 2, festInk.H); // 夜间船首小暖灯
  // 上翘轻盈龙尾
  const tx = x - dir * 10;
  px(g, tx, by - 1, headDk);
  px(g, tx - dir, by - 2, headHi);
  px(g, tx - dir * 2, by - 3, trimGld);
  // 船头小鼓 + 三名柔和像素划手与同步木桨
  rect(g, x + dir * 6, by - 2, 2, 2, trimGld);
  for (const dx of [-5, -1, 3]) {
    px(g, x + dx, by - 1, hullDk);
    px(g, x + dx, by - 2, hatCol);
    townPixelLine(g, x + dx, by, x + dx - dir * (1 + stroke), by + 3, oarCol);
  }
}

// 23) 小池/温泉专用的精致手工箬叶小木舟（不把大龙舟硬塞进小锦鲤池！）
function drawFestLeafBoat(g, x, y, t, dn = null) {
  const dark = dn ? dn.dark : 0;
  const bx = Math.round(x + Math.sin(t * 0.9 + x) * 2.0);
  const by = Math.round(y + Math.sin(t * 1.5 + x) * 0.5);
  g.fillStyle = dark > 0.35 ? 'rgba(20,30,42,0.3)' : 'rgba(42,70,66,0.25)';
  g.fillRect(bx - 4, by + 1, 9, 1);
  rect(g, bx - 4, by, 9, 1, dark > 0.35 ? '#355c42' : '#4d8254');
  rect(g, bx - 3, by - 1, 7, 1, dark > 0.35 ? '#4c7a56' : '#74a86e');
  px(g, bx, by - 2, '#d8b468'); // 迷你小旗/纸帆
  px(g, bx + 1, by - 2, '#c85a50');
}

// 24) 室内精致木雕龙舟案头摆件（柔和漆木质感）
function drawFestTableDragonBoat(g, x, y) {
  rect(g, x - 6, y - 1, 13, 1, '#4a332b'); // 木底座
  rect(g, x - 4, y - 2, 2, 1, '#5d4035'); rect(g, x + 3, y - 2, 2, 1, '#5d4035');
  rect(g, x - 7, y - 4, 15, 2, '#8f3834');
  rect(g, x - 6, y - 3, 13, 1, '#c99f54');
  px(g, x + 8, y - 5, '#487354');
  rect(g, x + 8, y - 7, 2, 2, '#69996b');
  px(g, x + 9, y - 6, '#e2c174');
  px(g, x - 8, y - 5, '#487354'); px(g, x - 9, y - 6, '#69996b');
}

// 25) 中秋月饼茶案 / 金桂盆景 / 水面莲花灯
function drawFestMooncakeTea(g, x, y, t) {
  farmOval(g, x, y, 9, 2, PAL.u);
  rect(g, x - 8, y - 3, 17, 3, festInk.o);
  rect(g, x - 7, y - 3, 15, 2, festInk.p);
  rect(g, x - 6, y - 7, 5, 4, festInk.k);
  rect(g, x - 5, y - 8, 3, 1, festInk.p);
  px(g, x - 1, y - 6, festInk.k);
  rect(g, x + 1, y - 4, 6, 1, festInk.W);
  rect(g, x + 1, y - 6, 3, 2, festInk.G); px(g, x + 2, y - 6, festInk.y);
  rect(g, x + 4, y - 6, 3, 2, festInk.F); px(g, x + 5, y - 6, festInk.H);
  const st = Math.floor(t * 3.5) % 3;
  px(g, x - 4, y - 9 - st, festInk.W);
}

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

function drawFestWaterLantern(g, x, y, t, lit, petalCol = festInk.D) {
  const bx = Math.round(x + Math.sin(t * 0.9 + x) * 2.0);
  const by = Math.round(y + Math.sin(t * 1.6 + x) * 0.5);
  rect(g, bx - 4, by + 1, 9, 1, festInk.F);
  rect(g, bx - 2, by + 2, 5, 1, festInk.G);
  rect(g, bx - 4, by, 9, 1, festInk.e);
  rect(g, bx - 3, by - 2, 7, 2, petalCol);
  rect(g, bx - 2, by - 3, 5, 2, festInk.B);
  rect(g, bx - 1, by - 4, 3, 2, lit > 0.15 ? festInk.H : festInk.y);
}

// 26) 国庆红金彩旗（紧贴实心窗沿/屋檐/栏杆/搁板下缘，带细金挂绳与左右居中分布） & 花坛槽
function drawFestRedGoldBunting(g, x0, x1, y) {
  const span = x1 - x0;
  if (span < 10) return;
  rect(g, x0, y, span + 1, 1, festInk.g);
  const step = 8;
  const count = Math.max(2, Math.floor((span - 2) / step));
  const used = (count - 1) * step + 5;
  const startX = x0 + Math.floor((span + 1 - used) / 2);
  for (let i = 0; i < count; i++) {
    const x = startX + i * step;
    const c = i % 2 ? festInk.y : festInk.r;
    const edge = i % 2 ? festInk.G : festInk.R;
    rect(g, x, y + 1, 5, 2, c);
    rect(g, x + 1, y + 3, 3, 1, c);
    px(g, x + 2, y + 4, edge);
  }
}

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

// 27) 重阳花糕 & 菊花盆
function drawFestChongyangCake(g, x, y) {
  farmOval(g, x, y, 7, 2, festInk.o);
  farmOval(g, x, y - 1, 6, 2, festInk.u);
  rect(g, x - 4, y - 4, 9, 3, festInk.F);
  rect(g, x - 3, y - 6, 7, 2, festInk.W);
  rect(g, x - 2, y - 8, 5, 2, festInk.D);
  for (const dx of [-2, 0, 2]) px(g, x + dx, y - 5, festInk.r);
  rect(g, x + 1, y - 13, 1, 6, festInk.g);
  rect(g, x + 2, y - 13, 4, 2, festInk.r);
  px(g, x + 5, y - 12, festInk.y);
}

function drawFestChrysanthemum(g, x, y, variant = 0) {
  const cols = variant % 2 === 0 ? [festInk.F, festInk.y, festInk.W] : [festInk.y, festInk.W, festInk.F];
  drawCalendarFlowerPot(g, x, y, cols);
}

// 28) 万圣南瓜灯 / 蛛网 / 小幽灵 / 药水瓶
function drawFestJackOLantern(g, x, y, big = true, t = 0, lit = 0.5) {
  const flk = lit > 0.15 ? (Math.sin(t * 9 + x) > -0.6 ? festInk.H : festInk.y) : festInk.y;
  if (big) {
    farmOval(g, x, y, 6, 2, PAL.u);
    rect(g, x - 1, y - 10, 2, 2, festInk.e);
    rect(g, x - 5, y - 8, 11, 8, festInk.o);
    rect(g, x - 4, y - 8, 9, 7, festInk.K);
    rect(g, x - 3, y - 8, 7, 7, festInk.O);
    rect(g, x - 1, y - 8, 3, 7, festInk.F);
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

function drawFestSpiderweb(g, x, y, dirX = 1, size = 10, t = 0) {
  const s = size;
  townPixelLine(g, x, y, x + dirX * s, y, festInk.s);
  townPixelLine(g, x, y, x, y + s, festInk.s);
  townPixelLine(g, x, y, x + dirX * Math.round(s * 0.72), y + Math.round(s * 0.72), festInk.s);
  townPixelLine(g, x + dirX * Math.round(s * 0.45), y, x, y + Math.round(s * 0.45), festInk.s);
  townPixelLine(g, x + dirX * Math.round(s * 0.82), y, x, y + Math.round(s * 0.82), festInk.s);
  const drop = 4 + Math.round(Math.sin(t * 1.8 + x) * 2);
  const sx = x + dirX * Math.round(s * 0.52);
  townPixelLine(g, sx, y + 2, sx, y + 2 + drop, festInk.s);
  rect(g, sx - 1, y + 2 + drop, 2, 2, festInk.o);
}

function drawFestMiniGhost(g, x, y, t) {
  const gx = Math.round(x + Math.sin(t * 1.7 + x) * 2);
  const gy = Math.round(y + Math.sin(t * 2.8 + x) * 1.6);
  g.save();
  g.globalAlpha = 0.86;
  rect(g, gx - 3, gy - 7, 7, 6, festInk.W);
  rect(g, gx - 2, gy - 8, 5, 1, festInk.W);
  px(g, gx - 3, gy - 1, festInk.s); px(g, gx, gy - 1, festInk.s); px(g, gx + 3, gy - 1, festInk.s);
  px(g, gx - 1, gy - 6, festInk.o); px(g, gx + 1, gy - 6, festInk.o);
  px(g, gx - 2, gy - 5, festInk.D); px(g, gx + 2, gy - 5, festInk.D);
  g.restore();
}

function drawFestWitchPotion(g, x, y, t) {
  const glow = Math.sin(t * 4 + x) > 0 ? festInk.X : festInk.Z;
  rect(g, x - 3, y - 5, 7, 5, festInk.o);
  rect(g, x - 2, y - 4, 5, 3, festInk.z);
  rect(g, x - 2, y - 3, 5, 2, glow);
  rect(g, x - 1, y - 7, 3, 2, festInk.s);
  px(g, x, y - 8, festInk.p);
  px(g, x - 1, y - 3, festInk.H);
}

// 29) 圣诞花环 / 礼物堆 / 圣诞袜 / 雪人
function drawFestXmasWreath(g, x, y) {
  pixCircle(g, x, y, 5, festInk.o);
  pixCircle(g, x, y, 4, festInk.e);
  pixCircle(g, x, y, 2, festInk.o);
  px(g, x, y, festInk.k);
  px(g, x - 3, y - 2, festInk.v); px(g, x + 3, y - 1, festInk.v); px(g, x - 2, y + 3, festInk.v);
  px(g, x - 3, y + 1, festInk.r); px(g, x + 3, y + 2, festInk.y); px(g, x + 2, y - 3, festInk.r);
  rect(g, x - 2, y - 5, 5, 2, festInk.r);
  px(g, x, y - 4, festInk.y);
  px(g, x - 1, y - 3, festInk.P); px(g, x + 1, y - 3, festInk.P);
}

function drawFestGiftPile(g, x, y) {
  farmOval(g, x, y, 8, 2, PAL.u);
  rect(g, x - 7, y - 7, 8, 7, festInk.o);
  rect(g, x - 6, y - 6, 6, 5, festInk.r);
  rect(g, x - 4, y - 6, 2, 5, festInk.y);
  rect(g, x - 6, y - 4, 6, 1, festInk.y);
  px(g, x - 4, y - 7, festInk.y); px(g, x - 3, y - 7, festInk.H);
  rect(g, x + 1, y - 5, 6, 5, festInk.o);
  rect(g, x + 2, y - 4, 4, 3, festInk.e);
  rect(g, x + 3, y - 4, 1, 3, festInk.W);
  rect(g, x + 2, y - 3, 4, 1, festInk.P);
  px(g, x + 3, y - 5, festInk.r);
}

function drawFestStockings(g, xs, y) {
  xs.forEach((x, i) => {
    const col = i % 2 === 1 ? festInk.e : festInk.r;
    const hi = i % 2 === 1 ? festInk.v : festInk.P;
    rect(g, x - 2, y, 5, 2, festInk.W);
    rect(g, x - 1, y + 2, 4, 5, col);
    rect(g, x - 3, y + 5, 6, 3, col);
    px(g, x - 2, y + 6, hi);
    px(g, x + 1, y + 3, festInk.y);
  });
}

function drawFestMiniSnowman(g, x, y) {
  farmOval(g, x, y, 6, 2, PAL.u);
  pixCircle(g, x, y - 5, 5, festInk.o);
  pixCircle(g, x, y - 5, 4, festInk.W);
  pixCircle(g, x, y - 11, 3, festInk.o);
  pixCircle(g, x, y - 11, 2, festInk.W);
  rect(g, x - 3, y - 9, 7, 2, festInk.r);
  rect(g, x + 2, y - 7, 2, 3, festInk.P);
  px(g, x - 1, y - 12, festInk.o); px(g, x + 1, y - 12, festInk.o);
  rect(g, x, y - 11, 2, 1, festInk.O);
  rect(g, x - 3, y - 14, 7, 1, festInk.o);
  rect(g, x - 2, y - 16, 5, 2, festInk.o);
  rect(g, x - 2, y - 15, 5, 1, festInk.r);
}

/* ==========================================================================
   第二层：27 个场景实景结构锚点配置
   - hooks:      真实物体挂点（树枝/屋檐/棚沿/窗框/绳索/钟乳石/菌伞/拱顶/灯柱，绝不悬空！）
   - solidBeams: 仅限真实实心建筑横檐/栏杆/壁炉架（供圣诞松枝、国庆彩旗贴合，空旷处留空数组）
   - perch:      真实高处停靠点（屋脊/树枝/栏杆/窗框，供七夕喜鹊真实落脚！）
   - qixiKind:   'bamboo'（室外/自然庭院挂许愿竹）或 'jar'（室内/现代/太空摆星愿瓶）
   - water:      boat（开阔可航行水道，接入 Y 排序与遮挡裁剪） / leafBoat（小池手工叶舟） / lanterns
   ========================================================================== */

const SCENE_FESTIVAL_LAYOUTS = {
  town: {
    name: '街角双铺檐下灯饰、春联与外摆节礼',
    outdoor: true,
    qixiKind: 'bamboo',
    hooks: [[20, 72], [58, 72], [96, 72], [137, 90], [173, 90], [212, 75], [253, 75], [294, 75]],
    ndLanterns: [[20, 72], [96, 72], [212, 75], [294, 75]],
    solidBeams: [[18, 98, 72], [210, 296, 75], [135, 175, 90]],
    perch: [155, 90],
    doorway: { lx: 233, rx: 263, topY: 79, h: 17, fuX: 249, fuY: 85 },
    fuSpot: [56, 85, false],
    hero: [195, 114, 19],
    table: [53, 106],
    accent: [96, 108],
    accent2: [278, 108],
    web: [18, 73, 1, 10],
    willow: [[20, 72, 13], [96, 72, 12], [212, 75, 13]],
    kiteSky: [164, 34, 126, 92],
    signSpot: [155, 85],
  },
  camp: {
    name: '橡树枝头挂灯、帐篷挂饰与溪边营地节礼',
    outdoor: true,
    qixiKind: 'bamboo',
    hooks: [[16, 62], [32, 74], [58, 90], [260, 91], [286, 74], [304, 62]],
    ndLanterns: [[16, 62], [58, 90], [260, 91], [304, 62]],
    solidBeams: [],
    perch: [22, 62],
    fuSpot: [58, 104, false],
    hero: [118, 128, 18],
    table: [192, 135],
    accent: [86, 127],
    accent2: [232, 128],
    web: [42, 96, 1, 9],
    willow: [[22, 68, 15], [294, 70, 15]],
    water: { leafBoats: [[118, 168], [210, 170]], lanterns: [[78, 166], [236, 169]] },
    kiteSky: [196, 36, 258, 94],
  },
  sea: {
    name: '椰叶灯笼、灯塔栏台挂饰与远海龙舟',
    outdoor: true,
    qixiKind: 'bamboo',
    // seaTower={x:266,y:118}, BH=60 -> gy=58, 铁回廊平台 rect(254,55,24,3) 底沿 y=57
    hooks: [[38, 86], [62, 92], [76, 95], [119, 109], [255, 57], [277, 57]],
    ndLanterns: [[255, 57], [277, 57]],
    solidBeams: [[254, 278, 57]],
    perch: [119, 109],
    fuSpot: [266, 113, false],
    hero: [212, 128, 18],
    table: [186, 138],
    accent: [244, 126],
    accent2: [94, 146],
    web: [254, 58, 1, 9],
    willow: [[52, 86, 14], [78, 92, 13]],
    water: { boat: { cx: 184, y: 99, range: 22, scale: 'far' }, lanterns: [[136, 97], [206, 96]] },
    kiteSky: [176, 36, 112, 108],
  },
  cabin: {
    name: '雪山木屋壁炉松枝、暖窗挂灯与星愿瓶',
    outdoor: false,
    indoorVase: true,
    qixiKind: 'jar',
    // cabinWindow = { x:48, y:37, w:58, h:43 }; 炉架下沿 x:215..287, y:83
    hooks: [[53, 37], [101, 37], [220, 83], [251, 83], [282, 83]],
    ndLanterns: [[53, 37], [101, 37], [220, 83], [282, 83]],
    solidBeams: [[48, 106, 37], [215, 287, 83]],
    perch: [77, 80],
    fuSpot: [249, 62, true],
    hero: [200, 132, 20],
    table: [182, 142],
    accent: [294, 134],
    accent2: [38, 135],
    web: [48, 37, 1, 10],
    willow: [[51, 37, 13], [103, 37, 13]],
    signSpot: [249, 61],
    stockings: [[231, 249, 267], 84],
  },
  garden: {
    name: '樱花枝头灯笼、茶室檐饰与锦鲤池小舟',
    outdoor: true,
    qixiKind: 'bamboo',
    // 廊屋屋檐 rect(g, 221, 66, W-221, 2) -> 下沿 y=67
    hooks: [[28, 69], [63, 67], [82, 62], [234, 67], [268, 67], [302, 67]],
    ndLanterns: [[234, 67], [302, 67]],
    solidBeams: [[224, 316, 67]],
    perch: [170, 58],
    doorway: { lx: 256, rx: 288, topY: 72, h: 17, fuX: 272, fuY: 79 },
    hero: [218, 106, 17],
    table: [98, 104],
    accent: [244, 98],
    accent2: [298, 98],
    web: [122, 62, 1, 10],
    willow: [[34, 58, 14], [84, 64, 14], [170, 65, 11]],
    water: { leafBoats: [[98, 138], [134, 144]], lanterns: [[78, 138], [130, 145]] },
    kiteSky: [182, 30, 118, 86],
  },
  study: {
    name: '自习室窗棂挂饰、书桌节令小景与星愿瓶',
    outdoor: false,
    indoorVase: true,
    qixiKind: 'jar',
    // studyPanes = [[192,23,53,27],[249,23,55,27]] -> 玻璃上沿 x:192..304, y:23
    hooks: [[200, 23], [248, 23], [296, 23]],
    ndLanterns: [[200, 23], [296, 23]],
    solidBeams: [[192, 304, 23]],
    perch: [248, 91],
    fuSpot: [102, 58, true],
    hero: [268, 112, 16],
    table: [96, 112],
    accent: [216, 112],
    accent2: [56, 138],
    web: [192, 23, 1, 10],
    willow: [[196, 23, 13], [300, 23, 13]],
    signSpot: [102, 58],
  },
  pond: {
    name: '垂柳枝头灯笼、栈桥右岸龙舟与池面荷灯',
    outdoor: true,
    qixiKind: 'bamboo',
    hooks: [[26, 72], [58, 80], [88, 84], [198, 120], [144, 146], [180, 146]],
    ndLanterns: [[26, 72], [88, 84], [144, 146], [180, 146]],
    solidBeams: [],
    perch: [198, 118],
    fuSpot: [198, 126, false],
    hero: [186, 148, 16],
    table: [160, 146],
    accent: [140, 148],
    accent2: [288, 154],
    web: [188, 122, 1, 9],
    willow: [[30, 72, 18], [76, 78, 17], [100, 82, 15]],
    water: { boat: { cx: 229, y: 109, range: 12, scale: 'mid' }, lanterns: [[102, 130], [229, 124]] },
    kiteSky: [224, 34, 152, 108],
  },
  train: {
    name: '车厢行李架挂灯、窗花剪纸与窗台节礼',
    outdoor: false,
    indoorVase: true,
    qixiKind: 'jar',
    // drawTrainLuggage: 行李架前轨 rect(7,26,W-14,1) -> 全长 x:7..313, y=26（避开吊环 55/153/232 与屏 291..319）
    hooks: [[20, 26], [104, 26], [202, 26], [288, 26]],
    ndLanterns: [[20, 26], [104, 26], [202, 26], [288, 26]],
    solidBeams: [[7, 313, 26]],
    perch: [100, 86],
    fuSpot: [148, 56, true],
    hero: [148, 86, 15],
    table: [52, 86],
    accent: [228, 86],
    accent2: [275, 90],
    web: [14, 34, 1, 10],
    willow: [[22, 26, 12], [116, 26, 12], [208, 26, 12]],
    signSpot: [275, 42],
    custom(g, fest) {
      if (fest === 'spring') {
        drawFestFuDiamond(g, 52, 56, false);
        drawFestFuDiamond(g, 228, 56, false);
      } else if (fest === 'christmas') {
        drawFestXmasWreath(g, 298, 82);
      }
    },
  },
  space: {
    name: '星际舷窗支架挂饰、零重力星愿瓶与节令终端',
    outdoor: false,
    indoorVase: true,
    qixiKind: 'jar',
    // spaceBay = [62,30,146,96,15] -> 平顶 77..193, y=30; lunarBay = [218,41,49,55,10] -> 平顶 228..257, y=41
    hooks: [[84, 30], [135, 30], [186, 30], [233, 41], [252, 41]],
    ndLanterns: [[84, 30], [186, 30]],
    solidBeams: [[77, 193, 30], [228, 257, 41]],
    perch: [242, 41],
    fuSpot: [135, 22, false],
    hero: [274, 146, 16],
    table: [48, 146],
    accent: [236, 146],
    accent2: [76, 146],
    web: [78, 30, 1, 11],
    willow: [[82, 30, 12], [188, 30, 12]],
    signSpot: [268, 120],
  },
  airship: {
    name: '飞艇缆绳结挂灯、舱檐栏杆饰物与云端风筝',
    outdoor: true,
    qixiKind: 'jar',
    // airshipCabinRoof 下檐 x:2..83, y=95; 甲板栏杆顶条 x:102..242, y=122; 缆绳 airshipRig
    hooks: [[14, 95], [44, 95], [74, 95], [108, 72], [152, 76], [201, 74]],
    ndLanterns: [[14, 95], [74, 95], [114, 122], [230, 122]],
    solidBeams: [[2, 83, 95], [102, 242, 122]],
    perch: [176, 122],
    fuSpot: [82, 114, false],
    hero: [194, 140, 18],
    table: [122, 134],
    accent: [152, 140],
    accent2: [296, 140],
    web: [4, 95, 1, 10],
    willow: [[106, 54, 15], [202, 56, 14]],
    kiteSky: [212, 46, 156, 122],
  },
  laundry: {
    name: '深夜洗衣房窗檐挂灯、搁板小景与星愿瓶',
    outdoor: false,
    indoorVase: true,
    qixiKind: 'jar',
    // laundryWindow=[8,27,53,116], laundryEntry=[65,27,39,118], 下搁板 drawLaundryShelf(g,111,75,136) 下沿 y=76
    hooks: [[18, 27], [50, 27], [84, 27], [124, 76], [178, 76], [232, 76]],
    ndLanterns: [[18, 27], [84, 27], [124, 76], [232, 76]],
    solidBeams: [[8, 60, 27], [65, 103, 27], [111, 246, 76]],
    perch: [178, 74],
    fuSpot: [68, 66, true],
    hero: [268, 80, 15],
    table: [170, 82],
    accent: [126, 65],
    accent2: [216, 65],
    web: [8, 27, 1, 10],
    willow: [[14, 27, 14], [90, 27, 13]],
    signSpot: [270, 52],
  },
  bamboo: {
    name: '钟亭禅殿飞檐宫灯、竹枝红绸与荷池叶舟',
    outdoor: true,
    qixiKind: 'bamboo',
    // bambooPavilionRoof.eave 平段 x:38..92, y=79; bambooHallRoof.eave 平段 x:212..292, y=76
    hooks: [[34, 78], [96, 78], [208, 76], [252, 76], [296, 76]],
    ndLanterns: [[34, 78], [96, 78], [208, 76], [296, 76]],
    solidBeams: [[38, 92, 79], [212, 292, 76]],
    perch: [64, 56],
    doorway: { lx: 226, rx: 278, topY: 86, h: 24, fuX: 252, fuY: 98 },
    hero: [170, 132, 18],
    table: [116, 134],
    accent: [210, 126],
    accent2: [296, 126],
    web: [38, 79, 1, 10],
    willow: [[36, 78, 14], [94, 78, 14], [210, 76, 14]],
    water: { leafBoats: [[44, 156], [76, 160]], lanterns: [[32, 156], [80, 162]] },
    kiteSky: [154, 24, 114, 116],
  },
  greenhouse: {
    name: '雨后温室补光灯挂饰、花门彩旗与案台星愿瓶',
    outdoor: false,
    indoorVase: true,
    qixiKind: 'jar',
    // glassGrowLamps=[[87,45],[234,49]]; 门框外沿 rect(139,60,50,62) 铜顶条 142..186, y=60
    hooks: [[87, 45], [143, 61], [185, 61], [234, 49]],
    ndLanterns: [[87, 45], [234, 49]],
    solidBeams: [[140, 188, 60]],
    perch: [164, 60],
    fuSpot: [166, 80, true],
    hero: [162, 122, 16],
    table: [134, 122],
    accent: [188, 122],
    accent2: [104, 138],
    web: [146, 65, 1, 10],
    willow: [[87, 45, 14], [234, 49, 14]],
    signSpot: [166, 56],
  },
  desert: {
    name: '绿洲布棚挂灯、土墙门饰与庭院水池荷灯',
    outdoor: true,
    qixiKind: 'bamboo',
    // desertAwning = { left:26, right:178, front:106 }; 土墙墙檐下沿 x:88..226, y=75
    hooks: [[36, 106], [84, 106], [132, 106], [174, 106], [168, 75], [206, 75]],
    ndLanterns: [[36, 106], [174, 106]],
    solidBeams: [[26, 178, 106], [88, 226, 75]],
    perch: [158, 74],
    doorway: { lx: 189, rx: 223, topY: 100, h: 26, fuX: 206, fuY: 112 },
    hero: [284, 136, 19],
    table: [112, 138],
    accent: [176, 136],
    accent2: [236, 136],
    web: [26, 106, 1, 10],
    willow: [[34, 106, 12], [174, 106, 12]],
    water: { lanterns: [[232, 151], [260, 153]] },
    kiteSky: [136, 34, 62, 118],
  },
  hotspring: {
    name: '汤屋飞檐宫灯、池面漂浮叶舟与雪岸节礼',
    outdoor: true,
    qixiKind: 'bamboo',
    // 汤屋主墙 rect(g,230,73,90,44)，障子门 y=84..104 -> 屋檐下沿 y=77
    hooks: [[46, 100], [222, 100], [238, 77], [275, 77], [310, 77]],
    ndLanterns: [[238, 77], [310, 77]],
    solidBeams: [[228, 318, 77]],
    perch: [132, 94],
    fuSpot: [275, 92, false],
    hero: [222, 128, 18],
    table: [252, 132],
    accent: [28, 154],
    accent2: [294, 150],
    web: [232, 77, 1, 10],
    willow: [[236, 77, 13], [312, 77, 13]],
    water: { leafBoats: [[126, 122], [164, 126]], lanterns: [[96, 120], [178, 128]] },
    kiteSky: [148, 34, 64, 114],
  },
  nightferry: {
    name: '候船棚檐灯彩旗、港湾龙舟与河灯',
    outdoor: true,
    qixiKind: 'bamboo',
    // 候船棚前檐梁 rect(g,10,99,104,3) -> 下沿 x:10..114, y=101（不在移动渡轮上放静态挂饰）
    hooks: [[18, 101], [62, 101], [106, 101]],
    ndLanterns: [[18, 101], [106, 101]],
    solidBeams: [[10, 114, 101]],
    perch: [146, 104],
    doorway: { lx: 22, rx: 102, topY: 104, h: 22, fuX: 62, fuY: 112 },
    hero: [124, 138, 18],
    table: [62, 136],
    accent: [276, 144],
    accent2: [16, 138],
    web: [12, 101, 1, 10],
    willow: [[16, 101, 13], [108, 101, 13]],
    water: { boat: { cx: 166, y: 86, range: 16, scale: 'far' }, lanterns: [[160, 124], [206, 126]] },
    kiteSky: [172, 36, 114, 102],
  },
  deep: {
    name: '深海观测窗上沿灯饰、实验台星愿瓶与声呐徽标',
    outdoor: false,
    indoorVase: true,
    qixiKind: 'jar',
    // deepBack = [72,43,248,118] -> 玻璃上沿平段 x:80..240, y=43
    hooks: [[90, 43], [160, 43], [230, 43]],
    ndLanterns: [[90, 43], [230, 43]],
    solidBeams: [[80, 240, 43]],
    perch: [160, 43],
    fuSpot: [160, 35, false],
    hero: [276, 122, 16],
    table: [218, 115],
    accent: [46, 114],
    accent2: [296, 156],
    web: [80, 43, 1, 11],
    willow: [[84, 43, 13], [236, 43, 13]],
    signSpot: [160, 32],
  },
  printshop: {
    name: '活字印坊晾纸绳版画、暖窗挂灯与案头星愿瓶',
    outdoor: false,
    indoorVase: true,
    qixiKind: 'jar',
    // printWindowPanes = [[28,27,53,27],[84,27,54,27]] -> 窗玻璃上沿 x:28..138, y=27
    hooks: [[36, 27], [83, 27], [130, 27]],
    ndLanterns: [[36, 27], [130, 27]],
    solidBeams: [[28, 138, 27]],
    perch: [83, 85],
    fuSpot: [198, 56, false],
    hero: [46, 92, 16],
    table: [124, 114],
    accent: [88, 92],
    accent2: [286, 142],
    web: [28, 27, 1, 10],
    willow: [[32, 27, 14], [134, 27, 13]],
    signSpot: [198, 56],
    custom(g, fest) {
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
    name: '溶洞钟乳石尖挂灯、暗河游弋龙舟与栈道节礼',
    outdoor: false,
    qixiKind: 'jar',
    hooks: [[82, 54], [148, 52], [228, 56], [46, 114]],
    ndLanterns: [[82, 54], [228, 56]],
    solidBeams: [],
    perch: [46, 114],
    fuSpot: [46, 118, false],
    hero: [266, 138, 17],
    table: [106, 135],
    accent: [168, 136],
    accent2: [64, 138],
    web: [74, 52, 1, 11],
    willow: [[80, 52, 14], [240, 52, 14]],
    water: { boat: { cx: 158, y: 110, range: 24, scale: 'mid' }, lanterns: [[108, 118], [198, 116]] },
  },
  projection: {
    name: '怀旧放映厅顶线灯饰、胶片台星愿瓶与节日片头',
    outdoor: false,
    indoorVase: true,
    qixiKind: 'jar',
    // filmWallCorner=90.16; 后墙上装饰线 rect(filmWallCorner,30,W-filmWallCorner,3) 底沿 x:91..319, y=32
    hooks: [[108, 32], [205, 32], [302, 32]],
    ndLanterns: [[108, 32], [302, 32]],
    solidBeams: [[91, 319, 32]],
    perch: [214, 96],
    fuSpot: [128, 66, true],
    hero: [294, 138, 17],
    table: [268, 104],
    accent: [168, 156],
    accent2: [214, 104],
    web: [91, 32, 1, 10],
    willow: [[96, 32, 13], [312, 32, 13]],
    signSpot: [272, 66],
  },
  weatherstation: {
    name: '山顶气象站屋檐灯笼、雷达塔挂饰与观景台节礼',
    outdoor: true,
    qixiKind: 'bamboo',
    // roof = [[31,93],[139,93],...]
    hooks: [[38, 93], [86, 93], [134, 93], [263, 66], [279, 66]],
    ndLanterns: [[38, 93], [134, 93]],
    solidBeams: [[31, 139, 93]],
    perch: [188, 56],
    doorway: { lx: 81, rx: 99, topY: 102, h: 24, fuX: 90, fuY: 112 },
    hero: [198, 144, 18],
    table: [156, 128],
    accent: [54, 138],
    accent2: [248, 144],
    web: [33, 93, 1, 9],
    willow: [[35, 93, 12], [136, 93, 12]],
    kiteSky: [218, 36, 182, 82],
    signSpot: [118, 86],
  },
  watermill: {
    name: '溪谷水磨坊檐下灯笼、门框春联与溪中龙舟',
    outdoor: true,
    qixiKind: 'bamboo',
    // millRoofFace = [[27,91],[139,91],...]
    hooks: [[34, 91], [83, 91], [132, 91], [206, 118]],
    ndLanterns: [[34, 91], [132, 91]],
    solidBeams: [[27, 139, 91]],
    perch: [206, 118],
    doorway: { lx: 85, rx: 107, topY: 106, h: 20, fuX: 96, fuY: 114 },
    hero: [138, 146, 18],
    table: [52, 140],
    accent: [228, 146],
    accent2: [286, 148],
    web: [29, 91, 1, 10],
    willow: [[32, 91, 13], [134, 91, 13], [250, 118, 12]],
    water: { boat: { cx: 262, y: 114, range: 20, scale: 'mid' }, lanterns: [[236, 118], [286, 115]] },
    kiteSky: [224, 34, 148, 96],
  },
  aurora: {
    name: '极光雪岸风铃木架挂灯、松枝红绸与岸边节礼',
    outdoor: true,
    qixiKind: 'jar',
    // aurBell=[102,151]: 横梁 rect(95,128,16,3) 下沿 y=130; 前景松树 [14,143,30] & [309,149,35]
    hooks: [[16, 128], [95, 130], [110, 130], [306, 129]],
    ndLanterns: [[16, 128], [95, 130], [110, 130], [306, 129]],
    solidBeams: [],
    perch: [102, 127],
    fuSpot: [49, 145, false],
    hero: [154, 152, 20],
    table: [236, 144],
    accent: [60, 152],
    accent2: [284, 154],
    web: [97, 130, 1, 9],
    willow: [[16, 128, 12], [110, 130, 11], [306, 129, 12]],
    kiteSky: [168, 38, 103, 128],
  },
  glowgrove: {
    name: '巨型荧光菌伞悬灯、菌林精灵小树与林间节礼',
    outdoor: false,
    qixiKind: 'bamboo',
    hooks: [[30, 74], [56, 70], [82, 74], [228, 78], [256, 73], [284, 78]],
    ndLanterns: [[30, 74], [82, 74], [228, 78], [284, 78]],
    solidBeams: [],
    perch: [56, 52],
    fuSpot: [56, 62, false],
    hero: [188, 144, 18],
    table: [156, 142],
    accent: [82, 142],
    accent2: [234, 148],
    web: [24, 72, 1, 11],
    willow: [[28, 72, 15], [84, 72, 14], [228, 76, 15], [284, 76, 14]],
    water: { lanterns: [[148, 136], [164, 138]] },
  },
  clocktower: {
    name: '钟楼机芯齿轮框挂灯、护栏饰物与长桌星愿瓶',
    outdoor: false,
    indoorVase: true,
    qixiKind: 'jar',
    // 仅保留齿轮室上梁 rect(g,150,37,132,84)，下方护栏不再挂三角旗
    hooks: [[160, 37], [216, 37], [272, 37], [174, 108], [218, 108], [262, 108]],
    ndLanterns: [[160, 37], [272, 37]],
    solidBeams: [[150, 282, 37]],
    perch: [216, 108],
    fuSpot: [298, 94, false],
    hero: [50, 140, 18],
    table: [106, 142],
    accent: [22, 132],
    accent2: [292, 144],
    web: [150, 37, 1, 10],
    willow: [[166, 108, 13], [264, 108, 13]],
    signSpot: [216, 104],
  },
  glasshall: {
    name: '彩窗花厅拱顶灯饰、中庭圣诞树与案台星愿瓶',
    outdoor: false,
    indoorVase: true,
    qixiKind: 'jar',
    hooks: [[64, 26], [252, 26], [108, 78], [210, 78]],
    ndLanterns: [[64, 26], [252, 26]],
    solidBeams: [],
    perch: [160, 114],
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
    name: '风筝屋顶栏墙彩旗、棚柱挂灯与天台风筝',
    outdoor: true,
    qixiKind: 'bamboo',
    // 围墙压顶石 y:101..105，底沿全长 x:2..318, y=105；四根石柱 x:9/106/210/308
    hooks: [[9, 105], [106, 105], [210, 105], [308, 105], [20, 126], [114, 126]],
    ndLanterns: [[9, 105], [106, 105], [210, 105], [308, 105]],
    solidBeams: [[2, 318, 105]],
    perch: [220, 101],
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
   第三层：背景建筑层绘制 + Y 轴排序前景层（含龙舟与地面摆件的真实遮挡层级！）
   ========================================================================== */

function drawSceneFestivalProps(g, id, fest, t, lit, fx) {
  const cfg = SCENE_FESTIVAL_LAYOUTS[id];
  if (!cfg || fest === 'none') return;
  const [hx, hy] = cfg.hero;
  const [tx, ty] = cfg.table;
  const [ax, ay] = cfg.accent;
  const [a2x, a2y] = cfg.accent2;

  if (fest === 'newyear') {
    if (cfg.solidBeams.length) {
      for (const [x0, x1, y] of cfg.solidBeams) drawFestBeamLights(g, x0, x1, y, t, lit, 'newyear');
    } else {
      drawFestHookOrnaments(g, cfg.hooks, t, lit, 'newyear');
    }
    if (cfg.signSpot) drawFestYearPlaque(g, cfg.signSpot[0], cfg.signSpot[1], lit);
    drawFestTangyuanBowl(g, tx, ty, t);
    drawCalendarFlowerPot(g, ax, ay, [festInk.U, festInk.W, festInk.y]);
  } else if (fest === 'spring') {
    // 严格挂在真实实体挂点，绝无横线！
    drawFestAnchoredLanterns(g, cfg.hooks, t, lit, 'spring', 'small');
    if (cfg.doorway) {
      const d = cfg.doorway;
      drawFestCouplets(g, d.lx, d.rx, d.topY, d.h, d.fuX, d.fuY);
      if (!cfg.indoorVase) drawFestFirecrackerStr(g, d.rx + 6, d.topY, 12);
    } else if (cfg.fuSpot) {
      drawFestFuDiamond(g, cfg.fuSpot[0], cfg.fuSpot[1], !!cfg.fuSpot[2]);
    }
    if (cfg.indoorVase) drawFestPlumVase(g, tx, ty);
    else drawFestKumquatPot(g, ax, ay);
    drawFestPlumVase(g, a2x, a2y);
  } else if (fest === 'lantern') {
    drawFestAnchoredLanterns(g, cfg.hooks, t, lit, 'lantern', 'small');
    if (cfg.hooks.length) {
      const [fx0, fy0] = cfg.hooks[Math.floor(cfg.hooks.length / 2)];
      drawFestFishLantern(g, fx0, fy0, t, lit);
    }
    drawFestTangyuanBowl(g, tx, ty, t);
    if (cfg.water?.lanterns) {
      for (const [wx, wy] of cfg.water.lanterns) drawFestWaterLantern(g, wx, wy, t, lit, festInk.D);
    } else {
      drawFestPlumVase(g, ax, ay);
    }
  } else if (fest === 'qingming') {
    for (const [wx, wy, len] of cfg.willow || []) drawFestWillowTwig(g, wx, wy, t, len);
    if (cfg.kiteSky) drawFestFlyingKite(g, cfg.kiteSky[0], cfg.kiteSky[1], cfg.kiteSky[2], cfg.kiteSky[3], t);
    drawFestQingtuanPlate(g, tx, ty);
    drawCalendarFlowerPot(g, ax, ay, [festInk.V, festInk.W, festInk.U]);
  } else if (fest === 'laborday') {
    drawFestWateringCan(g, tx, ty);
    drawFestStrawHat(g, ax, ay);
    drawCalendarFlowerPot(g, a2x, a2y, [festInk.v, festInk.y, festInk.V]);
  } else if (fest === 'dragonboat') {
    if (cfg.doorway) {
      drawFestMugwort(g, cfg.doorway.lx, cfg.doorway.topY);
      drawFestMugwort(g, cfg.doorway.rx, cfg.doorway.topY);
    } else if (cfg.hooks.length >= 2) {
      drawFestMugwort(g, cfg.hooks[0][0], cfg.hooks[0][1]);
      drawFestMugwort(g, cfg.hooks[cfg.hooks.length - 1][0], cfg.hooks[cfg.hooks.length - 1][1]);
    }
    cfg.hooks.forEach(([sx, sy], i) => {
      if (i % 2 === 1 || cfg.hooks.length <= 4) drawFestSachet(g, sx, sy, t, i);
    });
    drawFarmZongziPlate(g, tx, ty);
    if (!cfg.water?.boat && !cfg.water?.leafBoats) {
      drawFestTableDragonBoat(g, ax, ay);
    }
  } else if (fest === 'qixi') {
    // 零横线！直接在每个真实挂点垂挂柔色祈愿签与星月小风铃
    cfg.hooks.forEach(([qx, qy], i) => drawFestQixiHook(g, qx, qy, t, lit, i));
    if (cfg.doorway) drawFestQixiKnot(g, cfg.doorway.fuX, cfg.doorway.fuY);
    else if (cfg.fuSpot) drawFestQixiKnot(g, cfg.fuSpot[0], cfg.fuSpot[1]);
    if (cfg.perch) drawFestMagpies(g, cfg.perch[0], cfg.perch[1], t);
    drawFestQiaoguoPlate(g, tx, ty);
    if (cfg.water?.lanterns) {
      for (const [wx, wy] of cfg.water.lanterns) drawFestWaterLantern(g, wx, wy, t, lit, festInk.X);
    }
  } else if (fest === 'midautumn') {
    drawFestAnchoredLanterns(g, cfg.hooks, t, lit, 'midautumn', 'small');
    drawFestMooncakeTea(g, tx, ty, t);
    drawFestOsmanthusPot(g, ax, ay);
    drawFestOsmanthusPot(g, a2x, a2y);
    if (cfg.water?.lanterns) {
      for (const [wx, wy] of cfg.water.lanterns) drawFestWaterLantern(g, wx, wy, t, lit, festInk.y);
    }
  } else if (fest === 'nationalday') {
    for (const [x0, x1, y] of cfg.solidBeams) drawFestRedGoldBunting(g, x0, x1, y);
    const ndHooks = cfg.ndLanterns || (cfg.hooks.length >= 2 ? [cfg.hooks[0], cfg.hooks[cfg.hooks.length - 1]] : cfg.hooks);
    if (ndHooks.length) drawFestAnchoredLanterns(g, ndHooks, t, lit, 'nationalday', 'small');
    drawCalendarFlowerPot(g, ax, ay, [festInk.r, festInk.y, festInk.P]);
    drawCalendarFlowerPot(g, a2x, a2y, [festInk.y, festInk.r, festInk.P]);
  } else if (fest === 'chongyang') {
    drawFestChongyangCake(g, tx, ty);
    drawFestChrysanthemum(g, ax, ay, 1);
    drawFestChrysanthemum(g, a2x, a2y, 0);
  } else if (fest === 'halloween') {
    drawFestHookOrnaments(g, cfg.hooks, t, lit, 'halloween');
    if (cfg.web) drawFestSpiderweb(g, cfg.web[0], cfg.web[1], cfg.web[2], cfg.web[3], t);
    drawFestJackOLantern(g, ax, ay, false, t, lit);
    drawFestWitchPotion(g, tx, ty, t);
    drawFestMiniGhost(g, a2x, a2y - 6, t);
  } else if (fest === 'christmas') {
    if (cfg.solidBeams.length) {
      for (const [x0, x1, y] of cfg.solidBeams) drawFestBeamLights(g, x0, x1, y, t, lit, 'christmas');
    } else {
      drawFestHookOrnaments(g, cfg.hooks, t, lit, 'christmas');
    }
    if (cfg.stockings) drawFestStockings(g, cfg.stockings[0], cfg.stockings[1]);
    if (cfg.doorway) drawFestXmasWreath(g, cfg.doorway.fuX, cfg.doorway.fuY);
    else if (cfg.fuSpot) drawFestXmasWreath(g, cfg.fuSpot[0], cfg.fuSpot[1]);
    drawFestGiftPile(g, tx, ty);
    if (cfg.outdoor) drawFestMiniSnowman(g, ax, ay);
    else drawFestGiftPile(g, ax, ay);
  }

  if (cfg.custom) cfg.custom(g, fest, t, lit, fx);
}

// 前景 Y 轴排序与遮挡裁剪道具（主摆件 + 端午水域龙舟/叶舟，与宠物、NPC、场景前景物体严格区分前后层级！）
function getSceneFestivalGroundProps(sceneId, fest, t, dn, fxRef) {
  const cfg = SCENE_FESTIVAL_LAYOUTS[sceneId];
  if (!cfg || fest === 'none') return [];
  const props = [];
  const [hx, hy, hh = 18] = cfg.hero;
  const sway = fxRef?.petSway || 0;

  const maskedDraw = (y, box, paintFn) => ({
    y,
    draw(g, tm, litK) {
      const masks = typeof petMasksInFront === 'function' ? petMasksInFront(scene, { y }, sway, box) : [];
      if (masks.length && typeof drawPetLayer === 'function') {
        drawPetLayer(g, masks, layer => paintFn(layer, tm, litK));
      } else {
        paintFn(g, tm, litK);
      }
    },
  });

  // 1) 主摆件进入 Y 轴排序，宠物走到前面时会自然遮住摆件，走到后面时会被摆件自然挡住！
  const heroBox = { x: hx - 14, y: hy - hh - 6, w: 28, h: hh + 10 };
  if (fest === 'newyear') {
    props.push(maskedDraw(hy, heroBox, (g, tm) => drawFestNewYearBell(g, hx, hy, tm)));
  } else if (fest === 'spring') {
    props.push(maskedDraw(hy, heroBox, g => drawFestKumquatPot(g, hx, hy)));
  } else if (fest === 'lantern' || fest === 'midautumn') {
    props.push(maskedDraw(hy, heroBox, g => drawFarmRabbitLantern(g, hx, hy)));
  } else if (fest === 'qingming') {
    props.push(maskedDraw(hy, heroBox, g => drawFestKiteProp(g, hx, hy)));
  } else if (fest === 'laborday') {
    props.push(maskedDraw(hy, heroBox, g => drawFestSproutBox(g, hx, hy)));
  } else if (fest === 'dragonboat') {
    props.push(maskedDraw(hy, heroBox, g => drawFarmZongziBasket(g, hx, hy)));
    // 端午龙舟：严格使用 Y 排序 + petMasksInFront 遮挡裁剪，绝不再与柳枝、栈桥、灯柱、荷叶、宠物打架！
    if (cfg.water?.boat) {
      const { cx, y: by, range, scale } = cfg.water.boat;
      const bx = Math.round(cx + Math.sin(t * 0.52) * range);
      const dir = Math.cos(t * 0.52) >= 0 ? 1 : -1;
      const bBox = { x: bx - 16, y: by - 8, w: 32, h: 16 };
      props.push(maskedDraw(by, bBox, (g, tm) => drawFestWaterDragonBoat(g, bx, by, dir, tm, scale, dn)));
    } else if (cfg.water?.leafBoats) {
      for (const [lx, ly] of cfg.water.leafBoats) {
        const lBox = { x: lx - 8, y: ly - 5, w: 16, h: 10 };
        props.push(maskedDraw(ly, lBox, (g, tm) => drawFestLeafBoat(g, lx, ly, tm, dn)));
      }
    }
  } else if (fest === 'qixi') {
    if (cfg.qixiKind === 'jar') {
      props.push(maskedDraw(hy, heroBox, (g, tm, litK) => drawFestStarJar(g, hx, hy, tm, litK)));
    } else {
      props.push(maskedDraw(hy, heroBox, (g, tm) => drawFestWishBamboo(g, hx, hy, tm)));
    }
  } else if (fest === 'nationalday') {
    props.push(maskedDraw(hy, heroBox, g => drawFestFlowerTrough(g, hx, hy, 20)));
  } else if (fest === 'chongyang') {
    props.push(maskedDraw(hy, heroBox, g => drawFestChrysanthemum(g, hx, hy, 0)));
  } else if (fest === 'halloween') {
    props.push(maskedDraw(hy, heroBox, (g, tm, litK) => drawFestJackOLantern(g, hx, hy, true, tm, litK)));
  } else if (fest === 'christmas') {
    props.push(maskedDraw(hy, heroBox, (g, tm, litK) => drawFarmChristmasTree(g, hx, hy, hh, tm, litK)));
  }

  return props;
}

// 兼容对外查询对象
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
   第四层：全 27 场景节日夜景光晕自动采集（严格对应实体挂点位置）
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
  const addHookLights = (palList, r = 16, maxPts = 6) => {
    const step = Math.max(1, Math.ceil(cfg.hooks.length / maxPts));
    for (let i = 0, idx = 0; i < cfg.hooks.length; i += step, idx++) {
      const [hx0, hy0] = cfg.hooks[i];
      add(hx0, hy0 + 5, palList[idx % palList.length], r, false);
    }
  };

  const [hx, hy, hh = 18] = cfg.hero;
  const [tx, ty] = cfg.table;
  const [ax, ay] = cfg.accent;

  if (fest === 'newyear') {
    addHookLights(['silver', 'cyan'], 14, 5);
    add(hx, hy - 11, 'silver', 17, false);
    if (cfg.signSpot) add(cfg.signSpot[0], cfg.signSpot[1], 'cyan', 15, false);
  } else if (fest === 'spring') {
    addHookLights(['red'], 18, 6);
    if (cfg.doorway) add(cfg.doorway.fuX, cfg.doorway.fuY, 'red', 14, false);
  } else if (fest === 'lantern') {
    addHookLights(['pink', 'gold', 'cyan', 'red'], 17, 6);
    add(hx, hy - 6, 'gold', 17, true);
    if (cfg.water?.lanterns) for (const [wx, wy] of cfg.water.lanterns) add(wx, wy - 2, 'pink', 15, false);
  } else if (fest === 'qixi') {
    addHookLights(['pink', 'violet'], 14, 5);
    add(hx, hy - (cfg.qixiKind === 'jar' ? 4 : 14), 'violet', 16, false);
    if (cfg.water?.lanterns) for (const [wx, wy] of cfg.water.lanterns) add(wx, wy - 2, 'violet', 14, false);
  } else if (fest === 'midautumn') {
    addHookLights(['gold'], 17, 6);
    add(hx, hy - 6, 'gold', 19, true);
    if (cfg.water?.lanterns) for (const [wx, wy] of cfg.water.lanterns) add(wx, wy - 2, 'gold', 16, false);
  } else if (fest === 'nationalday') {
    const ndHooks = cfg.ndLanterns || (cfg.hooks.length >= 2 ? [cfg.hooks[0], cfg.hooks[cfg.hooks.length - 1]] : cfg.hooks);
    for (const [lx, ly] of ndHooks) add(lx, ly + 5, 'red', 17, false);
    add(hx, hy - 6, 'gold', 14, false);
  } else if (fest === 'halloween') {
    add(hx, hy - 4, 'orange', 21, true);
    add(ax, ay - 3, 'orange', 15, false);
    add(tx, ty - 4, 'violet', 16, false);
    add(cfg.accent2[0], cfg.accent2[1] - 10, 'violet', 13, false);
  } else if (fest === 'christmas') {
    add(hx, hy - hh + 6, 'gold', 21, true);
    addHookLights(['red', 'gold', 'cyan'], 14, 5);
  } else if (fest === 'dragonboat') {
    add(hx, hy - 6, 'jade', 13, false);
  }
  return lights;
}

/* ==========================================================================
   第五层：全 27 场景节日彩蛋点击互动
   ========================================================================== */

const SCENE_FEST_INTERACT_META = {
  newyear:     { name: '新年钟',     tip: '点击敲响新年钟',         sfx: 'bell',    toast: '🔔 新年钟响了，祝新的一年平安顺意。' },
  spring:      { name: '年宵金桔',   tip: '点击迎新春放烟花',       sfx: 'pop',     toast: '🏮 红灯高挂，岁岁平安大吉大利！' },
  lantern:     { name: '元宵花灯谜', tip: () => festivalState.riddleOpen ? '再点一下揭晓谜底' : '点击读一道灯谜', sfx: 'riddle' },
  qingming:    { name: '清明纸鸢',   tip: '点击牵起春风纸鸢',       sfx: 'bell',    toast: '🪁 春风拂过，纸鸢又升高了一点。' },
  laborday:    { name: '劳动育苗箱', tip: '点击给小菜苗浇水',       sfx: 'bell',    toast: '🌱 浇好水啦，静静等新芽长大。' },
  dragonboat:  { name: '箬叶粽子篮', tip: '点击尝尝新蒸的粽子',     sfx: 'bell',    toast: '🎋 清香扑鼻，端午安康！' },
  qixi:        { name: '七夕祈愿景', tip: '点击许愿召唤双星流星',   sfx: 'wish',    toast: '🌌 许下心愿，双星划过夜空。' },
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
