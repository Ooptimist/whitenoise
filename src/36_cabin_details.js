'use strict';

const cabinStool = { id: 'readingStool', x: 165, y: 158 };
const cabinStoolSeat = {
  caster: cabinStool.id, x: cabinStool.x, y: cabinStool.y - 6,
  hit: [156, cabinStool.y - 11, 174, cabinStool.y + 1],
  approach: { x: cabinStool.x, y: cabinStool.y + 3 }, facing: 1,
};
const cabinBoots = { id: 'snowBoots', x: 38, y: 143 };
const cabinCatHome = { x: 204, y: 152 };

function cabinPine(g, x, base, height, color, shade, snow, accent) {
  const top = base - height, tiers = Math.max(2, Math.round(height / 5));
  rect(g, x - 1, base - Math.floor(height / 4), 2, Math.floor(height / 4) + 1, shade);
  for (let tier = tiers - 1; tier >= 0; tier--) {
    const y = top + Math.round(tier * height * .78 / tiers);
    const length = Math.min(base - y, Math.round(height * .38));
    const width = Math.max(2, Math.round(height * (.13 + .16 * tier / tiers)));
    const lean = tier % 2 ? -1 : 0;
    for (let row = 0; row < length; row++) {
      const half = Math.round(row * width / Math.max(1, length - 1));
      const left = x - half + lean, right = x + half + (row + tier) % 3;
      rect(g, left, y + row, right - left + 1, 1, color);
      if (row > 1) rect(g, x + 1, y + row, right - x, 1, shade);
      if (row === length - 3 || row === length - 2) {
        const snowLeft = left + (tier % 3 === 0 ? 1 : 0);
        const snowWidth = Math.max(1, half + (row % 2));
        rect(g, snowLeft, y + row, snowWidth, 1, row === length - 3 ? snow : accent);
        if (half > 3 && tier % 2 === 0) rect(g, x + 2, y + row - 1, half - 2, 1, snow);
      }
      if (row === length - 2 && half > 2) px(g, right - 1, y + row, accent);
    }
  }
}

function drawCabinForest(g) {
  const { x, y, w, h } = cabinWindow, base = y + h;
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  for (let dx = 0; dx < w; dx++) {
    const ridge = base - 17 - Math.round(5 * Math.sin(dx * .13) + 2 * Math.sin(dx * .31));
    rect(g, x + dx, ridge, 1, base - ridge, PAL.townFar);
    px(g, x + dx, ridge, PAL.seasonCabinRidgeSnow);
  }
  for (const [cx, foot, tall] of [[49, 69, 12], [55, 68, 17], [61, 70, 12], [67, 69, 15],
    [74, 71, 11], [82, 70, 12], [88, 69, 17], [96, 71, 15], [103, 68, 17]]) {
    cabinPine(g, cx, foot, tall, PAL.townMid, PAL.townNear, PAL.townFar, PAL.townMid);
  }
  for (let dx = 0; dx < w; dx++) {
    const bank = base - 11 + Math.round(2 * Math.sin(dx * .15));
    rect(g, x + dx, bank, 1, base - bank, PAL.seasonCabinBankShade);
    rect(g, x + dx, bank + 4, 1, base - bank - 4, PAL.seasonCabinBank);
    if (dx % 7 < 3) px(g, x + dx, bank + 6, PAL.seasonCabinBranchShade);
  }
  for (const [cx, foot, tall] of [[53, 73, 18], [70, 75, 24], [96, 73, 20]]) {
    cabinPine(g, cx, foot, tall, PAL.seasonCabinPineLight, PAL.seasonCabinPine, PAL.seasonCabinRidgeSnow, PAL.townFar);
  }
  for (const [cx, foot, tall] of [[55, 79, 28], [94, 79, 34]]) {
    rect(g, cx - 6, foot, 13, 1, PAL.seasonCabinBankShade);
    cabinPine(g, cx, foot, tall, PAL.seasonCabinPine, PAL.seasonCabinPineDark, PAL.seasonCabinBranch, PAL.seasonCabinBranchShade);
  }
  g.restore();
}

function drawCabinWindowFrame(g) {
  const { x, y, w, h } = cabinWindow, bottom = y + h, right = x + w;
  const middle = cabinGlassPanes[0][2], divider = cabinGlassPanes[0][3];
  rect(g, x - 4, y - 4, w + 8, 4, PAL.wd3);
  rect(g, x - 3, y - 3, w + 6, 1, PAL.ck1);
  rect(g, x - 2, y - 2, w + 4, 1, PAL.sr1);
  rect(g, x - 1, y - 1, w + 2, 1, PAL.wd2);
  for (const [outer, inner] of [[x - 4, x - 1], [right + 3, right]]) {
    rect(g, Math.min(outer, inner), y, 4, h + 1, PAL.wd3);
    rect(g, (outer + inner) / 2 | 0, y, 1, h, PAL.ck1);
    rect(g, inner, y, 1, h, PAL.sr2);
  }
  rect(g, middle, y, 3, h, PAL.sr2);
  rect(g, middle, y, 1, h, PAL.sr1);
  rect(g, middle + 2, y, 1, h, PAL.wd2);
  rect(g, x, divider, w, 1, PAL.sr1);
  rect(g, x, divider + 1, w, 2, PAL.sr2);
  rect(g, x, divider + 3, w, 1, PAL.wd2);
  rect(g, x - 2, bottom, w + 4, 1, PAL.wd3);
  rect(g, x - 5, bottom + 1, w + 10, 2, PAL.sr1);
  rect(g, x - 6, bottom + 3, w + 12, 1, PAL.T);
  rect(g, x - 5, bottom + 4, w + 10, 1, PAL.wd2);
  rect(g, x - 3, bottom + 5, w + 6, 1, PAL.wd3);
}

function drawCabinPainting(g) {
  rect(g, 126, 46, 24, 24, PAL.wd3);
  rect(g, 126, 46, 23, 1, PAL.T);
  rect(g, 127, 47, 21, 21, PAL.ck1);
  rect(g, 128, 48, 19, 19, PAL.rg7);
  rect(g, 129, 49, 17, 17, PAL.townFar);
  rect(g, 129, 49, 17, 4, PAL.townMid);
  px(g, 142, 51, PAL.y);
  const peaks = [59, 58, 57, 56, 54, 56, 56, 58, 57, 56, 55, 53, 55, 56, 58, 59, 58];
  for (const [i, y] of peaks.entries()) {
    const x = 129 + i;
    rect(g, x, y, 1, 66 - y, i % 5 < 3 ? PAL.townNear : PAL.k);
    rect(g, x, y, 1, i % 4 ? 1 : 2, PAL.w);
  }
  rect(g, 129, 64, 17, 2, PAL.L);
  for (const [x, y] of [[130, 62], [133, 61], [142, 61], [144, 63]]) {
    px(g, x, y, PAL.G);
    rect(g, x - 1, y + 1, 3, 2, PAL.fb2);
  }
  rect(g, 137, 62, 4, 3, PAL.wd2);
  rect(g, 136, 62, 6, 1, PAL.frm);
  px(g, 139, 64, PAL.y);
}

function drawCabinBookcase(g) {
  rect(g, 6, 44, 30, 82, PAL.wd3);
  rect(g, 8, 46, 26, 78, PAL.dk2);
  rect(g, 7, 46, 2, 78, PAL.wd1);
  rect(g, 33, 46, 2, 78, PAL.wd2);
  rect(g, 5, 43, 31, 3, PAL.wd2);
  rect(g, 6, 43, 30, 1, PAL.T);
  for (const shelf of [70, 96, 122]) {
    rect(g, 9, shelf, 24, 3, PAL.wd2);
    rect(g, 9, shelf, 24, 1, PAL.T);
  }
  rect(g, 7, 124, 28, 2, PAL.wd3);
  px(g, 7, 125, PAL.T); px(g, 33, 125, PAL.T);

  /* 柜顶的釉陶和松枝比柜内摆件高一些，轮廓留出空隙。 */
  townPixelLine(g, 14, 37, 11, 28, PAL.wd3);
  townPixelLine(g, 14, 35, 17, 30, PAL.wd3);
  rect(g, 10, 29, 3, 1, PAL.G);
  rect(g, 10, 31, 4, 1, PAL.h);
  rect(g, 15, 32, 4, 1, PAL.G);
  px(g, 17, 30, PAL.coastWash);
  rect(g, 12, 35, 4, 4, PAL.fb2);
  rect(g, 11, 37, 6, 5, PAL.fb1);
  rect(g, 12, 42, 4, 1, PAL.fb2);
  rect(g, 12, 38, 1, 3, PAL.coastWash);
  rect(g, 21, 41, 12, 2, PAL.rg8);
  rect(g, 22, 42, 9, 1, PAL.rg7);
  rect(g, 23, 38, 8, 3, PAL.fb2);
  rect(g, 24, 39, 6, 1, PAL.frm);

  for (const [x, base, w, h, color] of [
    [10, 70, 3, 12, PAL.ct2], [13, 70, 3, 17, PAL.fb2], [16, 70, 4, 14, PAL.ck2],
    [20, 70, 3, 16, PAL.k], [23, 70, 3, 10, PAL.rg8],
    [23, 122, 3, 11, PAL.fb1], [26, 122, 3, 16, PAL.k], [29, 122, 3, 13, PAL.ct2],
  ]) {
    rect(g, x, base - h, w, h, color);
    px(g, x + 1, base - h + 2, PAL.rg7);
    px(g, x + 1, base - 3, PAL.sn2);
  }
  rect(g, 28, 59, 3, 3, PAL.st3);
  rect(g, 27, 61, 5, 8, PAL.frm);
  rect(g, 28, 66, 4, 2, PAL.k);
  px(g, 31, 69, PAL.st2);

  for (const [x, y, w, cover] of [[10, 93, 13, PAL.ct2], [11, 90, 10, PAL.fb2], [12, 87, 10, PAL.ck2]]) {
    rect(g, x, y, w, 3, cover);
    rect(g, x + 1, y + 1, w - 2, 1, PAL.rg7);
  }
  rect(g, 14, 80, 7, 7, PAL.wd2);
  rect(g, 15, 81, 5, 5, PAL.townFar);
  rect(g, 15, 85, 5, 1, PAL.frm);
  px(g, 17, 83, PAL.w);
  rect(g, 25, 86, 7, 10, PAL.fb2);
  rect(g, 24, 85, 9, 2, PAL.coastWash);
  rect(g, 27, 89, 3, 3, PAL.frm);
  px(g, 28, 90, PAL.ck2);

  rect(g, 14, 108, 5, 6, PAL.rg7);
  rect(g, 15, 107, 3, 1, PAL.frm);
  px(g, 16, 108, PAL.ck2);
  rect(g, 10, 113, 12, 2, PAL.T);
  rect(g, 11, 115, 10, 7, PAL.wd1);
  for (const row of [116, 119]) {
    for (let x = 12 + (row % 2); x <= 19; x += 2) px(g, x, row, PAL.ck2);
  }
  rect(g, 14, 115, 4, 1, PAL.wd3);
}

/* 木板缝和地毯的纵边共用一个消失点，地毯两侧就会顺着木板往远处收。 */
const cabinFloorPerspective = { x: 145, y: 32, referenceY: 173 };
function cabinFloorX(x, y, referenceY = cabinFloorPerspective.referenceY) {
  const view = cabinFloorPerspective;
  return Math.round(lerp(view.x, x, (y - view.y) / (referenceY - view.y)));
}

function drawCabinFloor(g, R) {
  rect(g, 0, cabinFloorY, W, H - cabinFloorY, PAL.fl1);
  const boardWidth = 13, view = cabinFloorPerspective;
  const spread = Math.ceil(Math.max(view.x, W - view.x) *
    (view.referenceY - view.y) / ((cabinFloorY - view.y) * boardWidth));
  for (let board = -spread; board <= spread; board++) {
    const edge = view.x + board * boardWidth;
    for (let y = cabinFloorY; y < H; y++) {
      px(g, cabinFloorX(edge, y), y, PAL.fl2);
    }
    const joint = 132 + ((board + spread) * 17) % 43;
    const left = cabinFloorX(edge, joint), right = cabinFloorX(edge + boardWidth, joint);
    rect(g, left + 1, joint, right - left - 1, 1, PAL.wd1);
  }
  for (let i = 0; i < 50; i++) {
    const x = view.x + (R() * 2 - 1) * spread * boardWidth;
    const y = 131 + Math.floor(R() * 48), length = 2 + Math.floor(R() * 5);
    for (let offset = 0; offset < length && y + offset < H; offset++) {
      px(g, cabinFloorX(x, y + offset), y + offset, PAL.wd1);
    }
  }
}

function drawCabinRug(g) {
  const top = 138, bottom = cabinFloorPerspective.referenceY;
  for (let y = top; y <= bottom; y++) {
    const p = (y - top) / (bottom - top);
    const left = cabinFloorX(93, y), right = cabinFloorX(222, y);
    const inset = Math.round(lerp(3, 5, p));
    rect(g, left, y + 1, right - left, 1, PAL.rg8);
    rect(g, left + 1, y, right - left - 1, 1, PAL.rg1);
    if (y >= top + 3 && y < bottom - 3) {
      rect(g, left + inset, y, right - left - 2 * inset, 1, PAL.rg7);
      if (y === top + 3 || y === bottom - 4) {
        rect(g, left + inset, y, right - left - 2 * inset, 1, PAL.ck1);
      }
      if (y % 4 === 0) {
        px(g, left + inset + 3, y, PAL.ck1);
        px(g, right - inset - 4, y, PAL.ck1);
      }
    }
    if (y % 2 === 0 && y > top + 1 && y < bottom - 1) {
      const fringe = p > .55 ? 3 : 2;
      rect(g, left - fringe, y, fringe, 1, PAL.rg7);
      rect(g, right, y, fringe, 1, PAL.rg7);
    }
  }
  for (const [y, x, step, count] of [[142, 117, 12, 7], [168, 109, 14, 8]]) {
    for (let i = 0; i < count; i++) {
      const cx = x + i * step;
      px(g, cx, y - 1, PAL.rg8);
      px(g, cx - 1, y, PAL.rg8);
      px(g, cx + 1, y, PAL.rg8);
      px(g, cx, y + 1, PAL.rg8);
    }
  }
}

function cabinCurtainOpening(progress, y) {
  const sway = .6 * Math.sin((y - 27) * .13 + progress * 2) * Math.sin(progress * Math.PI);
  const gathered = 2.4 * Math.max(0, 1 - Math.abs(y - 62) / 18);
  return [lerp(47 - gathered, 78, progress) + sway, lerp(107 + gathered, 76, progress) + sway];
}

function cabinCurtainSpan(progress, y) {
  const [left, right] = cabinCurtainOpening(progress, y);
  return [[36, Math.round(left)], [Math.round(right), 122]];
}

function drawCabinCurtains(g, progress) {
  for (const [left, right] of cabinCurtainSpan(progress, 30)) {
    for (let x = left + 2; x < right; x += 6) rect(g, x, 28, 2, 2, PAL.wd2);
  }
  for (let y = 30; y < 101; y++) {
    const spans = cabinCurtainSpan(progress, y);
    for (const [i, [left, right]] of spans.entries()) {
      const w = right - left, hem = 98 + ((w + i) % 3);
      if (y >= hem) continue;
      rect(g, left, y, w, 1, y >= hem - 2 ? PAL.ct2 : PAL.ct1);
      px(g, i ? left : right - 1, y, PAL.rg8);
      for (let fold = 1; fold <= 5; fold++) {
        const bend = Math.sin((y - 28) * .049 + fold * 2) * (progress + .35);
        const x = left + Math.round(w * fold / 6 + bend);
        if (x >= right - 1) continue;
        rect(g, x, y, w > 28 && fold % 2 ? 2 : 1, 1, PAL.ct2);
        if (w > 25 && fold % 2 === 0 && y < hem - 5) px(g, x - 1, y, PAL.T);
      }
      if (y === 31 || y === hem - 3) rect(g, left + 1, y, w - 2, 1, PAL.ct2);
      if (progress < .24 && (y === 62 || y === 63)) {
        rect(g, left - 1, y, w + 2, 1, PAL.wd3);
        px(g, i ? right - 3 : left + 2, y, PAL.br1);
      }
    }
  }
}

function drawCabinWindowWeather(g, fx) {
  const { x, y } = cabinWindow;
  const { frost, drift, melt, sillSnow } = fx.environment;
  g.save();
  g.beginPath();
  for (const [left, top, right, bottom] of cabinGlassPanes) g.rect(left, top, right - left, bottom - top);
  g.clip();
  for (const f of fx.snow) px(g, x + (f.x | 0), y + (f.y | 0), PAL.w);
  if (drift.active) {
    const sway = Math.round(Math.sin(drift.age * 15) * Math.max(0, 1.4 - drift.age * 2));
    if (sway) {
      rect(g, 91, 57, 5, 1, PAL.G);
      rect(g, 91 + sway, 57, 4, 1, PAL.L);
      px(g, 95 + sway, 58, PAL.w);
    }
    for (const flake of drift.flakes) {
      const t = drift.age - flake.delay;
      if (t < 0 || t > flake.life) continue;
      px(g, Math.round(93 + flake.x + flake.vx * t), Math.round(58 + flake.y + 6 * t + 7 * t * t),
        flake.x % 2 ? PAL.w : PAL.L);
    }
  }
  const spread = Math.round(frost * 8);
  for (const [cx, cy, dx, dy] of [[49, 38, 1, 1], [104, 39, -1, 1], [49, 78, 1, -1], [104, 78, -1, -1]]) {
    for (let i = 0; i < spread; i++) {
      px(g, cx + dx * i, cy + dy * Math.floor(i / 3), PAL.L);
      px(g, cx + dx * Math.floor(i / 3), cy + dy * i, PAL.L);
      if (i > 2 && i % 2) px(g, cx + dx * i, cy + dy * (i - 2), PAL.townFar);
    }
  }
  g.restore();
  const width = Math.round(sillSnow * 56);
  rect(g, x, 80, width, 1, PAL.L);
  if (width > 8) rect(g, x + 2, 80, width - 7, 1, PAL.w);
  if (melt.age > 0) {
    const fall = Math.round(melt.age * melt.age * 12);
    px(g, melt.x, 80 + fall, PAL.m);
    if (fall > 1) px(g, melt.x, 79 + fall, PAL.L);
  }
}

function drawCabinWinterGear(g, bootsOnly = false) {
  if (!bootsOnly) {
    rect(g, 295, 104, 19, 4, PAL.wd2);
    rect(g, 295, 104, 19, 1, PAL.T);
    px(g, 298, 106, PAL.br1); px(g, 309, 106, PAL.br1);
    rect(g, 304, 107, 6, 18, PAL.fb2);
    rect(g, 303, 108, 4, 21, PAL.fb1);
    rect(g, 309, 107, 4, 14, PAL.fb1);
    for (const y of [110, 117, 123, 126]) rect(g, 303, y, 4, 1, PAL.coastWash);
    for (const x of [303, 305, 307]) px(g, x, 129, PAL.rg7);
    rect(g, 309, 119, 4, 1, PAL.coastWash);
  }
  const { x, y } = cabinBoots;
  rect(g, x - 12, y - 3, 23, 3, PAL.wd3);
  rect(g, x - 10, y - 3, 19, 1, PAL.T);
  for (const [dx, dy] of [[-7, -2], [1, 0]]) {
    rect(g, x + dx, y + dy - 10, 5, 8, PAL.dk2);
    rect(g, x + dx, y + dy - 10, 5, 1, PAL.rg7);
    rect(g, x + dx + 1, y + dy - 8, 3, 1, PAL.fb2);
    rect(g, x + dx, y + dy - 4, 8, 3, PAL.wd3);
    rect(g, x + dx, y + dy - 1, 8, 1, PAL.dk2);
  }
}

function drawCabinStool(g) {
  const { x, y } = cabinStool;
  rect(g, x - 7, y - 6, 2, 6, PAL.wd3);
  rect(g, x + 5, y - 6, 2, 6, PAL.wd3);
  rect(g, x - 6, y - 3, 12, 1, PAL.wd2);
  rect(g, x - 8, y - 7, 16, 2, PAL.T);
  rect(g, x - 8, y - 10, 16, 3, PAL.rg8);
  rect(g, x - 7, y - 11, 14, 3, PAL.ct2);
  rect(g, x - 5, y - 10, 10, 1, PAL.ct1);
  for (const dx of [-6, -3, 0, 3, 6]) px(g, x + dx, y - 8, PAL.rg7);
}

const cabinRadio = { x: 248, y: 65, w: 25, h: 12, tuneDuration: 1.25 };
const cabinRadiator = { x: 54, y: 103, w: 49, h: 26 };
const cabinGuitar = { x: 195, y: 82, hit: [185, 34, 205, 82], duration: 1.15 };
const cabinCoffeeStand = { id: 'coffeeStand', x: 16, y: 155, hit: [7, 122, 23, 140], duration: 1.65 };
const cabinCoffeeCup = { x: 29, y: 148 };
const cabinCoffeeCupLayer = makeCanvas(6, 9);
const cabinCoffeeStop = { x: 34, y: 157 };
const cabinCoffeeSips = [1.03, 1.87, 2.69];
const cabinCoffeeTake = .32, cabinCoffeeReturn = 3.24, cabinCoffeeDone = 3.74;

function hitCabinProp(x, y, [left, top, right, bottom]) {
  return x >= left && x <= right && y >= top && y <= bottom;
}

function drawCabinRadio(g) {
  const { x, y, w, h } = cabinRadio;
  townPixelLine(g, x + 20, y + 1, x + 22, y - 6, PAL.wd3);
  px(g, x + 22, y - 6, PAL.st3);
  rect(g, x + 1, y, w - 1, h, PAL.wd3);
  rect(g, x, y + 1, w - 2, h - 2, PAL.B);
  rect(g, x + 1, y + 1, w - 3, 1, PAL.T);
  rect(g, x + 2, y + 3, 11, 7, PAL.T);
  for (let dx = 3; dx < 13; dx += 2) rect(g, x + dx, y + 4, 1, 5, PAL.wd3);
  rect(g, x + 15, y + 3, 7, 4, PAL.dk2);
  rect(g, x + 16, y + 4, 5, 1, PAL.ck2);
  px(g, x + 17, y + 9, PAL.br1);
  px(g, x + 21, y + 9, PAL.st1);
}

function drawCabinRadioDial(g, radio, tuning, t) {
  if (radio.vis < .025) return;
  const { x, y, tuneDuration } = cabinRadio;
  g.save();
  g.globalAlpha = radio.vis * (tuning ? .76 + Math.sin(t * 49) * .16 : .94);
  rect(g, x + 15, y + 3, 7, 3, PAL.ck2);
  rect(g, x + 16, y + 4, 5, 1, PAL.y);
  px(g, x + (tuning ? 16 + Math.round(4 * (1 - tuning / tuneDuration)) : 20), y + 4, PAL.frm);
  px(g, x + 21, y + 9, PAL.e);
  g.restore();
}

function drawCabinRadiator(g, warm = 0) {
  const { x, y, w } = cabinRadiator;
  rect(g, x + 2, y + 5, w - 4, 15, PAL.dk2);
  rect(g, x, y + 6, 5, 3, PAL.st2);
  rect(g, x, y + 17, 5, 3, PAL.st2);
  rect(g, x + w - 7, y + 18, 6, 3, PAL.st2);
  rect(g, x + w - 3, y + 18, 3, 7, PAL.st2);
  rect(g, x + w - 2, y + 23, 4, 2, PAL.st1);
  for (let i = 0; i < 8; i++) {
    const rib = x + 4 + i * 5;
    rect(g, rib, y + 2, 4, 20, PAL.st2);
    rect(g, rib + 1, y + 1, 3, 20, PAL.st1);
    rect(g, rib + 1, y + 3, 1, 12, PAL.st3);
    px(g, rib + 2, y + 1, PAL.st3);
    rect(g, rib + 1, y + 20, 2, i === 0 || i === 7 ? 5 : 1, PAL.st2);
  }
  rect(g, x + w - 7, y + 6, 7, 3, PAL.st1);
  rect(g, x + w - 2, y + 5, 3, 5, PAL.wd3);
  px(g, x + w - 1, y + (warm > .45 ? 6 : 8), PAL.br1);
}

function drawCabinRadiatorHeat(g, radiator, t) {
  if (radiator.vis < .2) return;
  const { x, y } = cabinRadiator;
  g.save();
  for (let i = 0; i < 8; i++) {
    const p = (t * .74 + i / 8) % 1;
    const dx = Math.sin(t * 6 + i * 2) > 0 ? 1 : -1;
    const row = y - Math.round(1 + p * 9);
    const col = x + 6 + (i % 4) * 9;
    g.globalAlpha = radiator.vis * .22 * Math.sin(p * Math.PI);
    g.drawImage(g.canvas, col, row, 8, 1, col + dx, row, 8, 1);
  }
  g.restore();
}

function drawCabinGuitar(g, pluck = 0) {
  const { x, y, duration } = cabinGuitar;
  const head = y - 45, hole = y - 15, bridge = y - 6;
  rect(g, x - 2, head - 3, 5, 2, PAL.wd3);
  px(g, x, head - 3, PAL.br1);
  rect(g, x - 2, head, 5, 1, PAL.wd3);
  rect(g, x - 3, head + 1, 7, 6, PAL.wd3);
  rect(g, x - 2, head + 1, 5, 5, PAL.B);
  rect(g, x - 1, head + 1, 3, 1, PAL.T);
  for (const dy of [2, 4, 6]) {
    px(g, x - 4, head + dy, PAL.st2);
    px(g, x + 4, head + dy, PAL.st2);
  }

  // 琴肩、腰线和下琴腹共用琴颈的中轴。
  const widths = [3, 5, 7, 8, 8, 8, 7, 6, 6, 6, 7, 8, 8, 9, 9, 9, 9, 9, 8, 8, 7, 6, 4, 2];
  const top = y - widths.length + 1;
  for (const [i, half] of widths.entries()) {
    const row = top + i;
    rect(g, x - half, row, half * 2 + 1, 1, PAL.wd3);
    if (i === 0 || i === widths.length - 1) continue;
    rect(g, x - half + 1, row, half * 2 - 1, 1, PAL.T);
    if (i < widths.length - 3) rect(g, x - half + 2, row, half * 2 - 3, 1, PAL.ck1);
    if (i >= 2 && i <= 16) px(g, x - half + 1, row, PAL.sn2);
  }
  rect(g, x - 4, hole + 4, 1, 7, PAL.sn2);
  rect(g, x + 5, hole + 3, 1, 5, PAL.T);
  pixCircle(g, x, hole, 4, PAL.sn2);
  pixCircle(g, x, hole, 3, PAL.wd3);
  pixCircle(g, x, hole, 2, PAL.dk2);

  rect(g, x - 2, head + 7, 5, hole - head - 10, PAL.wd3);
  rect(g, x - 1, head + 8, 3, hole - head - 12, PAL.B);
  rect(g, x - 1, head + 7, 3, 1, PAL.rg7);
  for (const row of [head + 12, head + 17, head + 21, head + 25]) {
    rect(g, x - 1, row, 3, 1, PAL.ck2);
  }
  rect(g, x - 3, bridge, 7, 3, PAL.wd3);
  rect(g, x - 2, bridge, 5, 1, PAL.rg7);
  const flutter = Math.round(Math.sin((duration - pluck) * 46) * pluck);
  rect(g, x, head + 9, 1, hole - head - 11, PAL.ck1);
  townPixelLine(g, x, hole - 2, x + flutter, hole + 2, PAL.wd2);
  townPixelLine(g, x + flutter, hole + 2, x, bridge - 1, PAL.ck2);
}

function drawCabinCoffeeStand(g) {
  const { x, y } = cabinCoffeeStand;
  rect(g, x - 10, y - 15, 20, 12, PAL.wd2);
  rect(g, x - 8, y - 13, 15, 9, PAL.wd3);
  rect(g, x - 7, y - 12, 13, 7, PAL.wd1);
  rect(g, x - 9, y - 5, 2, 5, PAL.wd3);
  rect(g, x + 7, y - 5, 2, 5, PAL.wd3);
  rect(g, x - 11, y - 16, 23, 3, PAL.wd3);
  rect(g, x - 10, y - 17, 21, 2, PAL.T);
  rect(g, x + 6, y - 23, 5, 6, PAL.fb2);
  rect(g, x + 6, y - 23, 5, 1, PAL.frm);
  px(g, x + 8, y - 20, PAL.rg7);
  rect(g, x + 7, y - 7, 10, 2, PAL.wd2);
  rect(g, x + 8, y - 7, 9, 1, PAL.T);
  rect(g, x + 8, y - 5, 3, 2, PAL.wd3);
}

function drawCabinCoffeeCup(g, x, y, t, tilted = false) {
  rect(g, x - 2, y - 4, 5, 3, PAL.fb2);
  rect(g, x - 1, y - 5, 3, 1, PAL.frm);
  px(g, x + (tilted ? -2 : 0), y - 4, PAL.wd3);
  px(g, x + 2, y - 4, PAL.coastWash);
  px(g, x + 3, y - 3, PAL.frm);
  rect(g, x - 1, y - 1, 3, 1, PAL.dk2);
  const puff = (t * 1.8) % 1;
  if (!tilted && puff > .18 && puff < .78) {
    px(g, x + Math.round(Math.sin(t * 3)), y - 6 - Math.round(puff * 3), PAL.L);
  }
}

function drawCabinShelfCup(g, t) {
  const { x, y } = cabinCoffeeCup;
  return drawPetOccluder(g, cabinCoffeeCupLayer, x - 2, y - 9, cabinCoffeeStand.y,
    layer => drawCabinCoffeeCup(layer, 2, 9, t));
}

function drawCabinPetCoffee(g, p, t) {
  const coffee = p.cabinCoffee, age = coffee.age - coffee.approach;
  if (age < cabinCoffeeTake || age >= cabinCoffeeDone) return;
  const sip = cabinCoffeeSips.find(start => age >= start && age < start + .38);
  const lift = sip === undefined ? 0 : Math.sin((age - sip) * Math.PI / .38);
  const carry = smooth01((age - cabinCoffeeTake) / .38) *
    (1 - smooth01((age - cabinCoffeeReturn) / (cabinCoffeeDone - cabinCoffeeReturn)));
  const shelfX = (cabinCoffeeCup.x - p.x) * p.facing, shelfY = cabinCoffeeCup.y - p.y;
  const cupX = Math.round(lerp(shelfX, 5, carry) - lift * 2);
  const cupY = Math.round(lerp(shelfY, -1, carry) - lift * 2);
  drawCabinCoffeeCup(g, cupX, cupY, t, lift > .65);
}

function drawCabinGrinder(g, grind = 0) {
  const { x, y, duration } = cabinCoffeeStand;
  rect(g, x - 8, y - 24, 12, 7, PAL.wd3);
  rect(g, x - 7, y - 23, 10, 5, PAL.wd1);
  rect(g, x - 6, y - 21, 8, 3, PAL.wd2);
  px(g, x - 2, y - 20, PAL.br1);
  if (grind > 0 && grind < .25) {
    rect(g, x - 6, y - 19, 8, 2, PAL.T);
    px(g, x - 4, y - 19, PAL.wd3);
    px(g, x, y - 19, PAL.wd3);
  }
  rect(g, x - 6, y - 26, 8, 2, PAL.st2);
  rect(g, x - 5, y - 27, 6, 2, PAL.br1);
  const a = grind > 0 ? 3 * TAU * (1 - (grind / duration) ** 1.25) : 0;
  const end = x - 2 + Math.round(6 * Math.cos(a)), rise = Math.round(2 * Math.sin(a));
  townPixelLine(g, x - 2, y - 28, end, y - 29 + rise, PAL.st3);
  rect(g, end - 1, y - 31 + rise, 3, 2, PAL.wd3);
  px(g, end, y - 31 + rise, PAL.T);
}

const cabinFirebox = { x: 250, spring: 101, top: 89, floor: 125 };

function drawCabinChimney(g, R) {
  /* 烟道窄，集烟罩向炉膛逐层放宽。每级退台对应一层砌石。 */
  const shoulders = [15, 15, 15, 15, 15, 15, 15, 16, 17, 19, 21, 24, 27, 30, 33, 36];
  const halfWidth = row => shoulders[Math.min(row, shoulders.length - 1)];
  const x = cabinFirebox.x;
  for (let row = 0, y = 0; y < 128; row++, y += 5) {
    const half = halfWidth(row), left = x - half, right = x + half, h = Math.min(5, 128 - y);
    rect(g, left - 2, y, half * 2 + 5, h, PAL.wd3);
    rect(g, left, y, half * 2 + 1, h, PAL.st1);
    rect(g, left, y, 2, h, PAL.st3);
    rect(g, right - 3, y, 4, h, PAL.st2);
    if (h === 5) rect(g, left, y + 4, half * 2 + 1, 1, PAL.st2);
    for (let joint = x - 36 + (row % 2 ? 6 : 0); joint < right - 3; joint += 12) {
      if (joint <= left + 2) continue;
      rect(g, joint, y, 1, h, PAL.st2);
      if ((joint + row) % 3 === 0) rect(g, joint + 1, y, 4, 1, PAL.st3);
    }
  }
  for (let i = 0; i < 16; i++) {
    const across = R(), row = Math.floor(R() * 24), half = halfWidth(row);
    rect(g, x - half + 3 + Math.floor(across * (half * 2 - 9)), row * 5 + 1, 2, 1, PAL.st3);
  }
}

function cabinArchHalfWidth(y, width, height) {
  const rise = Math.max(0, cabinFirebox.spring - y);
  return Math.round(width * Math.sqrt(Math.max(0, 1 - (rise / height) ** 2)));
}

const cabinFireboxOpening = new Path2D();
for (let y = cabinFirebox.top; y <= cabinFirebox.floor; y++) {
  const half = cabinArchHalfWidth(y, 19, 13);
  cabinFireboxOpening.rect(cabinFirebox.x - half, y, half * 2 + 1, 1);
}

function drawCabinFireplaceMouth(g) {
  const { x, spring, top } = cabinFirebox;
  for (let y = 84; y < 128; y++) {
    const outer = cabinArchHalfWidth(y, 24, 18);
    rect(g, x - outer, y, outer * 2 + 1, 1, PAL.st3);
    if (y < top) continue;
    const inner = cabinArchHalfWidth(y, 19, 13);
    rect(g, x - inner, y, inner * 2 + 1, 1, PAL.n);
    rect(g, x - inner + 2, y, inner * 2 - 3, 1, PAL.dk2);
  }
  for (const angle of [.35, .70, 1.07, 1.37, 1.77, 2.07, 2.44, 2.79]) {
    const cos = Math.cos(angle), sin = Math.sin(angle);
    townPixelLine(g, x + Math.round(23 * cos), spring - Math.round(17 * sin),
      x + Math.round(19 * cos), spring - Math.round(13 * sin), PAL.st2);
  }
  for (const y of [106, 114, 121]) {
    rect(g, 226, y, 5, 1, PAL.st2);
    rect(g, 270, y, 5, 1, PAL.st2);
  }
  rect(g, 233, 122, 34, 4, PAL.st2);
  rect(g, 235, 122, 30, 1, PAL.dk2);
  rect(g, 222, 126, 56, 4, PAL.st2);
  rect(g, 224, 125, 52, 2, PAL.st3);
}

function drawCabinFireboxLight(g, fire, t) {
  const pulse = .94 + .041 * Math.sin(t * 8.7) + .027 * Math.sin(t * 13.1);
  const intensity = Math.max(fire.vis, fire.ember * .18) * pulse;
  if (intensity < .015) return;

  /* 先照亮炉膛，再画柴火和水壶。光止于石拱的内沿。 */
  g.save();
  g.clip(cabinFireboxOpening);
  g.globalCompositeOperation = 'screen';
  g.globalAlpha = intensity;
  g.translate(cabinFirebox.x + Math.sin(t * 6.3) * fire.vis, 121);
  g.scale(.71, 1);
  const reach = lerp(19, 54, fire.vis);
  const glow = g.createRadialGradient(0, 0, 0, 0, 0, reach);
  glow.addColorStop(0, 'rgba(255,164,85,.60)');
  glow.addColorStop(.38, 'rgba(243,133,68,.43)');
  glow.addColorStop(.68, 'rgba(224,115,65,.24)');
  glow.addColorStop(1, 'rgba(196,100,57,0)');
  g.fillStyle = glow;
  g.fillRect(-reach, -reach, reach * 2, reach * 2);
  g.restore();
}

function drawCabinMantel(g) {
  rect(g, 220, 80, 60, 3, PAL.st2);
  rect(g, 218, 77, 64, 3, PAL.wd3);
  rect(g, 219, 77, 62, 1, PAL.T);
  rect(g, 220, 78, 60, 1, PAL.wd2);
  for (const x of [223, 273]) {
    rect(g, x, 80, 4, 4, PAL.wd3);
    rect(g, x + 1, 81, 2, 2, PAL.wd2);
  }
}

const cabinHearthBack = 130, cabinHearthFront = 140;
const cabinHearthX = (x, y) => cabinFloorX(x, y, cabinHearthBack);

function drawCabinHearthTools(g) {
  for (let y = cabinHearthBack; y <= cabinHearthFront; y++) {
    const left = cabinHearthX(222, y), right = cabinHearthX(278, y);
    rect(g, left, y, right - left + 1, 1, PAL.st2);
    if (y > cabinHearthBack && y < cabinHearthFront && y !== 135) {
      const seam = cabinHearthX(y < 135 ? 240 : 250, y);
      rect(g, left + 2, y, seam - left - 2, 1, PAL.st1);
      rect(g, seam + 1, y, right - seam - 2, 1, PAL.st1);
    }
  }
  const nearLeft = cabinHearthX(222, cabinHearthFront), nearRight = cabinHearthX(278, cabinHearthFront);
  rect(g, nearLeft, cabinHearthFront + 1, nearRight - nearLeft + 1, 2, PAL.dk2);
  rect(g, nearLeft + 1, cabinHearthFront, nearRight - nearLeft - 1, 1, PAL.st3);
  for (const x of [231, 242, 252, 269]) px(g, cabinHearthX(x, 136 + x % 2), 136 + x % 2, PAL.st2);
  townPixelLine(g, 284, 112, 292, 135, PAL.dk2);
  townPixelLine(g, 286, 114, 291, 134, PAL.st2);
  rect(g, 283, 111, 3, 3, PAL.br1);
  px(g, 292, 134, PAL.dk2); px(g, 289, 135, PAL.dk2);
}

function drawCabinHearthGlints(g, fire, t) {
  const strength = fire.vis * (.61 + .18 * Math.sin(t * 8.7) + .14 * Math.sin(t * 13.1));
  if (strength < .03) return;
  g.save();
  g.globalAlpha = strength * .6;
  rect(g, 244, 129, 14, 1, PAL.y);
  rect(g, cabinHearthX(230, 137), 137, 12, 1, PAL.T);
  rect(g, cabinHearthX(261, 137), 137, 9, 1, PAL.T);
  px(g, 284, 111, PAL.y);
  px(g, 285, 112, PAL.e);
  g.restore();
}

function drawCabinBook(g, book) {
  const x = cabinTable.x - 3, y = cabinTable.y - 12;
  const spread = (book.page + Number(book.turn > .52)) % 4;
  rect(g, x - 7, y - 2, 13, 3, PAL.rg8);
  rect(g, x - 6, y - 3, 5, 3, PAL.frm);
  rect(g, x + 1, y - 3, 5, 3, PAL.rg7);
  rect(g, x - 5, y - (spread % 2 ? 1 : 2), spread < 2 ? 3 : 2, 1, PAL.st3);
  rect(g, x + 2, y - (spread % 2 ? 2 : 1), spread < 2 ? 2 : 3, 1, PAL.st3);
  if (spread >= 2) px(g, x + (spread === 2 ? -3 : 3), y - 3, PAL.fb1);
  px(g, x, y - 1, PAL.br1);
  if (!book.turn) return;
  const lift = smooth01(Math.sin(book.turn * Math.PI));
  const tip = Math.round(5 * Math.cos(book.turn * Math.PI));
  for (let dx = Math.min(tip, 0); dx <= Math.max(tip, 0); dx++) {
    const rise = Math.round(lift * (2 + 3 * Math.abs(dx) / 5));
    rect(g, x + dx, y - 2 - rise, 1, 3, PAL.frm);
    px(g, x + dx, y - rise, PAL.st3);
  }
}

const cabinCatStretch = sprite([
  '................',
  '.oo.............',
  '.oyo............',
  '..oyoooo..oo.o..',
  '...oyyyyo.oyo...',
  '...oyyyyyooyo...',
  '....oyyyyyyyyo..',
  '....oyTyyyoyyoo.',
  '....ooyTyyoyyyo.',
  '......oooyyoooo.',
]);
const cabinCatCurl = sprite([
  '..............',
  '..............',
  '..............',
  '..............',
  '.....ooo..o.o.',
  '...ooyyyoooyo.',
  '..oyTyTyyoyyo.',
  '..oyyyTooyyyo.',
  '..oyTyyyyyoo..',
  '...oooooooo...',
]);
const cabinCatAwake = sprite([
  '..o...o.......',
  '.oyo.oyo......',
  '.oyyyyTo......',
  '.oyoyoyo......',
  '.oPyyyoo...oo.',
  '..oyyyyyooooo.',
  '...oyTyyyyoyo.',
  '...oyyyyyyoo..',
  '..oyoyyyyyo...',
  '..oooooooo....',
]);

function cabinCatSprite(n, t) {
  if (n.state === 'sleep') return cabinCatCurl;
  if (n.cabinPose === 'jump') return SPR.cat[1];
  if (n.state === 'walk') return SPR.cat[Math.floor(t * 8) % 2];
  if (n.cabinPose === 'stretch') return cabinCatStretch;
  return cabinCatAwake;
}
