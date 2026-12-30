'use strict';
/* ---------- 背景绘制积木（画完后统一吸附到调色板） ---------- */
const rect = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x | 0, y | 0, w | 0, h | 0); };
const px = (g, x, y, c) => rect(g, x, y, 1, 1, c);

function outlineRect(g, x, y, w, h, c) {
  rect(g, x, y, w, 1, c); rect(g, x, y + h - 1, w, 1, c);
  rect(g, x, y, 1, h, c); rect(g, x + w - 1, y, 1, h, c);
}
function dither(g, x, y, w, h, c) {
  g.fillStyle = c;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (((i + j) & 1) === 0) g.fillRect(x + i, y + j, 1, 1);
}
function pixCircle(g, cx, cy, r, c) {
  cx = Math.round(cx); cy = Math.round(cy); r = Math.round(r);
  g.fillStyle = c;
  for (let y = -r; y <= r; y++) {
    const hw = Math.floor(Math.sqrt(r * r - y * y));
    g.fillRect(cx - hw, cy + y, hw * 2 + 1, 1);
  }
}
function scatter(g, R, color, count, y0, y1) {
  g.fillStyle = color;
  for (let i = 0; i < count; i++) g.fillRect((R() * W) | 0, y0 + ((R() * (y1 - y0)) | 0), 1, 1);
}
function hills(g, baseY, amp, color, phase) {
  g.fillStyle = color;
  for (let x = 0; x < W; x++) {
    const y = Math.round(baseY - amp * (0.6 * Math.sin(x * 0.021 + phase) + 0.4 * Math.sin(x * 0.047 + phase * 2)));
    g.fillRect(x, y, 1, H - y);
  }
}
/* 瓦屋顶：一行一行往下变宽，每三行有一行深色，浅色行上每隔几格点一个瓦缝，两侧描边 */
function tileRoof(g, cx, top, halfW, rows, c1, c2) {
  for (let i = 0; i < rows; i++) {
    const half = Math.round((i + 1) / rows * halfW), y = top + i;
    rect(g, cx - half, y, half * 2, 1, i % 3 === 2 ? c2 : c1);
    if (i % 3 !== 2) for (let xx = cx - half + 3 + (i % 2) * 3; xx < cx + half - 1; xx += 6) px(g, xx, y, c2);
    px(g, cx - half, y, PAL.o); px(g, cx + half - 1, y, PAL.o);
  }
}
/* 积云：几个圆叠在一起，底部是平的，底边一行是阴影色 */
function cloud(g, x, y, w, body, shade) {
  pixCircle(g, x + Math.round(w * 0.28), y + 1, 3, body);
  pixCircle(g, x + Math.round(w * 0.62), y, 4, body);
  pixCircle(g, x + Math.round(w * 0.84), y + 2, 2, body);
  rect(g, x + 1, y + 2, w - 2, 3, body);
  rect(g, x + 3, y + 4, w - 6, 1, shade);
}
/* 小屋的窗：浅色外框、淡蓝玻璃、斜向反光、浅色窗棂和窗台 */
function cottageWindow(g, x, y, w, h) {
  rect(g, x - 1, y - 1, w + 2, h + 2, PAL.C);
  outlineRect(g, x - 1, y - 1, w + 2, h + 2, PAL.o);
  rect(g, x, y, w, h, PAL.X);
  for (let i = 0; i < 4; i++) { px(g, x + 3 + i, y + 7 - i, PAL.w); px(g, x + 6 + i, y + 10 - i, PAL.w); }
  px(g, x + 4, y + 8, PAL.V); px(g, x + 5, y + 9, PAL.V); px(g, x + 7, y + 11, PAL.V);
  rect(g, x + (w >> 1), y, 1, h, PAL.w);
  rect(g, x, y + (h >> 1), w, 1, PAL.w);
  rect(g, x - 2, y + h, w + 4, 2, PAL.L);
  rect(g, x - 2, y + h + 2, w + 4, 1, PAL.o);
}
/* 树冠：三团暗绿打底，中间一圈正绿往上收，高光放在顶上（太阳总在头顶上方，这样任何时刻都不别扭） */
function tree(g, x, baseY, r, leafDark, leaf, leafLight) {
  rect(g, x - 3, baseY - r * 1.2, 6, r * 1.2, PAL.B);
  rect(g, x + 1, baseY - r * 1.2, 2, r * 1.2, PAL.n);
  px(g, x - 2, baseY - r * 1.2 + 5, PAL.T); px(g, x - 1, baseY - r * 1.2 + 9, PAL.T); px(g, x - 2, baseY - 9, PAL.T);
  const cy = baseY - r * 1.9, k = Math.round(r * 0.6);
  [[3, 3, r], [-k, k * 0.6, k], [k, k * 0.5, k]].forEach(([ox, oy, rr]) => pixCircle(g, x + ox, cy + oy, rr, leafDark));
  [[-1, -3, r - 1], [-k - 1, k * 0.5 - 3, k - 1], [k + 1, k * 0.4 - 3, k - 1]].forEach(([ox, oy, rr]) => pixCircle(g, x + ox, cy + oy, rr, leaf));
  pixCircle(g, x - 2, cy - r * 0.5, Math.round(r * 0.45), leafLight);
  pixCircle(g, x + k * 0.6, cy - r * 0.55 + 4, Math.round(r * 0.28), leafLight);
  px(g, x - 7, cy + 2, leafLight); px(g, x + 9, cy - 1, leafLight); px(g, x + 1, cy - 12, leafLight);
}
/* 栅栏：略有高低错落的木桩、两道纹理横杆与缠绕小藤蔓 */
function fence(g, x0, x1, y) {
  let idx = 0;
  for (let x = x0; x < x1; x += 10, idx++) {
    const h = idx % 3 === 1 ? 11 : 10;
    px(g, x + 1, y - h, PAL.q);
    rect(g, x, y - h + 1, 3, h, PAL.T);
    rect(g, x, y - h + 2, 1, h - 2, PAL.q);
    rect(g, x + 2, y - h + 1, 1, h - 1, PAL.wd2);
    px(g, x + 1, y - 6, PAL.wd3);
    px(g, x + 1, y - 2, PAL.wd3);
  }
  rect(g, x0, y - 7, x1 - x0, 1, PAL.q);
  rect(g, x0, y - 6, x1 - x0, 1, PAL.B);
  rect(g, x0, y - 3, x1 - x0, 1, PAL.T);
  rect(g, x0, y - 2, x1 - x0, 1, PAL.wd2);
  for (const [vx, vy] of [[x0 + 12, y - 6], [x0 + 42, y - 7], [x0 + 68, y - 4]]) {
    if (vx >= x1 - 4) continue;
    rect(g, vx - 2, vy, 5, 2, PAL.farmLeafTone);
    px(g, vx - 1, vy - 1, PAL.farmLeafLight);
    px(g, vx + 2, vy + 2, PAL.farmLeafShade);
    px(g, vx + 1, vy, PAL.farmLeafGlint);
  }
}
function stones(g, cx, cy) {
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * TAU, x = Math.round(cx + Math.cos(a) * 9), y = Math.round(cy + Math.sin(a) * 4);
    rect(g, x - 1, y - 1, 3, 2, (i % 2) ? PAL.m : PAL.w);
  }
}
function pine(g, cx, baseY, h, color) {
  g.fillStyle = color;
  for (let i = 0; i < h; i++) {
    let half = Math.round((i + 1) / h * h * 0.4);
    if ((i + cx) % 5 === 0) half = Math.max(0, half - 1);
    g.fillRect(cx - half, baseY - h + i, half * 2, 1);
  }
  rect(g, cx - 1, baseY - 1, 3, 3, color);
}
function building(g, x, y, w, h, wall, shade, roofC) {
  rect(g, x, y, w, h, wall);
  rect(g, x + w - 5, y, 5, h, shade);
  rect(g, x - 2, y - 4, w + 4, 4, roofC);
  outlineRect(g, x - 1, y - 1, w + 2, h + 2, PAL.o);
}
function awning(g, x, y, w, c1, c2) {
  for (let i = 0; i < w; i += 6) {
    rect(g, x + i, y, Math.min(6, w - i), 5, ((i / 6) % 2) ? c2 : c1);
  }
  for (let i = 0; i < w; i += 6) rect(g, x + i + 2, y + 5, Math.min(3, w - i - 2), 1, ((i / 6) % 2) ? c2 : c1);
}

/* ---------- 场景一：乡间小院 ---------- */
function farmRidge(points) {
  const heights = new Uint8Array(W);
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1], [x1, y1] = points[i];
    for (let x = x0; x < x1; x++) {
      const t = (x - x0) / (x1 - x0);
      heights[x] = Math.round(lerp(y0, y1, t * .65 + smooth01(t) * .35));
    }
  }
  return heights;
}
const farmMistRidge = farmRidge([
  [0, 66], [28, 61], [58, 63], [88, 53], [104, 51], [122, 57], [156, 61],
  [175, 52], [190, 54], [218, 62], [254, 55], [272, 48], [289, 53], [320, 60],
]);
const farmFarRidge = farmRidge([
  [0, 67], [18, 60], [34, 50], [45, 47], [56, 51], [74, 64], [96, 69],
  [115, 62], [131, 55], [142, 56], [160, 65], [182, 62], [202, 48],
  [214, 43], [226, 48], [244, 62], [268, 61], [290, 50], [303, 52], [320, 60],
]);
const farmMiddleRidge = farmRidge([
  [0, 76], [22, 70], [42, 72], [62, 62], [79, 59], [96, 64], [119, 73],
  [141, 69], [160, 65], [181, 74], [201, 71], [224, 60], [243, 57],
  [262, 64], [283, 73], [304, 70], [320, 71],
]);
const farmNearRidge = farmRidge([
  [0, 81], [31, 77], [60, 81], [86, 77], [112, 80], [136, 83], [164, 81],
  [192, 78], [220, 81], [248, 77], [276, 79], [301, 76], [320, 78],
]);
const farmGrassY = 88;
function farmPoly(g, pts, color) {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  g.closePath();
  g.fill();
}
function farmClipRidge(g, ridge, bottom) {
  g.beginPath();
  g.moveTo(0, bottom);
  for (let x = 0; x < W; x++) g.lineTo(x, ridge[x]);
  g.lineTo(W, bottom);
  g.closePath();
  g.clip();
}
function farmHillTree(g, x, baseY, h, dark, mid, lit) {
  for (let i = 0; i < h; i++) {
    const t = (i + 1) / h;
    const hw = Math.max(1, Math.round(t * (h * .44)));
    const y = baseY - h + i;
    const indent = (i % 3 === 2 && hw > 2) ? 1 : 0;
    const w = Math.max(1, hw - indent);
    rect(g, x - w, y, w * 2, 1, dark);
    rect(g, x - w, y, Math.max(1, w), 1, i < h * .4 ? lit : mid);
  }
}
function farmHillGrove(g, cx, baseY, rx, ry, dark, mid, lit) {
  farmOval(g, cx + 1, baseY, rx, ry, dark);
  farmOval(g, cx, baseY - 1, Math.max(2, rx - 1), ry, mid);
  farmOval(g, cx - 1, baseY - Math.max(1, ry >> 1), Math.max(2, rx - 3), Math.max(1, ry - 1), lit);
}
function farmBushCluster(g, cx, cy, rx, ry, flowers = false) {
  farmOval(g, cx + 1, cy + 2, rx, Math.max(2, ry - 1), PAL.farmLeafDark);
  farmOval(g, cx, cy, rx, ry, PAL.farmLeafShade);
  farmOval(g, cx - 1, cy - 1, Math.max(2, rx - 2), Math.max(2, ry - 1), PAL.farmLeafTone);
  farmOval(g, cx - Math.round(rx * .25), cy - Math.round(ry * .42), Math.max(2, Math.round(rx * .55)), Math.max(1, Math.round(ry * .5)), PAL.farmLeafLight);
  px(g, cx - Math.round(rx * .3), cy - Math.round(ry * .55), PAL.farmLeafGlint);
  px(g, cx + Math.round(rx * .2), cy - Math.round(ry * .3), PAL.farmLeafLight);
  if (flowers) {
    px(g, cx - Math.round(rx * .4), cy - 1, PAL.P);
    px(g, cx + Math.round(rx * .25), cy - Math.round(ry * .4), PAL.y);
  }
}
const farmBackRailY = farmGrassY + 1;
const farmSideBushes = [
  [6, 90, 9, 5, true], [13, 92, 6, 4, false],
  [244, 92, 8, 4, false], [313, 92, 9, 5, true],
];
const farmBackBushes = [
  [106, 89, 8, 4, true], [116, 88, 10, 5, false], [128, 90, 7, 4, true],
  [144, 89, 9, 4, false], [156, 88, 11, 5, true], [170, 90, 8, 4, false],
  [194, 89, 10, 5, true], [207, 88, 9, 4, false], [218, 90, 8, 4, true],
  [229, 89, 7, 4, false],
];
function drawFarmBackRail(g) {
  const railY = farmBackRailY;
  rect(g, 104, railY - 4, 134, 1, PAL.T);
  rect(g, 104, railY - 3, 134, 1, PAL.wd2);
  rect(g, 104, railY - 1, 134, 1, PAL.wd2);
  for (let rx = 108; rx <= 232; rx += 14) {
    rect(g, rx, railY - 6, 2, 7, PAL.wd2);
    px(g, rx, railY - 6, PAL.q);
  }
}
function drawFarmHaystack(g, withGround = true) {
  if (withGround) farmOval(g, 248, 102, 9, 2, PAL.farmGroundDark);
  farmOval(g, 248, 99, 8, 4, PAL.farmGroundWorn);
  farmOval(g, 247, 97, 7, 4, PAL.q);
  farmOval(g, 246, 96, 5, 3, PAL.br1);
  for (const [hx, hy] of [[242, 98], [245, 95], [249, 96], [252, 99], [246, 100]]) {
    rect(g, hx, hy, 2, 1, PAL.y);
  }
}
function paintFarmLand(g) {
  /* 第一层：极远薄雾淡峰（采用柔和雾青色，昼夜黄昏过渡自然不发荧光） */
  for (let x = 0; x < W; x++) {
    const y = farmMistRidge[x];
    rect(g, x, y, 1, farmGrassY - y, PAL.millRidgeMist);
  }
  g.save();
  farmClipRidge(g, farmMistRidge, farmGrassY);
  for (const poly of [
    [[104, 51], [122, 57], [138, 69], [112, 69], [100, 58]],
    [[175, 52], [194, 55], [216, 65], [186, 67], [174, 58]],
    [[272, 48], [292, 54], [308, 68], [278, 68], [269, 55]],
  ]) farmPoly(g, poly, PAL.millSlopeLight);
  g.restore();

  /* 第二层：主远山脉（斜向山脊折面、背阴山谷与柔和受光坡面） */
  for (let x = 0; x < W; x++) {
    const y = farmFarRidge[x];
    rect(g, x, y, 1, farmGrassY - y, PAL.farmRidgeFar);
  }
  g.save();
  farmClipRidge(g, farmFarRidge, farmGrassY);
  // 受光左上山肩柔和提亮
  for (const lit of [
    [[16, 62], [34, 50], [45, 47], [43, 52], [31, 56], [19, 66]],
    [[114, 63], [131, 55], [130, 59], [117, 67]],
    [[193, 56], [204, 48], [214, 43], [212, 48], [202, 55], [191, 63]],
    [[272, 60], [290, 50], [289, 55], [276, 64]],
  ]) farmPoly(g, lit, PAL.pondHaze);
  // 背阴斜坡大折面（沿山脊斜向滑落，取代原先生硬竖条）
  for (const face of [
    [[45, 47], [56, 51], [76, 64], [95, 74], [64, 74], [52, 62], [44, 54]],
    [[131, 55], [144, 56], [164, 67], [156, 76], [135, 72], [128, 62]],
    [[214, 43], [228, 49], [250, 65], [262, 74], [224, 74], [216, 60], [211, 51]],
    [[290, 50], [305, 53], [320, 60], [320, 76], [292, 74], [288, 59]],
  ]) farmPoly(g, face, PAL.farmRidgeFacet);
  // 山脊深谷次级褶皱，增强山体雕刻体积感
  for (const fold of [
    [[51, 54], [68, 64], [74, 72], [58, 70], [49, 60]],
    [[220, 49], [239, 61], [244, 71], [224, 68], [217, 56]],
    [[137, 58], [154, 66], [148, 73], [134, 67]],
  ]) farmPoly(g, fold, PAL.millRidgeFace);
  g.restore();

  /* 第三层：中景连绵青山（斜向山体明暗起伏 + 成簇远林树冠） */
  for (let x = 0; x < W; x++) {
    const y = farmMiddleRidge[x];
    rect(g, x, y, 1, farmGrassY - y, PAL.farmRidgeMid);
  }
  g.save();
  farmClipRidge(g, farmMiddleRidge, farmGrassY);
  // 中景山体背阴坡折面
  for (const shade of [
    [[79, 59], [98, 65], [122, 75], [112, 85], [84, 83], [77, 68]],
    [[160, 65], [183, 75], [174, 86], [156, 82], [156, 72]],
    [[243, 57], [264, 65], [286, 75], [276, 85], [248, 82], [240, 66]],
  ]) farmPoly(g, shade, PAL.farmRidgeMidFacet);
  // 坡面细腻受光草坡亮带
  for (const sun of [
    [[54, 67], [65, 62], [79, 59], [76, 65], [63, 69], [52, 74]],
    [[138, 70], [159, 65], [157, 70], [141, 75]],
    [[214, 66], [226, 60], [243, 57], [239, 63], [225, 67], [212, 73]],
  ]) farmPoly(g, sun, PAL.farmGrassLight);
  g.restore();

  // 中景山谷处成群聚落的小松林（成团聚散而非等距孤立小刺）
  for (const [tx, th] of [
    [92, 6], [96, 8], [100, 5], [105, 7],
    [130, 5], [135, 7], [139, 6],
    [186, 6], [190, 8], [195, 6], [199, 7],
    [258, 7], [263, 9], [268, 6],
  ]) {
    farmHillTree(g, tx, farmMiddleRidge[tx] + 6, th, PAL.farmRidgeNear, PAL.farmRidgeMidFacet, PAL.farmRidgeMid);
  }

  /* 第四层：近景缓坡与饱满的远林树冠带 */
  for (let x = 0; x < W; x++) {
    const y = farmNearRidge[x];
    rect(g, x, y, 1, farmGrassY - y, PAL.farmRidgeNear);
  }
  const groves = [
    [10, 80, 9, 4], [96, 78, 8, 4], [106, 79, 7, 3], [122, 81, 9, 4],
    [136, 82, 8, 4], [150, 80, 10, 4], [164, 81, 8, 3], [182, 79, 9, 4],
    [194, 78, 10, 4], [208, 80, 9, 4], [222, 81, 8, 3], [236, 79, 9, 4],
    [250, 78, 9, 4], [308, 77, 10, 4],
  ];
  for (const [gx, gy, rx, ry] of groves) {
    farmHillGrove(g, gx, gy, rx, ry, PAL.farmLeafShade, PAL.farmRidgeNear, PAL.farmRidgeMidFacet);
  }

  /* 院子地面草坪（保留原版清爽草坡） */
  rect(g, 0, farmGrassY, W, H - farmGrassY, PAL.farmGrass);
  /* 草坡的亮处和低处沿地势分布，边缘由短草打散。 */
  for (const [x, y, w, h] of [[8, 101, 19, 3], [117, 94, 23, 4], [190, 93, 18, 3], [244, 93, 24, 4]]) {
    farmOval(g, x, y, w, h, PAL.farmGrassLight);
  }
  for (const [x, y, w, h] of [[3, 172, 21, 6], [48, 149, 16, 4], [181, 163, 20, 5], [300, 169, 30, 7]]) {
    farmOval(g, x, y, w, h, PAL.farmGrassShade);
    farmOval(g, x - 3, y - 2, w - 4, h - 1, PAL.farmGrass);
  }
}
function farmOval(g, cx, cy, rx, ry, color) {
  for (let y = -ry; y <= ry; y++) {
    const w = Math.floor(rx * Math.sqrt(1 - (y / ry) ** 2));
    rect(g, cx - w, cy + y, w * 2 + 1, 1, color);
  }
}
function farmTuft(g, x, y, size, color) {
  rect(g, x - size + 1, y - 2, 1, 2, color);
  rect(g, x - 1, y - size, 1, size, color);
  rect(g, x + 1, y - size + 1, 1, size - 1, color);
  rect(g, x - size + 1, y, size * 2, 1, PAL.farmGrassShade);
}
function farmGround(g) {
  /* 草色先过渡到踩实的土，最暗的一线紧贴每件物体的底边。 */
  const contacts = [
    [50, 94, 43, 5, PAL.farmGrass, PAL.farmGroundDark],
    [108, 128, 19, 5, PAL.farmGrassShade, PAL.farmGroundDark],
    [161, 127, 16, 5, PAL.farmGrassShade, PAL.farmGroundDark],
    [289, 104, 16, 4, PAL.farmGrass, PAL.farmGroundDark],
    [206, 136, 17, 6, PAL.farmGrassShade, PAL.farmGroundDark],
  ];
  for (const [x, y, w, h, edge, core] of contacts) {
    farmOval(g, x, y, w, h, edge);
    farmOval(g, x, y, w - 5, h - 2, core);
  }
  /* 门阶前压实的土、狗屋门口的磨损、井边湿土。 */
  farmOval(g, 54, 97, 12, 3, PAL.farmGroundWorn);
  farmOval(g, 108, 130, 12, 3, PAL.farmGroundWorn);
  farmOval(g, 109, 130, 7, 2, PAL.farmLane);
  farmOval(g, 160, 129, 12, 3, PAL.wd2);
  farmOval(g, 206, 136, 12, 4, PAL.wd3);
  for (let x = 232; x < 316; x += 10) farmOval(g, x + 1, 104, 3, 1, PAL.farmGroundDark);
  /* 低矮碎石只在常走动的位置出现。 */
  for (const [x, y, w] of [[83, 132, 3], [91, 134, 4], [122, 131, 4], [133, 131, 5], [144, 130, 4],
    [151, 130, 3], [171, 130, 2], [195, 139, 2], [216, 140, 2], [277, 106, 2], [295, 105, 2]]) {
    rect(g, x, y, w, 1, PAL.wd3);
    rect(g, x + 1, y - 1, w - 1, 1, PAL.st1);
  }
}
function farmTree(g, trunk, canopy, sway = 0, density = 1) {
  const foliage = [
    [263, 58, 14, 12], [273, 43, 14, 14], [288, 39, 15, 14],
    [300, 49, 15, 15], [303, 62, 13, 11], [285, 63, 21, 17], [267, 69, 11, 9],
  ];
  if (trunk) {
    for (let y = 62; y < 104; y++) {
      const x = 282 + Math.round(Math.max(0, y - 79) / 12);
      const width = y > 98 ? 8 + (y - 98) : 8;
      rect(g, x, y, width, 1, PAL.wd3);
      rect(g, x + 1, y, 3, 1, PAL.wd1);
      if (y % 7 < 3) px(g, x + 2, y, PAL.T);
    }
    for (let i = 0; i < 23; i++) {
      rect(g, 262 + i, 78 + Math.floor(i / 2.8), 2, 3, PAL.wd3);
      px(g, 262 + i, 78 + Math.floor(i / 2.8), PAL.wd1);
    }
    for (let i = 0; i < 9; i++) {
      px(g, 284 - i, 101 + (i >> 2), PAL.wd3);
      px(g, 290 + i, 102 + (i >> 2), PAL.wd2);
    }
    drawFarmBareBranches(g);
  }
  if (!canopy || density < .08) return;
  const crown = (x, y, w, h, tone, i) => {
    const size = clamp(density * (1 + (i % 4 - 1.5) * .12) - .05, 0, 1.2);
    if (size < .17) return;
    farmOval(g, Math.round(lerp(286, x, Math.min(size + .20, 1))), y + Math.round((1 - Math.min(size, 1)) * 3),
      Math.max(1, Math.round(w*size)), Math.max(1, Math.round(h*size)), tone);
  };
  g.save();
  g.translate(sway, 0);
  foliage.forEach((cluster, i) => crown(...cluster, PAL.farmLeafDark, i));
  foliage.forEach(([x, y, w, h], i) => crown(x - 1, y - 2, w - 1, h - 1, i < 4 ? PAL.farmLeafTone : PAL.farmLeafShade, i));
  [[264, 56, 10, 6], [271, 40, 10, 8], [288, 34, 11, 8], [301, 45, 9, 8],
    [293, 52, 13, 8], [280, 54, 10, 7], [303, 61, 8, 5], [267, 66, 7, 4]]
    .forEach((cluster, i) => crown(...cluster, i > 5 ? PAL.farmLeafTone : PAL.farmLeafLight, i));
  const R = seeded(18);
  if (density > .68) {
  [[265, 54], [271, 36], [287, 31], [300, 42], [291, 49], [277, 51]].forEach(([cx, cy]) => {
    for (let i = 0; i < 13; i++) {
      const x = cx + Math.floor(R() * 15) - 7, y = cy + Math.floor(R() * 9) - 4;
      rect(g, x, y, i % 4 === 0 ? 3 : 1, 1, i % 5 === 0 ? PAL.farmLeafGlint : PAL.farmLeafDust);
    }
  });
  }
  g.restore();
}

const farmRoofShapes = {
  house: [50, 36, 41, 16], dog: [108, 102, 19, 10], well: [161, 102, 15, 8],
};
const farmBirdPerch = { x: 293, y: 95 };
const farmFence = { left: 232, right: 316, base: 104 };
const farmFenceDepth = farmFence.base + 1;
const farmTreeDepth = 104;
const farmPath = [[94, 54, 7], [104, 58, 9], [119, 69, 11], [136, 68, 13], [156, 79, 16], [180, 99, 23]];
function farmPathAt(y) {
  for (let i = 1; i < farmPath.length; i++) {
    const [y0, x0, w0] = farmPath[i - 1], [y1, x1, w1] = farmPath[i];
    if (y < y0 || y >= y1) continue;
    const t = smooth01((y - y0) / (y1 - y0));
    return [Math.round(lerp(x0, x1, t)), Math.round(lerp(w0, w1, t))];
  }
  return null;
}
const farmStormLayer = makeCanvas(W, 35);
const farmStormPixels = farmStormLayer.g.createImageData(W, 35);
// sin(phase + y*step) for the four vertical cloud waves. Only phase changes
// per column. The angle addition identity preserves the continuous movement.
const stormWave = [.27, -.34, -.58, -.22].map(step => ({
  sin: Float64Array.from({length:35}, (_, y) => Math.sin(y*step)),
  cos: Float64Array.from({length:35}, (_, y) => Math.cos(y*step)),
}));
function paintFarmStorm(g, t, table, cover) {
  const lobes = [
    [-56, 133, 8, 55, 19, .12], [377, 188, 6, 55, 21, .13],
    [-76, 68, 5, 50, 19, .18], [396, 246, 4, 49, 18, .19],
    [-88, 12, 6, 48, 16, .22], [408, 309, 5, 52, 18, .24],
  ].map(([from, to, y, w, h, start], i) => {
    const p = smooth01((cover - start) / (.88 - start));
    return [lerp(from, to, p), y + Math.sin(t * .25 + i) * 1.2, w * (.83 + p * .17), h];
  });
  const k = PAL_KEYS.indexOf('k') * 3, gr = PAL_KEYS.indexOf('gr') * 3, n = PAL_KEYS.indexOf('n') * 3;
  const shades = Array.from({ length: 9 }, (_, i) => [0, 1, 2].map(c => {
    const shadow = lerp(table[k + c], table[n + c], .58);
    const light = lerp(table[k + c], table[gr + c], .4);
    return Math.round(lerp(shadow, light, i / 8));
  }));
  const pixels = farmStormPixels.data;
  const merged = smooth01((cover - .55) / .32);
  const drift = t * 7;
  pixels.fill(0);
  for (let x = 0; x < W; x++) {
    let top = Infinity, bottom = -Infinity;
    for (const [cx, cy, w, h] of lobes) {
      const local = x - cx;
      const u = local / w + Math.sin(local * .16 + .7) * .045;
      if (Math.abs(u) >= 1) continue;
      const bulge = Math.sqrt(1 - u * u) * h;
      top = Math.min(top, cy - bulge);
      bottom = Math.max(bottom, cy + bulge + Math.sin(local * .31) * 1.8);
    }
    if (bottom <= 0) continue;
    const flow = x - drift;
    const billow = Math.sin(flow * .071) * 2.7 + Math.sin((x + t * 3.2) * .148) * 1.55
      + Math.sin(flow * .24 + Math.sin(flow * .041) * 1.5) * .8;
    bottom += billow * lerp(.48, 1, merged) * (1 - .4 * smooth01((bottom - 25) / 8));
    const a = x*.082 + Math.sin(x*.027)*2 - t*.17, b = x*.17 + t*.13;
    const c = flow*.115 + bottom*.58, d = bottom*.22 + x*.04;
    const sa = Math.sin(a)*.13, ca = Math.cos(a)*.13, sb = Math.sin(b)*.055, cb = Math.cos(b)*.055;
    const sc = Math.sin(c)*.12*merged, cc = Math.cos(c)*.12*merged, sd = Math.sin(d)*.1, cd = Math.cos(d)*.1;
    const [A,B,C,D] = stormWave;
    const end = Math.min(35, Math.ceil(bottom));
    for (let y = Math.max(0, Math.ceil(top)); y < end; y++) {
      const depth = bottom - y;
      const swirl = sa*A.cos[y] + ca*A.sin[y] + sb*B.cos[y] + cb*B.sin[y];
      const edgeFlow = depth >= 9 ? 0 : (sc*C.cos[y]+cc*C.sin[y])*(1-smooth01(depth/9));
      const tone = clamp(.24 + smooth01(depth / 14) * .31 + swirl +
        sd*D.cos[y] + cd*D.sin[y] + edgeFlow, 0, 1);
      const shade = shades[Math.round(tone * (shades.length - 1))], p = (y * W + x) * 4;
      pixels[p] = shade[0]; pixels[p + 1] = shade[1]; pixels[p + 2] = shade[2];
      pixels[p + 3] = Math.round(255 * smooth01(Math.min(depth / 3, (y - top + 1) / 2)));
    }
  }
  farmStormLayer.g.putImageData(farmStormPixels, 0, 0);
  g.globalAlpha = smooth01((cover - .12) / .28);
  g.drawImage(farmStormLayer.c, 0, 0);
}
const FARM = {
  id: 'farm', name: '乡间小院', seed: 11, pageBg: '#566c86',
  night: 0, rain: true, wind: false, wetBg: true, seasons: {},
  /* horizon 是远山山脊的高度，太阳月亮升到山后面时被挡住 */
  daynight: true, groundY: farmGrassY,
  skyGradient: { dry: ['E', 'V', 'Y'], wet: ['k', 'gr', 'L'] },
  chimney: { x: 73, y: 30 },
  puddles: [[33, 141, 12, 3, 2.5], [135, 151, 15, 3, 4], [260, 159, 20, 4, 6], [90, 104, 8, 2, 2]],
  rainRoofs: [
    { shape: farmRoofShapes.house, floors: [98, 104], travel: 1.65, interval: 1.25, puddle: 3 },
    { shape: farmRoofShapes.dog, floors: [130, 131], travel: 1.15, interval: 1.8 },
    { shape: farmRoofShapes.well, floors: [128, 130], travel: .95, interval: 1.65 },
  ],
  flowers: [[13, 110], [25, 137], [40, 154], [92, 95], [104, 143], [151, 148], [179, 156],
    [225, 113], [245, 114], [254, 146], [279, 169], [304, 141]],
  paintClouds(g, t, dn, cover) {
    const color = (dry, wet, tone = cover) => {
      const a = PAL_KEYS.indexOf(dry) * 3, b = PAL_KEYS.indexOf(wet) * 3;
      return 'rgb(' + [0, 1, 2].map(i => Math.round(lerp(dn.table[a + i], dn.table[b + i], tone))).join(',') + ')';
    };
    g.globalAlpha = 1 - smooth01((cover - .31) / .46);
    const body = color('L', 'm'), shade = color('V', 'A'), rim = color('w', 'L');
    const shapes = [
      { origin: 36, y: 19, speed: 1.35, lobes: [[-14, 1, 8, 4], [-5, -3, 10, 6], [6, -1, 9, 5], [15, 2, 6, 3]], base: [-20, 2, 40, 4] },
      { origin: 152, y: 24, speed: 1.12, lobes: [[-16, 2, 7, 3], [-6, -2, 11, 6], [7, -4, 9, 6], [17, 1, 7, 4]], base: [-22, 2, 44, 4] },
      { origin: 234, y: 14, speed: .88, lobes: [[-11, 1, 7, 4], [-2, -3, 9, 6], [8, 0, 8, 4], [15, 2, 5, 3]], base: [-17, 2, 35, 3] },
      { origin: 292, y: 27, speed: 1.48, lobes: [[-9, 1, 6, 3], [0, -2, 8, 5], [9, 1, 6, 3]], base: [-14, 2, 28, 3] },
    ];
    for (const c of shapes) {
      const x = Math.floor(((c.origin + 38 + t * c.speed) % (W + 76)) - 38);
      rect(g, x + c.base[0] + 2, c.y + c.base[1] + 2, c.base[2] - 4, c.base[3] - 1, shade);
      for (const [ox, oy, rx, ry] of c.lobes) farmOval(g, x + ox, c.y + oy + 2, rx, Math.max(2, ry - 1), shade);
      rect(g, x + c.base[0], c.y + c.base[1], c.base[2], c.base[3] - 1, body);
      for (const [ox, oy, rx, ry] of c.lobes) farmOval(g, x + ox, c.y + oy, rx, ry, body);
      for (const [ox, oy, rx, ry] of c.lobes.slice(1, 3)) {
        farmOval(g, x + ox - 1, c.y + oy - Math.max(1, ry >> 1), Math.max(3, rx - 3), Math.max(2, ry - 3), rim);
      }
      rect(g, x + c.base[0] + 5, c.y + c.base[1] + c.base[3], Math.max(6, c.base[2] - 14), 1, shade);
    }
    if (cover > .12) paintFarmStorm(g, t, dn.table, cover);
    g.globalAlpha = 1;
  },
  overlay(g, layer, { fx, dn }) {
    if (layer !== 'back') return false;
    const sway = Math.round(fx.farm.wind * 2);
    farmTree(g, false, true, sway, dn.season.crown);
    drawFarmSeasonStructures(g, dn.season, fx.farm.seasonTreeMask, sway);
    return true;
  },
  petOcclusion: {
    tree(g, sway) { farmTree(g, true, true, sway); },
  },
  horizon(x) { return Math.min(farmMistRidge[x], farmFarRidge[x], farmMiddleRidge[x], farmNearRidge[x]); },
  /* 会投影的东西：id 对应 paint(…, only) 能单独画出的那一块，y 是脚底所在的行（y 越大越靠前） */
  casters: [
    { id: 'backRail', y: 90 }, { id: 'backBushes', y: 95 }, { id: 'sideBushes', y: 96 },
    { id: 'woodpile', y: 95 }, { id: 'house', y: 96 }, { id: 'haystack', y: 102 },
    { id: 'tree', y: farmTreeDepth }, { id: 'fence', y: farmFenceDepth },
    { id: 'well', y: 128 }, { id: 'dog', y: 128 },
  ],
  /* 两面坡的瓦屋顶：[屋脊 x, 顶点 y, 半宽, 行数]。底图和「背光那面压暗」都按这组数算，保证逐像素对得上 */
  roofs: [farmRoofShapes.house, farmRoofShapes.dog],
  /* 墙面：[x, y, 宽, 高]，背光一侧会盖一层斜向的暗色（见 drawFormShade） */
  walls: [[14, 54, 72, 40], [94, 112, 28, 16]],
  /* 窗户的位置：夜里自动亮灯 */
  windows: [{ x: 22, y: 62, w: 16, h: 13 }, { x: 68, y: 62, w: 13, h: 13 }],
  /* 副标题随声源开关变化：[打开时, 关闭时]，后面再接时段（上午、傍晚……） */
  subs: { rain: ['雨天', '放晴'] },
  walk: { x0: 6, y0: 88, x1: W - 6, y1: H - 6 },
  walkBehind: true,
  obstacles: [
    { x: 14, y: 36, w: 72, h: 58 },
    { x: 283, y: 99, w: 11, h: 5 }, // 树冠只遮挡画面，树干落地处才挡路。
    { x: farmFence.left, y: farmFence.base - 1, w: farmFence.right - farmFence.left, h: 1 },
    { x: 92, y: 102, w: 32, h: 26 }, { x: 148, y: 102, w: 26, h: 26 }, { x: 198, y: 132, w: 16, h: 6 },
    { x: 88, y: 86, w: 15, h: 9 }, { x: 273, y: 108, w: 15, h: 6 },
  ],
  /* 篝火跟着声源亮灭；两扇窗只在夜里亮 */
  lights: [
    { x: 206, y: 136, r: 44, rx: 44, ry: 23, a: .82, haloK: .94, haloA: .24,
      flicker: true, halo: true, soft: true, item: 'fire', ember: .29 },
    { x: 206, y: 134, r: 17, rx: 17, ry: 12, a: .58, haloK: .85, haloA: .26,
      flicker: true, halo: true, soft: true, item: 'fire', ember: .46 },
    { x: 30, y: 68, r: 26, dark: true }, { x: 74, y: 68, r: 26, dark: true },
    { x: 34, y: 94, r: 19, rx: 19, ry: 7, dark: true, halo: true, haloA: 0.12 },
    { x: 66, y: 98, r: 23, rx: 23, ry: 9, dark: true, halo: true, haloA: 0.15 },
  ],
  /* dry = 雨停后的晴朗版本；两版共用后面的所有元素，天空单独用一个随机源，保证地面一致。
     only：不传 = 全画；'mask' = 只省略天空（做遮罩：太阳、月亮要被房子和树挡住）；
           某个投影物的 id = 只画这一件东西（取剪影用，见 40_daynight.js 的 buildCasters） */
  paint(g, R, dry, only) {
    const all = !only, mask = only === 'mask';
    /* on：这件东西要不要画 —— 全画、做遮罩、或者正好只画它 */
    const on = id => all || mask || only === id;
    if (all || mask) {
    paintFarmLand(g);
    scatter(g, R, PAL.farmGrassShade, 95, 98, H);
    scatter(g, R, PAL.farmGrassTip, 74, 92, H);
    /* 把草与花集中在边缘和物体附近，留出院子中间的空地。 */
    for (const [cx, cy, width, height] of [[14, 111, 17, 7], [38, 151, 23, 12], [13, 172, 18, 7],
      [96, 91, 16, 4], [128, 142, 14, 10], [174, 157, 18, 12], [264, 109, 26, 5], [307, 145, 14, 14], [278, 172, 26, 7]]) {
      for (let i = 0; i < 8; i++) {
        const x = Math.round(cx + (R() * 2 - 1) * width), y = Math.round(cy + (R() * 2 - 1) * height);
        farmTuft(g, x, y, y > 146 ? 3 : 2, i % 3 ? PAL.farmGrassShade : PAL.farmGrassTip);
        if (y > 145 && i % 2 === 0) farmTuft(g, x + 3, y + 2, 2, PAL.farmGrassTip);
      }
    }
    if (all) {
      /* 小路贴地，沿狗屋左侧向前景延伸。 */
      for (let y = farmPath[0][0]; y < H; y++) {
        const [x, w] = farmPathAt(y);
        const edge = Math.floor(R() * 3);
        rect(g, x - w - edge, y, w * 2 + edge + 2, 1, PAL.farmLaneEdge);
        rect(g, x - w + (edge === 0 ? 1 : 0), y, w * 2, 1, PAL.farmLane);
        for (let j = 0; j < 2; j++) {
          px(g, x - w + 1 + Math.floor(R() * (w * 2 - 1)), y, R() < .7 ? PAL.farmLaneGrain : PAL.farmGroundWorn);
        }
      }
      farmGround(g);
    }
    } /* 天空、远山、草地画完 */

    /* 下面每件东西都能被单独画出来（only === 它的 id），投影要靠这个取剪影 */
    if (on('backRail')) drawFarmBackRail(g);
    if (on('backBushes')) for (const [bx, by, rx, ry, fl] of farmBackBushes) farmBushCluster(g, bx, by, rx, ry, fl);
    if (on('sideBushes')) for (const [bx, by, rx, ry, fl] of farmSideBushes) farmBushCluster(g, bx, by, rx, ry, fl);
    if (on('house')) {
    /* 房屋 */
    const x = 14, y = 36, w = 72, h = 58, wallY = y + 16, cx = x + w / 2;
    const chimney = FARM.chimney;
    rect(g, chimney.x - 4, chimney.y + 1, 8, 17, PAL.rg8);
    rect(g, chimney.x - 3, chimney.y + 2, 5, 14, PAL.rg1);
    for (let i = 0; i < 5; i++) rect(g, chimney.x - 3 + (i % 2) * 2, chimney.y + 3 + i * 3, 3, 1, PAL.x);
    rect(g, chimney.x - 5, chimney.y, 10, 2, PAL.n);
    tileRoof(g, ...FARM.roofs[0], PAL.r, PAL.x);
    rect(g, cx - 2, y - 1, 4, 1, PAL.x);
    rect(g, x - 5, y + 16, w + 10, 2, PAL.o);
    rect(g, x, wallY + 2, w, h - 18, PAL.frm);
    rect(g, x + 1, wallY + 6, w - 8, 31, PAL.w);
    rect(g, x + w - 7, wallY + 2, 6, h - 18, PAL.C);
    rect(g, x + 1, wallY + 2, w - 2, 3, PAL.sr2);
    outlineRect(g, x, wallY + 2, w, h - 18, PAL.o);
    rect(g, x, 87, w, 8, PAL.st2);
    for (const [y, offset] of [[88, 0], [91, 3]]) {
      for (let sx = x + 2 + offset; sx < x + w - 4; sx += 8) {
        rect(g, sx, y, 6, 2, sx % 3 ? PAL.st1 : PAL.C);
      }
    }
    rect(g, x + 2, 94, w - 4, 2, PAL.wd3);
    rect(g, 46, 66, 17, 27, PAL.wd3);
    rect(g, 48, 68, 13, 25, PAL.wd1);
    for (const sx of [51, 55, 59]) rect(g, sx, 70, 1, 22, PAL.wd2);
    rect(g, 49, 70, 11, 4, PAL.k);
    rect(g, 54, 70, 1, 4, PAL.wd3);
    rect(g, 45, 65, 19, 2, PAL.wd3);
    px(g, 58, 81, PAL.y);
    rect(g, 45, 92, 19, 3, PAL.st3);
    rect(g, 43, 94, 22, 3, PAL.st2);
    rect(g, 44, 94, 20, 1, PAL.st1);
    rect(g, 42, 97, 24, 1, PAL.wd3);
    for (const win of FARM.windows) {
      cottageWindow(g, win.x, win.y, win.w, win.h);
    }
    }
    if (on('woodpile')) drawFarmWoodpile(g, dry ? 0 : 1, all);
    if (on('haystack')) drawFarmHaystack(g, all);
    if (on('tree')) farmTree(g, true, !all && !mask);
    if (on('fence')) fence(g, farmFence.left, farmFence.right, farmFence.base);
    if (on('dog')) {
    /* 狗屋 */
    const dx = 92, dy = 102, dw = 32, dh = 26;
    tileRoof(g, ...FARM.roofs[1], PAL.r, PAL.x);
    rect(g, dx + 2, dy + 10, dw - 4, dh - 10, PAL.T);
    rect(g, dx + 2, dy + 10, dw - 4, 1, PAL.q);
    rect(g, dx + 2, dy + 15, dw - 4, 1, PAL.B);
    rect(g, dx + dw - 8, dy + 10, 6, dh - 10, PAL.B);
    outlineRect(g, dx + 2, dy + 10, dw - 4, dh - 10, PAL.o);
    for (const [y, left, right] of [[117, 5, 3], [121, 6, 3], [125, 4, 2]]) {
      rect(g, dx + 4, y, left, 1, PAL.wd1);
      rect(g, dx + dw - 5 - right, y, right, 1, PAL.wd3);
    }
    const doorX = dx + dw / 2, springY = dy + 18;
    pixCircle(g, doorX, springY, 6, PAL.wd3);
    rect(g, doorX - 6, springY, 13, dy + dh - springY, PAL.wd3);
    pixCircle(g, doorX, springY + 1, 5, PAL.o);
    rect(g, doorX - 5, springY + 1, 11, dy + dh - springY - 1, PAL.o);
    rect(g, dx + 3, dy + dh - 1, dw - 6, 2, PAL.wd3);
    rect(g, dx + 8, dy + dh, dw - 16, 1, PAL.ck1);
    }
    if (on('well')) {
    /* 水井 */
    const wx = 150, wy = 102, ww = 22, wh = 24;
    tileRoof(g, ...farmRoofShapes.well, PAL.k, PAL.n);
    rect(g, wx + 1, wy + 8, 2, wh - 8, PAL.B);
    rect(g, wx + ww - 3, wy + 8, 2, wh - 8, PAL.B);
    rect(g, wx + ww / 2, wy + 8, 1, 8, PAL.y);
    const x = wx + ww / 2, lip = wy + 15;
    farmOval(g, x, 125, 12, 3, PAL.st2);
    rect(g, x - 12, lip, 25, 8, PAL.st2);
    rect(g, x - 11, lip, 17, 8, PAL.st1);
    for (const [y, offset] of [[121, 0], [124, 2]]) {
      for (let sx = x - 10 + offset; sx < x + 9; sx += 5) {
        rect(g, sx, y, 3, 1, sx < x + 4 ? PAL.st3 : PAL.sr3);
      }
    }
    farmOval(g, x, lip, 13, 4, PAL.st3);
    farmOval(g, x, lip - 1, 9, 2, PAL.t);
    rect(g, x - 4, lip - 1, 6, 1, PAL.m);
    rect(g, x - 1, wy + 13, 2, 3, PAL.B);
    }
    if (all) {
    drawFarmYardProps(g, dry ? 0 : 1);
    /* 石块挡住炉坑外沿，草尖盖住其余物体的底线。 */
    for (const [x, y, w] of [[194, 135, 4], [197, 138, 5], [203, 139, 6], [210, 138, 5], [216, 135, 4]]) {
      rect(g, x, y, w, 3, PAL.st2);
      rect(g, x + 1, y, w - 1, 1, PAL.st3);
    }
    for (const [x, y, size] of [[13, 96, 3], [19, 95, 2], [35, 96, 2], [79, 96, 3], [87, 95, 3],
      [94, 129, 3], [119, 129, 3], [124, 127, 2], [149, 128, 2], [171, 128, 3],
      [282, 106, 3], [291, 106, 2], [297, 104, 3], [237, 105, 2], [256, 104, 2], [306, 104, 2]]) {
      farmTuft(g, x, y, size, y < 110 ? PAL.farmGrassLight : PAL.farmGrass);
    }
    }
  },
  sources: [
    { id: 'rain', name: '雨声', x: 160, y: 90, base: 0.55, ambient: true, bed: ['rain'], accents: [], color: '#73a0c0', fade: 0.9, tip: ['点击让雨停下', '点击开始下雨'] },
    { id: 'fire', name: '篝火', x: 206, y: 134, r: 54, base: 0.8, bed: ['campfire'], accents: [], color: '#ef7d57', hit: { x: 197, y: 116, w: 18, h: 22 }, fire: { big: false }, fade: 0.5, tip: ['熄灭', '点燃'] },
    { id: 'hen', name: '鸡舍', x: 272, y: 122, r: 46, base: 0.5, bed: ['chicken-coop'], accents: [], color: '#ffcd75', hit: { x: 258, y: 110, w: 28, h: 22 }, npc: { kind: 'chickens', n: 3, area: { x: 240, y: 112, w: 68, h: 30 } }, tip: ['点击让它们入睡', '点击叫醒它们'] },
    { id: 'dog', name: '狗屋', x: 110, y: 132, r: 50, base: 0.45, bed: ['doghouse'], accents: [], color: '#c98b5e', hit: { x: 101, y: 120, w: 18, h: 16 }, npc: { kind: 'dog', x: 110, y: 134, flip: true }, tip: ['点击让它入睡', '点击叫醒它'] },
    { id: 'cat', name: '窗台的猫', x: 30, y: 74, r: 60, base: 0.6, bed: [], accents: [{ type: 'meow', every: 4.5 }], color: '#e597a8', hit: { x: 22, y: 62, w: 16, h: 16 }, npc: { kind: 'cat', x: 30, y: 75, flip: true }, tip: ['点击让它入睡', '点击叫醒它'] },
    { id: 'well', name: '水井', x: 161, y: 114, r: 40, base: 0.6, bed: [], accents: [{ type: 'drip', every: 1.6 }], color: '#41a6f6', hit: { x: 148, y: 100, w: 26, h: 28 }, splash: [161, 116], fade: 0.2, tip: ['点击止住滴水', '点击让它滴水'] },
    { id: 'chime', name: '风铃', x: 262, y: 92, r: 46, base: 0.6, bed: [], accents: [{ type: 'chime', every: 5 }], color: '#a7f070', hit: { x: 253, y: 74, w: 18, h: 22 }, chime: true, fade: 0.8, tip: ['静音', '恢复铃声'] },
    { id: 'bird', name: '小鸟', ...farmBirdPerch, defaultOn: false, r: 65, base: .55, bed: [],
      accents: [{ type: 'bird', every: 4 }], color: '#b3c98e', hit: { x: 286, y: 84, w: 14, h: 12 },
      tip: ['点击让小鸟飞走', '开启鸟鸣，小鸟会飞来'] },
  ],
  pets: scenePetSpawns([150, 140], [176, 150], [105, 153], [232, 157],
    [74, 143], [278, 159], [191, 166], [126, 165], [257, 144]),
};

/* ---------- 场景二：小镇街角 ---------- */
const townCafeAwning = { x: 16, y: 66, w: 84 };
const townBakeryAwning = { x: 208, y: 69, w: 90 };
const townBakeDoor = { x: 240, y: townBakeryAwning.y + 6, w: 14, h: 21 };
const townTrack = { top: 72, bottom: 82 };
const townGutter = [162, 168];
const townGutterY = (townGutter[0] + townGutter[1]) / 2;
const townLampXs = [128, 196];
const townLampHeadY = 56;
const townCafeWindow = { x: 71, y: 47, w: 22, h: 16, item: 'cafe', display: 'cafe', guests: 'cafeGuests' };
const townBakeryWindow = { x: 264, y: 51, w: 28, h: 14, item: 'bell', display: 'bread', guests: 'bakeryGuests' };

function drawTownSkyline(g) {
  const groups = [
    { base: 70, face: PAL.townFar, side: PAL.townMid, roof: PAL.townDistantRoofFar, buildings: [
      [-9, 39, 30], [22, 45, 23], [83, 39, 33], [118, 46, 15], [136, 32, 18], [157, 40, 31],
      [190, 47, 25], [223, 37, 31], [275, 44, 26], [304, 35, 25],
    ] },
    { base: 72, face: PAL.townMid, side: PAL.townNear, roof: PAL.townDistantRoofMid, buildings: [
      [-14, 50, 23], [10, 56, 22], [90, 51, 24], [116, 43, 18], [137, 51, 26], [165, 53, 30],
      [197, 44, 17], [218, 55, 20], [286, 50, 25], [313, 49, 18],
    ] },
    { base: 72, face: PAL.townNear, side: PAL.townShade, roof: PAL.townDistantRoofNear, buildings: [
      [-9, 60, 24], [98, 61, 22], [124, 54, 19], [148, 62, 29], [181, 57, 22], [210, 59, 18], [295, 60, 18],
    ] },
  ];
  const windows = seeded(54);
  groups.forEach(({ base, face, side, roof, buildings }, depth) => {
    for (const [x, y, w] of buildings) {
      const inset = Math.round(w / 5), h = base - y;
      rect(g, x + inset, y - 3, w - inset * 2, 4, face);
      rect(g, x + inset, y - 3, w - inset * 2, 1, roof);
      rect(g, x, y, w, h, face);
      rect(g, x, y, w, 1, roof);
      rect(g, x + w - inset, y + 1, inset, h - 1, side);
      if (depth === 0) continue;
      for (let wy = y + 4; wy < base - 3; wy += depth + 3) {
        for (let wx = x + 3; wx < x + w - inset; wx += 4) {
          const lit = windows() < (depth === 1 ? .18 : .35);
          rect(g, wx, wy, depth, 1, lit ? PAL.A : side);
        }
      }
    }
  });
}

function townShopWindow(g, x, y, w, h) {
  rect(g, x - 2, y - 2, w + 4, h + 4, PAL.wd3);
  rect(g, x - 1, y - 1, w + 2, h + 2, PAL.wd1);
  rect(g, x, y, w, h, PAL.k);
  rect(g, x - 3, y + h + 1, w + 6, 1, PAL.frm);
  rect(g, x - 2, y + h + 2, w + 4, 1, PAL.wd2);
}

function townWindowHit({ x, y, w, h }, px, py) {
  if (py < y - 2 || py > y + h + 2) return false;
  const rim = py === y + h + 1 ? 3 : 2;
  return px >= x - rim && px < x + w + rim;
}

function townVerge(g) {
  rect(g, 0, 84, W, 10, PAL.a);
  for (let x = 0; x < W; x += 4) rect(g, x, 84, 1, 8, PAL.k);
  rect(g, 0, 83, W, 1, PAL.k);
  for (let x = 5; x < W; x += 17) {
    rect(g, x, 82, 2, 10, PAL.n);
    rect(g, x - 1, 82, 4, 1, PAL.m);
  }
  const plants = seeded(83);
  for (let x = -4; x < W + 7; x += 10) {
    const y = 90 + Math.floor(plants() * 3), center = x + Math.floor(plants() * 4);
    farmOval(g, center, y, 7, 4, PAL.a);
    farmOval(g, center - 1, y, 6, 3, PAL.G);
    farmOval(g, center - 2, y - 2, 4, 2, PAL.seasonTownGreen);
    rect(g, center - 4, y - 2, 3, 1, PAL.seasonTownGreenLight);
    if (plants() < .55) {
      px(g, center + 2, y - 1, x % 3 ? PAL.sp1 : PAL.frm);
      px(g, center + 3, y, PAL.h);
    }
  }
  rect(g, 0, 94, W, 1, PAL.st3);
  rect(g, 0, 95, W, 1, PAL.st2);
  for (let x = 9; x < W; x += 13) px(g, x, 94, PAL.st2);
}

const TOWN = {
  id: 'town', name: '小镇街角', seed: 23, pageBg: '#5b6d85',
  rain: true, wind: false, wetBg: true,
  /* 昼夜和小院同一套：底图按白天画，夜里靠颜色表整体压暗。
     A（远处楼群的窗）、D（路灯灯泡）这两种颜色在 nightC 里单独指定了夜里的颜色，天一黑自己就亮成暖黄色 */
  daynight: true, groundY: 96,
  skyGradient: FARM.skyGradient,
  paintClouds: FARM.paintClouds,
  environment: { create: createStreetEffects, update: updateStreetEffects, ground: drawStreetWater, front: drawStreetRunoff },
  moonShadow: townMoonShadow,
  petOcclusion: {},
  npcOcclusion: ['cat', 'shelterBirds'],
  seats: townSeats,
  hoverCasters: { bell: 'bakery', bakeryGuests: 'bakery', cricket: 'planter' },
  hitShapes: {
    cafe(x, y) {
      return !townWindowHit(townCafeWindow, x, y) && TOWN.casters.find(caster => caster.id === 'cafe').own[y * W + x];
    },
    cafeGuests(x, y) { return townWindowHit(townCafeWindow, x, y); },
    bell(x, y) {
      return !townWindowHit(townBakeryWindow, x, y) && TOWN.casters.find(caster => caster.id === 'bakery').own[y * W + x];
    },
    bakeryGuests(x, y) { return townWindowHit(townBakeryWindow, x, y); },
    gutter(x, y) { return y >= townGutter[0] - 1 && y <= townGutter[1] + 1; },
    train(x, y, it) { return townTrainHit(TOWN, x, y, it.trainT); },
  },
  hoverShapes: {
    cafeGuests(g) {
      const { x, y, w, h } = townCafeWindow;
      townShopWindow(g, x, y, w, h);
    },
    train(g, it, fx, t) {
      g.drawImage(getTownRailMasks(TOWN).track, 0, 0);
      if (it.trainT > 0) drawTownTrain(g, TOWN, it.trainT);
      drawTownSignal(g, TOWN.signal, it, t);
    },
  },
  hoverOcclusion: { train: () => [{ image: getTownRailMasks(TOWN).foreground }] },
  stream: townGutter,
  nightC: { A: '#e4b773', D: '#fff2b0', townFar: '#2b3b62', townMid: '#253454', townNear: '#202b47', townShade: '#181f38',
    townDistantRoofFar: '#34476a', townDistantRoofMid: '#2b3b62', townDistantRoofNear: '#253454' },
  /* 投影与宠物遮挡共用同一套场景剪影，y 是物品的落地点。 */
  casters: [
    { id: 'cafe', y: 96 }, { id: 'bakery', y: 96 },
    { id: 'lamp1', y: 110 }, { id: 'lamp2', y: 110 },
    { id: 'table', y: 112 }, { id: 'bench', y: 124 }, { id: 'planter', y: 112 },
    { id: 'chairLeft', y: 112 }, { id: 'chairRight', y: 112 }, { id: 'benchShelter', y: townBenchShelter.base },
    { id: 'menu', y: townMenu.y }, { id: 'bike', y: townBike.y },
    { id: 'postbox', y: townPostbox.y }, { id: 'railFixtures', y: townRailFixtureBase },
  ],
  /* 两栋楼的墙面：[x, y, 宽, 高]，背光一侧会压暗 */
  walls: [[17, 31, 83, 65], [206, 39, 95, 57]],
  subs: { rain: ['雨天', '放晴'] },
  walk: { x0: 6, y0: 100, x1: W - 6, y1: H - 6 },
  walkBehind: true,
  obstacles: [
    { x: 17, y: 26, w: 83, h: 70 }, { x: 206, y: 34, w: 95, h: 62 },
    { x: 126, y: 103, w: 4, h: 7 }, { x: 194, y: 103, w: 4, h: 7 },
    { x: 48, y: 106, w: 30, h: 6 }, { x: 140, y: 115, w: 28, h: 9 }, { x: 286, y: 104, w: 26, h: 8 },
    { x: townBenchShelter.x + 2, y: townBenchShelter.base - 3, w: 4, h: 3 },
    { x: townBenchShelter.x + townBenchShelter.w - 5, y: townBenchShelter.base - 3, w: 4, h: 3 },
    { x: townMenu.x - 5, y: townMenu.y - 4, w: 13, h: 4 },
    { x: townBike.x - 12, y: townBike.y - 5, w: 26, h: 5 },
    { x: townPostbox.x - 5, y: townPostbox.y - 4, w: 11, h: 4 },
  ],
  /* 路灯、店里的灯光只在夜里亮（dark） */
  lights: [
    ...townLampXs.flatMap((x, i) => [
      { x: x + 1, y: 60, r: 44, rx: 42, ry: 36, a: .86, halo: true, haloK: .92, haloA: .19, soft: true, dark: true },
      { x: x + 1, y: 113, r: 57, rx: 57, ry: 39, a: .91, halo: true, haloA: .25, dark: true, groundCaster: 'lamp' + (i + 1) },
    ]),
    { x: 34, y: 57, r: 27, halo: true, item: 'cafe', dark: true }, { x: 85, y: 55, r: 29, halo: true, item: 'cafe', dark: true },
    { x: 82, y: 55, r: 17, halo: true, item: 'cafeGuests', dark: true },
    { x: 277, y: 58, r: 19, halo: true, item: 'bakeryGuests', dark: true },
    { x: 250, y: 84, r: 26, halo: true, item: 'bell', dark: true },
    { x: 247, y: 99, r: 23, rx: 23, ry: 8, halo: true, haloA: .12, dark: true, item: 'bell' },
  ],
  train: { y: 64, duration: 13 },
  /* 窗与门灯不画进底图，由 drawTownGlass 按店铺开关和昼夜实时画 */
  glass: [
    { x: 24, y: 48, w: 21, h: 15, item: 'cafe', display: 'music' },
    townCafeWindow,
    { x: 214, y: 51, w: 21, h: 14, item: 'bell', display: 'bread' },
    townBakeryWindow,
  ],
  door: townBakeDoor,
  signal: [104, 70],
  /* only 的含义和小院一样：不传 = 全画；'mask' = 不画天空；某个投影物的 id = 只画这一件 */
  paint(g, R, dry, only) {
    const all = !only, mask = only === 'mask';
    const on = id => all || mask || only === id;
    if (all || mask) {
      drawTownSkyline(g);
      /* 铁路路基 */
      rect(g, 0, townTrack.top, W, townTrack.bottom - townTrack.top, PAL.st2);
      for (let i = 0; i < W; i += 5) rect(g, i, townTrack.top, 2, 7, PAL.dk2);
      rect(g, 0, 73, W, 1, PAL.L);
      rect(g, 0, 77, W, 1, PAL.m);
      rect(g, 0, 80, W, 2, PAL.sr3);
      townVerge(g);
      /* 人行道与马路 */
      rect(g, 0, 96, W, 16, PAL.seasonTownPaver);
      for (let i = 0; i < W; i += 12) rect(g, i, 96, 1, 16, PAL.seasonTownJoint);
      rect(g, 0, 96, W, 1, PAL.w);
      rect(g, 0, 110, W, 2, PAL.seasonTownCurb);
      rect(g, 0, 112, W, H - 112, dry ? PAL.townRoad : PAL.townRoadWet);
      rect(g, 0, 112, W, 3, dry ? PAL.townRoadEdge : PAL.townRoadEdgeWet);
      for (let i = 0; i < 50; i++) rect(g, (R() * W) | 0, 117 + ((R() * 58) | 0), i % 7 ? 1 : 3, 1, PAL.townRoadDust);
      drawTownRoadDetails(g, dry);
      const [top, bottom] = townGutter;
      rect(g, 0, top - 1, W, 1, PAL.townDrainCap);
      rect(g, 0, top, W, bottom - top, dry ? PAL.n : PAL.se2);
      rect(g, 0, bottom, W, 2, PAL.townDrainCap);
      for (let x = 7; x < W; x += 19) {
        px(g, x, top - 1, PAL.townRoadDust);
        rect(g, x + 4, bottom, 1, 2, PAL.townRoadWet);
      }
      for (const x of [21, 287]) {
        rect(g, x, bottom - 2, 12, 4, PAL.dk2);
        rect(g, x, bottom - 2, 12, 1, PAL.k);
        for (let dx = 2; dx < 11; dx += 2) rect(g, x + dx, bottom - 1, 1, 2, PAL.st2);
      }
      if (all) {
        mapContact(g, 59, 96, 45, 3, PAL.m, PAL.k);
        mapContact(g, 253, 96, 51, 3, PAL.m, PAL.k);
        for (const [x, y, w] of [[63, 112, 15], [154, 124, 17], [300, 112, 16], [128, 109, 5], [196, 109, 5]]) {
          mapContact(g, x, y, w, 2, PAL.m, PAL.k);
        }
        for (const x of [townBenchShelter.x + 3, townBenchShelter.x + townBenchShelter.w - 4]) {
          farmOval(g, x, townBenchShelter.base, 4, 1, PAL.townShade);
        }
        farmOval(g, townMenu.x + 1, townMenu.y, 8, 1, PAL.m);
        for (const dx of [-7, 1, 9]) farmOval(g, townBike.x + dx, townBike.y, 4, 1, PAL.m);
        mapContact(g, townPostbox.x, townPostbox.y, 7, 2, dry ? PAL.townShade : PAL.n, PAL.dk2);
      }
    }
    if (on('railFixtures')) drawTownRailFixtures(g);
    if (on('cafe')) {
      building(g, 17, 31, 83, 65, PAL.frm, PAL.sr2, PAL.townSnowCafeRoof);
      rect(g, 16, 27, 85, 1, PAL.townSnowCafeAwning);
      rect(g, 18, 31, 81, 2, PAL.sr3);
      rect(g, 19, 35, 79, 1, PAL.rg7);
      rect(g, 34, 37, 49, 9, PAL.a);
      rect(g, 35, 38, 47, 7, PAL.fb2);
      rect(g, 35, 38, 47, 1, PAL.fb1);
      rect(g, 40, 40, 5, 3, PAL.frm);
      rect(g, 45, 40, 2, 2, PAL.rg7);
      rect(g, 39, 43, 8, 1, PAL.br1);
      for (const [dx, rows] of [[0, [7, 4, 4, 4, 7]], [5, [2, 5, 7, 5, 5]], [10, [7, 4, 6, 4, 4]], [15, [7, 4, 6, 4, 7]]]) {
        rows.forEach((bits, y) => {
          for (let x = 0; x < 3; x++) if (bits & (4 >> x)) px(g, 53 + dx + x, 39 + y, PAL.frm);
        });
      }
      townShopWindow(g, 24, 48, 21, 15);
      townShopWindow(g, townCafeWindow.x, townCafeWindow.y, townCafeWindow.w, townCafeWindow.h);
      rect(g, 49, 75, 21, 21, PAL.a);
      rect(g, 51, 76, 17, 18, PAL.fb2);
      rect(g, 53, 77, 13, 8, PAL.k);
      rect(g, 54, 78, 10, 1, PAL.m);
      rect(g, 59, 77, 1, 8, PAL.fb2);
      rect(g, 54, 88, 11, 4, PAL.fb1);
      px(g, 65, 86, PAL.br1);
      rect(g, 47, 95, 25, 1, PAL.sr3);
      for (const [x, w] of [[20, 26], [73, 24]]) {
        rect(g, x, 76, w, 17, PAL.fb2);
        rect(g, x, 76, w, 2, PAL.fb1);
        for (let dx = 3; dx < w - 4; dx += 7) {
          rect(g, x + dx, 80, 5, 10, PAL.a);
          rect(g, x + dx, 80, 4, 9, PAL.fb1);
          rect(g, x + dx + 1, 81, 3, 7, PAL.fb2);
        }
        rect(g, x, 93, w, 2, PAL.a);
      }
      const a = townCafeAwning;
      awning(g, a.x, a.y, a.w, PAL.townSnowCafeAwning, PAL.townSnowAwningStripe);
      rect(g, a.x, a.y, a.w, 1, PAL.townSnowAwningStripe);
      rect(g, a.x + 2, a.y + 6, a.w - 4, 1, PAL.a);
      drawTownClockFace(g);
    }
    if (on('bakery')) {
      building(g, 206, 39, 95, 57, PAL.sn1, PAL.sn2, PAL.townSnowBakeryRoof);
      rect(g, 204, 35, 99, 1, PAL.townSnowRoofEdge);
      rect(g, 208, 39, 91, 2, PAL.ck2);
      rect(g, 238, 44, 22, 15, PAL.ck2);
      rect(g, 239, 45, 20, 13, PAL.wd2);
      farmOval(g, 249, 52, 7, 4, PAL.br1);
      rect(g, 243, 54, 12, 1, PAL.T);
      for (const x of [246, 249, 252]) rect(g, x, 50, 1, 2, PAL.frm);
      townShopWindow(g, 214, 51, 21, 14);
      townShopWindow(g, townBakeryWindow.x, townBakeryWindow.y, townBakeryWindow.w, townBakeryWindow.h);
      for (const [x, w] of [[208, 29], [257, 42]]) {
        rect(g, x, 87, w, 8, PAL.ck2);
        for (let y = 88; y < 94; y += 3) {
          for (let dx = (y % 2) * 5; dx < w; dx += 10) rect(g, x + dx, y, Math.min(9, w - dx), 1, PAL.sn2);
        }
      }
      const { x, y, w, h } = townBakeDoor;
      rect(g, x - 2, y - 3, w + 4, h + 3, PAL.wd3);
      rect(g, x, y, w, h, PAL.wd1);
      rect(g, x - 4, 95, w + 8, 1, PAL.st2);
      const a = townBakeryAwning;
      awning(g, a.x, a.y, a.w, PAL.townSnowBakeryAwning, PAL.townSnowAwningStripe);
      rect(g, a.x, a.y, a.w, 1, PAL.townSnowRoofEdge);
      rect(g, a.x + 2, a.y + 5, a.w - 4, 1, PAL.wd2);
    }
    /* 路灯：灯泡白天是灰白的，夜里亮成暖黄 */
    const lamp = lx => {
      rect(g, lx, 58, 2, 47, PAL.n);
      rect(g, lx, 59, 1, 44, PAL.k);
      rect(g, lx - 1, 55, 4, 4, PAL.n);
      rect(g, lx, townLampHeadY - 1, 2, 3, PAL.D);
      rect(g, lx - 2, 54, 6, 1, PAL.n);
      rect(g, lx - 1, 53, 4, 1, PAL.k);
      rect(g, lx - 1, 101, 4, 8, PAL.n);
      rect(g, lx - 2, 109, 6, 1, PAL.dk2);
    };
    townLampXs.forEach((x, i) => { if (on('lamp' + (i + 1))) lamp(x); });
    if (on('benchShelter')) drawTownBenchShelter(g, dry);
    /* 露天的桌椅 */
    if (on('table')) {
      rect(g, 62, 105, 2, 6, PAL.n);
      rect(g, 59, 111, 8, 1, PAL.n);
      rect(g, 56, 103, 14, 1, PAL.ck1);
      rect(g, 57, 104, 12, 2, PAL.wd2);
    }
    for (const seat of townSeats.slice(0, 2)) if (on(seat.caster)) drawTownCafeChair(g, seat);
    /* 长椅 */
    if (on('bench')) {
      rect(g, 142, 110, 2, 14, PAL.n);
      rect(g, 164, 110, 2, 14, PAL.n);
      for (const y of [110, 113]) {
        rect(g, 140, y, 28, 2, PAL.wd2);
        rect(g, 141, y, 26, 1, PAL.T);
      }
      rect(g, 139, 116, 30, 2, PAL.wd3);
      rect(g, 140, 116, 28, 1, PAL.ck1);
    }
    /* 花坛 */
    if (on('planter')) {
      for (const [x, y, w] of [[291, 101, 5], [299, 99, 7], [306, 102, 5]]) {
        farmOval(g, x, y, w, 4, PAL.a);
        farmOval(g, x - 1, y - 1, w - 1, 3, PAL.G);
        farmOval(g, x - 2, y - 2, w - 3, 2, PAL.u);
      }
      for (const [x, y, color] of [[290, 100, PAL.sp1], [295, 97, PAL.frm], [302, 100, PAL.sp1], [307, 102, PAL.y]]) {
        rect(g, x, y + 1, 1, 3, PAL.h);
        rect(g, x - 1, y, 3, 1, color);
        px(g, x, y - 1, color);
      }
      rect(g, 286, 105, 26, 2, PAL.st3);
      rect(g, 287, 107, 24, 5, PAL.st2);
      rect(g, 288, 107, 22, 3, PAL.st1);
      for (const x of [293, 299, 305]) px(g, x, 109, PAL.st2);
      rect(g, 290, 112, 18, 1, PAL.dk2);
    }
    if (on('menu')) drawTownMenu(g, townMenu, dry);
    if (on('bike')) drawTownBike(g, townBike);
    if (on('postbox')) drawTownPostbox(g, townPostbox);
  },
  sources: [
    { id: 'rain', name: '雨声', x: 160, y: 100, base: 0.55, ambient: true, bed: ['rain'], accents: [], color: '#73a0c0', fade: 0.9, tip: ['点击放晴', '点击开始下雨'] },
    { id: 'cafe', name: '八音盒', x: 34, y: 61, r: 64, base: 0.7, bed: [], accents: [{ type: 'note', every: 0.55 }], color: '#ffcd75', hit: { x: 21, y: 46, w: 74, h: 26 }, spots: [[34, 58]], fade: 0.3, tip: ['点击关闭八音盒', '点击开启八音盒'] },
    { id: 'cafeGuests', name: '咖啡闲谈', x: 82, y: 57, r: 128, base: .52, defaultOn: false, bed: ['shopMurmur'], murmur: 'town-cafe', color: '#e2be89', fade: .65, hit: townCafeWindow, tip: ['点击关闭窗边聊天', '点击开启窗边聊天'] },
    { id: 'cat', name: '巷口的猫', x: 176, y: 112, r: 42, base: 0.6, bed: [], accents: [{ type: 'meow', every: 4.5 }], color: '#e597a8', hit: { x: 168, y: 100, w: 16, h: 14 }, npc: { kind: 'cat', x: 176, y: 112, flip: true }, tip: ['点击让它入睡', '点击叫醒它'] },
    { id: 'bell', name: '面包门铃', x: 246, y: 92, r: 44, base: 0.65, bed: [], accents: [{ type: 'bell', every: 7 }], color: '#ef7d57', hit: { x: 234, y: 72, w: 24, h: 26 }, fade: 0.3, tip: ['点击关闭门铃', '点击开启门铃'] },
    { id: 'bakeryGuests', name: '烘焙人声', x: 277, y: 58, r: 140, base: .51, defaultOn: false, bed: ['shopMurmur'], murmur: 'town-bakery', color: '#f0a284', fade: .65, hit: townBakeryWindow, tip: ['点击关闭店内交谈', '点击开启店内交谈'] },
    { id: 'cricket', name: '花坛虫鸣', x: 299, y: 104, r: 42, base: 0.55, bed: [], accents: [{ type: 'cricket', every: 0.7 }], color: '#a7f070', hit: { x: 284, y: 94, w: 30, h: 20 }, fade: 0.2, tip: ['点击让虫子安静', '点击听虫子唱歌'] },
    { id: 'shelterBirds', name: '雨棚鸟鸣', x: townBenchShelter.x + townBenchShelter.w / 2, y: townBenchShelter.y, r: 92, base: .53,
      bed: [], accents: [{ type: 'bird', every: 4.6 }], color: '#b3c98e', npc: { kind: 'bird', at: townShelterBirds },
      tip: ['点击让小鸟睡觉', '点击叫醒小鸟'] },
    { id: 'crowd', name: '街道人流', x: 160, y: 137, base: .41, ambient: true, defaultOn: false, hit: false,
      bed: ['shopMurmur'], murmur: 'town-cafe', accents: [], color: '#dbaf95', fade: .75 },
    { id: 'gutter', name: '街边水流', x: 160, y: townGutterY, seg: [0, townGutterY, W, townGutterY], r: 36, base: 0.55, bed: ['stream'], accents: [], color: '#41a6f6', hit: { x: 140, y: townGutter[0], w: 40, h: townGutter[1] - townGutter[0] }, fade: 0.7, tip: ['点击让水停住', '点击放水'] },
    { id: 'train', name: '末班电车', x: 153, y: 74, seg: [0, 74, W, 74], r: 62, base: 0.7, bed: ['train'], accents: [{ type: 'train', every: 16 }], color: '#c98b5e', hit: { x: 120, y: 64, w: 60, h: 14 }, tip: ['点击停运电车', '点击恢复电车'] },
  ],
  pets: scenePetSpawns([120, 126], [210, 134], [76, 144], [269, 151],
    [38, 154], [116, 162], [191, 157], [294, 170], [236, 168]),
};

/* ---------- 场景三：森林营地 ---------- */
function campTree(g, trunk, crown, height, winter = 0, snow = 0) {
  const base = 112;
  const top = base - height;
  for (let y = top + 9; y < base; y++) {
    const x = trunk + Math.round((crown - trunk) * Math.max(0, (base - y) / height) ** 2);
    const spread = y > 101 ? Math.floor((y - 101) / 3) : 0;
    rect(g, x - 4 - spread, y, 8 + spread * 2, 1, PAL.wd3);
    rect(g, x - 3 - spread, y, 3 + spread, 1, y % 7 < 3 ? PAL.wd1 : PAL.wd2);
    if (y % 9 < 3) px(g, x - 3, y, PAL.T);
  }
  farmOval(g, trunk, 110, 10, 2, PAL.wd3);
  rect(g, trunk - 7, 109, 5, 1, PAL.G);
  const fork = trunk + Math.round((crown - trunk)*.65);
  const limbs = [
    [[crown-21,top-3,1],[crown-14,top+3,2],[crown-5,top+19,4],[fork,top+34,5]],
    [[crown-16,top+13,1],[crown-9,top+14,2],[crown-4,top+19,2]],
    [[crown-6,top-14,1],[crown-4,top-4,2],[crown+1,top+8,3],[fork,top+27,4]],
    [[fork,top+30,5],[crown+7,top+20,4],[crown+15,top+9,3],[crown+24,top+3,1]],
    [[crown+8,top+18,3],[crown+17,top+15,2],[crown+27,top+15,1]],
    [[crown+2,top+9,2],[crown+6,top-4,2],[crown+14,top-12,1]],
  ];
  for (const [branch,limb] of limbs.entries()) {
    drawCampBranch(g,limb);
    for (let i=1;i<limb.length;i++) {
      if(snow<.27+branch*.045+i*.07)continue;
      const [x,y,w]=limb[i-1],[xx,yy,ww]=limb[i];
      if (Math.abs(y-yy)>Math.abs(x-xx)*1.9) continue;
      townPixelLine(g,x,y-Math.ceil(w/2),xx,yy-Math.ceil(ww/2),i%2?PAL.farmSnowSlope:PAL.farmSnow);
    }
  }
  const cover=1-winter;
  const canopy=(x,y,w,h,color)=>{
    const spread=Math.round(w*cover), rise=Math.round(h*cover);
    if (spread>1&&rise>1) farmOval(g,x,y,spread,rise,color);
  };
  for (const [dx, dy, w, h] of [[-15, 8, 13, 11], [0, 2, 18, 17], [15, 10, 13, 12], [0, 17, 20, 12], [-8, 19, 11, 9]]) {
    canopy(crown + dx, top + dy, w, h, PAL.a);
    canopy(crown + dx - 1, top + dy - 2, w - 1, h - 1, PAL.G);
  }
  for (const [dx, dy, w, h] of [[-14, 3, 9, 6], [-3, -7, 11, 7], [7, 3, 12, 8], [14, 11, 8, 6], [-8, 14, 9, 5], [2, 19, 9, 5]]) {
    canopy(crown + dx, top + dy, w, h, PAL.u);
    canopy(crown + dx - 3, top + dy - 3, w - 4, h - 2, PAL.h);
  }
  if (cover>.7) for (const [dx, dy] of [[-9, -9], [-14, 2], [0, -11], [8, -1], [11, 7], [-5, 12], [4, 7]]) {
    rect(g, crown + dx, top + dy, 2, 1, PAL.I);
  }
}

function drawCampTree(g,id,winter=0,snow=0) {
  if(id==='treeL') {
    campTree(g,18,27,66,winter,snow);
    drawCampOwlBranch(g,winter,snow);
  } else {
    campTree(g,300,292,61,winter,snow);
    drawCampBranch(g,[[277,75,1],[285,76,3],[291,79,3],[298,82,5]]);
    if(snow>.48)townPixelLine(g,279,74,Math.round(lerp(279,297,smooth01((snow-.48)/.52))),Math.round(lerp(74,79,smooth01((snow-.48)/.52))),PAL.farmSnowSlope);
  }
}

const CAMP = {
  id: 'camp', name: '森林营地', seed: 37, pageBg: '#4f7d68',
  animals: [campBat],
  rain: true, wind: true, wetBg: true, leafColor: PAL.I,
  daynight: true, groundY: 100,
  skyGradient: FARM.skyGradient,
  paintClouds: FARM.paintClouds,
  environment: { create: createCampEffects, update: updateCampEffects, ground: drawCampGround,
    front: drawCampRainAndReeds, glow: drawCampFireflies },
  moonShadow: campMoonShadow,
  petOcclusion: { tentL: g => maskCampTent(g, campTents[0]), tentR: g => maskCampTent(g, campTents[1]) },
  npcOcclusion: ['dog', 'cat', 'owl'],
  hoverCasters: { cricket: 'bushR' },
  hitShapes: {
    stream(x, y) { return y >= campBankY(x); },
    cricket(x, y) { return CAMP.casters.find(c => c.id === 'bushR').own[y * W + x]; },
  },
  hoverShapes: { stream: drawCampStreamShape },
  movingSources: ['cat', 'dog'],
  seats: campSeats,
  stream: false,
  /* 树木、帐篷和立在地面上的物件都参与光影和遮挡。 */
  casters: [
    { id: 'treeL', y: 112 }, { id: 'treeR', y: 112 }, ...campTents.map(({ id, y }) => ({ id, y })),
    { id: 'logL', y: 150 }, { id: 'logR', y: 150 }, { id: 'bushL', y: 117 }, { id: 'bushR', y: 129 },
    ...campLanterns.map(({ id, y }) => ({ id, y })), { id: campKettle.id, y: campKettle.y },
    ...[campTrailSign, campSupplies].map(({ id, y }) => ({ id, y })),
  ],
  /* 帐篷：[中心 x, 底边 y, 宽, 高]，背光的那一半会压暗 */
  tents: campTents.map(({ x, y, w, h }) => [x, y, w, h]),
  subs: { fire: ['篝火正旺', '只剩余烬'], rain: ['雨天', '放晴'] },
  walk: { x0: 6, y0: 104, x1: W - 6, y1: 153 },
  walkBehind: true,
  obstacles: [
    ...campTents.map(({ x, y, w }) => ({ x: x - w / 2, y: y - 8, w, h: 8 })),
    { x: 11, y: 108, w: 15, h: 4 }, { x: 293, y: 108, w: 15, h: 4 }, { x: 150, y: 132, w: 20, h: 6 },
    ...campLogs.map(({ x, y }) => ({ x: x - 10, y: y - 4, w: 22, h: 5 })),
    ...campBushes.map(({ x, y }) => ({ x: x - 9, y: y - 4, w: 18, h: 4 })),
    ...campLanterns.map(({ x, y }) => ({ x: x - 3, y: y - 2, w: 6, h: 2 })),
    { x: campKettle.x - 7, y: campKettle.y - 3, w: 14, h: 3 },
    { x: campTrailSign.x - 1, y: campTrailSign.y - 2, w: 3, h: 2 },
    { x: campSupplies.x - 8, y: campSupplies.y - 4, w: 17, h: 4 },
  ],
  /* 篝火是营地夜里的主光源：熄灭后这片营地会暗下来 */
  lights: [
    ...fireGroundLights(160, 136, 62, 'fire', 29),
    ...campLanterns.flatMap(({ x, y }) => [
      { x, y: y - 5, r: 13, a: .68, halo: true, haloK: .9, haloA: .17, dark: true, soft: true },
      { x, y: y + 2, r: 17, rx: 17, ry: 7, a: .58, halo: true, haloK: .95, haloA: .14, dark: true, soft: true },
    ]),
  ],
  paint(g, R, dry, only) {
    const all = !only, mask = only === 'mask';
    const on = id => all || mask || only === id;
    if (all || mask) { drawCampLandscape(g, R, dry); drawCampForage(g); }
    if (on(campTrailSign.id)) drawCampTrailSign(g, campTrailSign);
    if (on(campSupplies.id)) drawCampSupplies(g, campSupplies);
    if (only==='treeL' || only==='treeR') drawCampTree(g,only);
    /* 帐篷 */
    for (const t of campTents) if (on(t.id)) drawCampTent(g, t, dry);
    /* 篝火与木凳 */
    if (all) stones(g, 160, 136);
    for (const log of campLogs) if (on(log.id)) drawCampLog(g, log);
    for (const lantern of campLanterns) if (on(lantern.id)) drawCampLantern(g, lantern);
    if (on(campKettle.id)) drawCampKettleTable(g, campKettle);
    for (const bush of campBushes) if (on(bush.id)) drawCampBush(g, bush);
  },
  overlay(g,layer) {
    if(layer!=='back') return false;
    for(const {c} of campSeasonTreeLayers)g.drawImage(c,0,0);
    return true;
  },
  sources: [
    { id: 'rain', name: '林间雨声', x: 160, y: 96, ambient: true, base: .53, defaultOn: false, bed: ['rain'], accents: [], color: '#73a0c0', fade: .9, tip: ['点击让雨停下', '点击开始下雨'] },
    { id: 'fire', name: '篝火', x: 160, y: 134, r: 62, base: 0.85, bed: ['campfire'], accents: [], color: '#ef7d57', hit: { x: 150, y: 112, w: 20, h: 26 }, fire: { big: true }, fade: 0.5, tip: ['点击熄灭篝火', '点击点燃篝火'] },
    { id: 'stream', name: '小溪', x: 160, y: 170, seg: [0, 170, 320, 170], r: 44, base: 0.6, bed: ['stream'], accents: [], color: '#41a6f6', fade: 0.7, ripple: false, tip: ['点击让溪水停住', '点击让溪水流起来'] },
    { id: 'owl', name: '猫头鹰', x: campOwl.x, y: campOwl.y + 5, r: 60, base: 0.6, bed: [], accents: [{ type: 'owl', every: 6 }], color: '#c98b5e', hit: { x: campOwl.x - 5, y: campOwl.y, w: 10, h: 11 }, npc: { kind: 'owl', ...campOwl, hang: true, perch: true }, tip: ['点击让它入睡', '点击叫醒它'] },
    { id: 'cricket', name: '草丛虫鸣', x: 303, y: 124, r: 46, base: 0.55, bed: [], accents: [{ type: 'cricket', every: 0.6 }], color: '#a7f070', hit: { x: 290, y: 108, w: 26, h: 20 }, fade: 0.2, tip: ['点击让虫子安静', '点击听虫子唱歌'] },
    { id: 'dog', name: '营地的狗', x: 100, y: 136, r: 50, base: 0.7, bed: [], accents: [{ type: 'bark', every: 3.5 }], color: '#c98b5e', hit: { x: 91, y: 122, w: 18, h: 16 }, npc: { kind: 'dog', x: 100, y: 136, flip: false }, tip: ['点击让它入睡', '点击叫醒它'] },
    { id: 'cat', name: '烤火的猫', x: 212, y: 130, r: 42, base: 0.6, bed: [], accents: [{ type: 'meow', every: 4.5 }], color: '#e597a8', hit: { x: 204, y: 117, w: 16, h: 15 }, npc: { kind: 'cat', x: 212, y: 130, flip: true }, tip: ['点击让它入睡', '点击叫醒它'] },
    { id: 'wind', name: '林间风声', x: 160, y: 120, base: 0.45, ambient: true, bed: ['wind'], accents: [], color: '#94b0c2', fade: 0.9, tip: ['点击让风停下', '点击起风'] },
  ],
  pets: scenePetSpawns([144, 146], [211, 147], [106, 145], [251, 151],
    [66, 149], [177, 150], [278, 145], [120, 117], [92, 151]),
};

const SCENES = [FARM, TOWN, CAMP];
