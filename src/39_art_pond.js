'use strict';

const pondPierY = 156;
const pondBridge = { x: 181, far: 86, near: pondPierY };
const pondFieldBack = 67, pondFieldFront = 88;
const pondFieldWalkTop = 75;
const pondWheel = { x: 274, y: 111, rx: 16, ry: 17, water: 134 };
const pondTroughEnd = 311;
const pondInletTop = pondFieldFront, pondInletBottom = 96;
const pondLantern = { x: 218, top: 125, foot: 157 };
const pondWillow = { x: 57, y: 153 };
const pondFrogPads = [[145, 112, 8], [229, 120, 9]];
const pondFarmhouse = { x: 213, base: 69 };
const pondFarmhouseChimney = { x: pondFarmhouse.x + 4, y: pondFarmhouse.base - 22 };
const pondFarmhouseWindows = [
  { x: pondFarmhouse.x - 7, y: pondFarmhouse.base - 9, level: .82, side: false },
  { x: pondFarmhouse.x + 4, y: pondFarmhouse.base - 9, level: .91, side: false },
  { x: pondFarmhouse.x + 14, y: pondFarmhouse.base - 8, level: .53, side: true },
];

function pondBridgeEdge(y) {
  const p = clamp((y - pondBridge.far) / (pondBridge.near - pondBridge.far), 0, 1);
  const width = Math.round(13 + p * 6);
  return [pondBridge.x - width, pondBridge.x + width];
}

function pondBankEdge(y) {
  if (y < 121) return -1;
  const p = clamp((y - 121) / 29, 0, 1);
  const reach = Math.sqrt(1 - (1 - p) ** 2) * 99;
  return Math.round(reach - Math.max(0, y - 145) * .88 + Math.sin((y - 121) * .43) * Math.min(3.6, (y - 121) * .5));
}

const pondWaterClip = new Path2D();
for (let y = 93; y < pondPierY; y++) {
  const [left, right] = pondBridgeEdge(y);
  const bank = pondBankEdge(y) + 1;
  pondWaterClip.rect(bank, y, left - bank - 2, 1);
  pondWaterClip.rect(right + 2, y, W - right - 2, 1);
}

const pondRidges = [
  [[0, 51], [25, 44], [51, 34], [65, 39], [88, 48], [113, 45], [142, 36], [159, 42], [179, 48], [205, 54], [223, 52], [257, 38], [277, 43], [298, 49], [320, 43]],
  [[0, 60], [28, 58], [57, 45], [76, 49], [94, 57], [116, 55], [137, 49], [162, 51], [187, 59], [205, 56], [228, 47], [246, 51], [270, 58], [286, 56], [320, 51]],
  [[0, 64], [33, 58], [57, 59], [85, 64], [110, 60], [128, 55], [143, 57], [174, 64], [202, 61], [229, 58], [255, 62], [279, 59], [300, 56], [320, 62]],
];

function pondRidge(x, row) {
  const points = pondRidges[row], right = points.findIndex(([sx], i) => i && sx >= x);
  if (right < 1) return points.at(-1)[1];
  const [a, ay] = points[right - 1], [b, by] = points[right];
  const p = clamp((x - a) / (b - a), 0, 1);
  return Math.round(lerp(ay, by, lerp(p, smooth01(p), row ? .66 : .28)) + Math.sin(x * .29 + row) * .54);
}

function drawPondDistance(g) {
  for (const [row, color] of [PAL.pondHaze, PAL.pondHill, PAL.pondFoothill].entries()) {
    for (let x = 0; x < W; x++) {
      const top = pondRidge(x, row);
      if (top >= 70) continue;
      rect(g, x, top, 1, 70 - top, color);
      const shoulder = Math.max(0, Math.sin(x * .096 + row * 1.6));
      if (shoulder > .36) {
        const depth = 2 + Math.round(shoulder * (7 - row * 2));
        rect(g, x, top + 2, 1, depth, [PAL.gardenPines, PAL.pondHaze, PAL.pondHill][row]);
      }
    }
  }
  const R = seeded(910);
  for (const [depth, shade, trim] of [[0, PAL.pondFoothill, PAL.pondHill], [1, PAL.pondForest, PAL.pondFoothill]]) {
    for (let x = -6 + depth * 2; x < W + 9; x += 5 + Math.floor(R() * 10)) {
      const height = 5 + Math.floor(R() * (depth ? 8 : 6)), floor = 64 + depth * 5, top = floor - height;
      const width = 2 + Math.floor(R() * (depth ? 6 : 4));
      if (R() > .35) {
        gardenClump(g, x, top + 3, width, 3 + (height >> 3), x, shade);
        gardenClump(g, x - 2, top + 2, Math.max(1, width - 2), 2, x + 2, trim);
      } else {
        for (let y = 0; y < height - 1; y++) {
          const half = Math.max(1, Math.round(width * y / height));
          rect(g, x - half, top + y, half * 2 + 1, 1, shade);
          if (y % 3 === 0) px(g, x - half, top + y, trim);
        }
      }
      rect(g, x, floor - 5, 1, 5, shade);
    }
  }
  for (const [x, y, r] of [[110, 66, 14], [144, 67, 12], [183, 68, 16], [259, 67, 16], [302, 68, 18]]) {
    gardenClump(g, x, y, r, 3, x, PAL.pondForest);
  }
  drawPondFarmhouse(g);
}

function drawPondFarmhouse(g) {
  const { x, base } = pondFarmhouse;
  rect(g, x - 14, base - 2, 39, 2, PAL.pondForest);
  rect(g, x - 10, base - 13, 23, 12, PAL.studyPaper);
  rect(g, x + 9, base - 12, 10, 11, PAL.studyBrick);
  rect(g, x - 11, base - 2, 30, 2, PAL.studyEdge);
  for (let row = 0; row <= 6; row++) {
    const y = base - 19 + row;
    const left = x - 5 - Math.round(row * 1.5);
    const fold = x + 13 - Math.round(row * 2 / 3);
    const right = x + 13 + Math.round(row * 1.5);
    rect(g, left, y, fold - left + 1, 1, row < 5 ? PAL.seasonPondRoof : PAL.ct2);
    if (row === 1 || row === 3) rect(g, left + 2, y, fold - left - 3, 1, PAL.seasonPondRoof);
    rect(g, fold + 1, y, right - fold, 1, row < 3 ? PAL.seasonPondRoof : PAL.studyBrickShade);
  }
  townPixelLine(g, x + 13, base - 19, x + 22, base - 13, PAL.ct2);
  rect(g, x - 14, base - 13, 24, 1, PAL.wd2);
  rect(g, x + 10, base - 13, 13, 1, PAL.studyWalnut);
  rect(g, x + 3, base - 22, 3, 5, PAL.studyBrickShade);
  px(g, x + 3, base - 21, PAL.studyPaper);
  rect(g, pondFarmhouseChimney.x - 2, pondFarmhouseChimney.y, 5, 1, PAL.studyBrick);
  for (const w of pondFarmhouseWindows) {
    rect(g, w.x, w.y, 4, w.side ? 3 : 4, PAL.studyRoof);
    if (w.side) continue;
    px(g, w.x + 1, w.y + 1, PAL.A);
    rect(g, w.x, w.y + 4, 4, 1, PAL.studyOak);
  }
  rect(g, x - 1, base - 7, 4, 5, PAL.wd2);
  px(g, x + 1, base - 4, PAL.studyOak);
  rect(g, x + 20, base - 3, 15, 1, PAL.studyOak);
  for (const offset of [20, 25, 30, 35]) rect(g, x + offset, base - 4, 1, 4, PAL.wd2);
}

function drawPondFields(g) {
  rect(g, 0, pondFieldBack, W, pondFieldFront - pondFieldBack, PAL.pondWheatChaff);
  rect(g, 0, 83, W, 5, PAL.pondWheatEarth);
  const R = seeded(112);
  for (const [row, depth] of [70, 74, 78, 82, 87].entries()) {
    for (let x = -3 + row % 2 * 3; x < W; x += 7 + row) {
      const y = depth - Math.round(Math.sin(x * .018 + .7));
      const color = row < 2 || row === 4 ? PAL.pondWheatStem : PAL.pondWheatEarth;
      rect(g, x, y, 3 + Math.floor(R() * 4), 1, color);
    }
  }
  rect(g, 0, 88, W, 5, PAL.pondBank);
  for (let x = 0; x < W; x += 6 + Math.floor(R() * 12)) {
    rect(g, x, 89 + Math.floor(R() * 2), 2 + Math.floor(R() * 5), 1, R() > .42 ? PAL.pondBankShade : PAL.pondWheatChaff);
  }
  rect(g, 0, 91, W, 2, PAL.pondBankShade);
  rect(g, 0, 92, W, 1, PAL.studyWalnut);
  rect(g, pondBridge.x - 16, 83, 33, 7, PAL.pondMud);
  rect(g, pondBridge.x - 13, 84, 27, 4, PAL.studyOak);
  for (const dx of [-15, 14]) rect(g, pondBridge.x + dx, 86, 2, 5, PAL.pondBankShade);
}

function pondInletSpan(y) {
  const center = pondTroughEnd + 2 - Math.round((pondInletBottom - y) * .38);
  const half = y > 90 ? 4 : 3;
  return [center - half, center + half];
}

function pondInletHit(x, y) {
  if (y < pondInletTop || y > pondInletBottom) return false;
  const [left, right] = pondInletSpan(y);
  return x >= left && x <= right;
}

function pondFieldBottom(x) {
  if (x >= pondBridge.x - 16 && x <= pondBridge.x + 16) return 83;
  return pondFieldFront;
}

function drawPondGround(g) {
  rect(g, 0, 93, W, H - 93, PAL.pondWater);
  rect(g, 0, 93, W, 9, PAL.pondDeep);
  const R = seeded(802);
  for (let y = 97; y < pondPierY; y++) {
    const tone = y < 110 ? PAL.pondWater : y < 131 ? PAL.pondShallows : PAL.pondWater;
    if (y % 3 !== 1) for (let x = -8; x < W; x += 13 + Math.round(R() * 19)) {
      rect(g, x, y, 5 + Math.floor(R() * (6 + (y - 93) * .15)), 1, y >= 143 && R() > .48 ? PAL.pondDeep : tone);
    }
  }
  for (let y = 121; y < H; y++) {
    const edge = pondBankEdge(y);
    if (edge < 0) continue;
    rect(g, 0, y, edge + 1, 1, y < 127 ? PAL.pondBankShade : PAL.pondBank);
    rect(g, Math.max(0, edge - 5), y, Math.min(6, edge + 1), 1, PAL.pondBankShade);
    rect(g, Math.max(0, edge - 1), y, Math.min(2, edge + 1), 1, y % 5 < 3 ? PAL.pondMud : PAL.pondForest);
    if (y % 4 === 0) px(g, edge + 1, y, PAL.pondShallows);
  }
  for (const [x, y, w, h] of [[13, 138, 17, 7], [35, 133, 12, 4], [57, 144, 15, 7], [76, 147, 14, 5], [28, 151, 13, 5]]) {
    gardenClump(g, x, y, w, h, y, PAL.pondBankShade);
    gardenClump(g, x - 3, y - 2, Math.round(w * .78), Math.max(2, h - 2), x, PAL.pondWillow);
  }
  for (const [x, y, width] of [[12, 127, 5], [33, 131, 6], [51, 134, 4], [69, 141, 5], [86, 146, 6], [91, 152, 4]]) {
    rect(g, x - 1, y + 1, width + 2, 1, PAL.pondBankShade);
    rect(g, x, y - 1, width - 1, 2, PAL.pondMud);
    rect(g, x + 1, y - 2, width - 3, 1, PAL.pondBank);
    px(g, x + 1, y - 1, PAL.pondWheatChaff);
  }
  for (let i = 0; i < 126; i++) {
    const y = 128 + Math.floor(R() * 48), x = R() * Math.max(1, pondBankEdge(y) - 5);
    rect(g, x, y, i % 6 === 0 ? 3 : 1, 1, i % 4 ? PAL.pondBankShade : PAL.pondWheatChaff);
  }
  mapContact(g, pondWillow.x, pondWillow.y, 20, 4, PAL.pondBankShade, PAL.pondForest);
}

function drawPondBridgeDeck(g) {
  const { far, near } = pondBridge;
  const joints = [86, 90, 94, 98, 103, 108, 113, 118, 124, 130, 136, 142, 149, 155];
  for (let y = far; y < near; y++) {
    const [left, right] = pondBridgeEdge(y);
    const joint = joints.includes(y);
    if (y >= 93) rect(g, left - 2, y, right - left + 5, 1, PAL.pondDeep);
    rect(g, left, y, right - left + 1, 1, joint ? PAL.seasonDeckWarm : PAL.seasonDeckWood);
    rect(g, left, y, 2, 1, PAL.studyWalnut);
    px(g, left + 2, y, PAL.seasonDeckLight);
    rect(g, right - 1, y, 2, 1, PAL.studyWalnut);
    if (joints.includes(y - 1)) {
      px(g, left + 4, y, PAL.seasonDeckJoint); px(g, right - 4, y, PAL.seasonDeckJoint);
      rect(g, left + 7 + y % 7, y, 4 + y % 6, 1, PAL.seasonDeckLight);
    }
  }
}

function drawPondPier(g) {
  for (const x of [27, 69, 118, 151, 211, 253, 302]) {
    if (x > pondBankEdge(154)) rect(g, x - 4, 154, 9, 2, PAL.pondDeep);
    rect(g, x - 1, 152, 4, 6, PAL.wd3);
  }
  for (let y = 149; y < pondPierY; y++) {
    const edge = 15 + (y - 149);
    rect(g, 0, y, edge, 1, y === 149 || y === 153 ? PAL.seasonDeckJoint : PAL.seasonDeckWarm);
    px(g, edge, y, PAL.studyWalnut);
  }
  const [left, right] = pondBridgeEdge(pondPierY - 1);
  const rows = [pondPierY, 161, 168, 176];
  for (const [i, y] of rows.slice(0, -1).entries()) {
    const bottom = rows[i + 1];
    rect(g, 0, y, W, bottom - y, i === 1 ? PAL.seasonDeckWarm : PAL.seasonDeckWood);
    rect(g, 0, y, W, 1, PAL.seasonDeckJoint);
    rect(g, 0, y + 1, W, 1, PAL.seasonDeckLight);
    if (i === 0) {
      rect(g, left, y, right - left + 1, 2, PAL.seasonDeckWood);
      rect(g, left + 3, y + 2, right - left - 5, 1, PAL.seasonDeckLight);
    }
    for (let x = 24 + i * 19; x < W; x += 43 + i * 7) {
      if (i === 0 && x >= left && x <= right) continue;
      townPixelLine(g, x, y + 1, x + (x < W / 2 ? -2 : 2), bottom - 1, PAL.seasonDeckJoint);
    }
  }
  for (const [x, y, n] of [[31, 160, 21], [56, 165, 16], [84, 173, 18], [119, 166, 12], [142, 177, 13],
    [172, 165, 18], [201, 174, 11], [224, 166, 17], [259, 175, 12], [289, 161, 18], [306, 173, 11]]) {
    if(y<176)rect(g, x, y, n, 1, y % 2 ? PAL.seasonDeckGrain : PAL.seasonDeckLight);
  }
  rect(g, 0, 176, W, 4, PAL.wd3);
  rect(g, 0, 176, W, 1, PAL.studyWalnut);
  rect(g, 0, 177, W, 1, PAL.wd1);
}

function drawPondPost(g, x, y, height, width = 3) {
  rect(g, x - 1, y - height, width, height, PAL.wd3);
  rect(g, x - 1, y - height + 1, 1, height - 2, PAL.studyEdge);
  rect(g, x - 1, y - height, width, 1, PAL.studyOak);
  if (height > 9) px(g, x, y - height + 4, PAL.ck1);
}

const pondBridgeStops = [88, 110, 133, pondPierY + 1];

function pondBridgePost(y, side) {
  return { x: pondBridgeEdge(y)[side] + (side ? 2 : -2), y, height: Math.round(9 + (y - pondBridge.far) * .1) };
}

function drawPondBridgeRailSpan(g, start, end) {
  for (let side = 0; side < 2; side++) {
    const a = pondBridgePost(start, side), b = pondBridgePost(end, side);
    townPixelLine(g, a.x, a.y - a.height + 1, b.x, b.y - b.height + 1, PAL.studyWalnut);
    townPixelLine(g, a.x, a.y - a.height + 2, b.x, b.y - b.height + 2, PAL.studyEdge);
    townPixelLine(g, a.x, a.y - 3, b.x, b.y - 3, PAL.wd2);
  }
}

function drawPondBridgePosts(g, y) {
  for (let side = 0; side < 2; side++) {
    const post = pondBridgePost(y, side);
    drawPondPost(g, post.x, post.y, post.height, 3);
  }
}

function drawPondPierFence(g) {
  const joint = pondBridgePost(pondPierY + 1, 0);
  const leftEnd = joint.x, rightEnd = pondBridgePost(joint.y, 1).x;
  for (const posts of [[24, 65, 112, leftEnd], [rightEnd, 242, 285, 316]]) {
    for (const [i, x] of posts.entries()) {
      if (x !== leftEnd && x !== rightEnd) drawPondPost(g, x, pondPierY + 1, 17, 4);
      if (!i) continue;
      for (const y of [joint.y - joint.height + 2, joint.y - 4]) {
        const left = posts[i - 1], mid = Math.round((x + left) / 2);
        townPixelLine(g, left + 2, y, mid, y + 1, PAL.ck1);
        townPixelLine(g, mid, y + 1, x - 2, y, PAL.ck1);
        px(g, left + 1, y, PAL.ck2); px(g, x - 1, y, PAL.studyOak);
      }
    }
  }
}

function drawPondLantern(g) {
  const { x, top, foot } = pondLantern;
  drawPondPost(g, x, foot, foot - top + 1, 4);
  rect(g, x - 6, top + 2, 12, 2, PAL.wd3);
  rect(g, x - 5, top + 4, 10, 8, PAL.studyWalnut);
  rect(g, x - 3, top + 5, 6, 5, PAL.lt);
  rect(g, x - 3, top + 5, 1, 5, PAL.studyOak);
  rect(g, x - 5, top + 11, 10, 1, PAL.studyEdge);
  rect(g, x - 4, top + 1, 8, 1, PAL.studyEdge);
}

const pondWillowLimbs = [
  [[50, 151, 4], [44, 154, 3], [34, 154, 0]],
  [[57, 145, 5], [64, 150, 4], [72, 152, 2], [81, 153, 0]],
  [[51, 113, 2.8], [43, 107, 2.1], [36, 100, 1.6], [28, 90, 1.2], [19, 83, .9], [9, 80, .6], [2, 84, 0]],
  [[37, 101, 1.1], [27, 97, .7], [16, 97, .55], [8, 101, 0]],
  [[44, 89, 2.2], [36, 80, 1.6], [29, 74, 1.1], [20, 69, .8], [11, 69, .6], [2, 75, 0]],
  [[46, 98, 2.8], [51, 87, 2.2], [57, 78, 1.7], [64, 64, 1.2], [73, 54, .9], [81, 51, .7],
    [90, 54, .55], [100, 63, 0]],
  [[56, 80, 1.3], [67, 73, .9], [77, 71, .8], [88, 73, .65], [98, 80, .55], [105, 89, 0]],
  [[64, 64, 1.1], [62, 54, .7], [57, 47, .55], [51, 45, 0]],
  [[39, 73, 1.8], [38, 61, 1.3], [39, 51, .9], [44, 42, .7], [50, 38, .6], [57, 40, .55], [65, 48, 0]],
  [[57, 148, 7], [56, 138, 6], [54, 126, 5], [49, 111, 4.6], [44, 98, 3.8], [42, 85, 3.2],
    [39, 71, 2.4], [34, 60, 1.7], [27, 51, 1.2], [19, 47, .8], [12, 47, .55], [7, 50, 0]],
];
let pondWillowBark, pondWillowCurtainSprites;

function leanPondWillowX(x, y) {
  const reach = clamp((pondWillow.y - y) / 100, 0, 1);
  return pondWillow.x * 2 - x + Math.round(reach * 11);
}

function drawPondWillowBark(g) {
  if (!pondWillowBark) {
    pondWillowBark = makeCanvas(W, H);
    const bark = pondWillowBark.g;
    const strokes = [], upperBark = makeCanvas(W,H);
    for (const [branchIndex, branch] of pondWillowLimbs.entries()) {
      for (let i = 1; i < branch.length; i++) {
        const [x0, y0, r0] = branch[i - 1], [x1, y1, r1] = branch[i];
        const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
        const dx=leanPondWillowX(x1,y1)-leanPondWillowX(x0,y0),dy=y1-y0;
        const length=Math.hypot(dx,dy)||1, sign=dx===0 ? -Math.sign(dy) : Math.sign(dx);
        const nx=dy/length*sign,ny=-Math.abs(dx)/length;
        for (let j = 0; j <= steps; j++) {
          const p = j / steps, y = Math.round(lerp(y0, y1, p));
          const x = leanPondWillowX(Math.round(lerp(x0, x1, p)), y);
          const r = Math.round(lerp(r0, r1, p));
          strokes.push([x, y, r]);
          if(branchIndex<2 || r<2 || y>138)continue;
          const lip=Math.max(1,r-.55), inner=lip-.9;
          if(r>2)px(upperBark.g,x+Math.round(nx*inner),y+Math.round(ny*inner),PAL.pondWillowBranchEdge);
          px(upperBark.g,x+Math.round(nx*lip),y+Math.round(ny*lip),PAL.pondWillowBranchTop);
        }
      }
    }
    for (const [x, y, r] of strokes) pixCircle(bark, x, y, r, PAL.pondWillowWoodDark);
    for (const [x, y, r] of strokes) {
      if (r > 1) pixCircle(bark, x - 1, y, r - 1, PAL.pondWillowWood);
    }
    for (const [x, y, length, color] of [[-2, 109, 3, PAL.pondWillowWoodLight], [1, 120, 2, PAL.pondWillowWoodDark],
      [-3, 129, 2, PAL.pondWillowWoodLight], [2, 137, 2, PAL.pondWillowWoodDark], [-3, 146, 3, PAL.pondWillowWoodLight],
      [-6, 151, 3, PAL.gardenMossDark]]) {
      const trunk = strokes.filter(([, row, radius]) => row === y && radius >= 3).at(-1);
      if (trunk) rect(bark, trunk[0] + x, y, length, 1, color);
    }
    upperBark.g.globalCompositeOperation='destination-in';
    upperBark.g.drawImage(pondWillowBark.c,0,0);
    bark.drawImage(upperBark.c,0,0);
  }
  g.drawImage(pondWillowBark.c, 0, 0);
}

// Each fan grows from a point on an arching branch; gaps between them expose the forks and the water.
const pondWillowCurtains = [
  [[2, 73, 8, 54, -2], [11, 51, 7, 83, -3], [22, 48, 9, 91, -5], [32, 56, 8, 80, -3],
    [48, 39, 8, 73, 1], [57, 41, 9, 75, 5], [69, 59, 7, 68, 4], [81, 52, 8, 70, 6],
    [90, 55, 8, 64, 7], [98, 75, 7, 55, 5]],
  [[5, 78, 5, 69, -1], [8, 79, 8, 62, 1], [17, 68, 9, 82, -5], [28, 76, 7, 63, 1], [18, 49, 7, 92, -3],
    [48, 42, 7, 51, -1], [62, 48, 8, 65, 4], [73, 53, 7, 73, 3], [89, 58, 8, 74, 5], [103, 86, 5, 58, 3],
    [9, 44, 6, 29, 0], [17, 42, 7, 36, -1], [26, 45, 6, 31, 0], [32, 50, 5, 27, -2],
    [43, 39, 5, 29, 1], [49, 33, 7, 37, 1], [57, 35, 7, 33, 2], [65, 40, 5, 29, 1],
    [73, 49, 6, 31, 0], [80, 46, 7, 39, -1], [88, 49, 7, 35, 1], [96, 54, 6, 32, 2]],
];

function makePondWillowCurtain([x, y, width, length, lean], front) {
  const pivot = width + Math.abs(lean) + 6, R = seeded(424 + x * 23 + y), c = makeCanvas(pivot * 2 + 1, length + 1);
  const greens = front ? [PAL.pondWillow, PAL.i, PAL.R] : [PAL.pondWillowDark, PAL.pondWillow, PAL.I];
  const count = Math.max(5, width);
  for (let j = 0; j < count; j++) {
    const fan = j * 2 / (count - 1) - 1;
    const extent = .60 + R() * .35;
    const end = Math.round(length * (j === (count >> 1) ? .99 : extent) - Math.abs(fan) * 9);
    const drift = R() * 5 - 2.5, phase = Math.floor(R() * 7), bright = j % 3 === 1;
    const stem = row => {
      const p = row / end;
      const spread = (1 - Math.exp(-p * 8)) * (1 - p * .21);
      return pivot + Math.round(fan * (2 + width * spread) + lean * p ** 1.6 + drift * Math.sin(p * Math.PI));
    };
    for (let row = 1; row <= end; row++) {
      const sx = stem(row);
      px(c.g, sx, row, greens[row < end - 5 && !bright ? 0 : 1]);
      if ((row + phase) % 6 || row > end - 6) continue;
      const side = (Math.floor((row + phase) / 6) + j) % 2 ? 1 : -1;
      const reach = row < end * .59 ? 2 : 1;
      townPixelLine(c.g, sx, row, sx + side * reach, row + 2 + reach, greens[bright ? 2 : 1]);
    }
  }
  return { c: c.c, x: x - pivot, y };
}

function drawPondWillowCrown(g, t, wind, front, cover) {
  pondWillowCurtainSprites ||= pondWillowCurtains.map((group, layer) => group.map(([x, y, width, length, lean]) =>
    makePondWillowCurtain([leanPondWillowX(x, y), y, width, length, Math.round(-lean * .55)], layer === 1)));
  for (const [i,{ c, x, y }] of pondWillowCurtainSprites[front ? 1 : 0].entries()) {
    const extent=Math.round(c.height*clamp(cover*1.2-(i%7)*.023,0,1));
    if(extent<3)continue;
    const sway = (Math.sin(t * 1.12 - x * .035) * 4.2 + Math.sin(t * 1.86 - y * .08) * 1.1) * wind;
    for (let row = 0; row < extent; row += 4) {
      const height = Math.min(4, extent - row);
      const shift = Math.round(sway * (row / c.height) ** 1.55);
      g.drawImage(c, 0, row, c.width, height, x + shift, y + row, c.width, height);
    }
  }
}

function drawPondWillow(g, t = 0, wind = 0, season = null) {
  const cover = season?.leafCover ?? (season ? 1-season.winter-season.autumn*.27 : 1);
  drawPondWillowCrown(g, t, wind, false, cover);
  drawPondWillowBark(g);
  const winter = season?.snowCover ?? 0;
  for (const [i,branch] of pondWillowLimbs.slice(2).entries()) {
    if(winter<.46+i*.061)continue;
    for (let j=1;j<branch.length;j++) {
      const [x,y,r]=branch[j-1],[xx,yy,rr]=branch[j];
      if(Math.abs(y-yy)>Math.abs(x-xx)*.92 || j>branch.length-2)continue;
      townPixelLine(g,leanPondWillowX(x,y),y-Math.max(1,Math.round(r)),
        leanPondWillowX(xx,yy),yy-Math.max(1,Math.round(rr)),i%2?PAL.farmSnowSlope:PAL.farmSnow);
    }
  }
  drawPondWillowCrown(g, t, wind, true, cover);
}

const pondReeds = [[130, 5, 14], [132, 7, 18], [133, 2, 16], [135, 8, 22], [137, 3, 17], [139, 10, 24],
  [140, 4, 19], [142, 1, 20], [144, 8, 23], [146, 3, 16], [148, 6, 20], [150, 11, 15], [152, 4, 19]]
  .map(([y, inset, height]) => [pondBankEdge(y) - inset, y, height]);

function pondReedMovement(i, t, wind, load = 0) {
  const [x, y, height] = pondReeds[i];
  const gust = Math.sin(t * 1.16 - x * .052 + y * .08) + Math.sin(t * 1.83 + i * .76) * .18;
  const sway = Math.round(gust * wind * height * .14 + load * 2);
  const tip = x + sway + (i % 5) - 2;
  const tipY = y - height + Math.round(Math.abs(sway) * .16 + load * 2);
  return { sway, tip, tipY };
}

function drawPondReeds(g, t, wind, perch = -1, load = 0) {
  for (const [i, [x, y, height]] of pondReeds.entries()) {
    const { sway, tip, tipY } = pondReedMovement(i, t, wind, i === perch ? load : 0);
    const middle = x + Math.round(sway * .27), midY = y - Math.round(height * .55);
    rect(g, x - 2, y, 5, 1, PAL.pondForest);
    townPixelLine(g, x, y, middle, midY, PAL.pondForest);
    townPixelLine(g, middle, midY, tip, tipY, PAL.pondWillowLight);
    const left = x - 6 + Math.round(sway * .68), right = x + 5 + Math.round(sway * .77);
    townPixelLine(g, middle, midY + 5, left, tipY + 7, PAL.pondWillow);
    townPixelLine(g, middle, midY + 3, left, tipY + 6, PAL.pondWillowLight);
    townPixelLine(g, middle, midY + 3, right, tipY + 6, i % 3 ? PAL.pondWillow : PAL.pondWillowTip);
    if (i % 3 === 1) {
      const nod = Math.round(sway * .22);
      townPixelLine(g, tip, tipY + 1, tip + nod, tipY - 5, PAL.studyWalnut);
      townPixelLine(g, tip - 1, tipY, tip + nod - 1, tipY - 4, PAL.wd1);
      px(g, tip + nod, tipY - 5, PAL.ck1);
    }
  }
}

function drawPondLeaf(g, x, y, r, flip) {
  const ry = Math.max(2, Math.round(r * .41));
  farmOval(g, x, y + 1, r + 1, ry + 1, PAL.pondDeep);
  farmOval(g, x, y, r, ry, PAL.pondPadShade);
  farmOval(g, x - 1, y - 1, Math.max(2, r - 1), Math.max(1, ry - 1), PAL.pondPad);
  for (let i = 2; i <= r; i++) {
    const half = Math.round(i / r * ry * .57);
    if (i > r / 3) rect(g, x + flip * i, y, 1, half + 1, PAL.pondDeep);
  }
  if (r > 4) {
    townPixelLine(g, x - r + 2, y - 1, x - 2, y - ry + 1, PAL.pondPadLight);
    townPixelLine(g, x + 1, y, x - Math.round(r * .65), y + Math.max(1, ry - 1), PAL.pondPadShade);
    px(g, x, y, PAL.pondPadLight);
  }
}

function drawPondFlower(g, x, y, h, open, sway) {
  const base = y + h;
  farmOval(g, x, base, 4, 1, PAL.pondDeep);
  const midX = x + Math.round(sway * .3), midY = y + Math.floor(h * .55);
  townPixelLine(g, x, base, midX, midY, PAL.pondPadShade);
  townPixelLine(g, x + 1, base, midX + 1, midY, PAL.pondPadLight);
  x += Math.round(sway);
  townPixelLine(g, midX, midY, x, y + 1, PAL.pondPadShade);
  townPixelLine(g, midX + 1, midY, x + 1, y, PAL.pondPadLight);
  if (open) {
    rect(g, x - 5, y, 11, 2, PAL.gardenBloomDark);
    rect(g, x - 4, y - 2, 9, 3, PAL.pondPetal);
    for (const [dx, dy] of [[-4, -2], [-2, -4], [1, -4], [4, -2]]) rect(g, x + dx, y + dy, 2, 2, PAL.sp2);
    rect(g, x - 1, y - 2, 4, 1, PAL.sp3);
    rect(g, x - 1, y - 1, 3, 1, PAL.y);
    rect(g, x - 2, y + 2, 5, 1, PAL.gardenBloom);
  } else {
    rect(g, x - 2, y - 2, 5, 4, PAL.gardenBloomDark);
    rect(g, x - 1, y - 4, 3, 5, PAL.pondPetal);
    px(g, x, y - 5, PAL.sp2);
    px(g, x - 1, y - 2, PAL.sp3);
  }
}

const pondFrogRoutes = [
  [pondFrogPads[0], [128, 131, 10], [159, 141, 7], [118, 149, 12]],
  [pondFrogPads[1], [239, 137, 11], [204, 138, 6], [254, 147, 10]],
];
const pondPads = [[115, 101, 4], [139, 100, 5], [155, 104, 4], [208, 102, 4], [239, 107, 5], [59, 106, 4],
  [37, 121, 7], [65, 113, 6], [107, 120, 8], [303, 137, 7], [285, 148, 12], ...pondFrogRoutes.flat()];

const pondFlowers = [[66, 103, 10, true], [42, 116, 9, false], [138, 101, 11, true],
  [117, 123, 10, true], [151, 135, 13, false], [238, 111, 13, false], [211, 128, 14, true],
  [294, 127, 11, true], [260, 143, 8, false]];
let pondLeafSprites;

function pondPadPose([x, y, r], t, wind, dip = 0) {
  const phase = t * 1.25 - x * .034 + y * .09;
  return [x + Math.round(Math.sin(phase) * wind * (1 + r * .1)), y + Math.round(Math.cos(phase) * wind * .9 + dip)];
}

function pondFlowerBend(x, y, height, t, wind) {
  return Math.sin(t * 1.25 - x * .037 + y * .09) * wind * (1 + height * .14);
}

function drawPondLotuses(g, t, wind, landings, season) {
  pondLeafSprites ||= pondPads.map(([, , r], i) => {
    const dx = r + 2, dy = Math.max(2, Math.round(r * .41)) + 1;
    const layer = makeCanvas(dx * 2 + 1, dy * 2 + 3);
    drawPondLeaf(layer.g, dx, dy, r, i % 3 ? 1 : -1);
    return { c: layer.c, dx, dy };
  });
  g.save(); g.clip(pondWaterClip);
  for (const [i, pad] of pondPads.entries()) {
    const [x, y] = pondPadPose(pad, t, wind, pondFrogPadDip(landings?.get(pad))), { c, dx, dy } = pondLeafSprites[i];
    const scale=1-season.winter*.22-season.autumn*.17;
    g.drawImage(c,x-Math.round(dx*scale),y-Math.round(dy*scale),Math.round(c.width*scale),Math.round(c.height*scale));
  }
  const bloom=season.summer+season.spring*.48+season.autumn*.36;
  for (const [i,[x, y, h, open]] of pondFlowers.entries()) {
    if(bloom<(i%7+1)*.1)continue;
    const height=Math.max(3,Math.round(h*(.55+.45*bloom))), bud=open&&bloom>.57;
    drawPondFlower(g, x, y+h-height, height, bud, pondFlowerBend(x, y, height, t, wind));
  }
  g.restore();
}
