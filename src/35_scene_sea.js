'use strict';
/* ---------- 第二批场景共用的绘图积木 ---------- */
function flat(g, cx, cy, rx, ry, c) {
  cx = Math.round(cx); cy = Math.round(cy);
  g.fillStyle = c;
  for (let y = -ry; y <= ry; y++) {
    const hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y / ry) ** 2)));
    g.fillRect(cx - hw, cy + y, hw * 2 + 1, 1);
  }
}
function rock(g, cx, cy, r) {
  pixCircle(g, cx, cy + 1, r, PAL.n);
  pixCircle(g, cx, cy, r, PAL.k);
  pixCircle(g, cx - 1, cy - 2, Math.max(1, r - 3), PAL.m);
  px(g, cx - 2, cy - 3, PAL.L); px(g, cx - 1, cy - 3, PAL.L);
}
function branch(g, x0, y0, x1, y1, c, hi) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) + 1;
  for (let i = 0; i <= n; i++) {
    const x = Math.round(lerp(x0, x1, i / n)), y = Math.round(lerp(y0, y1, i / n));
    rect(g, x, y, 2, 2, c); if (hi) px(g, x, y, hi);
  }
}
/* 斜着的一条粗线：鹿威子的竹筒、钟摆的摆杆这类会转动的东西用它画，始终是整数像素 */
function rod(g, x0, y0, x1, y1, c, c2) {
  const n = Math.max(1, Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) + 1), v = Math.abs(x1 - x0) > Math.abs(y1 - y0);
  for (let i = 0; i <= n; i++) {
    const x = Math.round(lerp(x0, x1, i / n)), y = Math.round(lerp(y0, y1, i / n));
    if (v) { rect(g, x, y, 1, 3, c); px(g, x, y + 2, c2); } else { rect(g, x - 1, y, 3, 1, c); px(g, x + 1, y, c2); }
  }
}

/* ---------- 场景四：海边灯塔 ---------- */
const seaHorizon = 74;
const seaTower = { x: 266, y: 118, lensY: 49 };
const seaPalms = [{ x: 38, y: 126, h: 46 }, { x: 66, y: 120, h: 34 }];
const seaDriftwood = { id: 'driftwood', x: 98, y: 153, half: 15 };
const seaParasol = { id: 'parasol', x: 51, y: 169 };
const seaBeachMat = { x: 63, y: 169 };
const seaSandcastle = { id: 'sandcastle', x: 77, y: 145 };
const seaBeachBallHome = { x: 20, y: 163 };
const seaSurfboard = { id: 'surfboard', x: 260, y: 155 };
const seaSeats = [-7, 7].map(offset => ({
  caster: seaDriftwood.id, x: seaDriftwood.x + offset, y: seaDriftwood.y - 4, facing: -Math.sign(offset),
  approach: { x: seaDriftwood.x + offset, y: seaDriftwood.y + 4 },
  hit: [seaDriftwood.x - seaDriftwood.half - 1, seaDriftwood.y - 8,
    seaDriftwood.x + seaDriftwood.half, seaDriftwood.y + 1],
}));
const seaMatSeats = [-7, 7].map(offset => ({
  x: seaBeachMat.x + offset, y: seaBeachMat.y + 1, facing: -Math.sign(offset),
  approach: { x: seaBeachMat.x + offset, y: seaBeachMat.y + 5 },
  hit: [seaBeachMat.x - 17, seaBeachMat.y - 8, seaBeachMat.x + 18, seaBeachMat.y + 5],
}));
const seaSkiff = { id: 'beachedSkiff', x: 289, y: 157 };
const seaGrill = { id: 'grill', x: 218, y: 154 };
const seaGrillSkewers = [[-7, PAL.ct2, PAL.q], [-1, PAL.wd2, PAL.ct1], [5, PAL.ct1, PAL.bb2]];
const seaFishingRoute = { x: 174, span: 62, y: 87.5, depth: 1.4, period: 64, start: Math.PI + .51 };
const seaFishingStart = seaFishingPose(0, 0, 1);
const seaShingle = { x: 230, y: 117 };
const seaBuoy = { x: 143, y: 84 };
const seaReefs = {
  rockL: [[12, 133, 8, 11, 1], [23, 135, 5, 7, -1]],
  rockR: [[249, 130, 10, 15, -1], [283, 133, 9, 14, 1], [267, 136, 11, 16, 1], [236, 136, 6, 9, -1]],
};
const seaTidepool = { x: 31, y: 142 };

function seaFacet(g, points, color) {
  const top = Math.floor(Math.min(...points.map(p => p[1])));
  const bottom = Math.ceil(Math.max(...points.map(p => p[1])));
  for (let y = top; y < bottom; y++) {
    const edges = [];
    for (let i = 0; i < points.length; i++) {
      const [x0, y0] = points[i], [x1, y1] = points[(i + 1) % points.length];
      const row = y + .5;
      if (row >= Math.min(y0, y1) && row < Math.max(y0, y1)) edges.push(lerp(x0, x1, (row - y0) / (y1 - y0)));
    }
    edges.sort((a, b) => a - b);
    for (let i = 0; i + 1 < edges.length; i += 2) {
      const left = Math.floor(edges[i]), right = Math.ceil(edges[i + 1]);
      rect(g, left, y, right - left, 1, color);
    }
  }
}

function drawSeaFarReef(g) {
  seaFacet(g, [[-2, 68], [4, 67], [9, 68], [16, 69], [21, 71], [27, 72], [34, 74],
    [38, 75], [23, 76], [-2, 76]], PAL.townMid);
  seaFacet(g, [[-2, 68], [4, 67], [9, 68], [14, 69], [9, 70], [3, 69], [-2, 70]], PAL.townFar);
  seaFacet(g, [[-2, 73], [12, 73], [22, 74], [35, 75], [22, 76], [-2, 76]], PAL.A);
}

function drawSeaBeachMat(g) {
  const { x, y } = seaBeachMat;
  seaFacet(g, [[x - 14, y - 7], [x + 13, y - 7], [x + 17, y + 4], [x - 18, y + 4]], PAL.sn3);
  seaFacet(g, [[x - 14, y - 8], [x + 13, y - 8], [x + 17, y + 3], [x - 18, y + 3]], PAL.fb1);
  for (let i = 0; i < 3; i++) {
    const dy = -6 + i * 3;
    rect(g, x - 13 - i, y + dy, 27 + i * 2, 1, i === 1 ? PAL.coastWash : PAL.rg7);
  }
  for (let dx = -15; dx <= 15; dx += 3) px(g, x + dx, y + 3, PAL.frm);
  rect(g, x + 12, y - 7, 3, 1, PAL.sn2);
  px(g, x + 13, y - 8, PAL.frm);
  rect(g, x - 15, y + 1, 3, 1, PAL.rg7);
  px(g, x - 14, y, PAL.frm);
}

const seaParasolFrames = new Map();

function paintSeaParasol(g, sway, winter = 0) {
  if (!seaParasolFrames.has(sway)) {
    const frame = makeCanvas(W, H), { g: layer } = frame, { x, y } = seaParasol;
    const apex = [x + Math.round(sway * .5), y - 25];
    rect(layer, x - 1, y - 22, 2, 22, PAL.wd3);
    rect(layer, x, y - 20, 1, 19, PAL.ck2);
    rect(layer, x - 2, y - 1, 4, 1, PAL.wd2);
    const rim = [[-21, -15], [-13, -13], [-4, -12], [5, -12], [14, -13], [20, -16]]
      .map(([dx, dy], i) => [x + dx + sway, y + dy + (i % 2 ? Math.sign(sway) : 0)]);
    const roof = [[-17, -19], [-10, -23], [10, -22], [16, -20]]
      .map(([dx, dy]) => [x + dx + Math.round(sway * .5), y + dy]);
    for (let i = 0; i < rim.length - 1; i++) {
      const left = rim[i], right = rim[i + 1];
      const panel = i === 0 ? [apex, roof[1], roof[0], left, right] :
        i === 4 ? [apex, left, right, roof[3], roof[2]] : [apex, left, right];
      seaFacet(layer, panel, i % 2 ? PAL.frm : PAL.ct1);
      seaFacet(layer, [left, right, [right[0], right[1] + 2], [left[0], left[1] + 2]],
        i % 2 ? PAL.sn2 : PAL.ct2);
      px(layer, left[0], left[1] + 2, PAL.wd2);
    }
    px(layer, apex[0], apex[1] - 1, PAL.wd2);
    px(layer, apex[0] + 1, apex[1], PAL.rg7);
    seaParasolFrames.set(sway, frame.c);
  }
  g.drawImage(seaParasolFrames.get(sway), 0, 0);
  if(winter>.24) {
    const x=seaParasol.x+Math.round(sway*.5),y=seaParasol.y-25;
    const w=Math.round(11*winter);
    seaFacet(g,[[x,y],[x+w,y+3],[x+w-2,y+5],[x+1,y+3],[x-w,y+5],[x-w-2,y+3]],PAL.farmSnow);
    rect(g,x-3,y+3,6,1,PAL.farmSnowSlope);
  }
}

function drawSeaSandcastle(g) {
  const { x, y } = seaSandcastle;
  rect(g, x - 7, y - 5, 15, 5, PAL.ck2);
  rect(g, x - 6, y - 7, 13, 6, PAL.ck1);
  rect(g, x - 6, y - 9, 5, 8, PAL.z);
  rect(g, x + 3, y - 7, 5, 6, PAL.z);
  for (const dx of [-6, -3, 3, 6]) {
    rect(g, x + dx, y + (dx < 0 ? -11 : -9), 2, 2, PAL.ck1);
  }
  rect(g, x - 5, y - 9, 2, 6, PAL.sn2);
  rect(g, x + 3, y - 7, 2, 5, PAL.sn2);
  rect(g, x - 4, y - 7, 1, 2, PAL.wd2);
  rect(g, x + 5, y - 6, 1, 2, PAL.wd2);
  rect(g, x - 1, y - 4, 3, 4, PAL.wd2);
  px(g, x, y - 5, PAL.wd2);
  rect(g, x - 14, y - 3, 5, 4, PAL.se1);
  rect(g, x - 13, y - 4, 3, 1, PAL.coastWash);
  rect(g, x - 14, y, 6, 1, PAL.se2);
  px(g, x - 13, y - 2, PAL.coastMid);
  for (const [dx, dy] of [[11, -4], [12, -3], [13, -2], [14, -1]]) px(g, x + dx, y + dy, PAL.wd2);
  rect(g, x + 14, y - 1, 3, 2, PAL.ct1);
}

function drawSeaSurfboard(g) {
  const { x, y } = seaSurfboard;
  const board = (points, color) => seaFacet(g, points.map(([dx, dy]) => [x + dx, y + dy]), color);
  board([[-3, -1], [-4, -5], [-1, -13], [3, -21], [7, -25], [10, -25], [11, -22],
    [10, -17], [6, -8], [1, -1]], PAL.se2);
  board([[-2, -2], [-3, -5], [0, -13], [4, -21], [8, -24], [10, -23], [9, -18],
    [5, -8], [1, -2]], PAL.seasonSurfboardDeck);
  board([[7, -23], [9, -23], [8, -18], [4, -8], [0, -3], [-1, -4], [3, -12]], PAL.seasonSurfboardStripe);
  rect(g, x + 2, y - 13, 4, 1, PAL.seasonSurfboardTrim);
  rect(g, x + 1, y - 12, 5, 1, PAL.seasonSurfboardTrim);
  px(g, x + 7, y - 18, PAL.st3);
  px(g, x - 2, y - 4, PAL.wd1);
}

function drawSeaBeachBall(g, ball, table) {
  const x = Math.round(ball.x), y = Math.round(ball.y);
  const color = key => {
    if (!table) return PAL[key];
    const offset = PAL_KEYS.indexOf(key) * 3;
    return `rgb(${table[offset]},${table[offset + 1]},${table[offset + 2]})`;
  };
  const panels = ['ct1', 'frm', 'coastShallow'].map(color);
  farmOval(g, x + 1, y, 4, 1, color('sn3'));
  pixCircle(g, x, y - 4, 4, color('wd3'));
  for (let dy = -3; dy <= 3; dy++) {
    for (let dx = -3; dx <= 3; dx++) {
      if (dx * dx + dy * dy > 10) continue;
      const angle = Math.atan2(dy, dx) - ball.angle;
      const sector = ((Math.floor(angle / TAU * 3) % 3) + 3) % 3;
      px(g, x + dx, y - 4 + dy, panels[sector]);
    }
  }
  px(g, x - 2, y - 6, color('w'));
  px(g, x, y - 4, color('rg7'));
}

const seaBeachGrasses = [[249, 175, 5], [271, 169, 6], [299, 174, 8], [315, 169, 5]];

function drawSeaBeachDrifts(g) {
  for(const [x,y,w,h] of [[11,128,13,3],[77,128,16,3],[135,128,20,3],[175,135,11,2],
    [248,141,11,3],[20,165,16,3],[106,171,17,4],[172,168,22,4],[232,175,16,3],[287,173,20,4]]) {
    const near=Math.round(w*.72), tip=Math.max(2,Math.round(w*.24));
    seaFacet(g,[[x-w,y],[x-near,y-h],[x+tip,y-h-1],[x+w,y-1],[x+w+2,y+1],[x-near,y+2]],PAL.seaBeachDriftShade);
    seaFacet(g,[[x-w,y],[x-near,y-h],[x+tip,y-h-1],[x+w,y-1],[x+near,y],[x-tip,y+1]],PAL.seaBeachDrift);
  }
}

function drawSeaDunes(g) {
  seaFacet(g, [[238, 180], [248, 174], [257, 171], [269, 165], [278, 165], [287, 169], [297, 175],
    [305, 180]], PAL.seaBeachSlope);
  seaFacet(g, [[241, 180], [252, 174], [260, 172], [269, 165], [278, 165], [289, 170], [294, 176],
    [280, 173], [270, 171], [257, 176], [249, 180]], PAL.seaBeachDry);
  seaFacet(g, [[282, 180], [290, 174], [303, 168], [313, 165], [324, 165], [324, 180]], PAL.seaBeachGrain);
  seaFacet(g, [[286, 180], [296, 174], [307, 168], [314, 165], [324, 165], [324, 175], [312, 172],
    [304, 173], [295, 177], [292, 180]], PAL.seaBeachSlope);
  rect(g, 265, 171, 8, 1, PAL.seaBeachSlope);
  rect(g, 274, 172, 5, 1, PAL.seaBeachGrain);
  rect(g, 299, 177, 8, 1, PAL.seaBeachDry);
  for (const [x, y] of seaBeachGrasses) farmOval(g, x, y, 4, 1, PAL.seaBeachContact);
}

function drawSeaBeachGrass(g, wind, t, season) {
  for (const [i, [x, y, height]] of seaBeachGrasses.entries()) {
    const bend = wind * (2.3 + .62 * Math.sin(t * 2 + i));
    for (const [tip, scale] of [[-5, .6], [-2, .92], [1, 1], [4, .63], [6, .38]]) {
      const h = Math.max(2, Math.round(height * scale * (1+season.summer*.22-season.winter*.41)));
      for (let row = 0; row < h; row++) {
        const p = row / (h - 1);
        const xx = x + Math.round(tip * p ** 1.65 + bend * p * p);
        px(g, xx, y - row, row < 2 ? PAL.gl2 : row % 3 ? PAL.bb2 : PAL.bm1);
      }
    }
  }
}

function drawSeaSkiff(g) {
  const { x, y } = seaSkiff;
  const facet = (points, color) => seaFacet(g, points.map(([dx, dy]) => [x + dx, y + dy]), color);
  rect(g, x - 15, y - 1, 8, 2, PAL.wd3);
  rect(g, x + 9, y - 1, 9, 2, PAL.wd3);
  facet([[-27, -11], [-19, -14], [-10, -15], [6, -15], [17, -13], [24, -10],
    [23, -5], [19, -2], [10, 0], [-11, 0], [-19, -3], [-23, -6]], PAL.se2);
  facet([[-25, -10], [-17, -7], [-9, -6], [8, -5], [23, -9],
    [22, -5], [18, -2], [9, -1], [-11, -1], [-18, -3]], PAL.coastMid);
  facet([[-25, -10], [-18, -13], [-9, -15], [6, -15], [17, -13], [23, -10],
    [16, -7], [6, -6], [-10, -7], [-18, -8]], PAL.seaSkiffRim);
  facet([[-22, -10], [-16, -12], [-8, -13], [6, -13], [17, -12], [21, -10],
    [15, -8], [5, -7], [-9, -8], [-16, -9]], PAL.se2);
  facet([[-18, -10], [-10, -12], [4, -12], [15, -11], [17, -10], [12, -8],
    [4, -8], [-10, -9]], PAL.wd2);
  for (const [dx, dy] of [[-12, -12], [-2, -13], [9, -12]]) {
    facet([[dx, dy], [dx + 3, dy], [dx + 5, dy + 4], [dx + 1, dy + 4]], PAL.ck2);
    townPixelLine(g,x+dx,y+dy,x+dx+4,y+dy+3,PAL.seaSkiffSeat);
    rect(g, x + dx + 1, y + dy, 3, 1, PAL.seaSkiffRim);
  }
  facet([[-23, -8], [-17, -6], [-8, -5], [7, -4], [18, -6], [22, -8],
    [21, -6], [17, -4], [7, -2], [-8, -3], [-17, -4]], PAL.coastWash);
  rect(g, x - 14, y - 4, 4, 1, PAL.frm);
  rect(g, x + 6, y - 3, 3, 1, PAL.se1);
  for (const [dx, dy] of [[-26, -10], [-27, -9], [-27, -8], [-28, -7], [-28, -6], [-29, -5],
    [-29, -4], [-30, -3], [-30, -2], [-29, -1], [-28, -1], [-27, -2]]) px(g, x + dx, y + dy, PAL.wd2);
  px(g, x - 25, y - 10, PAL.T);
}

function drawSeaNet(g, wind) {
  const { x, y } = seaSkiff;
  for (let row = 0; row <= 9; row++) {
    const p = row / 9, bend = Math.round(wind * p * p * 2);
    const left = Math.round(lerp(12, 16, p)) + bend;
    const right = Math.round(lerp(16, 23, p) + Math.sin(p * 3) * 2) + bend;
    for (let dx = left; dx <= right; dx++) {
      if ((dx + row) % 4 === 0 || (dx - row) % 4 === 0 || (dx === left && row % 3 !== 2)) {
        px(g, x + dx, y - 7 + row, row < 7 ? PAL.sn3 : PAL.st2);
      }
    }
  }
}

function drawSeaCanvas(g, wind, remaining) {
  const { x, y } = seaSkiff;
  const flutter = Math.sin((.68 - remaining) * 24) * remaining / .68;
  const lift = Math.round(Math.abs(flutter) * 5 + Math.abs(wind));
  const tip = Math.round(wind + flutter * 3);
  const fold = (points, color) => seaFacet(g, points.map(([dx, dy]) => [x + dx, y + dy]), color);
  fold([[8, -13], [13, -13], [18, -11], [22 + tip, -6 - lift], [19 + tip, -3 - lift],
    [14 + tip, -4 - lift], [11, -7], [9, -10]], PAL.seaSkiffFold);
  fold([[8, -13], [13, -13], [17, -11], [20 + tip, -7 - lift], [17 + tip, -6 - lift],
    [13, -8], [11, -9]], PAL.seaSkiffCanvas);
  fold([[11, -12], [13, -12], [16, -10], [18 + tip, -7 - lift], [16 + tip, -6 - lift], [14, -10]], PAL.seaSkiffFold);
  px(g, x + 19 + tip, y - 4 - lift, PAL.rg7);
  rect(g, x + 8, y - 13, 3, 1, PAL.wd2);
}

function drawSeaGrill(g, withSkewers = true) {
  const { x, y } = seaGrill;
  rect(g, x - 9, y - 8, 2, 8, PAL.n);
  rect(g, x + 7, y - 8, 2, 8, PAL.n);
  rect(g, x - 8, y - 7, 1, 6, PAL.townShade);
  rect(g, x + 7, y - 6, 1, 4, PAL.townShade);
  rect(g, x - 7, y - 4, 14, 2, PAL.wd3);
  rect(g, x - 7, y - 4, 14, 1, PAL.wd1);
  px(g, x - 10, y - 1, PAL.dk2);
  px(g, x + 9, y - 1, PAL.dk2);
  rect(g, x - 14, y - 11, 4, 1, PAL.n);
  rect(g, x + 10, y - 11, 4, 1, PAL.n);
  seaFacet(g, [[x - 11, y - 13], [x + 10, y - 13], [x + 12, y - 10],
    [x + 9, y - 7], [x - 9, y - 7], [x - 12, y - 10]], PAL.dk2);
  rect(g, x - 10, y - 12, 20, 2, PAL.townShade);
  rect(g, x - 10, y - 9, 20, 1, PAL.rg8);
  rect(g, x - 8, y - 8, 16, 1, PAL.n);
  for (const dx of [-8, -5, -2, 1, 4, 7]) px(g, x + dx, y - 11, PAL.n);
  if (withSkewers) drawSeaGrillSkewers(g);
}

function drawSeaGrillSkewers(g, refill) {
  const { x, y } = seaGrill, dy = -15;
  for (const [i, [dx, meat, pepper]] of seaGrillSkewers.entries()) {
    if (refill?.[i] > 0) continue;
    px(g, x + dx - 1, y + dy, PAL.q);
    rect(g, x + dx, y + dy + 1, 3, 1, meat);
    rect(g, x + dx, y + dy + 2, 2, 1, pepper);
    rect(g, x + dx + 1, y + dy + 3, 3, 1, meat);
    px(g, x + dx + 2, y + dy + 4, PAL.wd3);
    px(g, x + dx + 3, y + dy + 5, PAL.sn2);
  }
}

function drawSeaGrillCoals(g, t, heat) {
  if (heat < .08) return;
  for (const dx of [-7, -4, 0, 3, 7]) {
    const glow = heat * (.73 + .27 * Math.sin(t * 6.8 + dx * 2.1));
    if (glow > .16) px(g, seaGrill.x + dx, seaGrill.y - 9, glow > .68 ? PAL.e : PAL.ct2);
    if (glow > .88) px(g, seaGrill.x + dx + 1, seaGrill.y - 9, PAL.T);
  }
}

function drawSeaReef(g, stones) {
  for (const [x, y, w, h, dir] of stones) {
    const facet = (points, color) => seaFacet(g, points.map(([dx, dy]) => [x + dx * w * dir / 5, y + dy * h / 8]), color);
    facet([[-5, -1], [-5, -4], [-3, -7], [0, -8], [4, -7], [5, -3], [4, -1], [1, 0], [-3, 0]], PAL.k);
    facet([[-5, -4], [-3, -7], [0, -8], [4, -7], [2, -5], [-1, -4]], PAL.st1);
    facet([[4, -7], [5, -3], [4, -1], [1, 0], [2, -5]], PAL.townShade);
    facet([[-5, -4], [-1, -4], [2, -5], [1, -2], [-3, -1], [-5, -2]], PAL.tr4);
    facet([[-3, -7], [0, -8], [2, -7], [-1, -6]], PAL.st3);
    facet([[-4, -1], [-1, -2], [1, -1], [3, -1], [1, 0], [-3, 0]], PAL.lt);
    px(g, x - dir * 2, y - Math.round(h * .36), PAL.st2);
    px(g, x + dir * 2, y - Math.round(h * .54), PAL.st2);
  }
}

/* 灯塔：红白相间、往上收窄，顶上是一圈回廊、灯室和红色的圆顶 */
function lighthouse(g, cx, baseY) {
  const BH = 60;
  for (let i = 0; i < BH; i++) {
    const half = Math.round(10 - 4 * (i / BH)), y = baseY - i, red = Math.floor(i / 10) % 2 === 1;
    rect(g, cx - half, y, half * 2, 1, red ? PAL.r : PAL.w);
    px(g, cx - half, y, red ? PAL.x : PAL.L); px(g, cx - half + 1, y, red ? PAL.x : PAL.L);
    px(g, cx + half - 1, y, red ? PAL.P : PAL.C);
  }
  /* 门和小窗 */
  rect(g, cx - 3, baseY - 10, 6, 10, PAL.n); px(g, cx - 2, baseY - 11, PAL.n); px(g, cx + 1, baseY - 11, PAL.n);
  rect(g, cx - 1, baseY - 30, 3, 4, PAL.n); px(g, cx, baseY - 30, PAL.D);
  const gy = baseY - BH;
  rect(g, cx - 12, gy - 3, 24, 3, PAL.n);
  for (const ox of [-11, -6, 5, 10]) rect(g, cx + ox, gy - 6, 1, 3, PAL.n);
  rect(g, cx - 12, gy - 6, 24, 1, PAL.n);
  for (let i = 0; i < 8; i++) {
    rect(g, cx - 5, gy - 7 - i, 10, 1, PAL.D);
    px(g, cx - 5, gy - 7 - i, PAL.n); px(g, cx + 4, gy - 7 - i, PAL.n);
  }
  rect(g, cx - 6, gy - 15, 12, 1, PAL.r); rect(g, cx - 4, gy - 16, 8, 1, PAL.r); rect(g, cx - 2, gy - 17, 4, 1, PAL.r);
  px(g, cx, gy - 18, PAL.o);
  rect(g, cx - 13, baseY - 2, 26, 3, PAL.m); rect(g, cx - 13, baseY - 2, 26, 1, PAL.L);
  drawSeaRescueGear(g, cx + 7, baseY);
}

function drawSeaRescueGear(g, x, baseY) {
  const y = baseY - 9;
  rect(g, x - 1, y - 5, 2, 3, PAL.wd2);
  rect(g, x - 2, y - 3, 5, 1, PAL.ct2);
  rect(g, x - 3, y - 2, 2, 5, PAL.ct2);
  rect(g, x + 2, y - 2, 2, 5, PAL.ct2);
  rect(g, x - 2, y + 3, 5, 1, PAL.ct2);
  rect(g, x - 1, y - 3, 3, 1, PAL.rg7);
  rect(g, x - 3, y, 2, 1, PAL.frm);
  rect(g, x + 2, y, 2, 1, PAL.rg7);
  rect(g, x, y + 3, 2, 1, PAL.sn2);
  const coil = baseY - 1;
  rect(g, x - 2, coil + 1, 8, 2, PAL.wd3);
  rect(g, x - 3, coil, 8, 2, PAL.ck2);
  rect(g, x - 2, coil - 1, 6, 1, PAL.sn2);
  rect(g, x, coil, 3, 1, PAL.wd2);
  px(g, x - 2, coil + 1, PAL.sn2);
  px(g, x + 5, coil + 2, PAL.q);
}

function drawSeaTidepool(g) {
  const { x, y } = seaTidepool;
  const contour = (points, color) => seaFacet(g, points.map(([dx, dy]) => [x + dx, y + dy]), color);
  contour([[-19, -1], [-15, -5], [-7, -6], [2, -6], [8, -4], [16, -3], [20, 0], [15, 4],
    [5, 5], [-4, 5], [-13, 4], [-18, 2]], PAL.seaBeachSlope);
  contour([[-16, -1], [-12, -4], [-5, -5], [3, -4], [7, -3], [15, -2], [17, 0], [12, 3],
    [4, 4], [-7, 3], [-13, 2]], PAL.coastBlue);
  contour([[-15, -1], [-10, -3], [-3, -3], [1, -2], [8, -2], [15, 0], [9, 2], [0, 3],
    [-6, 2], [-11, 2]], PAL.coastMid);
  rect(g, x - 11, y - 2, 5, 1, PAL.coastShallow);
  rect(g, x + 5, y + 2, 7, 1, PAL.coastShallow);
  rect(g, x - 6, y + 2, 3, 1, PAL.coastWash);
  rect(g, x + 13, y - 1, 2, 1, PAL.coastWash);
  for (const [dx, dy, color] of [[-17, 2, PAL.rg7], [-8, 4, PAL.sn2], [10, -3, PAL.rg7], [15, 2, PAL.sp2]]) {
    px(g, x + dx, y + dy - 1, PAL.frm);
    rect(g, x + dx - 1, y + dy, 3, 1, color);
    px(g, x + dx + 1, y + dy, PAL.ck1);
  }
}

function drawSeaTideGlints(g, t) {
  const { x, y } = seaTidepool;
  for (const [i, [dx, dy, width]] of [[-8, -1, 5], [2, 1, 4], [10, 0, 3]].entries()) {
    const ripple = Math.sin(t * 1.65 - i * 1.6);
    if (ripple > -.35) rect(g, x + dx + Math.round(ripple), y + dy, width, 1,
      ripple > .72 ? PAL.coastWash : PAL.coastShallow);
  }
}

const seaBuoySwell = t => Math.sin(t * 1.43);

function seaBuoyPose(t, waves) {
  return { x: seaBuoy.x, y: seaBuoy.y + Math.round(seaBuoySwell(t) * (.27 + waves * .97)),
    lean: Math.round(Math.sin(t * 1.43 + .8) * waves) };
}

function drawSeaBuoy(g, { x, y, lean }, bell = 0) {
  rect(g, x - 3, y - 2, 7, 2, PAL.wd3);
  rect(g, x - 2, y - 3, 5, 2, PAL.rg1);
  rect(g, x - 2, y - 2, 4, 1, PAL.ct2);
  px(g, x - 2, y - 3, PAL.sn2);
  rect(g, x + lean - 1, y - 6, 3, 3, PAL.townShade);
  rect(g, x + lean - 1, y - 6, 3, 1, PAL.rg7);
  px(g, x + lean, y - 7, PAL.wd3);
  const swing = Math.round(Math.sin(bell * 22) * bell * 2.6), bx = x + lean + 3 + swing;
  px(g, x + lean + 2, y - 6, PAL.wd2);
  rect(g, Math.min(x + lean + 2, bx), y - 5, Math.abs(bx - (x + lean + 2)) + 1, 1, PAL.wd2);
  rect(g, bx, y - 4, 2, 1, PAL.ck2);
  px(g, bx + 1, y - 4, PAL.br1);
}

/* 叶轴沿着弧线下垂，叶尖和锯齿状的小叶随着海风偏移。 */
const seaFronds = [
  [-26, 4, 7, 3.8], [-20, -6, 7, 3.5], [-8, -13, 5, 3.2], [9, -13, 5, 3.1],
  [24, -5, 8, 3.5], [27, 6, 7, 4.1], [-20, 13, 5, 3.6], [18, 14, 5, 3.6],
];

function drawSeaFrond(g, x, y, dx, dy, arch, width, sway, near) {
  const top = [], spine = [], bottom = [];
  for (let i = 0; i <= 12; i++) {
    const u = i / 12, ax = x + dx * u + sway * 3 * u * u, ay = y + dy * u - 4 * arch * u * (1 - u);
    const tx = dx + sway * 6 * u, ty = dy - 4 * arch * (1 - 2 * u);
    const norm = Math.hypot(tx, ty), dir = Math.sign(dx);
    const half = width * Math.sin(Math.PI * u) ** .8;
    const nx = ty * dir / norm * half, ny = -tx * dir / norm * half;
    const teeth = i % 2 ? 1 : .52;
    top.push([ax + nx * .61, ay + ny * .61]);
    spine.push([ax, ay]);
    bottom.unshift([ax - nx * teeth + dir * half * .20, ay - ny * teeth]);
  }
  seaFacet(g, [...top, ...bottom], near ? PAL.G : PAL.a);
  seaFacet(g, [...top, ...spine.reverse()], near ? PAL.seasonPalmSun : PAL.seasonPalmDust);
}

function drawSeaPalm(g, { x, y, h }, sway) {
  const trunkX = k => Math.round(x + (h * .25 + sway * 2) * k * k);
  const topX = trunkX(1), topY = y - h;
  for (let i = 0; i <= h; i++) {
    const k = i / h, tx = trunkX(k), ty = y - i;
    const width = k < .35 ? 5 : k < .75 ? 4 : 3;
    rect(g, tx - 2, ty, width, 1, PAL.wd3);
    rect(g, tx - 1, ty, width - 2, 1, i % 5 === 2 ? PAL.wd2 : PAL.ck2);
    if (i % 5 !== 2) px(g, tx - 1, ty, i % 5 === 3 ? PAL.q : PAL.T);
    if(i>4 && (k>.60 || i%9<7)) {
      px(g,tx-2,ty,i%7===0?PAL.seaPalmBarkSide:PAL.seaPalmBarkTop);
      if(k>.42&&i%6<4)px(g,tx-1,ty,PAL.seaPalmBarkSide);
    }
  }
  const scale = .7 + (h - 34) / 40;
  for (const [i, [dx, dy, arch, width]] of seaFronds.entries()) {
    drawSeaFrond(g, topX, topY, dx * scale, dy * scale, arch * scale, width * scale, sway, i > 3);
  }
  for (const [dx, dy] of h > 40 ? [[-3, 1], [2, 1], [0, 4]] : [[-2, 1], [1, 3]]) {
    const cx = topX + dx, cy = topY + dy;
    rect(g, cx - 1, cy, 3, 4, PAL.wd3);
    rect(g, cx - 2, cy + 1, 5, 2, PAL.wd3);
    rect(g, cx - 1, cy + 1, 3, 2, PAL.ck2);
    px(g, cx - 1, cy + 1, PAL.ck1);
    px(g, cx + 1, cy + 3, PAL.B);
  }
}

const seaPalmFrames = [new Map(), new Map()];

function paintSeaPalm(g, index, sway) {
  const frames = seaPalmFrames[index];
  if (!frames.has(sway)) {
    const frame = makeCanvas(W, H);
    drawSeaPalm(frame.g, seaPalms[index], sway * (index === 0 ? .5 : .4));
    frames.set(sway, frame.c);
  }
  g.drawImage(frames.get(sway), 0, 0);
}

const shoreEdge = x => 112 + Math.sin(x * .03 + .5) * 2;
const shoreEdgeY = x => Math.round(shoreEdge(x));
const shoreWaveCount = 3;
const shoreWaveCycle = 10.8;
const shoreWavePhase = (t, i) => (t / shoreWaveCycle + i / shoreWaveCount) % 1;

function shoreWaveReach(x, i) {
  // Rounded tongues of water reach different distances along the beach.
  return 3.35 + 1.65 * Math.sin(x * .048 + i * 1.9) + .75 * Math.sin(x * .093 + i * 2.6);
}

function shoreWaveY(x, t, i, vis, p = shoreWavePhase(t, i)) {
  const progress = clamp(p / .79, 0, 1);
  const swell = Math.sin(x * .035 - t * .67 + i * 2.3) + .28 * Math.sin(x * .079 + i);
  const rise = smooth01((p - .47) / .32), drawBack = smooth01((p - .79) / .21);
  return lerp(seaHorizon + 2.6, shoreEdge(x) - lerp(7, .6, vis), progress ** 1.38) +
    swell * lerp(.44, 1.27, progress) * lerp(.36, 1, vis) +
    vis * (shoreWaveReach(x, i) * rise - 8.5 * drawBack);
}

function shoreWaterY(x, t, vis) {
  let front = shoreEdge(x);
  if (vis < .28) return front;
  for (let i = 0; i < shoreWaveCount; i++) {
    const p = shoreWavePhase(t, i);
    if (p > .66 && p < .94) front = Math.max(front, shoreWaveY(x, t, i, vis, p) + .65);
  }
  return front;
}

const seaLoosePebbles = [[-10, 0, 2], [-7, -2, 3], [-6, 2, 2], [-4, 0, 3], [-2, -2, 2],
  [0, 1, 3], [2, -1, 2], [4, 2, 2], [6, 0, 3], [8, 2, 2]];

function drawSeaShingle(g, t, waves, slide) {
  for (const [i, [dx, dy, w]] of seaLoosePebbles.entries()) {
    const roll = i % 3 ? 0 : Math.sin(slide * 26 + i) * slide * 1.9;
    const x = seaShingle.x + dx + Math.round(roll), y = seaShingle.y + dy;
    const wet = shoreWaterY(x, t, waves) >= y;
    rect(g, x, y, w, 1, wet ? PAL.se2 : PAL.st2);
    if (w > 2) px(g, x + 1, y - 1, wet ? PAL.coastMid : PAL.st3);
    else if (!wet && i % 2) px(g, x, y, PAL.lt);
  }
}

function drawSeaTideWrack(g, t, vis) {
  const patches = [[19, 4, 1, 5], [74, 3, -1, 7], [133, 4, 1, 6], [198, 2, -1, 4], [237, 4, 1, 8], [310, 5, -1, 5]];
  for (const [x, offset, dir, width] of patches) {
    const y = shoreEdgeY(x) + offset, wet = shoreWaterY(x, t, vis) >= y;
    const dark = wet ? PAL.se2 : PAL.gl2, green = wet ? PAL.se1 : PAL.bb2;
    rect(g, x - Math.floor(width / 2), y, width, 1, dark);
    px(g, x - dir * 3, y - 1, green);
    rect(g, x, y - 1, 3, 1, green);
    px(g, x + dir, y - 2, dark);
    px(g, x - dir * 5, y + 1, dark);
    rect(g, x + dir * 6 - 1, y + 1, 3, 1, wet ? PAL.sn3 : PAL.rg7);
    px(g, x + dir * 6, y, wet ? PAL.coastBlue : PAL.frm);
    px(g, x + dir * 9, y + 2, wet ? PAL.ck2 : PAL.st3);
  }
}

function paintShoreBand(data, x, start, end, color, opacity) {
  if (end <= start || opacity < .012) return;
  const bottom = Math.min(end, seaHorizon + seaWaveImage.height);
  for (let y = Math.max(seaHorizon, Math.floor(start)); y < bottom; y++) {
    const coverage = Math.min(y + 1, end) - Math.max(y, start);
    const alpha = opacity * coverage;
    const index = ((y - seaHorizon) * W + x) * 4;
    const under = data[index + 3] / 255 * (1 - alpha), combined = alpha + under;
    for (let c = 0; c < 3; c++) data[index + c] = (color[c] * alpha + data[index + c] * under) / combined;
    data[index + 3] = 255 * combined;
  }
}

function seaWaves(g, t, vis, table) {
  const color = key => {
    if (!table) return hexToRgb(PAL[key]);
    const offset = PAL_KEYS.indexOf(key) * 3;
    return table.subarray(offset, offset + 3);
  };
  const pixels = seaWaveImage.data;
  pixels.fill(0);
  const water = color('coastShallow'), ripple = color('coastWash');
  const foam = color('coastFoam'), trough = color('coastDeep'), wetSand = color('ck2');
  for (let i = 0; i < shoreWaveCount; i++) {
    const p = shoreWavePhase(t, i);
    const life = smooth01(p / .14) * (1 - smooth01((p - .86) / .14));
    const breaking = vis * smooth01((p - .53) / .18) * (1 - smooth01((p - .83) / .17));
    const wet = vis * smooth01((p - .79) / .08) * (1 - smooth01((p - .92) / .08));
    for (let x = 0; x < W; x++) {
      const edge = shoreEdge(x), y = shoreWaveY(x, t, i, vis, p);
      const swell = .6 * Math.sin(x * .095 - t * .69 + i * 2.3) +
        .4 * Math.sin(x * .171 - t * .48 + i * 1.7);
      const crest = smooth01((swell + .65) / 1.35);
      const texture = .56 + .44 * crest;
      if (wet > .02) {
        const oldFront = shoreWaveY(x, t, i, vis, .79);
        paintShoreBand(pixels, x, Math.max(edge - .1, y + .35), oldFront + .7, wetSand, wet * .26);
      }
      const arrival = smooth01((y - edge + 1.5) / 2.5);
      if (breaking > .02 && arrival > 0) {
        paintShoreBand(pixels, x, edge - 2.2, y + .45, water, breaking * arrival * (.37 + crest * .15));
      }
      const wetEdge = 1 - smooth01((y - edge + 1) / 5);
      paintShoreBand(pixels, x, y + .4, y + 1.9, trough, life * (.055 + .18 * vis) * texture * wetEdge);
      const shoulder = lerp(.38, 1.18, vis * p);
      paintShoreBand(pixels, x, y - shoulder - .65, y + .27, ripple, life * (.12 + .24 * vis) * texture);
      const lip = (.24 + .67 * crest) * breaking;
      paintShoreBand(pixels, x, y - lip - .16, y + lip, foam, breaking * (.12 + .67 * crest));
      const bubbles = smooth01((Math.sin(x * .86 - t * .55 + i) + .44 * Math.sin(x * 1.53 + t) - .42) / .76);
      if (bubbles > .06 && breaking > .12) {
        const wake = y - 1.45 - 1.7 * (1 - crest);
        paintShoreBand(pixels, x, wake - .29, wake + .36, foam, breaking * bubbles * (.15 + .24 * crest));
      }
    }
  }
  g.putImageData(seaWaveImage, 0, seaHorizon);
}

function drawSeaGround(g, fx, byId, t, dn) {
  const { g: layer, c } = seaEffectsLayer;
  layer.clearRect(0, 0, W, H);
  seaWaves(layer, t, byId.waves.vis, dn?.table);
  clipSeaWater(layer);
  g.drawImage(c, 0, 0);
  drawShoreTracks(g, fx.environment.tracks);
}

function seaFishingPose(travel, t, waves) {
  const route = seaFishingRoute, a = route.start + travel / route.period * TAU;
  const heading = -Math.sin(a), depthHeading = Math.cos(a);
  return { x: route.x + route.span * depthHeading, heading, depthHeading,
    y: route.y + route.depth * Math.sin(a) + Math.sin(t * 1.9 + a) * (.37 + waves * .49) };
}

const seaFishingFrames = new Map(), fishingAnchor = { x: 14, y: 17 };

function seaFishingFrame(pose) {
  const side = Math.round(Math.abs(pose.heading) * 5), right = pose.heading >= 0, bow = pose.depthHeading > 0;
  const key = side < 2 ? (bow ? 'bow' : 'stern') : side * (right ? 1 : -1);
  if (seaFishingFrames.has(key)) return seaFishingFrames.get(key);
  const source = makeCanvas(35, 23), { g } = source, x = 17, y = 21;

  if (side < 2) {
    seaFacet(g, [[x - 5, y - 7], [x + 5, y - 7], [x + 6, y - 4], [x + 3, y],
      [x - 3, y], [x - 6, y - 4]], PAL.se2);
    rect(g, x - 4, y - 6, 9, 1, PAL.rg7);
    rect(g, x - 4, y - 5, 9, 2, PAL.coastMid);
    rect(g, x - 3, y - 12, 7, 6, PAL.rg7);
    rect(g, x - 4, y - 13, 9, 2, PAL.ct2);
    rect(g, x - 2, y - 10, 5, 2, bow ? PAL.townShade : PAL.wd2);
    px(g, x - 2, y - 10, PAL.A);
    rect(g, x, y - 18, 1, 5, PAL.dk2);
    rect(g, x + (bow ? 0 : -2), y - 18, 3, 1, PAL.ct1);
    if (bow) rect(g, x, y - 4, 1, 3, PAL.rg7);
    else rect(g, x - 1, y - 3, 3, 1, PAL.wd1);
  } else {
    const scale = (right ? 1 : -1) * lerp(.58, 1, (side - 2) / 3);
    const facet = (points, color) => seaFacet(g, points.map(([dx, dy]) => [x + dx * scale, y + dy]), color);
    const row = (left, top, width, height, color) => {
      const x0 = Math.round(x + left * scale), x1 = Math.round(x + (left + width) * scale);
      rect(g, Math.min(x0, x1), y + top, Math.max(1, Math.abs(x1 - x0)), height, color);
    };
    facet([[-14, -5], [-10, -6], [7, -6], [15, -8], [13, -4], [8, 0], [-10, 0], [-13, -2]], PAL.se2);
    facet([[-13, -5], [-9, -5], [7, -5], [14, -7], [12, -4], [7, -1], [-10, -1]], PAL.coastMid);
    facet([[-13, -5], [7, -5], [14, -7], [12, -5], [6, -4], [-12, -4]], PAL.rg7);
    row(-10, -3, 14, 1, PAL.se1);
    row(-12, -7, 4, 2, PAL.wd2);
    row(-12, -7, 4, 1, PAL.T);
    facet([[-7, -6], [-7, -12], [1, -12], [5, -9], [5, -6]], PAL.rg7);
    row(-8, -13, 12, 2, PAL.ct2);
    row(-7, -13, 10, 1, PAL.ct1);
    row(-5, -10, 3, 2, PAL.townShade);
    row(0, -10, 3, 2, PAL.A);
    row(0, -10, 2, 1, PAL.L);
    row(4, -17, 1, 8, PAL.dk2);
    row(5, -17, 4, 2, PAL.ct2);
    row(5, -17, 3, 1, PAL.ct1);
    row(8, -8, 1, 2, PAL.wd2);
    row(8, -8, 5, 1, PAL.sn2);
  }

  const frame = makeCanvas(28, 19);
  frame.g.drawImage(source.c, 0, 0, frame.c.width, frame.c.height);
  frame.pixels = frame.g.getImageData(0, 0, frame.c.width, frame.c.height).data;
  seaFishingFrames.set(key, frame);
  return frame;
}

function drawSeaFishingBoat(g, pose) {
  g.drawImage(seaFishingFrame(pose).c, Math.round(pose.x) - fishingAnchor.x, Math.round(pose.y) - fishingAnchor.y);
}

function seaFishingHit(x, y, pose) {
  const { c, pixels } = seaFishingFrame(pose);
  const dx = x - Math.round(pose.x) + fishingAnchor.x, dy = y - Math.round(pose.y) + fishingAnchor.y;
  return dx >= 0 && dx < c.width && dy >= 0 && dy < c.height && pixels[(dy * c.width + dx) * 4 + 3] > 0;
}

function drawSeaFishingWater(g, fishing) {
  const pose = fishing.pose, hullX = Math.round(pose.x), hullY = Math.round(pose.y);
  const half = Math.round(3 + Math.abs(pose.heading) * 5);
  rect(g, hullX - half, hullY, half * 2 + 1, 1, PAL.coastBlue);
  rect(g, hullX - half + 3, hullY + 1, half + 1, 1, PAL.coastMid);
  for (const p of fishing.wake) {
    const x = Math.round(p.x + p.dx * p.age), y = Math.round(p.y + p.dy * p.age);
    const widen = Math.round(p.age * 1.6), width = Math.max(1, Math.round((1 - p.age / 2.3) * p.width));
    rect(g, x - Math.floor(width / 2), y - widen, width, 1, p.age < .65 ? PAL.coastWash : PAL.coastShallow);
    px(g, x + Math.round(p.age * 1.2), y + widen + 1, PAL.coastShallow);
  }
}

let seaMasks;
const seaEffectsLayer = makeCanvas(W, H);
const seaWaveImage = seaEffectsLayer.g.createImageData(W, 50);

function drawSeaSurfaceShape(g, runup = 0) {
  for (let x = 0; x < W; x++) rect(g, x, seaHorizon, 1, shoreEdgeY(x) + runup - seaHorizon, '#fff');
}

function getSeaMasks() {
  if (!seaMasks) {
    const solids = makeCanvas(W, H), water = makeCanvas(W, H);
    for (const id of ['lh', 'post', 'rockL', 'rockR', 'farReef']) SEA.paint(solids.g, null, true, id);
    drawSeaSurfaceShape(water.g, 9);
    water.g.globalCompositeOperation = 'destination-out';
    water.g.drawImage(solids.c, 0, 0);
    seaMasks = { solids: solids.c, water: water.c };
  }
  return seaMasks;
}

function clipSeaWater(g) {
  g.save();
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(getSeaMasks().water, 0, 0);
  g.restore();
}

function drawSeaForeground(g, fx, byId, t) {
  g.drawImage(getSeaMasks().solids, 0, 0);
  drawSeaFishingBoat(g, fx.environment.fishing.pose);
  drawSeaBuoy(g, seaBuoyPose(t, byId.waves.vis), fx.environment.sound.bell);
  SEA.petOcclusion.palm1(g, fx.petSway || 0);
  SEA.petOcclusion.palm2(g, fx.petSway || 0);
  if (fx.chimeMask) g.drawImage(fx.chimeMask.image, fx.chimeMask.x, fx.chimeMask.y);
}

function eraseSeaForeground(g, fx, byId, t) {
  g.save();
  g.globalCompositeOperation = 'destination-out';
  drawSeaForeground(g, fx, byId, t);
  g.restore();
}

const seaBeamRange = 1120;
const seaBeamDrop = 61;
const seaBeamPeriod = 12;

function seaBeamAngle(t) {
  const sweep = (1 - Math.cos(t * TAU / seaBeamPeriod)) * .5;
  return -Math.PI / 2 + lerp(-.73, .155, sweep);
}

/* 水面和灯室共用消失线，水平方位角改变的是海上的深度和透视缩短。 */
function projectSeaBeam(angle, distance, offset, drop) {
  const across = Math.cos(angle) * distance - Math.sin(angle) * offset;
  const depth = Math.sin(angle) * distance + Math.cos(angle) * offset;
  const scale = 365 / (365 - depth);
  return {
    x: seaTower.x + across * scale,
    y: seaHorizon + (seaTower.lensY - seaHorizon + drop) * scale,
    scale,
  };
}

function drawSeaBeam(g, angle, strength) {
  const end = projectSeaBeam(angle, seaBeamRange, 0, seaBeamDrop);
  for (const [width, alpha] of [[45, .11], [28, .11], [13, .10]]) {
    const falloff = g.createLinearGradient(seaTower.x, seaTower.lensY, end.x, end.y);
    const a = strength * alpha;
    falloff.addColorStop(0, `rgba(255,232,173,${a})`);
    falloff.addColorStop(.67, `rgba(229,238,207,${a * .72})`);
    falloff.addColorStop(1, `rgba(217,240,224,${a * .12})`);
    const left = projectSeaBeam(angle, seaBeamRange, -width, seaBeamDrop - width * .36);
    const right = projectSeaBeam(angle, seaBeamRange, width, seaBeamDrop + width * .36);
    g.fillStyle = falloff;
    g.beginPath();
    g.moveTo(seaTower.x - 1, seaTower.lensY - 1);
    g.lineTo(left.x, left.y);
    g.lineTo(right.x, right.y);
    g.lineTo(seaTower.x + 1, seaTower.lensY + 1);
    g.closePath();
    g.fill();
  }
}

function drawSeaBeamReflection(g, angle, strength, t) {
  const { x, y, scale } = projectSeaBeam(angle, seaBeamRange, 0, seaBeamDrop);
  g.save();
  g.translate(x, y);
  g.scale(1, .2);
  const radius = 49 * scale;
  const gradient = g.createRadialGradient(0, 0, 0, 0, 0, radius);
  gradient.addColorStop(0, `rgba(201,232,200,${.31 * strength})`);
  gradient.addColorStop(1, 'rgba(201,232,200,0)');
  g.fillStyle = gradient;
  g.fillRect(-radius, -radius, radius * 2, radius * 2);
  g.restore();
  for (let i = 0; i < 34; i++) {
    const p = ((i * .38197 + t * .23) % 1) * 2 - 1, q = ((i * .61803) % 1) * 2 - 1;
    const a = Math.max(0, 1 - p * p - q * q) * strength;
    if (a < .025) continue;
    const point = projectSeaBeam(angle, seaBeamRange + p * 130, q * 51, seaBeamDrop);
    rect(g, Math.round(point.x), Math.round(point.y), 1 + i % 4,
      1, `rgba(230,241,199,${a * .26})`);
  }
}

function drawSeaOptics(c, t, fx, byId, dn) {
  if (!dn) return;
  const { g, c: layer } = seaEffectsLayer;
  const fh = byId.foghorn, strength = fh.vis * dn.lit, flash = fh.flashT > 0 ? 1.35 : 1;
  const beamOn = strength > .02, angle = seaBeamAngle(t), power = strength * flash;
  c.save();
  c.globalCompositeOperation = 'lighter';
  g.clearRect(0, 0, W, H);
  for (const [body, color] of [[dn.sun, '255,222,170'], [dn.moon, '183,216,245']]) {
    if (body.k < .03) continue;
    for (let i = 0; i < 15; i++) {
      const y = seaHorizon + 4 + i * 2;
      const x = Math.round(body.x + Math.sin(t * 2.4 + i * 1.71) * (2 + i * .53));
      const width = 2 + (i % 4) + (i >> 2);
      rect(g, x - (width >> 1), y, width, 1, `rgba(${color},${(.31 - i * .013) * body.k})`);
    }
  }
  if (beamOn) drawSeaBeamReflection(g, angle, power, t);
  clipSeaWater(g);
  eraseSeaForeground(g, fx, byId, t);
  c.drawImage(layer, 0, 0);
  if (beamOn) {
    g.clearRect(0, 0, W, H);
    drawSeaBeam(g, angle, power);
    eraseSeaForeground(g, fx, byId, t);
    c.drawImage(layer, 0, 0);
  }
  const { x, lensY: y } = seaTower;
  if (beamOn) {
    const halo = c.createRadialGradient(x, y, 0, x, y, 19 * flash);
    halo.addColorStop(0, `rgba(255,240,192,${.49 * strength})`);
    halo.addColorStop(1, 'rgba(255,240,192,0)');
    c.fillStyle = halo;
    c.fillRect(x - 28, y - 28, 56, 56);
    rect(c, x - 2, y - 1, 4, 3, `rgba(255,249,204,${.59 * strength})`);
  }
  const buoy = seaBuoyPose(t, byId.waves.vis);
  const blink = dn.lit * Math.max(0, 1 - Math.abs((t + 1.6) % 8.7 - .27) / .27);
  if (blink > .02) {
    const bx = buoy.x + buoy.lean, by = buoy.y - 7;
    const glow = c.createRadialGradient(bx, by, 0, bx, by, 5);
    glow.addColorStop(0, `rgba(255,204,134,${blink * .64})`);
    glow.addColorStop(1, 'rgba(255,204,134,0)');
    c.fillStyle = glow;
    c.fillRect(bx - 5, by - 5, 10, 10);
    px(c, bx, by, `rgba(255,231,164,${blink})`);
  }
  c.restore();
  if (dn.lit > .02 && fh.vis < .98) {
    c.save();
    c.globalAlpha = dn.lit * (1 - fh.vis);
    rect(c, x - 4, y - 5, 8, 8, PAL.n);
    c.restore();
  }
}

const SEA = {
  id: 'sea', name: '海边灯塔', seed: 41, pageBg: '#5b86ad',
  animals: [beachHermit],
  rain: false, wind: false,
  daynight: true, groundY: 112,
  skyGradient: { dry: ['E', 'V', 'Y'], wet: ['E', 'V', 'Y'], y1: seaHorizon },
  paintClouds: FARM.paintClouds,
  environment: { create: createShoreEffects, update: updateShoreEffects, ground: drawSeaGround, front: drawShoreSplashes,
    posePet: poseShoreRingPet, petPose: shoreRingPetPose },
  actions: shoreSwimRingActions,
  petOcclusion: {
    palm1(g, sway) { paintSeaPalm(g, 0, sway); },
    palm2(g, sway) { paintSeaPalm(g, 1, sway); },
    parasol(g, sway) { paintSeaParasol(g, sway); },
  },
  hoverCasters: { foghorn: 'lh' },
  movingSources: ['boat'],
  hitShapes: {
    boat(x, y) { return seaFishingHit(x, y, fx.environment.fishing.pose); },
    grill(x, y) { return Math.abs(x - seaGrill.x) <= 14 && y >= seaGrill.y - 16 && y <= seaGrill.y; },
    shorePebbles(x, y) { return Math.abs(x - seaShingle.x) <= 12 && Math.abs(y - seaShingle.y) <= 4; },
    buoyBell(x, y) {
      const p = seaBuoyPose(time, itemById.waves.vis);
      return Math.abs(x - p.x) <= 7 && y >= p.y - 9 && y <= p.y + 1;
    },
    beachGrass(x, y) {
      return seaBeachGrasses.some(([gx, gy, h]) => Math.abs(x - gx) <= 8 && y >= gy - h - 2 && y <= gy + 2);
    },
    canvasFlap(x, y) {
      const hull = SEA.casters.find(c => c.id === seaSkiff.id);
      return hull.own[y * W + x] || (x >= seaSkiff.x + 3 && x <= seaSkiff.x + 26 && y >= seaSkiff.y - 17 && y <= seaSkiff.y + 2);
    },
    waves(x, y) {
      return y >= seaHorizon && y < shoreEdgeY(x) && !SEA.casters.some(c => c.own[y * W + x]);
    },
  },
  chimeDepth: 138,
  hoverShapes: {
    boat(g, it, fx) { drawSeaFishingBoat(g, fx.environment.fishing.pose); },
    grill(g, it, fx) {
      drawSeaGrill(g, false);
      drawSeaGrillSkewers(g, fx.environment.grillRefill);
    },
    shorePebbles(g, it, fx, t) { drawSeaShingle(g, t, itemById.waves.vis, fx.environment.sound.pebbles); },
    buoyBell(g, it, fx, t) { drawSeaBuoy(g, seaBuoyPose(t, itemById.waves.vis), fx.environment.sound.bell); },
    beachGrass(g, it, fx, t) {
      const e = fx.environment;
      drawSeaBeachGrass(g, e.wind * (1 + e.sound.grass * .17), t, fx.season);
    },
    canvasFlap(g, it, fx) {
      const e = fx.environment;
      drawSeaSkiff(g);
      drawSeaNet(g, e.wind);
      drawSeaCanvas(g, e.wind, e.sound.canvas);
    },
    waves(g) { drawSeaSurfaceShape(g); },
    wind(g, it, fx) {
      SEA.petOcclusion.palm1(g, fx.petSway || 0);
      SEA.petOcclusion.palm2(g, fx.petSway || 0);
    },
  },
  hoverOcclusion: {
    waves() {
      const { g, c } = seaEffectsLayer;
      g.clearRect(0, 0, W, H);
      drawSeaForeground(g, fx, itemById, time);
      return [{ image: c }];
    },
  },
  /* 海面是平的：太阳、月亮从海平线后面升起来 */
  horizon() { return seaHorizon; },
  nightC: { D: '#fff2b0' },
  casters: [
    { id: 'lh', y: seaTower.y }, { id: 'palm1', y: seaPalms[0].y }, { id: 'palm2', y: seaPalms[1].y },
    { id: 'post', y: 138 }, { id: 'rockL', y: 135 }, { id: 'rockR', y: 136 },
    { id: seaDriftwood.id, y: seaDriftwood.y }, { id: seaSkiff.id, y: seaSkiff.y }, { id: 'farReef', y: 76 },
    { id: seaGrill.id, y: seaGrill.y },
    { id: seaParasol.id, y: seaParasol.y }, { id: seaSandcastle.id, y: seaSandcastle.y },
    { id: seaSurfboard.id, y: seaSurfboard.y },
  ],
  subs: { waves: ['海浪起伏', '海面平静'] },
  seats: [...seaSeats, ...seaMatSeats],
  walk: { x0: 6, y0: 118, x1: 242, y1: 174 },
  walkBehind: true,
  obstacles: [
    { x: 244, y: 34, w: 44, h: 86 }, { x: 230, y: 114, w: 62, h: 14 }, { x: 231, y: 132, w: 10, h: 4 },
    { x: 35, y: 122, w: 5, h: 5 }, { x: 63, y: 118, w: 5, h: 4 }, { x: 4, y: 124, w: 22, h: 10 },
    { x: 101, y: 134, w: 4, h: 4 }, { x: 140, y: 139, w: 20, h: 7 },
    { x: seaDriftwood.x - seaDriftwood.half - 2, y: seaDriftwood.y - 6, w: 2 * seaDriftwood.half + 4, h: 6 },
    { x: seaGrill.x - 9, y: seaGrill.y - 5, w: 18, h: 5 },
    { x: seaParasol.x - 2, y: seaParasol.y - 3, w: 3, h: 3 },
    { x: seaSandcastle.x - 7, y: seaSandcastle.y - 4, w: 15, h: 4 },
  ],
  lights: [
    { x: seaTower.x, y: seaTower.lensY, r: 39, a: .62, halo: true, item: 'foghorn', dark: true },
    ...fireGroundLights(150, 144, 51, 'bonfire', 23),
    { x: seaGrill.x, y: seaGrill.y - 8, r: 18, rx: 18, ry: 10, a: .4, item: seaGrill.id,
      dark: true, halo: true, haloK: .8, haloA: .13, soft: true, flicker: true },
  ],
  paint(g, R, dry, only) {
    const all = !only, mask = only === 'mask';
    const on = id => all || mask || only === id;
    if (all || mask) {
      /* 远海到浅滩的色带随岸线缓慢抬升。 */
      for (let x = 0; x < W; x++) {
        const sand = shoreEdgeY(x), tide = Math.sin(x * .024 + .3);
        rect(g, x, seaHorizon, 1, sand - seaHorizon, PAL.coastDeep);
        const mid = Math.round(84 + tide), swell = Math.round(94 + tide * 2);
        const shallow = sand - 8 + Math.round(tide * 2);
        rect(g, x, mid, 1, sand - mid, PAL.coastBlue);
        rect(g, x, swell, 1, sand - swell, PAL.coastMid);
        rect(g, x, shallow, 1, sand - shallow, PAL.coastShallow);
        px(g, x, sand - 1, PAL.coastWash);
        rect(g, x, sand, 1, H - sand, PAL.seaBeachSlope);
        rect(g, x, sand, 1, 3 + Math.round(tide + 1), PAL.seaBeachWash);
        const dune = Math.round(137 + Math.sin(x * .024) * 5);
        rect(g, x, dune, 1, H - dune, PAL.seaBeachDry);
      }
      for (let i = 0; i < 66; i++) {
        const y = 76 + Math.floor(R() * 33), x = Math.floor(R() * W);
        const c = y < 86 ? PAL.coastBlue : y < 96 ? PAL.coastMid : PAL.coastWash;
        rect(g, x, y, 1 + Math.floor(R() * (y - seaHorizon) / 5), 1, c);
      }
      /* 沙滩：靠近水的是湿沙，越往下越干越亮 */
      scatter(g, R, PAL.seaBeachSlope, 88, 122, H);
      scatter(g, R, PAL.seaBeachGrain, 24, 136, H);
      drawSeaBeachDrifts(g);
      if (all) {
        for (const [x, y, w, h] of [[38, 127, 10, 3], [66, 121, 8, 2],
          [102, 138, 7, 3], [150, 145, 16, 4], [266, 133, 39, 5], [17, 134, 14, 4],
          [seaDriftwood.x - 1, seaDriftwood.y, seaDriftwood.half + 5, 3], [seaSkiff.x, seaSkiff.y + 1, 27, 4],
          [seaGrill.x, seaGrill.y, 15, 3], [seaParasol.x, seaParasol.y, 4, 2],
          [seaSandcastle.x, seaSandcastle.y, 10, 2], [seaSurfboard.x, seaSurfboard.y, 4, 2]]) {
          mapContact(g, x, y, w, h, PAL.seaBeachSlope, PAL.seaBeachContact);
        }
      }
      /* 贝壳和一颗海星 */
      for (let i = 0; i < 10; i++) px(g, 8 + ((R() * (W - 16)) | 0), 126 + ((R() * 50) | 0), R() < 0.5 ? PAL.w : PAL.P);
      rect(g, 30, 164, 1, 3, PAL.e); rect(g, 28, 165, 5, 1, PAL.e); px(g, 29, 166, PAL.e); px(g, 31, 166, PAL.e); px(g, 30, 165, PAL.r);
      drawSeaTidepool(g);
      drawSeaDunes(g);
      drawSeaBeachMat(g);
    }
    if (on('farReef')) drawSeaFarReef(g);
    if (on(seaGrill.id)) drawSeaGrill(g, !all);
    if (on('lh')) lighthouse(g, seaTower.x, seaTower.y);
    for (const [id, reefs] of Object.entries(seaReefs)) if (on(id)) drawSeaReef(g, reefs);
    if (on(seaSurfboard.id)) drawSeaSurfboard(g);
    if (on(seaSkiff.id)) drawSeaSkiff(g);
    if (on(seaSandcastle.id)) drawSeaSandcastle(g);
    /* 两棵椰子树一直在随风摆，不画进底图；只在取剪影和做遮罩时按静止姿势画（见 overlay） */
    if (!all) {
      if (on('palm1')) SEA.petOcclusion.palm1(g, 0);
      if (on('palm2')) SEA.petOcclusion.palm2(g, 0);
      if (on(seaParasol.id)) paintSeaParasol(g, 0);
    }
    if (on('post')) {
      rect(g, 102, 104, 3, 34, PAL.B); rect(g, 102, 104, 1, 34, PAL.T);
      rect(g, 102, 104, 13, 2, PAL.B);
    }
    if (all) stones(g, 150, 145);
    if (on(seaDriftwood.id)) {
      const { x, y, half } = seaDriftwood;
      rect(g, x - half, y - 5, 2 * half, 4, PAL.B);
      rect(g, x - half, y - 5, 2 * half, 1, PAL.T);
      rect(g, x - half + 1, y - 4, 8, 1, PAL.wd1);
      rect(g, x + 4, y - 3, 9, 1, PAL.wd2);
      px(g, x + half - 2, y - 6, PAL.B);
      px(g, x + half - 1, y - 6, PAL.T);
      rect(g, x - 6, y - 1, 2, 1, PAL.o);
    }
  },
  /* 每帧重画的东西：海浪、渔船、椰子树走「调色板层」（夜里跟着一起压暗）；
     海面上的日月碎光和灯塔光束是发光的，直接画在画面上 */
  overlay(g, layer, env) {
    const { t, fx, byId } = env;
    if (layer === 'back') {
      const e = fx.environment, waves = byId.waves.vis;
      drawSeaFishingWater(g, e.fishing);
      const buoy = seaBuoyPose(t, waves);
      rect(g, buoy.x - 5, buoy.y, 11, 1, PAL.coastBlue);
      if (waves > .28) rect(g, buoy.x + buoy.lean + 2, buoy.y, 3, 1, PAL.coastWash);
      drawSeaBuoy(g, buoy, e.sound.bell);
      drawSeaFishingBoat(g, e.fishing.pose);
      drawSeaTideWrack(g, t, waves);
      drawSeaShingle(g, t, waves, e.sound.pebbles);
      SEA.petOcclusion.palm2(g, fx.petSway || 0);
      SEA.petOcclusion.palm1(g, fx.petSway || 0);
      drawSeaTideGlints(g, t);
      drawShoreCrab(g, e.crab);
      drawSeaNet(g, e.wind);
      drawSeaCanvas(g, e.wind, e.sound.canvas);
      drawSeaBeachGrass(g, e.wind * (1 + e.sound.grass * .17), t, fx.season);
      drawSeaGrillCoals(g, t, byId.grill.vis);
      drawSeaGrillSkewers(g, e.grillRefill);
      paintSeaParasol(g, fx.petSway || 0, env.dn.snowCover);
      for (const ring of e.swimRings) drawShoreRingBack(g, ring, t, waves);
      return true;
    }
    if (layer === 'front') {
      let painted = false;
      for (const ring of fx.environment.swimRings) painted = drawShoreRingFront(g, ring, t, byId.waves.vis) || painted;
      return painted;
    }
    if (layer === 'glow') drawSeaOptics(env.raw, t, fx, byId, env.dn);
  },
  sources: [
    { id: 'shorePebbles', name: '碎石退潮声', x: seaShingle.x, y: seaShingle.y, r: 105, base: .54, bed: [], accents: [],
      color: '#a0bccc', fade: .65, ripple: false, tip: ['点击关闭碎石声', '点击听退潮时的碎石声'] },
    { id: 'gulls', name: '海鸥', x: 196, y: 126, r: 44, base: 0.6, bed: [], accents: [{ type: 'gull', every: 5 }], color: '#f4f4f4', hit: { x: 166, y: 114, w: 62, h: 20 }, npc: { kind: 'gull', n: 2, area: { x: 170, y: 120, w: 52, h: 12 } }, tip: ['点击让它们入睡', '点击叫醒它们'] },
    { id: 'bonfire', name: '沙滩篝火', x: 150, y: 142, r: 54, base: 0.8, bed: ['campfire'], accents: [], color: '#ef7d57', hit: { x: 140, y: 122, w: 20, h: 24 }, fire: { big: false }, fade: 0.5, tip: ['点击熄灭篝火', '点击点燃篝火'] },
    { id: seaGrill.id, name: '烤串滋滋声', x: seaGrill.x, y: seaGrill.y - 9, r: 61, base: .55,
      bed: ['grillSizzle'], accents: [{ type: 'grillPop', every: 1.6 }], color: '#d99a72', fade: .65, ripple: false,
      tip: ['点击关掉烧烤架', '点击开始烤串'] },
    { id: 'foghorn', name: '灯塔雾笛', x: seaTower.x, y: seaTower.lensY, r: 70, base: 0.6, bed: [], accents: [{ type: 'foghorn', every: 17 }], color: '#fff2b0', hit: { x: 252, y: 32, w: 28, h: 86 }, fade: 0.3, ripple: false, tip: ['点击让灯塔熄灯', '点击点亮灯塔'] },
    { id: 'chime', name: '贝壳风铃', x: 110, y: 122, r: 46, base: 0.6, bed: [], accents: [{ type: 'chime', every: 5 }], color: '#a7f070', hit: { x: 100, y: 104, w: 18, h: 24 }, chime: true, fade: 0.8, ripple: false, tip: ['点击让风铃安静', '点击让风铃响起来'] },
    { id: 'boat', name: '渔船马达', x: seaFishingStart.x, y: seaFishingStart.y - 6, r: 78, base: .41,
      bed: ['motor'], accents: [], color: '#c98b5e', fade: 0.82, ripple: false, tip: ['点击让渔船熄火', '点击让渔船启航'] },
    { id: 'buoyBell', name: '浮标闷铃', x: seaBuoy.x, y: seaBuoy.y - 4, r: 176, base: .31, bed: [], accents: [],
      color: '#e0b45a', fade: .6, ripple: false, tip: ['点击关闭浮标铃声', '点击听远处的浮标铃声'] },
    { id: 'beachGrass', name: '滨海草声', x: 280, y: 170, seg: [249, 175, 315, 169], r: 112, base: .57, bed: [], accents: [],
      activeWhen: () => itemById.wind.on,
      color: '#a7c74f', fade: .68, ripple: false, tip: ['点击关闭草叶声', '点击听阵风扫过草叶'] },
    { id: 'canvasFlap', name: '旧帆布轻拍', x: seaSkiff.x + 14, y: seaSkiff.y - 10, r: 145, base: .61, bed: [], accents: [],
      color: '#e8d5b0', fade: .66, ripple: false, tip: ['点击关闭帆布声', '点击听帆布轻拍小艇'] },
    { id: 'wind', name: '海风椰棕', x: 52, y: 100, ambient: true, base: 0.4, bed: ['wind'], accents: [], color: '#94b0c2', fade: 0.9, hit: { x: 19, y: 60, w: 78, h: 66 }, tip: ['点击让风停下', '点击起风'] },
    { id: 'waves', name: '海浪', x: 160, y: 100, ambient: true, base: 0.6, bed: ['waves'], accents: [], color: '#7fd0f2', fade: 0.9, hit: { x: 0, y: 74, w: 320, h: 38 }, tip: ['点击让海浪平静', '点击让海浪起伏'] },
  ],
  pets: scenePetSpawns([120, 156], [196, 162], [65, 138], [220, 167],
    [45, 156], [100, 158], [167, 169], [183, 132], [145, 165]),
};
SCENES.push(SEA);
