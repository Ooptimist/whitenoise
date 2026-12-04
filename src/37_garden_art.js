'use strict';

const gardenPond = { cx: 100, cy: 152, rx: 54, ry: 17, n: 3 };
const gardenPondStones = [
  [44, 137, 12, 6], [35, 151, 9, 5], [44, 163, 13, 7], [61, 171, 17, 7],
  [116, 174, 14, 6], [146, 169, 15, 7], [158, 153, 12, 6], [147, 137, 13, 6],
];
const gardenStoneCasters = gardenPondStones.map((stone, i) => ({ id: 'pondStone' + i, y: stone[1], stone }));
const gardenPads = [[86, 146, 6], [132, 158, 7], [63, 155, 6], [142, 146, 5],
  [115, 141, 5], [69, 147, 4], [99, 165, 5]];
const gardenLotuses = [[72, 149, 5], [122, 145, 7], [141, 158, 4]];
const gardenCrossing = [[187, 124, 10, 4], [197, 125, 10, 4], [207, 124, 10, 4]];

function gardenRidge(x) {
  return Math.round(58 - 4 * Math.sin(x * .022 + .4) - 3 * Math.sin(x * .048 + .7));
}

function gardenClump(g, x, y, rx, ry, phase, color) {
  for (let dy = -ry; dy <= ry; dy++) {
    const radius = rx * Math.sqrt(1 - (dy / ry) ** 2);
    const left = Math.max(1, Math.round(radius + Math.sin(dy * .7 + phase) * Math.min(2, radius)));
    const right = Math.max(1, Math.round(radius + Math.cos(dy * .8 + phase) * Math.min(2, radius)));
    rect(g, x - left, y + dy, left + right + 1, 1, color);
  }
}

function drawGardenDistance(g) {
  const R = seeded(143);
  for (let x = 0; x < W; x++) {
    const ridge = gardenRidge(x);
    rect(g, x, ridge, 1, 73 - ridge, PAL.gardenHill);
    const lower = Math.round(65 - 4 * Math.sin(x * .026 + 2));
    rect(g, x, lower, 1, 73 - lower, PAL.gardenPines);
  }
  for (let x = -5; x < W + 14; x += 7 + Math.floor(R() * 10)) {
    const h = 8 + Math.floor(R() * 13), ink = R() < .42 ? PAL.gardenPines : PAL.Q;
    const foot = 72;
    rect(g, x, foot - h + 2, 1, h, PAL.gardenPines);
    for (let row = 0; row < h; row++) {
      const tip = row % 5;
      const half = Math.round(row * .20 + tip * .37);
      rect(g, x - half, foot - h + row, half * 2 + 1, 1, ink);
    }
  }
  for (const [x, y, w, h] of [[9, 67, 12, 6], [38, 67, 13, 6], [78, 68, 16, 7], [95, 68, 12, 5], [201, 68, 13, 6]]) {
    gardenClump(g, x, y, w, h, x, PAL.gardenMossDark);
    gardenClump(g, x - 2, y - 2, w - 2, h - 2, y, PAL.gardenPines);
  }
}

function gardenLimb(g, points) {
  for (let i = 1; i < points.length; i++) {
    const [x0, y0, w0] = points[i - 1], [x1, y1, w1] = points[i];
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let step = 0; step <= steps; step++) {
      const p = step / steps, x = Math.round(lerp(x0, x1, p)), y = Math.round(lerp(y0, y1, p));
      const w = Math.round(lerp(w0, w1, p)), left = x - Math.floor(w / 2);
      rect(g, left, y, w, 2, PAL.wd3);
      if (w >= 4) rect(g, left + 1, y, w - 2, 2, PAL.wd2);
      if (w >= 6) rect(g, left + 1, y, 2, 1, PAL.T);
    }
  }
}

function paintGardenTrunk(g) {
  gardenLimb(g, [[30, 98, 1], [36, 96, 3], [42, 94, 6], [46, 93, 11]]);
  gardenLimb(g, [[47, 91, 10], [52, 94, 7], [56, 97, 4], [62, 99, 1]]);
  gardenLimb(g, [[44, 94, 8], [42, 98, 5], [38, 101, 1]]);
  gardenLimb(g, [[46, 98, 12], [45, 87, 10], [48, 76, 9], [53, 64, 8], [51, 52, 5], [43, 33, 2]]);
  for (const [x, y, w] of [[31, 98, 3], [37, 100, 3], [44, 99, 4], [54, 97, 3], [58, 99, 4]]) {
    rect(g, x, y, w, 1, PAL.gardenMossDark);
    px(g, x + 1, y - 1, PAL.gardenMossLight);
  }
  gardenLimb(g, [[47, 79, 7], [40, 72, 5], [29, 69, 4], [18, 68, 3], [9, 65, 1]]);
  gardenLimb(g, [[51, 70, 7], [63, 67, 4], [73, 63, 3], [82, 62, 2], [91, 56, 1]]);
  gardenLimb(g, [[53, 65, 6], [63, 50, 5], [72, 41, 3], [79, 31, 1]]);
  gardenLimb(g, [[51, 57, 6], [39, 50, 4], [28, 40, 3], [26, 32, 1]]);
  for (const [x, y] of [[45, 85], [48, 77], [49, 68], [43, 92], [54, 60]]) {
    px(g, x, y, PAL.B); px(g, x - 1, y + 2, PAL.T);
  }
}

function makeGardenCrown() {
  const groups = [
    [-5, 43, 15, 12], [1, 52, 13, 9],
    [14, 41, 15, 11], [22, 28, 17, 13], [44, 24, 24, 14], [65, 26, 19, 15],
    [82, 37, 22, 13], [63, 46, 20, 12], [31, 47, 20, 12], [47, 44, 23, 15],
    [10, 51, 12, 9], [91, 49, 12, 8], [49, 54, 15, 8],
  ];
  const R = seeded(803);
  return groups.map(([x, y, w, h], i) => {
    // 保留画面外的花簇像素，吹向右边时左缘也能继续接上。
    const left = x - w - 5, top = y - h - 5;
    const shade = makeCanvas(w * 2 + 11, h * 2 + 11);
    shade.g.translate(-left, -top);
    gardenClump(shade.g, x, y, w, h, i, PAL.gardenBloomDark);
    const face = makeCanvas(shade.c.width, shade.c.height), g = face.g;
    g.translate(-left, -top);
    gardenClump(g, x - 1, y - 2, w - 1, h - 1, i + 1, PAL.gardenBloom);
    gardenClump(g, x - (i % 3) * 2, y - 4, Math.round(w * .69), Math.round(h * .53), i + 2, PAL.gardenBloomLight);
    for (let n = 0; n < 15; n++) {
      const angle = R() * TAU, r = R() * .79;
      const px0 = Math.round(x + Math.cos(angle) * w * r), py = Math.round(y - 2 + Math.sin(angle) * h * r);
      const tint = n % 4 < 2 ? PAL.gardenBloomLight : n % 4 === 2 ? PAL.gardenBloom : PAL.sp3;
      rect(g, px0, py, n % 3 === 0 ? 2 : 1, 1, tint);
      if (n % 5 === 0) px(g, px0 + 1, py - 1, PAL.sp2);
    }
    for (let n = 0; n < 6; n++) {
      const angle = R() * TAU, r = .2 + R() * .57;
      const px0 = Math.round(x + Math.cos(angle) * w * r), py = Math.round(y + Math.sin(angle) * h * r);
      gardenClump(g, px0, py, 2 + n % 3, 1 + n % 2, n, n % 3 ? PAL.gardenBloomLight : PAL.gardenBloom);
      if (n % 2) px(g, px0 - 1, py - 1, PAL.sp3);
    }
    return { left, top, x, y, shade: shade.c, face: face.c };
  });
}

let gardenCrown, gardenTrunkPoses;
const gardenTreeWindRate = .6;
const gardenBranchSnow = [
  [[31,69],[39,71],[45,76]], [[53,69],[62,66],[72,63],[78,62]],
  [[55,61],[60,53],[65,47]], [[32,43],[39,49],[47,54]],
  [[11,65],[18,67],[28,68]], [[74,38],[78,33]], [[45,38],[49,48]],
];

function gardenTreeShift(y, sway) {
  return Math.round(sway * smooth01((100 - y) / 77));
}

function gardenCrownOffset(patch, t, wind) {
  const phase = ((t * gardenTreeWindRate * 2.15 - patch.x * .047 - patch.y * .019) % TAU + TAU) % TAU;
  const gust = phase < 3.6 ? Math.sin(phase * Math.PI / 3.6) ** 2 * wind : 0;
  return { x: Math.round(gust * (1.95 + Math.sin(phase * 2.4) * .35)),
    y: Math.round(gust * Math.sin(phase * 1.65) * 1.15) };
}

function drawGardenSakura(g, sway = 0, t = 0, wind = 0, season = null) {
  if (!gardenCrown) {
    gardenCrown = makeGardenCrown();
    const neutral = makeCanvas(110, 103);
    paintGardenTrunk(neutral.g);
    gardenTrunkPoses = [-2, -1, 0, 1, 2].map(bend => {
      if (!bend) return neutral.c;
      const pose = makeCanvas(neutral.c.width + 2, neutral.c.height);
      for (let y = 0; y < pose.c.height; y++) {
        pose.g.drawImage(neutral.c, 0, y, neutral.c.width, 1, gardenTreeShift(y, bend), y, neutral.c.width, 1);
      }
      return pose.c;
    });
  }
  g.drawImage(gardenTrunkPoses[sway + 2], 0, 0);
  const snow = season?.snowCover ?? 0;
  for (const [i,path] of gardenBranchSnow.entries()) {
    if (snow < .23 + i*.083) continue;
    for (let j=1;j<path.length;j++) {
      const [x,y]=path[j-1], [xx,yy]=path[j];
      townPixelLine(g,x+gardenTreeShift(y,sway),y,xx+gardenTreeShift(yy,sway),yy,
        i<2 ? PAL.farmSnow : PAL.farmSnowSlope);
    }
    if (i<2 && snow>.61) {
      const [x,y]=path[1];
      rect(g,x+gardenTreeShift(y,sway)-2,y-(i===0?1:0),4,1,PAL.farmSnow);
    }
  }
  const cover = season?.leafCover ?? (season ? 1-season.winter-season.autumn*.27 : 1);
  for (const patch of gardenCrown) {
    const offset = gardenCrownOffset(patch, t, wind);
    patch.drawX = patch.left + offset.x;
    patch.drawY = patch.top + offset.y;
    if (cover < .1) continue;
    const width = Math.max(1,Math.round(patch.shade.width*cover)), height = Math.max(1,Math.round(patch.shade.height*cover));
    g.drawImage(patch.shade,patch.drawX+Math.floor((patch.shade.width-width)/2),
      patch.drawY+Math.floor((patch.shade.height-height)/2),width,height);
  }
  if (cover >= .1) for (const patch of gardenCrown) {
    const width=Math.max(1,Math.round(patch.face.width*cover)),height=Math.max(1,Math.round(patch.face.height*cover));
    g.drawImage(patch.face,patch.drawX+Math.floor((patch.face.width-width)/2),
      patch.drawY+Math.floor((patch.face.height-height)/2),width,height);
  }
}

function gardenPondSpan(y) {
  const v = (y - 152) / 20;
  const tip = smooth01(Math.min((y - 132) / 4, (172 - y) / 4));
  const half = Math.round(60 * Math.sqrt(Math.max(0, 1 - v * v)) * lerp(.46, 1, tip));
  const cx = 99 + Math.round(Math.sin(y * .17) * 3);
  return [cx - half + Math.round(Math.sin(y * .62) * 2), cx + half + Math.round(Math.sin(y * .41) * 2)];
}

function gardenBrook(y) {
  const p = clamp((y - 86) / 93, 0, 1);
  const x = Math.round(201 - p * 14 + 6 * Math.sin(p * TAU * 1.05));
  const half = Math.round(4 + p * 9 + Math.sin(p * 11) * 1.3);
  return [x - half, x + half];
}

const gardenPondClip = new Path2D(), gardenBrookClip = new Path2D();
for (let y = 133; y <= 171; y++) {
  const [a, b] = gardenPondSpan(y); gardenPondClip.rect(a, y, b - a + 1, 1);
}
for (let y = 86; y < H; y++) {
  const [a, b] = gardenBrook(y); gardenBrookClip.rect(a, y, b - a + 1, 1);
}

function gardenRock(g, x, y, w, h, wet = false, sand = false) {
  mapContact(g, x, y, Math.ceil(w * .57), 2, sand ? PAL.gardenSandShade : PAL.gardenMossDark, PAL.gardenStoneDark);
  const half = Math.floor(w / 2);
  for (let row = 0; row < h; row++) {
    const p = row / h;
    const lean = x % 3 - 1;
    const left = x - Math.round(half * (.44 + .56 * Math.min(1, p * 3))) + (row < 2 ? lean : 0);
    const right = x + Math.round(half * (.16 + .84 * Math.min(1, p * 2.4))) + (row === h - 2 ? lean : 0);
    const upper = row < h*.6;
    const face = upper ? (wet ? PAL.seasonRockWetTop : PAL.seasonRockSide) : (wet ? PAL.gardenStoneDark : PAL.gardenStone);
    rect(g,left,y-h+row,right-left+1,1,face);
    if (upper) {
      const lit = row === 0 ? right-left : Math.round((right-left)*.64);
      rect(g,left+1,y-h+row,Math.max(1,lit),1,PAL.seasonRockTop);
    }
    if (row > h * .48) rect(g, x + 1, y - h + row, Math.max(1, right - x), 1, PAL.gardenStoneDark);
    if (!sand && row === h - 2 && w >= 12) rect(g, left, y - h + row, 3, 1, PAL.gardenMossDark);
  }
}

function drawGardenPad(g, x, y, r) {
  const depth = Math.round(r * .43);
  farmOval(g, x, y + 1, r + 1, depth, PAL.gardenDeep);
  farmOval(g, x, y, r, depth, PAL.G);
  farmOval(g, x - 1, y - 1, r - 1, depth - 1, PAL.gardenMossLight);
  rect(g, x + 1, y - 1, r - 1, 1, PAL.h);
  rect(g, x + r - 2, y, 3, 1, PAL.gardenWater);
  px(g, x + r - 1, y + 1, PAL.gardenShallows);
}

function drawGardenLotus(g, x, y, height) {
  townPixelLine(g, x - 2, y, x, y - height, PAL.G);
  farmOval(g, x, y - height + 1, 4, 1, PAL.gardenBloomDark);
  rect(g, x - 3, y - height - 2, 7, 2, PAL.gardenBloom);
  rect(g, x - 2, y - height - 3, 5, 2, PAL.gardenBloomLight);
  px(g, x - 3, y - height - 3, PAL.sp2);
  px(g, x + 3, y - height - 3, PAL.sp2);
  px(g, x, y - height - 4, PAL.sp3);
  px(g, x, y - height - 2, PAL.y);
}

function drawGardenRootBed(g) {
  gardenClump(g, 46, 99, 21, 4, 64, PAL.gardenBankShade);
  gardenClump(g, 46, 98, 14, 3, 7, PAL.gardenBankGrass);
  for (const [x, y, w] of [[24, 100, 5], [30, 103, 6], [40, 102, 5], [54, 104, 4], [62, 101, 7], [69, 97, 4]]) {
    rect(g, x, y, w, 1, PAL.gardenBankGrass);
    rect(g, x + 1, y - 1, Math.max(2, w - 3), 1, PAL.gardenBankTuft);
    px(g, x + w - 1, y + 1, PAL.gardenBloomLight);
  }
}

function drawGardenBanks(g, R, dry) {
  rect(g, 0, 73, W, H - 73, PAL.gardenBankGrass);
  for (const [x, y, w, h] of [[21, 106, 51, 15], [116, 102, 47, 9], [74, 128, 55, 13], [157, 155, 20, 11], [16, 169, 30, 10]]) {
    gardenClump(g, x, y, w, h, x, y === 128 || dry && y === 102 ? PAL.gardenBankTuft : PAL.gardenBankShade);
  }
  for (let i = 0; i < 132; i++) {
    const x = Math.round(R() * 202), y = 76 + Math.floor(R() * 103);
    rect(g, x, y, 1 + Math.floor(R() * 4), 1, i % 3 === 0 ? PAL.gardenBankTuft : PAL.gardenBankShade);
    if (i % 5 === 0 && x < 110 && y > 91) px(g, x + 1, y + 2, i % 2 ? PAL.gardenBloomLight : PAL.sp3);
  }
  for (const [x, y] of [[15, 109], [29, 126], [53, 105], [66, 124], [81, 118], [124, 104],
    [135, 128], [160, 113], [169, 154], [25, 164], [74, 178], [137, 176]]) {
    rect(g, x - 3, y - 1, 8, 1, PAL.gardenBankShade);
    px(g, x - 2, y - 3, PAL.gardenBankShade); rect(g, x, y - 4, 1, 3, PAL.gardenBankTuft);
    px(g, x + 2, y - 3, PAL.gardenBankShade); px(g, x + 3, y - 2, PAL.gardenBankTuft);
  }
  for (let y = 85; y < H; y++) {
    const [, bank] = gardenBrook(y);
    rect(g, bank + 5, y, W - bank - 5, 1, dry ? PAL.gardenSand : PAL.gardenSandShade);
    if (y % 5 !== 1) continue;
    const tone = dry ? PAL.gardenSandShade : PAL.gardenStone;
    const raked = y >= 116 && y <= 131;
    rect(g, bank + 8, y, (raked ? 281 : W) - bank - 8, 1, tone);
    if (raked) drawGardenRakeTrack(g, y, tone);
  }
  for (const [x, y, w, h] of gardenPavers) {
    const tone = dry ? PAL.gardenSandShade : PAL.gardenStone;
    const reach = Math.round(w * .72);
    farmOval(g, x, y - 1, reach, 5, dry ? PAL.gardenSand : PAL.gardenSandShade);
    for (let dx = -reach; dx <= reach; dx++) {
      const curve = Math.round(4 * Math.sqrt(1 - (dx / reach) ** 2));
      if (dx < w * .3) px(g, x + dx, y + curve, tone);
      if (dx > -w * .35) px(g, x + dx, y - curve - 2, tone);
    }
    gardenRock(g, x, y, w, h, !dry, true);
  }
  drawGardenRootBed(g);
  mapContact(g, 214, 125, 19, 3, PAL.gardenSandShade, PAL.gardenStoneDark);
  mapContact(g, 182, 118, 16, 3, PAL.gardenMossDark, PAL.gardenStoneDark);
  for (let y = 132; y <= 173; y++) {
    const [a, b] = gardenPondSpan(clamp(y, 133, 171));
    rect(g, a - 3, y, b - a + 7, 1, y > 158 ? PAL.gardenMossDark : PAL.wd2);
    if (y < 133 || y > 171) continue;
    rect(g, a, y, b - a + 1, 1, PAL.gardenShallows);
    rect(g, a + 2, y, b - a - 3, 1, PAL.gardenWater);
    const middle = (a + b) / 2, d = (y - 152) / 17;
    const width = Math.round(104 * Math.sqrt(Math.max(0, 1 - d * d)));
    if (width) rect(g, middle - width / 2 + Math.sin(y * .27) * 2, y, width, 1, PAL.gardenDeep);
    if (y % 4 === 0) {
      px(g, a + 3, y, PAL.gardenWater); px(g, b - 4, y, PAL.gardenWater);
    }
  }
  for (let y = 86; y < H; y++) {
    const [a, b] = gardenBrook(y);
    rect(g, a - 3, y, b - a + 7, 1, PAL.gardenStoneDark);
    rect(g, a, y, b - a + 1, 1, PAL.gardenShallows);
    rect(g, a + 2, y, b - a - 3, 1, PAL.gardenWater);
    const width = Math.floor((b - a) * .46);
    const center = (a + b) / 2 + Math.sin(y * .12) * (b - a) * .16;
    rect(g, center - width * .5, y, width, 1, PAL.gardenDeep);
    if (y % 4 === 1) px(g, b + 2, y, PAL.gardenStoneLight);
  }
  gardenPondStones.forEach(stone => gardenRock(g, ...stone, !dry));
  gardenCrossing.forEach(stone => gardenRock(g, ...stone, !dry));
}

function drawGardenFence(g) {
  for (const [x, w] of [[134, 10], [148, 18], [183, 13], [222, 16]]) {
    gardenClump(g, x, 86, w, 2, x * .16, PAL.gardenMossDark);
    rect(g, x - w / 2, 87, w, 1, PAL.gardenMoss);
  }
  drawGardenGate(g);
  rect(g, 133, 62, 93, 22, PAL.gardenMossDark);
  for (let i = 5; i < 24; i++) {
    const x = 108 + i * 5, top = 63 + i % 3;
    const bottom = 85 + (i % 5 < 2 ? 1 : 0);
    rect(g, x, top, 4, bottom - top, i % 3 === 0 ? PAL.gardenMoss : PAL.gardenMossLight);
    rect(g, x + 3, top + 1, 1, bottom - top - 1, PAL.bb2);
    if (i % 3) rect(g, x + 1, top + 3, 1, 6, PAL.bm1);
    for (const y of [71 + i % 3, 79 + (i + 1) % 4]) {
      rect(g, x, y, 4, 1, PAL.gardenMossDark);
      px(g, x + 1, y + 1, PAL.bm1);
    }
  }
  rect(g, 131, 61, 99, 3, PAL.gardenMossDark);
  rect(g, 132, 61, 97, 1, PAL.bm1);
  rect(g, 133, 80, 93, 2, PAL.gardenMossDark);
  for (const x of [131, 146, 185, 225]) {
    rect(g, x, 60, 3, 28, PAL.gardenMossDark);
    rect(g, x, 61, 1, 23, PAL.gardenMossLight);
    for (const y of [65, 78]) {
      rect(g, x - 1, y, 5, 1, PAL.ck2);
      px(g, x + 2, y + 1, PAL.wd2);
    }
    rect(g, x - 1, 87, 5, 1, PAL.gardenMoss);
    px(g, x - 2, 86, PAL.gardenMossLight);
  }
}

function drawGardenTea(g) {
  for (let y = 35; y <= 64; y++) {
    const p = (y - 35) / 29, left = Math.round(243 - 29 * p ** 1.17);
    const course = Math.floor((y - 35) / 5);
    rect(g, left, y, W - left, 1, y > 55 ? PAL.seasonRoofShade : PAL.seasonRoofTile);
    rect(g, left, y, 2, 1, PAL.seasonRoofRidge);
    if ((y - 35) % 5 === 4) rect(g, left + 3, y, W - left - 3, 1, PAL.seasonRoofSeam);
    for (let x = 218 + course % 2 * 4; x + 3 < W; x += 9) {
      if (x < left + 4) continue;
      if ((y - 35) % 5 === 2) rect(g, x, y, 5, 1, PAL.seasonRoofLight);
      if ((y - 35) % 5 === 3) px(g, x + 6, y, PAL.seasonRoofSeam);
    }
  }
  rect(g, 236, 32, W - 236, 3, PAL.seasonRoofRidge);
  rect(g, 240, 32, W - 240, 1, PAL.seasonRoofLight);
  rect(g, 245, 34, W - 245, 1, PAL.seasonRoofShade);
  px(g, 236, 31, PAL.seasonRoofLight);
  rect(g, 211, 64, W - 211, 2, PAL.n);
  rect(g, 215, 64, W - 215, 1, PAL.seasonRoofLip);
  rect(g, 221, 66, W - 221, 2, PAL.wd3);
  for (let x = 226; x < W; x += 8) px(g, x, 67, PAL.wd1);
  rect(g, 229, 68, W - 229, 10, PAL.wd2);
  for (let x = 234; x < W; x += 7) {
    rect(g, x, 69, 6, 8, x % 2 ? PAL.rg7 : PAL.frm);
    rect(g, x, 73, 6, 1, PAL.gardenSandShade);
    px(g, x + 4, 76, PAL.rg7);
  }
  for (const x of [231, 259, 282, 310]) {
    rect(g, x, 67, 3, 17, PAL.wd3);
    rect(g, x, 71, 1, 12, PAL.wd1);
    px(g, x + 1, 68, PAL.T);
  }
  rect(g, 232, 77, W - 232, 3, PAL.T);
  rect(g, 233, 77, W - 233, 1, PAL.ck1);
  rect(g, 230, 80, W - 230, 3, PAL.wd2);
  rect(g, 231, 82, W - 231, 1, PAL.wd3);
  rect(g, 231, 83, W - 231, 2, PAL.gardenStoneDark);
  rect(g, 233, 83, W - 233, 1, PAL.gardenStone);
  rect(g, 253, 85, 36, 2, PAL.gardenStone);
  rect(g, 250, 87, 41, 1, PAL.gardenStoneLight);
  rect(g, 251, 88, 39, 2, PAL.gardenStoneDark);
  for (let x = 242; x < W; x += 11) {
    rect(g, x, 78, 1, 2, PAL.wd2);
    if (x % 3) px(g, x + 3, 81, PAL.T);
  }
  rect(g, 284, 74, 12, 3, PAL.n); rect(g, 284, 74, 12, 1, PAL.o);
  drawGardenKettle(g);
}

function drawGardenKettle(g) {
  pixCircle(g, 290, 69, 4, PAL.n);
  pixCircle(g, 290, 69, 3, PAL.o);
  px(g, 288, 67, PAL.m);
  rect(g, 285, 68, 2, 1, PAL.n); px(g, 285, 67, PAL.n);
  rect(g, 289, 64, 3, 1, PAL.n); px(g, 290, 63, PAL.n);
  px(g, 289, 65, PAL.n); px(g, 291, 65, PAL.n);
}

function drawGardenTeaGlow(g, strength) {
  if (strength < .02) return;
  g.save();
  for (let x = 255; x < W; x += 7) {
    g.globalAlpha = strength * (.57 - Math.abs(x - 275) * .006);
    for (let px0 = x; px0 < x + 6; px0++) {
      if ((px0 >= 259 && px0 < 262) || (px0 >= 282 && px0 < 296) || (px0 >= 310 && px0 < 313)) continue;
      rect(g, px0, 70, 1, 3, PAL.y);
      if (px0 < 264 || px0 > 280) rect(g, px0, 74, 1, 3, PAL.y);
    }
  }
  g.restore();
}

function inGardenPond(x, y) {
  if (y < 133 || y > 171) return false;
  const [a, b] = gardenPondSpan(y);
  return x >= a && x <= b;
}

function createGardenEffects() {
  return { cloudCover: 0, flow: 0, petals: [], petalWait: .2, rings: [], ringWait: .3, drips: [], dripWait: .1,
    padDips: gardenPads.map(() => 0), tea: 0, feed: 0, feedSound: false, chain: [], chainWait: .16, stepTracks: new WeakMap(),
    butterfly: null, butterflyWait: rand(9, 15), teaGuests: gardenTeaSpots.map(() => null),
    teaFootfalls: new WeakMap(), teaPourCup: 0, ...createGardenProps() };
}

function updateGardenEffects(dt, fx, byId, pets, t, clock) {
  const e = fx.environment, rain = byId.rain.on ? 1 : 0;
  const wind = byId.wind.vis;
  if (byId.knock.on && !e.shishiOn) byId.knock.kph = 1.2;
  e.shishiOn = byId.knock.on;
  const treeTime = t * gardenTreeWindRate;
  fx.petSway = Math.round(clamp((2.1 * Math.sin(treeTime * 1.46) + .48 * Math.sin(treeTime * .81 + .7)) * wind, -2, 2));
  e.cloudCover = lerp(e.cloudCover, rain, 1 - Math.exp(-dt / (rain ? 2.45 : 3.05)));
  e.flow += dt * (2 + byId.stream.vis * 13 + fx.rainI * 3);
  const petalWind = wind * (fx.season.spring + fx.season.autumn*.65);
  if (petalWind > .13 && (e.petalWait -= dt) <= 0 && e.petals.length < 24) {
    e.petalWait = rand(.55, .95) / petalWind;
    e.petals.push({ x: rand(7, 96), y: rand(39, 60), v: rand(9, 17), p: rand(TAU), floor: rand(111, 168), age: 0 });
  }
  for (const p of e.petals) {
    if (p.surface === 'brook') {
      p.y += dt * (4 + byId.stream.vis * 15 + fx.rainI * 4);
      const [a, b] = gardenBrook(p.y);
      p.x = lerp(a, b, clamp(p.lane + .06 * Math.sin(p.y * .2 + p.p), .06, .94));
    } else if (p.surface === 'pond') {
      p.age += dt;
      p.x = Math.min(gardenPondSpan(p.y)[1] - 1, p.x + dt * 2.4);
    } else if (p.surface === 'ground') p.age += dt;
    else {
      p.y = Math.min(p.floor, p.y + p.v * dt);
      p.x += (13 + 7 * Math.sin(p.p + p.y * .085) + 9 * fx.rainI) * dt;
      if (p.y >= p.floor) {
        const [a, b] = gardenBrook(p.y);
        if (p.y >= 86 && p.x >= a && p.x <= b) {
          p.surface = 'brook';
          p.lane = clamp((p.x - a) / (b - a), .08, .92);
        } else p.surface = inGardenPond(p.x, p.y) ? 'pond' : 'ground';
      }
    }
  }
  e.petals = e.petals.filter(p => p.age < 2.5 && p.x < W && p.y < H);
  if (fx.rainI > .13 && (e.ringWait -= dt) <= 0) {
    e.ringWait = rand(.1, .22) / (.22 + fx.rainI);
    const y = rand(137, 169), [a, b] = gardenPondSpan(y);
    e.rings.push({ x: rand(a + 4, b - 4), y, age: 0 });
  }
  if (fx.rainI > .24 && (e.dripWait -= dt) <= 0) {
    e.dripWait = rand(.22, .5) / (.4 + fx.rainI);
    e.drips.push({ x: pick([233, 252, 276, 299, 316]), age: 0 });
  }
  for (const p of e.rings) p.age += dt;
  for (const p of e.drips) p.age += dt;
  e.rings = e.rings.filter(p => p.age < .44);
  e.drips = e.drips.filter(p => p.age < .86);
  updateGardenLife(dt, fx, byId);
  updateGardenButterfly(dt, fx, pets, clock, rain);
  updateGardenAccents(dt, fx, byId, pets);
  updateGardenProps(dt, fx, byId, pets, t);
}

function drawGardenPetal(g, p) {
  const x = Math.round(p.x), y = Math.round(p.y);
  px(g, x, y, p.age > 1.35 ? PAL.gardenBloom : PAL.gardenBloomLight);
  if (!p.age && Math.sin(p.p + p.y * .9) > .1) px(g, x + 1, y, PAL.sp3);
}

function drawGardenPondMotion(g, fx, t) {
  g.save();
  g.clip(gardenPondClip);
  const e = fx.environment;
  const winter=fx.season.snowCover;
  if(winter>.30) for(let y=134;y<171;y++) {
    const [left,right]=gardenPondSpan(y);
    const reach=Math.round(winter*(1.8+1.4*Math.sin(y*.68)));
    if(y%6<4)rect(g,left,y,reach,1,y%5?PAL.farmSnowSlope:PAL.farmSnow);
    if(y%7<4)rect(g,right-reach,y,reach,1,PAL.farmSnowSlope);
  }
  for (let i = 0; i < 14; i++) {
    const y = 137 + i * 2, [a, b] = gardenPondSpan(y);
    const width = 4 + i * 7 % 15, x = a + 8 + ((i * 29 + t * 2.7) % Math.max(1, b - a - 18));
    rect(g, x, y, width, 1, i % 4 === 0 ? PAL.gardenShallows : PAL.gardenWater);
    if (i < 6) rect(g, a + 5 + i * 3, y, width * .74, 1, i % 3 === 0 ? PAL.gardenBloom : PAL.gardenWater);
  }
  for (const k of fx.koi) {
    koi(g, k, t);
    const side = Math.cos(k.a) >= 0 ? 1 : -1;
    rect(g, k.x - side * 6 - 1, k.y + 2, 3, 1, PAL.gardenWater);
  }
  for (const p of e.petals) if (p.surface === 'pond') drawGardenPetal(g, p);
  for (const p of e.rings) {
    const r = p.age * (p.landing ? 18 : 12);
    px(g, Math.round(p.x - r), Math.round(p.y), PAL.gardenShallows);
    px(g, Math.round(p.x + r), Math.round(p.y), PAL.gardenShallows);
    if (p.age < .24) rect(g, p.x - r * .55, p.y - 1, Math.round(r * 1.1) + 1, 1, PAL.gardenShallows);
    if (p.landing && p.age < .17) {
      px(g, p.x - 2 - p.age * 16, p.y - 2, PAL.L);
      px(g, p.x + 2 + p.age * 16, p.y - 3, PAL.gardenShallows);
    }
  }
  g.restore();
  gardenPads.forEach(([x, y, r], i) => drawGardenPad(g, x, y + gardenPadOffset(e, i), r));
  gardenLotuses.forEach(lotus => drawGardenLotus(g, ...lotus));
  gardenPondStones.forEach(stone => gardenRock(g, ...stone, fx.wet > .5));
}

function drawGardenBrookMotion(g, fx, stream) {
  const phase = fx.environment.flow;
  g.save();
  g.clip(gardenBrookClip);
  for (let i = 0; i < 25; i++) {
    const speed = .67 + (i % 4) * .21;
    const y = Math.round(86 + (i * 9.7 + phase * speed) % 94);
    const [a, b] = gardenBrook(y);
    const lane = .14 + (i * 7 % 9) * .09;
    const x = Math.round(lerp(a, b, lane));
    if (stream.vis < .12 && i % 3) continue;
    const extent = 1 + Math.floor((y - 86) / 31);
    const [c, d] = gardenBrook(y + extent);
    const color = i % 4 === 0 && stream.vis > .25 ? PAL.gardenShallows : PAL.gardenWater;
    townPixelLine(g, x, y, Math.round(lerp(c, d, lane)), y + extent, color);
    if (i % 5 === 0 && y > 112) rect(g, x - 1, y, 3, 1, color);
  }
  for (const p of fx.environment.petals) if (p.surface === 'brook') drawGardenPetal(g, p);
  g.restore();
  gardenCrossing.forEach(stone => gardenRock(g, ...stone, fx.wet > .5));
}

function drawGardenWeather(g, fx) {
  for (const p of fx.environment.petals) {
    if (!p.surface || p.surface === 'ground') drawGardenPetal(g, p);
  }
  for (const p of fx.environment.drips) {
    const flight = p.age - .19, y = 66 + flight * flight * 81;
    if (flight < 0) px(g, p.x, 66, PAL.L);
    else if (y < 96) rect(g, p.x, y, 1, 2, PAL.gardenShallows);
    else if (p.age < .86) rect(g, p.x - 1, 96, 3, 1, PAL.m);
  }
}

function gardenCasterHit(id, x, y) {
  return x >= 0 && x < W && !!GARDEN.casters.find(c => c.id === id)?.own[y * W + x];
}

function gardenWaterObstacles(firstY, lastY, span) {
  const blocks = [];
  for (let y = firstY; y <= lastY; y += 6) {
    const bottom = Math.min(y + 5, lastY);
    let left = W, right = 0;
    for (let row = y; row <= bottom; row++) {
      const [a, b] = span(row);
      left = Math.min(a, left);
      right = Math.max(b, right);
    }
    blocks.push({ x: left - 2, y, w: right - left + 4, h: bottom - y + 1 });
  }
  return blocks;
}
