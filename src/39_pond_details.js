'use strict';

const pondBasket = { id: 'pondBasket', x: 57, y: 168 };
const pondStools = [{ id: 'pondStool', x: 37, y: 169 }, { id: 'pondStoolRight', x: 81, y: 169 }];
const pondLeafTray = { id: 'pondLeafTray', x: 296, y: 169 };
const pondOilLamp = { id: 'pondOilLamp', x: 19, y: 167 };
const pondStoolSeats = pondStools.map(({ id, x, y }, i) => ({ caster: id, x, y: y - 7,
  hit: [x - 8, y - 11, x + 8, y + 1], approach: { x, y: y + 4 }, facing: i === 0 ? 1 : -1 }));

function drawPondStool(g, { x, y }) {
  for (const offset of [-5, 5]) {
    rod(g, x + offset, y - 6, x + offset - 1, y - 2, PAL.wd3, PAL.ck2);
    rod(g, x + offset, y - 6, x + offset + Math.sign(offset), y, PAL.studyWalnut, PAL.ck1);
    px(g, x + offset + Math.sign(offset), y - 2, PAL.studyOak);
  }
  rect(g, x - 5, y - 3, 11, 1, PAL.ck2);
  rect(g, x - 6, y - 10, 13, 1, PAL.studyOak);
  rect(g, x - 7, y - 9, 15, 3, PAL.studyWalnut);
  rect(g, x - 7, y - 9, 15, 2, PAL.ck1);
  for (let i = -6; i <= 6; i += 3) px(g, x + i, y - 8, PAL.studyOak);
}

function drawPondFishBasket(g, catches = []) {
  const { x, y } = pondBasket;
  townPixelLine(g, x - 4, y - 9, x - 2, y - 14, PAL.studyWalnut);
  rect(g, x - 2, y - 14, 5, 1, PAL.studyOak);
  townPixelLine(g, x + 2, y - 14, x + 5, y - 9, PAL.ck1);
  for (let row = 0; row <= 9; row++) {
    const yy = y - 9 + row, half = row === 9 ? 4 : row > 5 ? 5 : 6;
    rect(g, x - half, yy, 2 * half + 1, 1, row % 2 ? PAL.studyWalnut : PAL.ck2);
    if (row > 2 && row < 9) for (let k = -half + 1 + row % 2; k < half; k += 2) px(g, x + k, yy, PAL.ck1);
  }
  rect(g, x - 6, y - 10, 13, 2, PAL.ck1);
  rect(g, x - 4, y - 10, 9, 1, PAL.pondBarkDark);
  if (catches.length > 0) rect(g, x - 3, y - 10, 4, 1, pondCatchStyles[catches[0]].side);
  if (catches.length > 1) rect(g, x + 1, y - 11, 3, 2, pondCatchStyles[catches[1]].side);
  px(g, x - 4, y - 9, PAL.studyOak);
  px(g, x + 5, y - 9, PAL.studyOak);
}

function drawPondLeafTray(g, t = 0, wind = 0) {
  const { x, y } = pondLeafTray;
  for (let row = 0; row < 7; row++) {
    const left = x - 10 - Math.round(row * .33);
    rect(g, left, y - 6 + row, 22, 1, row === 0 ? PAL.studyOak : row === 6 ? PAL.studyWalnut : PAL.ck2);
    if (row > 0 && row < 6) for (let j = row % 2 + 2; j < 20; j += 2) px(g, left + j, y - 6 + row, PAL.ck1);
    px(g, left, y - 6 + row, PAL.studyOak);
    px(g, left + 21, y - 6 + row, PAL.studyWalnut);
  }
  const leaves = [[-7, -3, PAL.pondWillow], [-2, -4, PAL.pondPad], [4, -3, PAL.gardenMossLight], [7, -5, PAL.pondPadShade]];
  for (const [i, [dx, dy, color]] of leaves.entries()) {
    const px0 = x + dx, py0 = y + dy;
    const lift = Math.round(smooth01((Math.sin(t * 2 - i * 1.16) - .45) / .55) * wind);
    rect(g, px0 - 2, py0 + 1, 5, 1, PAL.pondBarkLight);
    farmOval(g, px0, py0, 3, 1, color);
    rect(g, px0 - 2, py0 - 1 - lift, 4, 1 + lift, color);
    townPixelLine(g, px0, py0 + 1, px0 + 1, py0 - 1, PAL.pondWillowTip);
  }
}

function drawPondPropContacts(g) {
  mapContact(g, pondOilLamp.x, pondOilLamp.y, 6, 2, PAL.studyFloorShade, PAL.pondBark);
  for (const { x, y } of pondStools) mapContact(g, x, y, 7, 2, PAL.studyFloorShade, PAL.pondBark);
  mapContact(g, pondBasket.x, pondBasket.y, 7, 2, PAL.studyFloorShade, PAL.pondBark);
  mapContact(g, pondLeafTray.x - 1, pondLeafTray.y, 11, 2, PAL.studyFloorShade, PAL.pondBark);
}

function drawPondOilLamp(g, glow = 0, t = 0) {
  const { x, y } = pondOilLamp;
  townPixelLine(g, x - 3, y - 12, x - 2, y - 16, PAL.studyWalnut);
  rect(g, x - 1, y - 16, 3, 1, PAL.studyOak);
  townPixelLine(g, x + 2, y - 16, x + 3, y - 12, PAL.studyWalnut);
  rect(g, x - 3, y - 13, 7, 2, PAL.pondBarkDark);
  rect(g, x - 4, y - 11, 9, 2, PAL.ck2);
  rect(g, x - 3, y - 9, 7, 7, PAL.studyWalnut);
  rect(g, x - 2, y - 9, 5, 6, glow > .12 ? PAL.lt : PAL.studyFar);
  rect(g, x - 2, y - 8, 1, 4, glow > .12 ? PAL.br1 : PAL.studyMist);
  if (glow > .19) {
    const flick = Math.sin(t * 15) > .25 ? 1 : 0;
    rect(g, x, y - 7 - flick, 2, 3 + flick, PAL.y);
    px(g, x, y - 5, PAL.f);
  }
  rect(g, x - 4, y - 3, 9, 3, PAL.ck2);
  rect(g, x - 5, y, 11, 1, PAL.studyWalnut);
  rect(g, x - 3, y - 3, 4, 1, PAL.studyOak);
}

function updatePondOilLamp(e, dt) {
  const target = e.oilLampOn ? 1 : 0;
  e.oilLampGlow = lerp(e.oilLampGlow, target, 1 - Math.exp(-dt * 6));
}

const pondOilLampAction = {
  name: '竹凳旁的煤油灯',
  hit(x, y) { return Math.abs(x - pondOilLamp.x) <= 5 && y >= pondOilLamp.y - 16 && y <= pondOilLamp.y; },
  tip(fx) {
    return fx.environment.oilLampOn ? '熄灭煤油灯' : '点亮煤油灯';
  },
  activate(fx) {
    fx.environment.oilLampOn = !fx.environment.oilLampOn;
  },
  outline(g, fx) { drawPondOilLamp(g, fx.environment.oilLampGlow, time); },
};

const pondScarecrow = { id: 'pondScarecrow', x: 276, y: 85 };
const pondBirdPerches = [{ x: pondScarecrow.x + 14, y: pondScarecrow.y - 17 },
  { x: pondScarecrow.x, y: pondScarecrow.y - 31 }];

function drawPondScarecrowStake(g) {
  const { x, y } = pondScarecrow;
  rect(g, x - 1, y - 10, 3, 10, PAL.studyWalnut);
  rect(g, x - 1, y - 6, 1, 5, PAL.ck2);
}

function drawPondScarecrow(g) {
  const { x, y } = pondScarecrow;
  rect(g, x - 1, y - 28, 3, 22, PAL.studyWalnut);
  px(g, x, y - 6, PAL.studyOak);
  rect(g, x - 15, y - 17, 31, 2, PAL.ck2);
  for (const dir of [-1, 1]) {
    const cuff = x + dir * 10;
    townPixelLine(g, x + dir * 3, y - 18, cuff, y - 16, PAL.pondWillowDark);
    townPixelLine(g, x + dir * 4, y - 17, cuff, y - 15, PAL.fb2);
    const hand = x + dir * 15;
    townPixelLine(g, cuff, y - 16, hand, y - 18, PAL.studyOak);
    px(g, hand, y - 15, PAL.pondWheatGold);
    px(g, hand - dir * 2, y - 14, PAL.pondWheatTip);
  }
  rect(g, x - 5, y - 18, 11, 10, PAL.pondWillowDark);
  rect(g, x - 4, y - 17, 9, 6, PAL.fb2);
  rect(g, x - 3, y - 15, 4, 3, PAL.pondWillowLight);
  px(g, x - 2, y - 14, PAL.studyOak);
  rect(g, x - 4, y - 10, 9, 1, PAL.ck2);
  rect(g, x - 4, y - 26, 9, 8, PAL.studyOak);
  rect(g, x - 3, y - 25, 5, 5, PAL.pondWheatTip);
  px(g, x - 2, y - 23, PAL.pondBarkDark);
  px(g, x + 2, y - 23, PAL.pondBarkDark);
  rect(g, x - 4, y - 19, 9, 2, PAL.ct2);
  townPixelLine(g, x + 3, y - 18, x + 6, y - 13, PAL.studyRose);
  rect(g, x - 3, y - 31, 7, 2, PAL.pondWheatGold);
  rect(g, x - 5, y - 29, 11, 3, PAL.ck2);
  rect(g, x - 4, y - 29, 8, 1, PAL.studyOak);
  rect(g, x - 8, y - 26, 17, 2, PAL.studyWalnut);
  rect(g, x - 8, y - 26, 16, 1, PAL.pondWheatGold);
}

function createPondFieldBird() {
  return { ...pondBirdPerches[0], perch: 0, flight: null, wait: rand(2, 4), asleep: false, flip: true, phase: rand(3) };
}

function updatePondFieldBird(bird, on, dt) {
  if (!on && (bird.flight?.to === 1 || (!bird.flight && bird.perch === 1))) {
    bird.flight = { x: bird.x, y: bird.y, to: 0, age: 0 };
  } else if (on && !bird.flight && (bird.wait -= dt) <= 0) {
    bird.flight = { x: bird.x, y: bird.y, to: 1 - bird.perch, age: 0 };
  }
  bird.asleep = !on && !bird.flight;
  const hop = bird.flight;
  if (!hop) return;
  const target = pondBirdPerches[hop.to], p = clamp((hop.age += dt) / .64, 0, 1);
  bird.x = lerp(hop.x, target.x, smooth01(p));
  bird.y = lerp(hop.y, target.y, p) - Math.sin(Math.PI * p) * 7;
  bird.flip = target.x < hop.x;
  if (p < 1) return;
  bird.perch = hop.to;
  bird.flight = null;
  bird.wait = rand(3, 6);
  bird.flip = bird.perch === 0;
  bird.asleep = !on;
}

function drawPondFieldBird(g, bird, t) {
  const { x, y, flip, flight, asleep } = bird;
  drawSpr(g, SPR.townBlueBird[asleep ? 2 : flight ? 1 : 0], x, y, flip);
  if (flight) {
    const wing = Math.sin(t * 63) > 0 ? -8 : -2, tail = flip ? 1 : -1;
    townPixelLine(g, x, y - 5, x + 3 * tail, y + wing, PAL.townNear);
    px(g, Math.round(x + 3 * tail), Math.round(y + wing - 1), PAL.X);
  }
}

function pondFieldBirdHit(x, y) {
  const bird = fx.environment.fieldBird;
  return (Math.abs(x - bird.x) <= 5 && y >= bird.y - 10 && y <= bird.y + 1) ||
    (y < pondScarecrow.y - 5 && !!pondScarecrow.own[y * W + x]);
}

const pondBoat = { x: 263, y: 145, postX: 242, tieY: 149 };
const pondBoatRows = [[-10, 13], [-14, 16], [-17, 17], [-19, 17], [-18, 17], [-16, 16], [-13, 15], [-10, 13], [-7, 11]];

function pondBoatPose(t, wind) {
  const swing = Math.sin(t * .91);
  const x = pondBoat.x + Math.round((1 - swing) * (1.0 + wind * .45));
  const y = pondBoat.y + Math.round(Math.sin(t * 1.36 + .35) * (1.0 + wind * .34));
  return { x, y, nearPost: swing > .93 };
}

function drawPondBoat(g, { x, y }) {
  for (const [row, [left, right]] of pondBoatRows.entries()) {
    const yy = y - 6 + row;
    rect(g, x + left, yy, right - left + 1, 1, row < 2 ? PAL.studyOak : row > 5 ? PAL.studyWalnut : PAL.wd1);
    if (row >= 1 && row <= 4) rect(g, x + left + 4, yy, right - left - 6, 1, row === 3 ? PAL.pondBark : PAL.pondBarkDark);
    if (row >= 5) rect(g, x + left + 1, yy, right - left - 2, 1, row === 6 ? PAL.wd1 : PAL.ck2);
  }
  for (const bx of [-8, 5]) {
    townPixelLine(g, x + bx + 1, y - 5, x + bx - 1, y - 1, PAL.ck1);
    townPixelLine(g, x + bx + 2, y - 5, x + bx, y - 1, PAL.studyOak);
  }
  rect(g, x - 10, y - 1, 16, 1, PAL.studyEdge);
  rect(g, x + 9, y + 1, 6, 1, PAL.pondBark);
  px(g, x - 16, y - 3, PAL.studyOak);
  px(g, x + 16, y - 4, PAL.pondBarkDark);
}

function drawPondMooredBoat(g, t, wind) {
  const pose = pondBoatPose(t, wind), { x, y } = pose;
  farmOval(g, x + 1, y + 3, 17, 2, PAL.pondDeep);
  rect(g, x + 13, y + 4, 9, 1, PAL.pondShallows);
  rect(g, x - 17, y + 2, 7, 1, PAL.pondGlint);
  const bowX = x - 17, bowY = y - 3;
  const midX = Math.round((bowX + pondBoat.postX) / 2), midY = Math.round((bowY + pondBoat.tieY) / 2) + (pose.nearPost ? 2 : 1);
  townPixelLine(g, pondBoat.postX, pondBoat.tieY, midX, midY, PAL.studyOak);
  townPixelLine(g, midX, midY, bowX, bowY, PAL.ck1);
  drawPondBoat(g, pose);
  px(g, bowX, bowY, PAL.studyOak);
}

function pondBoatHit(x, y) {
  const pose = pondBoatPose(time, fx.environment.barkSway);
  const row = pondBoatRows[y - pose.y + 6];
  return row && x >= pose.x + row[0] && x <= pose.x + row[1] && !POND.casters[1].own[y * W + x];
}

const pondDragonflyReed = 9;
const pondDragonflyTouch = { x: 137, y: 143 };

function updatePondDragonfly(e, dt, t, day, pets) {
  e.dragonflyRipple = Math.max(0, e.dragonflyRipple - dt);
  const fly = e.dragonfly;
  const bend = fly?.phase === 'perch' ? 1 : 0;
  e.reedLoad += (bend - e.reedLoad) * (1 - Math.exp(-dt * 12));
  if (!fly) {
    if (day && (e.dragonflyWait -= dt) <= 0) {
      e.dragonfly = { x: 153, y: 112, side: 1, phase: 'approach', age: 0 };
      e.dragonflyWait = rand(29, 49);
    }
    return;
  }

  const { tip, tipY } = pondReedMovement(pondDragonflyReed, t, e.barkSway, e.reedLoad);
  fly.age += dt;
  if (fly.phase !== 'leave' && (!day || (fly.phase === 'perch' &&
      (fly.age >= 2.8 || pets.some(p => p.on && Math.hypot(p.x - fly.x, p.y - fly.y) < 11))))) {
    fly.from = { x: fly.x, y: fly.y };
    fly.phase = 'leave';
    fly.age = 0;
  }

  if (fly.phase === 'approach') {
    const p = clamp(fly.age / 1.32, 0, 1);
    fly.x = lerp(153, pondDragonflyTouch.x, p) + Math.sin(p * Math.PI) * 5;
    fly.y = lerp(112, pondDragonflyTouch.y + 2, p) - Math.sin(p * Math.PI) * 7;
    if (p === 1) { fly.phase = 'land'; fly.age = 0; e.dragonflyRipple = .76; }
  } else if (fly.phase === 'land') {
    const p = clamp(fly.age / 1.43, 0, 1);
    fly.x = lerp(pondDragonflyTouch.x, tip, smooth01(p));
    fly.y = lerp(pondDragonflyTouch.y + 2, tipY, p) - Math.sin(p * Math.PI) * 12;
    if (p === 1) { fly.phase = 'perch'; fly.age = 0; }
  } else if (fly.phase === 'perch') {
    fly.x = tip;
    fly.y = tipY;
  } else {
    const p = clamp(fly.age / 1.2, 0, 1);
    fly.x = fly.from.x + 40 * p;
    fly.y = fly.from.y - Math.sin(p * Math.PI * .68) * 17;
    if (p === 1) e.dragonfly = null;
  }
}

function drawPondDragonflyRipple(g, remaining) {
  if (!remaining) return;
  const { x, y } = pondDragonflyTouch;
  const radius = Math.round(1 + (.76 - remaining) * 7);
  const ink = remaining > .30 ? PAL.pondGlint : PAL.pondShallows;
  rect(g, x - radius, y, 2, 1, ink);
  rect(g, x + radius - 1, y, 2, 1, ink);
  rect(g, x - radius + 2, y + 1, Math.max(1, radius), 1, PAL.pondShallows);
}

function updatePondBasket(e, pets, t) {
  for (const p of pets) {
    const nearby = p.on && p.state === 'walk' && !p.seatTarget && e.fishing?.pet !== p && Math.abs(p.x - pondBasket.x) < 9 &&
      Math.abs(p.y - pondBasket.y) < 7;
    if (!nearby) { e.basketVisitors.delete(p); continue; }
    if (e.basketVisitors.has(p) || p.cool.pondBasket > t) continue;
    e.basketVisitors.add(p);
    if (Math.random() >= .46) continue;
    p.react = .82;
    p.facing = pondBasket.x < p.x ? -1 : 1;
    p.pondSniffUntil = t + p.react;
    p.cool.pondBasket = t + rand(20, 36);
  }
}

function drawPondBasketSniffs(g, pets, t) {
  let painted = false;
  for (const p of pets) {
    if (p.state !== 'react' || !(p.pondSniffUntil > t)) continue;
    const puff = (p.pondSniffUntil - t) * 2.9 % 1;
    px(g, Math.round(p.x + p.facing * (5 + puff * 2)), Math.round(p.y - 5 - puff * 2), PAL.studyMist);
    if (puff < .5) px(g, Math.round(p.x + p.facing * 7), Math.round(p.y - 4), PAL.pondWheatTip);
    painted = true;
  }
  return painted;
}
