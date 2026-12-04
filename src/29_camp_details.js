'use strict';

const campTents = [
  { id: 'tentL', x: 55, y: 128, w: 48, h: 32, cloth: 'ct2', panel: 'ct1', seam: 'e', wet: 'rg1', rollWidth: 9 },
  { id: 'tentR', x: 264, y: 130, w: 48, h: 31, cloth: 'ck2', panel: 'q', seam: 'sn2', wet: 'wd1', rollWidth: 8 },
];
const campLogs = [{ id: 'logL', x: 129, y: 150 }, { id: 'logR', x: 191, y: 150 }];
const campSeats = campLogs.map(({ id, x, y }, i) => ({
  caster: id, x, y: y - 4, facing: i ? -1 : 1, approach: { x, y: y - 9 }, hit: [x - 11, y - 8, x + 11, y + 1],
}));
const campOwl = { x: 43, y: 84 };
const campBushes = [{ id: 'bushL', x: 99, y: 117 }, { id: 'bushR', x: 301, y: 129 }];
const campReeds = [[8, 148], [25, 155], [44, 152], [85, 155], [111, 158], [165, 155], [214, 155], [236, 154], [285, 155], [312, 151]];
const campLanterns = [{ id: 'lanternL', x: 79, y: 129, puddle: 1 }, { id: 'lanternR', x: 240, y: 131, puddle: 2 }];
const campKettle = { id: 'kettleTable', x: 180, y: 137 };
const campTrailSign = { id: 'trailSign', x: 135, y: 111 };
const campSupplies = { id: 'campSupplies', x: 226, y: 124 };
const campForagePatches = [{ x: 32, y: 114 }, { x: 286, y: 116 }];
const campPinecone = { x: campForagePatches[1].x, y: campForagePatches[1].y };
const campFernPatches = [[118, 105, 1], [151, 104, -1]];
const campFernFronds = [
  [[0, -1], [-1, -2], [-3, -3], [-5, -4], [-7, -5], [-8, -5]],
  [[0, -1], [1, -2], [3, -4], [5, -5], [7, -6], [8, -6]],
  [[0, -2], [-1, -3], [-1, -5], [-1, -7], [0, -9], [1, -10]],
];

function drawCampFerns(g, wind, t) {
  for (const [x, y, dir] of campFernPatches) {
    const bend = Math.round(wind * (1.25 + Math.sin(t * 1.7 + x) * .35));
    farmOval(g, x + dir, y, 9, 1, PAL.G);
    px(g, x, y - 1, PAL.a);
    for (const [j, frond] of campFernFronds.entries()) {
      let lastX = x, lastY = y;
      for (const [i, [dx, dy]] of frond.entries()) {
        const xx = x + dx * dir + (i >= 4 ? bend : 0), yy = y + dy;
        const lower = i < 4;
        px(g, Math.round((lastX + xx) / 2), Math.round((lastY + yy) / 2), PAL.G);
        if (i > 0 && i < 5) {
          rect(g, xx - dir - 1, yy - 1, 2, 1, j === 2 ? PAL.h : PAL.u);
          px(g, xx + dir, yy + 1, PAL.h);
          if (lower) px(g, xx, yy + 1, PAL.a);
        }
        px(g, xx, yy, lower ? PAL.u : PAL.I);
        lastX = xx;
        lastY = yy;
      }
    }
    const curl = x - dir * 10;
    rect(g, curl, y - 3, 1, 4, PAL.G);
    rect(g, curl - dir, y - 5, 2, 1, PAL.J);
    px(g, curl - dir * 2, y - 4, PAL.I);
    px(g, curl - dir, y - 3, PAL.h);
  }
}

function drawCampTrailSign(g, { x, y }) {
  rect(g, x - 1, y - 12, 3, 12, PAL.wd3);
  rect(g, x - 1, y - 11, 1, 10, PAL.wd2);
  rect(g, x - 5, y - 11, 10, 5, PAL.wd3);
  rect(g, x - 5, y - 11, 9, 4, PAL.wd2);
  rect(g, x - 4, y - 11, 9, 1, PAL.T);
  rect(g, x + 4, y - 10, 2, 3, PAL.wd2);
  px(g, x + 6, y - 9, PAL.T);
  rect(g, x - 2, y - 9, 5, 1, PAL.ck1);
  px(g, x + 1, y - 10, PAL.ck1);
  px(g, x + 1, y - 8, PAL.ck1);
}

function drawCampSupplies(g, { x, y }) {
  for (const [dx, dy] of [[-8, -3], [-5, -3], [-7, -6]]) {
    rect(g, x + dx, y + dy, 8, 3, PAL.wd3);
    rect(g, x + dx + 1, y + dy, 6, 1, PAL.wd2);
    rect(g, x + dx, y + dy, 2, 2, PAL.T);
    px(g, x + dx + 1, y + dy + 1, PAL.ck1);
  }
  rect(g, x + 1, y - 9, 7, 8, PAL.se2);
  rect(g, x, y - 7, 9, 7, PAL.se2);
  rect(g, x + 1, y - 8, 7, 7, PAL.se1);
  rect(g, x + 2, y - 4, 5, 3, PAL.fb1);
  rect(g, x + 2, y - 4, 5, 1, PAL.fn2);
  px(g, x + 4, y - 3, PAL.T);
  rect(g, x, y - 11, 9, 3, PAL.wd3);
  rect(g, x + 1, y - 11, 8, 2, PAL.st3);
  rect(g, x + 2, y - 11, 1, 3, PAL.wd2);
  rect(g, x + 6, y - 11, 1, 3, PAL.wd2);
  px(g, x + 8, y - 10, PAL.ck1);
}

function drawCampLantern(g, { x, y }) {
  farmOval(g, x, y, 4, 1, PAL.st2);
  rect(g, x - 1, y - 11, 3, 1, PAL.dk2);
  px(g, x - 2, y - 10, PAL.wd2);
  px(g, x + 2, y - 10, PAL.wd2);
  rect(g, x - 3, y - 9, 7, 2, PAL.dk2);
  rect(g, x - 2, y - 9, 5, 1, PAL.br1);
  rect(g, x - 2, y - 7, 5, 5, PAL.wd3);
  rect(g, x - 1, y - 7, 3, 5, PAL.townShade);
  px(g, x - 1, y - 6, PAL.st3);
  rect(g, x - 3, y - 2, 7, 2, PAL.dk2);
  rect(g, x - 2, y - 2, 5, 1, PAL.ck2);
}

function drawCampKettleTable(g, { x, y }) {
  rect(g, x - 6, y - 5, 2, 5, PAL.wd3);
  rect(g, x + 5, y - 5, 2, 5, PAL.wd3);
  rect(g, x - 5, y - 3, 11, 1, PAL.wd2);
  rect(g, x - 8, y - 7, 17, 3, PAL.wd2);
  rect(g, x - 7, y - 7, 15, 1, PAL.T);
  rect(g, x - 1, y - 17, 4, 1, PAL.dk2);
  px(g, x - 2, y - 16, PAL.dk2);
  px(g, x + 3, y - 16, PAL.dk2);
  rect(g, x - 3, y - 15, 7, 2, PAL.townShade);
  rect(g, x - 4, y - 13, 9, 5, PAL.se2);
  rect(g, x - 3, y - 14, 7, 5, PAL.frm);
  rect(g, x - 3, y - 10, 7, 1, PAL.fb1);
  px(g, x - 2, y - 13, PAL.w);
  rect(g, x + 4, y - 12, 2, 2, PAL.se1);
  rect(g, x + 5, y - 14, 2, 2, PAL.fb1);
  px(g, x + 6, y - 14, PAL.frm);
  rect(g, x - 7, y - 11, 3, 1, PAL.d);
  rect(g, x - 8, y - 10, 4, 1, PAL.frm);
  rect(g, x - 7, y - 9, 3, 2, PAL.rg7);
  px(g, x - 8, y - 9, PAL.townShade);
  px(g, x - 5, y - 8, PAL.st3);
}

function drawCampPinecone(g, x, y) {
  rect(g, x - 1, y - 3, 3, 2, PAL.wd2);
  rect(g, x - 2, y - 1, 5, 2, PAL.wd3);
  px(g, x - 1, y - 2, PAL.T);
  px(g, x + 1, y - 1, PAL.wd1);
}

function drawCampForage(g) {
  for (const [i, { x, y }] of campForagePatches.entries()) {
    farmOval(g, x - 2, y + 1, 10, 2, PAL.u);
    farmTuft(g, x - 9, y - 1, 4, PAL.I);
    for (const [dx, dy, size] of [[-6, 0, 2], [-2, -2, 3], [3, 0, 2]]) {
      const top = y + dy - size;
      rect(g, x + dx, top + 1, 1, size, PAL.rg7);
      rect(g, x + dx - size + 1, top, size * 2 - 1, 2, i ? PAL.T : PAL.ct2);
      if (size === 3) rect(g, x + dx - 1, top - 1, 3, 1, i ? PAL.ck1 : PAL.ct1);
      px(g, x + dx - 1, top, PAL.sn2);
    }
    drawCampPinecone(g, x + 7, y + 1);
  }
}

function campBankY(x) {
  return Math.round(158 + 2 * Math.sin(x * .035 + .4) + 1.7 * Math.sin(x * .075));
}

function drawCampBranch(g, points) {
  for (let i = 1; i < points.length; i++) {
    const [x0, y0, width0] = points[i - 1], [x1, y1, width1] = points[i];
    const steps=Math.max(1,Math.abs(x1-x0),Math.abs(y1-y0));
    for (let step=0;step<=steps;step++) {
      const p=step/steps,x=Math.round(lerp(x0,x1,p));
      const width = Math.round(lerp(width0, width1, p));
      const top = Math.round(lerp(y0, y1, p) - (width - 1) / 2);
      rect(g, x, top, 1, width, PAL.wd3);
      if (width > 1) px(g, x, top, x % 6 < 4 ? PAL.wd1 : PAL.wd2);
      if (width > 3) px(g, x, top + 1 + (x % 3 === 0 ? 1 : 0), PAL.wd2);
    }
  }
}

function drawCampOwlBranch(g,winter=0,snow=0) {
  drawCampBranch(g, [[27, 89, 3], [30, 84, 3], [34, 80, 2], [38, 78, 1]]);
  drawCampBranch(g, [[47, 81, 3], [51, 82, 2], [55, 81, 1], [58, 79, 1]]);
  drawCampBranch(g, [[18, 93, 7], [23, 91, 6], [29, 88, 5], [35, 84, 4],
    [40, 82, 4], [46, 82, 3], [51, 80, 2], [55, 77, 2], [58, 75, 1]]);
  if(snow>.38)townPixelLine(g,19,90,38,82,PAL.farmSnowSlope);
  if(snow>.51)townPixelLine(g,40,79,49,79,PAL.farmSnow);
  if(snow>.67)townPixelLine(g,52,77,57,74,PAL.farmSnowSlope);
  if(winter<.5) {
    farmOval(g, 36, 78, 4, 2, PAL.G);
    rect(g, 34, 77, 3, 1, PAL.h);
    farmOval(g, 54, 76, 5, 2, PAL.G);
    rect(g, 53, 75, 4, 1, PAL.u);
    rect(g, 56, 78, 4, 1, PAL.u);
  }
}

function drawCampFir(g, x, base, height, spread, shade, lit) {
  rect(g, x - 1, base - 7, 2, 7, PAL.campFirShade);
  for (let tier = 2; tier >= 0; tier--) {
    const top = base - height + Math.round(tier * height * .25);
    const bottom = base - Math.round((2 - tier) * height * .25);
    const width = spread * (.62 + tier * .18);
    for (let y = top; y < bottom; y++) {
      const half = Math.round(width * (y - top + 1) / (bottom - top));
      const branch = y % 5 === 1 && half > 3 ? 1 : 0;
      rect(g, x - half - branch, y, half * 2 + branch + 1, 1, shade);
      if (half > 2 && y < bottom - 2) rect(g, x - half + 1, y, half - 1, 1, lit);
      if (half > 1 && y < bottom-1) {
        const shoulder=(y-top)/(bottom-top);
        if(shoulder<.65 || y%5===1) {
          rect(g,x-half+1,y,Math.max(1,Math.round(half*.81)),1,PAL.campPineDust);
          px(g,x,y,PAL.campPineShoulder);
        }
      }
    }
  }
}

function drawCampLandscape(g, R, dry) {
  // Distant treetops keep a little of the sky color, with larger, stepped branches in front.
  for (const [base, spacing, height, color] of [[83, 12, 19, PAL.campFarPine], [97, 18, 27, PAL.campMidPine]]) {
    for (let x = -9; x < W + 12; x += spacing) {
      pine(g, x + Math.round(R() * 7), base + Math.round(R() * 3), height + Math.round(R() * 13), color);
    }
  }
  rect(g, 0, 97, W, 3, PAL.campDistanceFloor);
  for (let x = 4; x < W; x += 6) rect(g, x, 96, 3, 1, PAL.campDistanceFloor);
  for (let x = -8; x < W + 10; x += 14 + Math.round(R() * 13)) {
    const height = 25 + Math.round(R() * 20), spread = 7 + Math.round(R() * 7);
    drawCampFir(g, x, 102 + Math.round(R() * 4), height, spread, PAL.campFirShade, PAL.campFirLight);
  }
  rect(g, 0, 100, W, 60, dry ? PAL.campGrass : PAL.campGrassDark);
  for (const [x, y, w, h] of [[24, 116, 42, 7], [94, 128, 47, 9], [160, 139, 47, 12], [243, 139, 47, 10], [302, 112, 26, 7]]) {
    farmOval(g, x, y, w, h, dry ? PAL.campGrassLight : PAL.campGrass);
  }
  for (const [x, y, w, h] of [[55, 131, 27, 5], [264, 133, 27, 6], [161, 140, 25, 8]]) {
    farmOval(g, x, y, w, h, PAL.campEarthShade);
    farmOval(g, x - 2, y - 1, w - 5, h - 2, dry ? PAL.campEarth : PAL.campEarthShade);
    for (let dx = -w; dx < w; dx += 3 + Math.round(R() * 4)) {
      const edge = Math.floor(h * Math.sqrt(1 - (dx / w) ** 2));
      rect(g, x + dx, y + edge, 1 + Math.round(R() * 2), 1, dry ? PAL.campGrass : PAL.campGrassDark);
      if (edge > 2) px(g, x + dx, y + edge - 2, dry ? PAL.q : PAL.ck1);
    }
  }
  for (let i = 0; i < 108; i++) {
    const x = Math.round(R() * W), y = 105 + Math.floor(R() * 52);
    if ((x > 125 && x < 192 && y > 131) || y > campBankY(x) - 2) continue;
    rect(g, x, y, 1 + Math.floor(R() * 3), 1, i % 4 ? PAL.campGrassDark : PAL.campGrassLight);
  }
  for (let x = 0; x < W; x++) {
    const y = campBankY(x);
    rect(g, x, y - 2, 1, 2, PAL.campEarthShade);
    rect(g, x, y, 1, H - y, dry ? PAL.fb1 : PAL.fb2);
    rect(g, x, y + 4, 1, H - y - 4, dry ? PAL.se1 : PAL.se2);
    if (x % 19 >= 2 && x % 19 <= 8) px(g, x, y + 1, PAL.fn2);
    if ((x + 5) % 34 < 9 && y + 10 < H) px(g, x, y + 10, dry ? PAL.fb1 : PAL.fb2);
  }
  for (const [x, y, w] of [[19, 111, 12], [301, 111, 14], [55, 128, 27], [264, 130, 27], [129, 150, 14],
    [191, 150, 14], [99, 117, 13], [301, 129, 12], [160, 137, 15],
    [campTrailSign.x, campTrailSign.y, 4], [campSupplies.x, campSupplies.y, 11]]) {
    mapContact(g, x, y, w, 3, PAL.campGrassDark, PAL.campGroundContact);
  }
  for (const [x, y] of campReeds) {
    farmOval(g, x, y, 5, 1, PAL.campReed);
    for (const dx of [-3, 0, 3]) farmTuft(g, x + dx, y - 1, 3, PAL.campReed);
  }
  for (const [x, y, w] of [[15, 153, 4], [36, 158, 4], [77, 153, 6], [115, 157, 4], [207, 157, 5], [253, 157, 6], [276, 157, 4]]) {
    farmOval(g, x, y, w, 2, PAL.townShade);
    rect(g, x - w + 1, y - 1, w, 1, PAL.st3);
  }
}

function drawCampDoor(g, tent, color) {
  const { x, y } = tent;
  for (let row = 0; row < 15; row++) {
    const half = Math.max(1, Math.round((row + 1) * .55));
    rect(g, x - half, y - 15 + row, half * 2 + 1, 1, color);
  }
}

function campTentHalfWidth(tent, row) {
  return Math.max(1, Math.round((row + 1) / tent.h * tent.w / 2));
}

function drawCampTent(g, tent, dry) {
  const { x, y, w, h, cloth, panel, seam, wet, rollWidth } = tent;
  const warm=tent.id==='tentL';
  const face=warm?(dry?PAL.campSnowTentWarm:PAL.campSnowTentShade):(dry?PAL.campSnowTentLight:PAL.campSnowTentOchre);
  const side=warm?(dry?PAL.campSnowTentShade:PAL.campSnowTentDark):PAL.campSnowTentOchre;
  for (let row = 0; row < h; row++) {
    const half = campTentHalfWidth(tent, row), yy = y - h + row;
    const fold = Math.round(half * .48);
    rect(g, x - half, yy, half * 2 + 1, 1, row<3?side:PAL.wd3);
    if (half < 2) continue;
    rect(g, x - half + 1, yy, half + fold - 1, 1, face);
    rect(g, x + fold, yy, half - fold, 1, side);
    if (row > 3 && row < h - 1) px(g, x - half + 2, yy, dry&&warm?PAL.campSnowTentSeam:face);
    if (row % 4 < 2 && fold > 1) px(g, x + fold, yy, side);
  }
  drawCampDoor(g, tent, PAL.dk2);
  for (let row = 2; row < 15; row++) {
    const half = Math.round((row + 1) * .55);
    px(g, x - half - 1, y - 15 + row, PAL[dry ? seam : cloth]);
    if (row % 3 === 0) px(g, x + half + 1, y - 15 + row, PAL.wd1);
  }
  const rollX = x - Math.floor((rollWidth - 1) / 2), rollY = y - 19;
  rect(g, rollX, rollY + 1, rollWidth, 2, PAL[dry ? cloth : wet]);
  rect(g, rollX + 1, rollY, rollWidth - 2, 1, PAL[dry ? seam : panel]);
  px(g, rollX, rollY + 1, PAL[dry ? panel : cloth]);
  px(g, rollX + rollWidth - 1, rollY + 1, PAL[dry ? panel : cloth]);
  rect(g, rollX + 1, rollY + 3, rollWidth - 2, 1, PAL.wd3);
  for (const tieX of [rollX + 2, rollX + rollWidth - 3]) {
    rect(g, tieX, rollY, 1, 4, PAL.wd2);
    px(g, tieX, rollY + 1, PAL.rg7);
  }
  rect(g, x - 7, y - 1, 15, 1, PAL.wd2);
  for (const side of [-1, 1]) {
    rect(g, x + side * (w / 2 + 2), y - 1, 2, 2, PAL.n);
    rect(g, x + side * (w / 2 + 1), y - 2, 2, 1, PAL.st1);
  }
}

function maskCampTent(g, tent) {
  drawCampTent(g, tent, true);
  g.save();
  g.globalCompositeOperation = 'destination-out';
  drawCampDoor(g, tent, '#000');
  g.restore();
}

function drawCampLog(g, { x, y }) {
  rect(g, x - 10, y - 5, 20, 4, PAL.wd3);
  rect(g, x - 9, y - 6, 18, 2, PAL.wd1);
  rect(g, x - 6, y - 6, 11, 1, PAL.T);
  rect(g, x - 9, y - 3, 14, 1, PAL.B);
  rect(g, x - 10, y - 1, 20, 1, PAL.dk2);
  farmOval(g, x + 9, y - 3, 3, 3, PAL.wd2);
  farmOval(g, x + 9, y - 3, 2, 2, PAL.T);
  px(g, x + 9, y - 3, PAL.wd3);
  px(g, x - 8, y - 4, PAL.u);
}

function drawCampBush(g, { x, y }) {
  for (const [dx, dy, w, h] of [[-7, -4, 6, 4], [1, -6, 9, 6], [8, -3, 6, 4]]) {
    farmOval(g, x + dx, y + dy, w, h, PAL.a);
    farmOval(g, x + dx - 1, y + dy - 1, w - 1, h - 1, PAL.G);
    farmOval(g, x + dx - 2, y + dy - 3, w - 3, h - 2, PAL.campShrubDust);
    rect(g, x + dx - 3, y + dy - 3, 3, 1, PAL.campShrubDust);
  }
  for (const dx of [-7, 1, 8]) px(g, x + dx, y - 5 - Math.abs(dx % 3), dx === 1 ? PAL.ck1 : PAL.I);
}
