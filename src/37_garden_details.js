'use strict';

const gardenPaperLamp = { x: 299, y: 72 };
const gardenFlowers = [{ x: 116, y: 105, h: 5 }, { x: 136, y: 100, h: 6 }, { x: 158, y: 102, h: 5 }];

function drawGardenGateView(g) {
  for (const [x, y, w, h, ink] of [[117, 74, 12, 8, PAL.gardenMossDark], [114, 70, 8, 6, PAL.gardenPines],
    [126, 71, 6, 5, PAL.gardenMoss], [128, 77, 6, 4, PAL.bm1], [112, 79, 7, 4, PAL.G]]) {
    gardenClump(g, x, y, w, h, x, ink);
  }
  for (const [x, y, w] of [[117, 70, 3], [120, 77, 4], [126, 74, 3], [126, 80, 4], [123, 83, 3]]) {
    rect(g, x, y, w, 1, y < 79 ? PAL.gardenHill : PAL.gardenMossLight);
  }
  rect(g, 107, 85, 25, 2, PAL.gardenMossDark);
  rect(g, 119, 87, 12, 1, PAL.gardenMossLight);
}

function drawGardenGate(g) {
  rect(g, 103, 62, 4, 26, PAL.gardenMossDark);
  rect(g, 104, 63, 1, 22, PAL.bm1);
  rect(g, 102, 62, 6, 1, PAL.wd2);
  for (let i = 0; i < 5; i++) {
    const x = 106 + i * 3, y = 66 + i, bottom = 85 - i;
    rect(g, x, y, 3, bottom - y, PAL.gardenMossDark);
    rect(g, x, y, 1, bottom - y, i % 2 ? PAL.gardenMossLight : PAL.bm1);
    px(g, x + 1, y, PAL.gardenMossLight);
  }
  townPixelLine(g, 105, 68, 120, 73, PAL.wd3);
  townPixelLine(g, 105, 82, 120, 78, PAL.wd2);
  px(g, 105, 69, PAL.ck2); px(g, 105, 81, PAL.ck2);
  rect(g, 119, 75, 3, 1, PAL.ck1);
}

function drawGardenGateLight(g, fx, byId, t, dn) {
  const strength = dn.day * dn.sun.k * (1 - fx.environment.cloudCover);
  if (strength < .03) return;
  const sway = byId.wind.vis * Math.sin(t * 1.14);
  g.save();
  g.globalAlpha = strength * .42;
  px(g, 126 + Math.round(sway), 74, PAL.gardenHill);
  rect(g, 124 + Math.round(sway), 79, 3, 1, PAL.bm1);
  px(g, 128 - Math.round(sway), 81, PAL.gardenMossLight);
  g.restore();
}

function drawGardenFlowerBorder(g) {
  for (const [i, { x, y, h }] of gardenFlowers.entries()) {
    mapContact(g, x, y, 9, 2, PAL.gardenMossDark, PAL.gardenMossDark);
    for (const [dx, rise] of [[-8, 4], [-5, 6], [4, 5], [8, 3]]) {
      const tipX = x + dx, tipY = y - rise;
      const side = Math.sign(dx);
      townPixelLine(g, x, y, tipX, tipY, PAL.G);
      for (let step = 1; step <= 3; step++) {
        const leafX = Math.round(lerp(x, tipX, step / 3)), leafY = Math.round(lerp(y, tipY, step / 3));
        px(g, leafX - side, leafY - 1, PAL.gardenMossLight);
        px(g, leafX, leafY, step === 3 ? PAL.bm1 : PAL.gardenPines);
      }
    }
    for (const [dx, lift] of [[-3, 2], [2, 0], [5, 3]]) {
      const flowerX = x + dx, flowerY = y - h + lift;
      townPixelLine(g, x + Math.sign(dx), y - 1, flowerX, flowerY, PAL.G);
      px(g, flowerX, flowerY - 1, PAL.gardenVioletLight);
      rect(g, flowerX - 1, flowerY, 3, 1, PAL.gardenViolet);
      px(g, flowerX, flowerY, i === 1 ? PAL.frm : PAL.gardenVioletLight);
    }
  }
}

function drawGardenPaperLamp(g) {
  const { x, y } = gardenPaperLamp;
  rect(g, x, 66, 1, 3, PAL.wd3);
  rect(g, x - 1, y - 4, 3, 1, PAL.wd3);
  rect(g, x - 2, y - 3, 5, 1, PAL.ct2);
  rect(g, x - 3, y - 2, 7, 4, PAL.ct2);
  rect(g, x - 2, y - 2, 5, 4, PAL.gardenPaper);
  rect(g, x - 2, y - 1, 5, 1, PAL.rg7);
  rect(g, x - 2, y + 1, 5, 1, PAL.rg7);
  rect(g, x - 2, y + 2, 5, 1, PAL.ct2);
  rect(g, x - 1, y + 3, 3, 1, PAL.wd3);
  px(g, x, y + 4, PAL.ck2);
}

function drawGardenEntry(g) {
  rect(g, 260, 84, 14, 4, PAL.wd3);
  rect(g, 261, 84, 12, 3, PAL.ck1);
  rect(g, 261, 84, 12, 1, PAL.dk3);
  for (let x = 262; x < 273; x += 2) px(g, x, 85, PAL.ck2);
  for (const [x, y] of [[279, 86], [284, 87]]) {
    rect(g, x, y, 4, 2, PAL.wd3);
    rect(g, x, y - 1, 4, 2, PAL.T);
    rect(g, x + 1, y - 1, 2, 1, PAL.se2);
    px(g, x + 1, y - 2, PAL.se1);
  }
}

function drawGardenPaperGlow(g, fx, t, dn) {
  if (dn.lit < .02) return;
  const { x, y } = gardenPaperLamp;
  g.save();
  g.globalAlpha = dn.lit * .88;
  rect(g, x - 1, y - 3, 3, 6, PAL.y);
  rect(g, x - 2, y - 2, 5, 4, PAL.y);
  rect(g, x - 1, y - 2, 3, 1, PAL.f);
  rect(g, x - 1, y, 3, 1, PAL.f);
  rect(g, x - 1, y + 1, 3, 1, PAL.gardenPaper);
  px(g, x, y, PAL.w);
  const wet = smooth01((fx.wet - .16) / .68);
  for (let row = 0; row < 5; row++) {
    const flick = Math.sin(t * (3.1 + row * .4) + row * 1.7);
    const span = [1, 3, 5, 4, 2][row];
    g.globalAlpha = dn.lit * wet * (.24 - row * .028) * (1 + flick * .21);
    rect(g, x - Math.floor(span / 2) + Math.round(flick), 78 + row, span, 1, row < 2 ? PAL.f : PAL.y);
  }
  g.restore();
}

const gardenMapleLeaf = sprite([
  '....a....', '.a.al.a..', '.laalal..', '..allla..', 'aallMllaa', '.MllMllM.', '..MM.Mm..', '....M....',
], { a: PAL.gardenMapleLight, l: PAL.gardenMaple, m: PAL.gardenMossDark, M: PAL.G });
const gardenMapleTips = [[2, 167, 12], [12, 160, 12], [22, 156, 11], [28, 162, 9], [18, 168, 10], [8, 174, 11]];

function gardenLeafSway(t, wind, phase, amount) {
  return Math.sin(t * 1.12 - phase) * wind * amount;
}

function drawGardenMaple(g, t, wind, winter = 0) {
  const bough = Math.round(gardenLeafSway(t, wind, .1, 1.4));
  const tip = Math.round(bough + gardenLeafSway(t, wind, .55, 1.2));
  const branch=[[-7,181,6],[6,175,4],[16+bough,167,2],[27+tip,161,1]];
  gardenLimb(g,branch);
  if(winter>.36)for(let i=1;i<branch.length;i++) {
    const [x,y]=branch[i-1],[xx,yy]=branch[i];
    townPixelLine(g,x,y-1,xx,yy-1,i%2?PAL.farmSnow:PAL.farmSnowSlope);
    if(winter>.7)rect(g,xx-1,yy-1,3,1,PAL.farmSnow);
  }
  const leaves = gardenMapleTips.map(([x, y, size], i) => {
    const offset = Math.round(bough * x / 25 + gardenLeafSway(t, wind, i * .68, 1.1));
    const leafX = x + offset, leafY = y + Math.round(gardenLeafSway(t, wind, i * .68 + .7, .95));
    townPixelLine(g, Math.max(0, x - 3) + Math.round(bough * x / 25), Math.round(177 - x * .58),
      leafX, leafY + 3, PAL.wd2);
    if (winter>.55+i%3*.13)rect(g,leafX-1,leafY+2,3,1,PAL.farmSnowSlope);
    return [leafX, leafY, size];
  });
  for (const [x, y, size] of leaves) {
    const width = Math.round(size*(1-winter));
    if (width>1) g.drawImage(gardenMapleLeaf, x - Math.floor(width / 2), y - Math.floor(width / 2), width, width - 1);
  }
}

const gardenShadowLayer = makeCanvas(86, 56);
const gardenShadowLeaves = [[14, 30, 11], [24, 28, 8], [30, 35, 10], [40, 39, 8], [44, 12, 10],
  [37, 8, 8], [51, 17, 9], [62, 43, 11], [70, 49, 8], [68, 38, 9], [73, 12, 9]];

function drawGardenSandShadow(g, fx, byId, t, dn) {
  const sh = dn.shadow;
  if (sh.alpha < .025) return;
  const layer = gardenShadowLayer.g;
  const ink = sh.src === 'moon' ? PAL.k : PAL.gardenStoneDark;
  layer.clearRect(0, 0, 86, 56);
  for (const [x0, y0, x1, y1] of [[85, 11, 70, 20], [70, 20, 53, 26], [53, 26, 36, 36], [36, 36, 15, 30],
    [59, 24, 50, 15], [50, 15, 39, 10], [53, 26, 60, 37], [60, 37, 69, 48], [72, 18, 73, 12]]) {
    townPixelLine(layer, x0, y0, x1, y1, ink);
    if (x0 >= 70) townPixelLine(layer, x0, y0 + 1, x1, y1 + 1, ink);
  }
  const wind = byId.wind.vis;
  for (const [i, [x, y, size]] of gardenShadowLeaves.entries()) {
    const width=Math.round(size*(1-dn.season.winter));
    const inset = Math.floor(width / 2), shift = Math.round(gardenLeafSway(t, wind, i * .57, 1.6));
    if(width>1)layer.drawImage(gardenMapleLeaf, x - inset + shift, y - inset, width, width - 1);
  }
  layer.globalCompositeOperation = 'source-in';
  layer.fillStyle = ink;
  layer.fillRect(0, 0, 86, 56);
  layer.globalCompositeOperation = 'source-over';

  const { kx, ky } = lightVector(sh);
  g.save();
  g.beginPath();
  g.rect(241, 113, 79, 67);
  g.clip();
  g.translate(325, 125);
  g.transform(.87 + .13 * Math.abs(kx), -.095 * kx, .35 * kx, .76 + ky * .58, 0, 0);
  g.globalCompositeOperation = 'multiply';
  g.globalAlpha = sh.alpha * (sh.src === 'moon' ? .27 : .31) * (1 - fx.environment.cloudCover * .6);
  g.drawImage(gardenShadowLayer.c, -85, -11);
  g.restore();
}
