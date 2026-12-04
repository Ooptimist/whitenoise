'use strict';

const gardenShoji = { x: 234, y: 68, w: 15, h: 13 };
const gardenTanuki = { id: 'gardenTanuki', x: 243, y: 101 };
const gardenBasket = { id: 'gardenBasket', x: 71, y: 107 };
const gardenRake = { id: 'gardenRake', x: 309, y: 111 };

function gardenShojiGap(travel) { return Math.round(smooth01(travel) * 7); }

function drawGardenShojiPanel(g, x, y) {
  rect(g, x, y, 8, 11, PAL.wd2);
  rect(g, x + 1, y + 1, 6, 9, PAL.frm);
  rect(g, x + 2, y + 1, 1, 9, PAL.rg7);
  rect(g, x + 5, y + 1, 1, 9, PAL.rg7);
  for (const row of [3, 6, 9]) rect(g, x + 1, y + row, 6, 1, PAL.ck2);
  rect(g, x + 3, y + 1, 1, 9, PAL.wd1);
  px(g, x + 6, y + 7, PAL.wd3);
}

function drawGardenShoji(g, travel = 0) {
  const { x, y, w, h } = gardenShoji, gap = gardenShojiGap(travel);
  rect(g, x - 1, y - 1, w + 2, h + 1, PAL.wd3);
  rect(g, x, y, w, 9, PAL.se2);
  rect(g, x + 1, y + 2, 3, 5, PAL.wd2);
  rect(g, x + 1, y + 2, 2, 2, PAL.rg7);
  px(g, x + 1, y + 3, PAL.wd1);
  rect(g, x, y + 8, w, 3, PAL.gardenMossLight);
  rect(g, x, y + 8, w, 1, PAL.bb2);
  rect(g, x + 1, y + 10, w - 1, 1, PAL.dk3);
  px(g, x + 4, y + 9, PAL.gardenMossDark);
  drawGardenShojiPanel(g, x + 7, y);
  drawGardenShojiPanel(g, x + gap, y);
  rect(g, x, y - 1, w, 1, PAL.wd1);
  rect(g, x, y + 11, w, 1, PAL.T);
  rect(g, x, y + 12, w, 1, PAL.wd2);
}

function drawGardenShojiSpill(g, fx, dn) {
  const { x, y } = gardenShoji;
  const gap = gardenShojiGap(fx.environment.shoji.travel);
  if (!gap || dn.lit < .02) return;
  g.save();
  for (let row = 0; row < 8; row++) {
    const spread = Math.min(Math.floor(row * .6), gap);
    g.globalAlpha = dn.lit * (gap / 7) * (.67 - row * .075);
    rect(g, x + 1 - spread * 2, y + 13 + row, gap + spread * 2, 1, row < 3 ? PAL.y : PAL.gardenPaper);
  }
  g.restore();
}

function drawGardenShojiInteriorGlow(g, fx, dn) {
  const gap = gardenShojiGap(fx.environment.shoji.travel);
  if (!gap || dn.lit < .02) return;
  const { x, y } = gardenShoji;
  g.save();
  g.globalAlpha = dn.lit * .43 * (gap / 7);
  rect(g, x, y + 8, gap, 3, PAL.y);
  g.globalAlpha *= .55;
  rect(g, x, y + 3, gap, 5, PAL.gardenPaper);
  g.restore();
}

const gardenTanukiSprite = sprite([
  '.......w.......', '......whw......', '....wwhhhw.....', '..wwhhhhhhww...', '.wwqhhhhhhqww..',
  '..wwwwwwwwwww..', '...dettttted...', '...dmktttkmd...', '...dtcctcctd...', '....ddckcdd....',
  '...dttcccetd...', '..detcccccetd..', '..dttcccccftd..', '..detccccfffd..', '...ddccccffdd..', '...dddddddddd..',
], { w: PAL.wd3, h: PAL.ck2, q: PAL.dk3, d: PAL.wd3, t: PAL.st1, e: PAL.st2, m: PAL.wd2, k: PAL.o,
  c: PAL.rg7, f: PAL.gardenStoneLight });

function drawGardenTanuki(g) {
  drawSpr(g, gardenTanukiSprite, gardenTanuki.x, gardenTanuki.y, false);
}

const gardenTanukiFall = .5;

function drawGardenTanukiDrip(g, drop, rain) {
  const { x, y } = gardenTanuki;
  if (rain > .25) rect(g, x - 4, y - 12, 3, 1, PAL.gardenPaper);
  if (!drop) return;
  const edge = x + drop.side * 5, d = drop.age;
  if (d < .12) {
    px(g, edge, y - 10, PAL.gardenShallows);
  } else if (d < gardenTanukiFall) {
    const p = (d - .12) / (gardenTanukiFall - .12);
    rect(g, edge + drop.side * p, y - 9 + 9 * p * p, 1, p > .7 ? 2 : 1, PAL.L);
  } else {
    const radius = 1 + Math.floor((d - gardenTanukiFall) * 13);
    px(g, edge - radius, y + 1, PAL.gardenShallows);
    px(g, edge + radius, y + 1, PAL.gardenShallows);
  }
}

function drawGardenTanukiSniffs(g, sniff) {
  g.save();
  for (const [pet, reaction] of sniff) {
    if (reaction.pause <= 0 || pet.state !== 'react') continue;
    const phase = ((.89 - reaction.pause) * 2.7) % 1;
    g.globalAlpha = (1 - phase) * .75;
    px(g, pet.x + pet.facing * (4 + phase * 3), pet.y - 6 - phase * 2, PAL.frm);
    px(g, pet.x + pet.facing * (5 + phase * 3), pet.y - 4, PAL.gardenPaper);
  }
  g.restore();
}

function drawGardenBasket(g) {
  const { x, y } = gardenBasket;
  rect(g, x - 3, y - 11, 7, 1, PAL.ck2);
  rect(g, x - 4, y - 10, 1, 4, PAL.wd2);
  rect(g, x + 4, y - 10, 1, 4, PAL.wd2);
  rect(g, x - 5, y - 7, 11, 6, PAL.wd2);
  rect(g, x - 4, y - 1, 9, 1, PAL.wd3);
  for (let row = 0; row < 4; row++) {
    const edge = row < 2 ? 4 : 3;
    rect(g, x - edge, y - 5 + row, edge * 2 + 1, 1, row % 2 ? PAL.ck2 : PAL.ck1);
    for (let col = -edge + (row % 2); col < edge; col += 2) {
      px(g, x + col, y - 5 + row, row < 2 ? PAL.dk3 : PAL.wd1);
    }
  }
  rect(g, x - 5, y - 7, 11, 1, PAL.ck1);
  rect(g, x - 4, y - 6, 9, 1, PAL.wd3);
}

function drawGardenBasketCloth(g, t, wind) {
  const { x, y } = gardenBasket;
  const lift = Math.round(Math.max(0, gardenLeafSway(t, wind, 1.1, 1.6)));
  rect(g, x, y - 8, 5, 2, PAL.frm);
  rect(g, x + 1, y - 6, 4, 2, PAL.rg7);
  rect(g, x + 2 + Math.min(1, lift), y - 4 - lift, 3, 1, PAL.frm);
  px(g, x + 4 + Math.min(1, lift), y - 3 - lift, PAL.fb2);
}

function gardenPlaqueSway(t, wind) {
  return gardenLeafSway(t, wind, .3, 2.15) + gardenLeafSway(t * 1.64, wind, 1.8, .75);
}

function drawGardenPlaque(g, sway) {
  const x = 99 + Math.round(Math.min(2.4, sway)), y = 73;
  townPixelLine(g, 104, 67, x, y, PAL.ck1);
  px(g, 104, 67, PAL.gardenPaper);
  rect(g, x - 3, y, 6, 8, PAL.wd3);
  rect(g, x - 2, y + 1, 4, 6, PAL.wd2);
  rect(g, x - 2, y + 1, 4, 1, PAL.wd1);
  px(g, x - 1, y + 5, PAL.gardenPaper);
  px(g, x, y + 4, PAL.gardenPaper);
  px(g, x + 1, y + 3, PAL.dk3);
  px(g, x - 1, y + 4, PAL.dk3);
}

function drawGardenRake(g) {
  const { x, y } = gardenRake;
  townPixelLine(g, x, y - 4, x + 8, y - 26, PAL.wd2);
  townPixelLine(g, x + 1, y - 5, x + 8, y - 25, PAL.ck1);
  townPixelLine(g, x, y - 5, x - 4, y - 2, PAL.ck2);
  townPixelLine(g, x, y - 5, x + 2, y - 2, PAL.ck2);
  rect(g, x - 6, y - 3, 12, 2, PAL.wd2);
  rect(g, x - 6, y - 3, 12, 1, PAL.ck1);
  for (let dx = -5; dx < 6; dx += 2) rect(g, x + dx, y - 1, 1, 2, PAL.ck2);
  px(g, x + 1, y - 7, PAL.rg7);
  px(g, x + 2, y - 9, PAL.rg7);
}

function drawGardenRakeTrack(g, y, ink) {
  townPixelLine(g, 280, y, 290, y, ink);
  townPixelLine(g, 290, y, 303, y - 1, ink);
  townPixelLine(g, 303, y - 1, W - 1, y - 4, ink);
}

function createGardenProps() {
  return { shoji: { open: false, travel: 0 }, tanukiDrop: null, tanukiWait: .6,
    sniff: new Map(), plaqueWait: rand(7, 12) };
}

function updateGardenProps(dt, fx, byId, pets, t) {
  const e = fx.environment, shoji = e.shoji;
  shoji.travel = clamp(shoji.travel + (shoji.open ? 1 : -1) * dt / .96, 0, 1);
  if (e.tanukiDrop && (e.tanukiDrop.age += dt) > .72) e.tanukiDrop = null;
  if (fx.rainI > .31 && !e.tanukiDrop && (e.tanukiWait -= dt) <= 0) {
    e.tanukiDrop = { side: Math.random() < .72 ? 1 : -1, age: 0 };
    e.tanukiWait = rand(.98, 2.15) / (.65 + fx.rainI * .35);
  }

  const wind = byId.wind;
  const nextSway = gardenPlaqueSway(t, wind.vis);
  if (wind.on && wind.vis > .72 && (e.plaqueWait -= dt) <= 0 && nextSway >= 2.35 && gardenPlaqueSway(t - dt, wind.vis) < 2.35) {
    e.plaqueWait = rand(21, 45);
    if (wind.src) ACCENTS.gardenPlaque(wind.src.gain, AE.ctx.currentTime + .02);
  }

  for (const pet of pets) {
    let reaction = e.sniff.get(pet);
    if (!reaction) { reaction = { near: false, pause: 0, cooldown: 0 }; e.sniff.set(pet, reaction); }
    reaction.pause = Math.max(0, reaction.pause - dt);
    reaction.cooldown = Math.max(0, reaction.cooldown - dt);
    if (!pet.on || pet.state === 'drag' || pet.seat) { reaction.near = false; reaction.pause = 0; continue; }
    const near = Math.abs(pet.x - gardenTanuki.x) < 12 && pet.y >= gardenTanuki.y - 3 && pet.y < gardenTanuki.y + 8;
    if (!near) { reaction.near = false; continue; }
    if (reaction.near || pet.state !== 'walk' || pet.seatTarget || pet.react > 0) continue;
    reaction.near = true;
    if (reaction.cooldown === 0) {
      pet.react = reaction.pause = .89;
      pet.facing = gardenTanuki.x < pet.x ? -1 : 1;
      reaction.cooldown = rand(26, 47);
    }
  }
}
