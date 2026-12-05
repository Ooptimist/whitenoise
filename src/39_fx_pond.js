'use strict';

function pondTroughY(x) { return 103 - Math.floor((x - 284) * .4); }

function drawPondWheelFrame(g) {
  const { x, y, water } = pondWheel;
  rod(g, x - 14, water + 4, x - 7, y + 1, PAL.wd3, PAL.studyEdge);
  rod(g, x + 17, water + 4, x + 9, y + 2, PAL.wd3, PAL.wd1);
  rod(g, x - 13, water, x + 13, y + 8, PAL.studyWalnut, PAL.wd1);
  rod(g, x + 16, water + 1, x - 10, y + 9, PAL.studyWalnut, PAL.wd1);
  rect(g, x - 17, water + 2, 34, 3, PAL.wd3);
  rect(g, x - 16, water + 2, 32, 1, PAL.studyEdge);
  for (const foot of [x - 15, x + 15]) {
    rect(g, foot - 1, water, 4, 7, PAL.wd3);
    rect(g, foot, water, 1, 6, PAL.wd1);
    px(g, foot + 1, water + 5, PAL.pondDeep);
  }
  for (const sx of [291, 304, pondTroughEnd]) {
    const top = pondTroughY(sx) + 2;
    rect(g, sx, top, 3, sx >= pondTroughEnd ? 3 : 12, PAL.wd3);
    if (sx < pondTroughEnd) px(g, sx, top + 5, PAL.studyEdge);
  }
  townPixelLine(g, 289, 112, 308, 103, PAL.studyWalnut);
  for (let sx = 284; sx <= pondTroughEnd; sx++) {
    const top = pondTroughY(sx);
    rect(g, sx, top, 1, 4, PAL.wd3);
    px(g, sx, top, PAL.studyOak);
    px(g, sx, top + 1, PAL.pondDeep);
    px(g, sx, top + 2, PAL.studyEdge);
  }
  rect(g, pondTroughEnd - 1, pondTroughY(pondTroughEnd) + 2, 4, 2, PAL.studyWalnut);
}

function drawPondRim(g, x, y, rx, ry, dark) {
  for (let i = 0; i < 112; i++) {
    const a = i * TAU / 112, dx = Math.cos(a), dy = Math.sin(a);
    px(g, x + Math.round(dx * (rx + 1)), y + Math.round(dy * (ry + 1)), PAL.wd3);
    px(g, x + Math.round(dx * rx), y + Math.round(dy * ry), dark ? PAL.studyWalnut : dy < .35 ? PAL.studyEdge : PAL.wd1);
    px(g, x + Math.round(dx * (rx - 1)), y + Math.round(dy * (ry - 1)), dark ? PAL.wd2 : PAL.studyWalnut);
  }
}

function drawPondWheel(g, angle, flow = 0, t = 0) {
  const { x, y, rx, ry, water } = pondWheel;
  drawPondWheelFrame(g);
  drawPondRim(g, x + 3, y + 1, rx, ry, true);
  const point = (a, r) => [x + Math.round(Math.cos(a) * r), y + Math.round(Math.sin(a) * r * ry / rx)];
  for (let b = 0; b < 10; b++) {
    const turn = angle + b * TAU / 10;
    const [bx, by] = point(turn, rx - 1), [toeX, toeY] = point(turn + .13, rx + 1);
    townPixelLine(g, x + 1, y + 1, bx + 2, by + 1, PAL.wd3);
    townPixelLine(g, x, y, bx, by, b % 3 === 0 ? PAL.studyOak : PAL.studyEdge);
    if (b % 2 === 0) {
      const end = point(turn + .37, rx - 1);
      const start = point(turn, rx * .66);
      townPixelLine(g, ...start, ...end, PAL.studyWalnut);
    }
    const paddleStart = point(turn - .13, rx - 2);
    townPixelLine(g, paddleStart[0] + 2, paddleStart[1] + 1, toeX + 2, toeY + 1, PAL.wd3);
    townPixelLine(g, ...paddleStart, toeX, toeY, PAL.studyOak);
    if (flow > .28 && Math.cos(turn) > .1 && by > y && by < water + 2) px(g, bx + 1, by + 1, PAL.pondGlint);
  }
  drawPondRim(g, x, y, rx, ry, false);
  for (let b = 0; b < 10; b++) {
    const [xx, yy] = point(angle + b * TAU / 10, rx + .5);
    px(g, xx, yy, b % 2 === 0 ? PAL.studyOak : PAL.wd3);
  }
  rect(g, x + 3, y - 2, 7, 4, PAL.wd3);
  rect(g, x + 3, y - 2, 6, 1, PAL.studyEdge);
  pixCircle(g, x, y, 4, PAL.studyWalnut);
  pixCircle(g, x, y, 3, PAL.studyEdge);
  pixCircle(g, x, y, 1, PAL.wd3);
  px(g, x - 2, y - 2, PAL.studyOak);
  if (flow > .07) {
    const step = Math.floor(t * 16) % 9;
    for (let sx = 289; sx <= pondTroughEnd; sx++) {
      const phase = (sx - step) % 9;
      if (phase < 5 * flow) px(g, sx, pondTroughY(sx) + 1, phase < 2 ? PAL.pondGlint : PAL.pondShallows);
    }
  }
}

const pondWheatBase = 13;
const pondWheatBands = [
  [70, 3, 5], [74, 3, 6], [78, 3.5, 7], [82, 3.5, 9], [87, 3.5, 11],
].map(([depth, spacing, height], row) => {
  const stalks = [], start = row * 2 % spacing;
  for (let col = 0; start + col * spacing < W; col++) {
    const x = Math.round(start + col * spacing) + ((col + row) % 6 === 2 ? 1 : 0);
    if (x >= W || (row === 4 && pondFieldBottom(x) < pondFieldFront)) continue;
    const variation = (col * 3 + row) % 7;
    stalks.push({ x, height: height + (variation > 4 ? 1 : variation === 0 ? -1 : 0), leafSide: col % 3 ? -1 : 1 });
  }
  return { depth, stalks, canvas: makeCanvas(W, pondWheatBase + 1, { willReadFrequently: true }) };
});

const pondWheatTop = new Uint8Array(W).fill(pondFieldBack);
for (const { depth, stalks } of pondWheatBands) {
  for (const { x, height } of stalks) {
    for (let col = Math.max(0, x - 2); col < Math.min(W, x + 6); col++) {
      pondWheatTop[col] = Math.min(pondWheatTop[col], depth - height);
    }
  }
}
for (let x = 1; x < W; x++) pondWheatTop[x] = Math.min(pondWheatTop[x], pondWheatTop[x - 1] + 1);
for (let x = W - 2; x >= 0; x--) pondWheatTop[x] = Math.min(pondWheatTop[x], pondWheatTop[x + 1] + 1);

function drawPondWheatShape(g) {
  for (let x = 0; x < W; x++) rect(g, x, pondWheatTop[x], 1, pondFieldBottom(x) - pondWheatTop[x], PAL.w);
}

function createPondEffects() {
  return { cloudCover: 0, wheelTravel: 0, wheelSpeed: 0, spills: [], barkSway: 0,
    boatKnockWait: rand(4, 8), dragonflyWait: rand(6, 10), dragonfly: null, dragonflyRipple: 0, reedLoad: 0,
    basketVisitors: new WeakSet(), fishing: null, fishInBasket: [], lastCatch: -1,
    fieldBird: createPondFieldBird(), oilLampOn: false, oilLampGlow: 0,
    cookSmoke: [], cookSmokeWait: 0, houseLight: 0, frogLandings: new Map(),
    fishScatterAge: Infinity, egret: null, egretWait: rand(8, 14),
    wheatBend: pondWheatBands.map(({ stalks }) => new Float32Array(stalks.length)),
    wheatDirection: pondWheatBands.map(({ stalks }) => new Int8Array(stalks.length)), wheatMasks: [], wheatFeet: new WeakMap() };
}

function updatePondEffects(dt, fx, byId, pets, t, clock) {
  const e = fx.environment;
  const cover = byId.thunder.on ? .28 : 0;
  e.cloudCover = lerp(e.cloudCover, cover, 1 - Math.exp(-dt / (cover ? 3.8 : 2.9)));
  e.barkSway = lerp(e.barkSway, byId.wind.vis, 1 - Math.exp(-dt * 2.6));
  const target = byId.wheel.on ? .94 : 0;
  e.wheelSpeed = lerp(e.wheelSpeed, target, 1 - Math.exp(-dt / (target ? .79 : .98)));
  if (!target && e.wheelSpeed < .015) e.wheelSpeed = 0;
  const bucket = Math.floor(e.wheelTravel * 10 / TAU);
  e.wheelTravel += e.wheelSpeed * dt;
  if (e.wheelSpeed > .27 && bucket !== Math.floor(e.wheelTravel * 10 / TAU)) {
    e.spills.push({ age: 0, drift: rand(-.8, 1.15) });
  }
  for (const drip of e.spills) drip.age += dt;
  e.spills = e.spills.filter(drip => drip.age < .86);
  const boat = byId.boat;
  e.boatKnockWait -= dt;
  if (boat.on && e.boatKnockWait <= 0 && (freeMode() || pondBoatPose(t, e.barkSway).nearPost)) {
    e.boatKnockWait = rand(16, 27);
    if (boat.src && (freeMode() ? boat.vol > 0 : accentPower(boat) > .04)) {
      playSourceAccent(boat, 'pondBoatKnock', AE.ctx.currentTime + .012);
    }
  }
  updatePondWheat(e, pets, dt);
  updatePondDragonfly(e, dt, t, daylight(clock) > .51, pets);
  updatePondFieldBird(e.fieldBird, byId.fieldBird.on, dt);
  updatePondOilLamp(e, dt);
  updatePondHouse(e, dt, t, clock);
  updatePondFrogs(e, byId.frogs, dt, t);
  updatePondEgret(e, dt, daylight(clock) > .47);
  e.fishScatterAge += dt;
  updatePondFishing(e, dt);
  updatePondBasket(e, pets, t);
}

function updatePondWheat(e, pets, dt) {
  for (const bend of e.wheatBend) {
    for (let i = 0; i < bend.length; i++) bend[i] = Math.max(0, bend[i] - dt * .38);
  }
  for (const pet of pets) {
    const old = e.wheatFeet.get(pet);
    e.wheatFeet.set(pet, { x: pet.x, y: pet.y });
    if (!old || !pet.on || pet.state === 'drag' || pet.y > 90 || pet.y < pondFieldWalkTop) continue;
    const dx = pet.x - old.x, dy = pet.y - old.y, travel = Math.hypot(dx, dy);
    const moving = travel >= .025 && travel <= 3;
    const reachX = moving ? 8 : 4, reachY = moving ? 6 : 3;
    for (const [row, { depth, stalks }] of pondWheatBands.entries()) {
      const vertical = Math.abs(pet.y - depth);
      if (vertical >= reachY) continue;
      const bend = e.wheatBend[row], direction = e.wheatDirection[row];
      for (const [i, stalk] of stalks.entries()) {
        const offset = stalk.x - pet.x;
        if (Math.abs(offset) >= reachX) continue;
        const push = (1 - .56 * Math.abs(offset) / reachX - .48 * vertical / reachY) * (moving ? 1 : .86);
        if (push <= bend[i]) continue;
        bend[i] = push;
        direction[i] = Math.sign(moving && Math.abs(dx) > .1 ? dx : offset) || 1;
      }
    }
  }
}

const pondWaves = (() => {
  const R = seeded(808);
  return Array.from({ length: 52 }, (_, i) => ({ x: R() * W, y: 96 + Math.floor(R() * 59), length: 2 + Math.floor(R() * (2 + i * .14)),
    phase: R() * TAU, speed: .32 + R() * .78 }));
})();

function drawPondWaterMotion(g, e, t) {
  g.save(); g.clip(pondWaterClip);
  for (const [i, wave] of pondWaves.entries()) {
    const k = Math.sin(t * wave.speed + wave.phase);
    const x = wave.x + k * (2.1 + e.barkSway * 2.9);
    if (k < -.33) continue;
    rect(g, x, wave.y, wave.length + Math.floor(k * 2), 1, wave.y < 114 || i % 3 ? PAL.pondShallows : PAL.pondGlint);
    if (wave.y > 124 && k > .42 && i % 4 === 0) rect(g, x + 2, wave.y + 2, Math.max(2, wave.length - 2), 1, PAL.pondDeep);
  }
  for (const drop of e.spills) {
    const { x, water } = pondWheel;
    const n = drop.age * 1.6;
    const radius = Math.min(10, Math.round(2 + n * 6));
    const cx = x + 9 + drop.drift * 3;
    px(g, cx - radius, water + 2, PAL.pondGlint);
    px(g, cx + radius, water + 2, PAL.pondGlint);
    rect(g, cx - Math.round(radius / 2), water + 3, radius, 1, PAL.pondShallows);
  }
  g.restore();
}

function drawPondWheelSpills(g, e, t) {
  const { x: hubX, y: hubY, ry } = pondWheel, flow = e.wheelSpeed / .94;
  const surface = hubY + ry + 1;
  rect(g, hubX - 5, surface, 14, 1, PAL.pondDeep);
  rect(g, hubX - 3 + Math.round(Math.sin(t * 2) * flow), surface, 8, 1, flow > .3 ? PAL.pondGlint : PAL.pondShallows);
  if (flow > .3) rect(g, hubX + 2 + Math.round(Math.sin(t * 2.4) * 3), surface + 1, 6, 1, PAL.pondShallows);
  for (const drop of e.spills) {
    for (let k = 0; k < 3; k++) {
      const age = drop.age - k * .073;
      if (age < 0 || age > .43) continue;
      const y = 99 + age * age * 28;
      const x = 285 + age * (12 + drop.drift * 5);
      if (y >= pondTroughY(x) + 1) continue;
      px(g, x, y, k % 2 ? PAL.pondGlint : PAL.studyMist);
      if (age > .17) px(g, x, y + 1, PAL.pondShallows);
    }
  }
}

function pondWheatGust(x, depth, t) {
  // Rows share a travelling pulse, with just enough depth lag to read as a sheet of wind.
  const repeat = 174;
  const phase = ((t * 49 - x - (depth - 70) * .54) % repeat + repeat) % repeat;
  return smooth01(phase / 25) * (1 - smooth01((phase - 29) / 70));
}

function drawPondWheat(g, e, t, season) {
  const base = pondWheatBase;
  e.wheatMasks = pondWheatBands.map(({ depth, stalks, canvas }, row) =>
    drawPetOccluder(g, canvas, 0, depth - base, depth, layer => {
      const bend = e.wheatBend[row], direction = e.wheatDirection[row];
      for (const [i, { x, height, leafSide }] of stalks.entries()) {
        if (season.winter>.33+(i%7)*.092) {
          if (i%3===0)rect(layer,x,base-1,2,2,i%5===0?PAL.pondBarkLight:PAL.farmSnowSlope);
          continue;
        }
        const pressed = smooth01(bend[i]);
        const gust = pondWheatGust(x, depth, t) * e.barkSway * (1 - pressed);
        const growth = .64*season.spring + season.summer + .83*season.autumn + .22*season.winter;
        const angle = .13 + gust * .68, length = height * growth * (1 - pressed * .81);
        const lean = length * Math.sin(angle) + direction[i] * pressed * 7;
        const headX = x + Math.round(lean), midX = x + Math.round(lean * .32);
        const headY = base - Math.max(1, Math.round(length * Math.cos(angle)));
        const midY = base - Math.round((base - headY) * .47);
        const grain = pressed > .58 ? PAL.pondWheatStem : gust > .3 || row === 4 ? PAL.pondWheatTip : PAL.pondWheatGold;
        if (pressed > .4) rect(layer, x - 2, base, 5, 1, PAL.pondWheatShade);
        townPixelLine(layer, x, base, midX, midY, row === 4 ? PAL.pondWheatShade : PAL.pondWheatEarth);
        townPixelLine(layer, midX, midY, headX, headY, row < 2 ? PAL.pondWheatChaff : PAL.pondWheatStem);
        if (row >= 3 && pressed < .45) {
          const bladeX = midX + leafSide + Math.round(gust * 2);
          townPixelLine(layer, midX, Math.min(base, midY + 2), bladeX, midY, PAL.pondWheatStem);
          px(layer, bladeX + leafSide, midY - 1, PAL.pondWheatChaff);
        }
        const downwind = Math.sign(lean) || 1, tipX = headX + downwind;
        px(layer, tipX, headY, grain);
        px(layer, headX, headY + 1, grain);
        if (row >= 2 && pressed < .55) {
          px(layer, tipX, headY + 1, PAL.pondWheatGold);
          px(layer, headX, headY + 2, grain);
        }
      }
    }));
}

function pondTone(dn, key) {
  const i = PAL_KEYS.indexOf(key) * 3;
  return `rgb(${dn.table[i]},${dn.table[i + 1]},${dn.table[i + 2]})`;
}

function paintPondClouds(g, t, dn, cover) {
  FARM.paintClouds(g,t,dn,cover);
  if (Math.max(cover,fx.environment.cloudCover)<.012) return;
  const opacity = Math.max(smooth01(cover/.28),smooth01(fx.environment.cloudCover/.28));
  const flash = clamp((itemById.thunder.flashT - .53) * 3.4, 0, 1);
  const far = pondTone(dn, 'studyOvercast'), low = pondTone(dn, 'studyStorm'), rim = pondTone(dn, 'studyFar');
  g.save();
  g.globalAlpha = opacity * .71;
  const shift = Math.round(Math.sin(t * .21) * 5);
  for (const [i, [x, y, w]] of [[242, 55, 18], [267, 46, 24], [298, 45, 25], [319, 48, 18]].entries()) {
    const ground = y + Math.round(Math.sin(t * .66 + i * .76) * 1.1);
    gardenClump(g, x + shift, ground, w, 5 + i % 3, x, low);
    gardenClump(g, x + shift + 2, ground - 3, w - 2, 4 + i % 3, y, far);
    gardenClump(g, x + shift + 1, ground - 5, w - 6, 2, y, rim);
  }
  if (flash) {
    g.globalAlpha = flash * .46 * opacity;
    gardenClump(g, 285 + shift, 48, 28, 6, 5, PAL.studyMist);
    g.globalAlpha = flash * .72 * opacity;
    townPixelLine(g, 287 + shift, 48, 282 + shift, 52, PAL.f);
    townPixelLine(g, 282 + shift, 52, 286 + shift, 54, PAL.f);
    townPixelLine(g, 286 + shift, 54, 280 + shift, 62, PAL.f);
  }
  g.restore();
}

function drawPondWaterLight(g, fx, byId, t, dn) {
  g.save();
  g.clip(pondWaterClip);
  g.globalCompositeOperation = 'screen';
  for (const [sun, rgb] of [[dn.sun, '245,192,121'], [dn.moon, '173,204,230']]) {
    if (sun.k < .04) continue;
    for (let y = 99; y < pondPierY; y += 3 + Math.floor((y - 99) / 22)) {
      const depth = (y - 98) / (pondPierY - 98);
      const drift = Math.sin(y * .84 + t * 1.75) * (2 + depth * 7);
      const x = Math.round(sun.x + drift);
      const width = Math.round(3 + depth * 9 + Math.sin(y * 4.37 + t) * 2);
      g.fillStyle = `rgba(${rgb},${sun.k * (.18 + depth * .17)})`;
      g.fillRect(x - (width >> 1), y, width, 1);
    }
  }
  if (dn.lit > .05) {
    for (let i = 0; i < 7; i++) {
      g.globalAlpha = dn.lit * (.22 - i * .02);
      rect(g, pondLantern.x - 4 + Math.round(Math.sin(t * 2 + i) * 2) - (i >> 1), 141 + i * 2, 6 + i, 1, PAL.studyOak);
    }
  }
  g.restore();
}
