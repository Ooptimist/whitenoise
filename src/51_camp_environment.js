'use strict';

const campShelterAnimals = [
  { id: 'dog', tent: campTents[0], home: { x: 100, y: 136 } },
  { id: 'cat', tent: campTents[1], home: { x: 212, y: 130 }, warm: { x: 201, y: 134 } },
];
const campTentCorners = campTents.flatMap(tent => [-1, 1].map(side => ({
  tent, side, x: tent.x + side * (campTentHalfWidth(tent, tent.h - 1) - 1), y: tent.y,
})));
const campPuddles = campTentCorners.map(({ x, y, side }) => [x + side * 5, y + 3, 9, 2]);
const campGroundRunoffTime = .44;
const campStreamRock = { x: 267, y: campBankY(267) + 5 };

function createCampEffects() {
  const R = seeded(121);
  const fireflies = campBushes.flatMap(bush => Array.from({ length: 6 }, (_, i) => ({
    bush, phase: i * TAU / 6 + R() * .7, speed: .46 + R() * .37,
    radius: 8 + R() * 10, height: 3 + R() * 6,
  })));
  return { wind: 0, cloudCover: 0, fabricWet: 0, shelter: false, puddles: campPuddles.map(() => 0),
    corners: campTentCorners.map((corner, i) => ({ ...corner, timer: .25 + .36 * i })), runoff: [], splashes: [], animals: {}, fireflies,
    steamWait: rand(1.6, 2.8), wildlife: createCampWildlife(), streamTime: 0, driftLeaf: null, driftWait: rand(5, 9) };
}

function campAnimalRoute(n, tent, destination, shelter) {
  const approach = { x: tent.x, y: tent.y + 8 };
  const atDoor = Math.abs(n.x - tent.x) < 1 && n.y < approach.y;
  if (shelter) {
    const doorway = atDoor ? [] : petNavigation.route(n, approach);
    return [...doorway, { x: tent.x, y: tent.y - 2 }];
  }
  const route = petNavigation.route(atDoor ? approach : n, destination);
  return atDoor ? [approach, ...route] : route;
}

function updateCampAnimal(e, animal, item, warm, dt) {
  const n = item.npcs[0];
  const destination = e.shelter ? animal.tent : warm && animal.warm ? animal.warm : animal.home;
  let move = e.animals[animal.id];
  if (move?.destination !== destination) {
    move = e.animals[animal.id] = { destination, route: campAnimalRoute(n, animal.tent, destination, e.shelter) };
  }
  let remaining = (e.shelter ? 29 : 23) * dt;
  while (move.route.length && remaining > 0) {
    const next = move.route[0], dx = next.x - n.x, dy = next.y - n.y;
    const distance = Math.hypot(dx, dy);
    if (Math.abs(dx) > .01) n.flip = dx > 0;
    if (distance <= remaining) {
      n.x = next.x;
      n.y = next.y;
      remaining -= distance;
      move.route.shift();
    } else {
      n.x += dx / distance * remaining;
      n.y += dy / distance * remaining;
      remaining = 0;
    }
  }
  n.state = move.route.length ? 'walk' : item.on ? 'sit' : 'sleep';
  if (n.state === 'walk') n.anim += dt * 7;
  item.def.x = n.x;
  item.def.y = n.y;
}

function updateCampEffects(dt, fx, byId, pets, t, clock) {
  const e = fx.environment, raining = byId.rain.on;
  const gust = byId.wind.vis * (Math.sin(t * .78) * .6 + Math.sin(t * .31 + 1.6) * .4);
  e.wind = lerp(e.wind, gust, 1 - Math.exp(-dt * 2.4));
  e.cloudCover = lerp(e.cloudCover, raining ? 1 : 0, 1 - Math.exp(-dt / (raining ? 2.1 : 3.2)));
  e.fabricWet = lerp(e.fabricWet, fx.rainI, 1 - Math.exp(-dt / (raining ? 1.6 : 2.2)));
  if (fx.rainI > .39) e.shelter = true;
  if (fx.rainI < .15) e.shelter = false;
  for (const animal of campShelterAnimals) updateCampAnimal(e, animal, byId[animal.id], byId.fire.vis > .45, dt);
  if (byId.fire.vis > .68 && (e.steamWait -= dt) <= 0) {
    e.steamWait = rand(2.7, 4.8);
    for (let i = 0; i < 3; i++) fx.smoke.push({ x: campKettle.x + 6, y: campKettle.y - 15 - i * 2,
      t: i * .12, vy: rand(6, 8), life: rand(.9, 1.3), p: rand(TAU), a: .67, c: PAL.w });
  }
  updateCampWildlife(e.wildlife, dt, pets, !raining && fx.rainI < .13 && daylight(clock) > .6, e.wind, t);
  updateCampDrift(e, dt, byId.stream);
  for (const corner of e.corners) {
    corner.timer -= dt;
    if (e.fabricWet < .17 || corner.timer > 0) continue;
    const slide = rand(.65, .98);
    corner.timer = slide + rand(.38, .93) / (.5 + e.fabricWet);
    e.runoff.push({ corner, age: 0, slide });
  }
  for (const water of e.runoff) water.age += dt;
  e.runoff = e.runoff.filter(water => water.age < water.slide + campGroundRunoffTime);
  for (let i = 0; i < e.puddles.length; i++) {
    e.puddles[i] = clamp(e.puddles[i] + dt * (raining && fx.rainI > .15 ? .33 * fx.rainI : -.18), 0, 1);
  }
}

function drawCampStreamShape(g) {
  for (let x = 0; x < W; x++) rect(g, x, campBankY(x), 1, H - campBankY(x), PAL.w);
}

function updateCampDrift(e, dt, stream) {
  const elapsed = stream.vis > .02 ? dt * stream.vis : 0;
  e.streamTime += elapsed;
  const leaf = e.driftLeaf;
  if (leaf) {
    leaf.x += leaf.speed * elapsed;
    leaf.age += elapsed;
    if (leaf.x > W + 5) e.driftLeaf = null;
  } else if (stream.on && (e.driftWait -= elapsed) <= 0) {
    e.driftLeaf = { x: -5, age: 0, speed: rand(16, 20), phase: rand(TAU) };
    e.driftWait = rand(19, 34);
  }
}

function drawCampStreamRock(g, flow, streamTime) {
  const { x, y } = campStreamRock;
  if (flow > .02) {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const offset = (streamTime * 20 + i * 7 + side * 2 + 28) % 28;
        const dx = Math.floor(offset) - 11;
        const arc = smooth01(1 - Math.abs(dx - 1) / 12);
        const row = y + side * (2 + Math.round(arc * 3));
        g.globalAlpha = flow * .65 * Math.sin(offset * Math.PI / 28);
        for (let j = 0; j < 3; j++) {
          const xx = x + dx + j;
          if (row >= campBankY(xx)) px(g, xx, row, side < 0 ? PAL.m : PAL.fn1);
        }
      }
    }
    g.globalAlpha = 1;
  }
  farmOval(g, x + 1, y + 1, 7, 3, PAL.se2);
  rect(g, x - 5, y - 3, 10, 4, PAL.townShade);
  rect(g, x - 3, y - 4, 6, 2, PAL.st2);
  rect(g, x - 5, y - 2, 8, 2, PAL.st2);
  rect(g, x - 3, y - 4, 5, 1, PAL.st3);
  rect(g, x - 4, y - 3, 4, 2, PAL.st1);
  px(g, x + 3, y - 2, PAL.tr4);
  rect(g, x - 5, y, 10, 1, PAL.se1);
  rect(g, x - 4, y + 1, 8, 1, PAL.fb2);
}

function campDriftLeafY(leaf) {
  const { x, age, phase } = leaf;
  const bank = Math.max(campBankY(x - 3), campBankY(x), campBankY(x + 3));
  const aroundRock = smooth01(1 - Math.abs(x - campStreamRock.x) / 21);
  return bank + 5.5 + Math.sin(age * 1.35 + phase) * .65 + aroundRock * 7;
}

function drawCampDriftLeaf(g, leaf, flow) {
  if (!leaf) return;
  const x = Math.round(leaf.x), y = Math.round(campDriftLeafY(leaf));
  const tilt = Math.round(Math.sin(leaf.age * 1.9 + leaf.phase));
  g.globalAlpha = flow * .42;
  rect(g, x - 5, y + 1, 3, 1, PAL.fn1);
  g.globalAlpha = 1;
  rect(g, x - 1, y, 3, 1, PAL.z);
  rect(g, x - 1, y - 1, 2, 1, PAL.q);
  px(g, x - 2, y + tilt, PAL.wd2);
  px(g, x + 2, y - tilt, PAL.T);
}

function drawCampGround(g, fx, byId, t, dn) {
  g.save();
  g.globalAlpha=1-dn.snowCover;
  drawCampFerns(g, fx.environment.wind, t);
  g.restore();
  drawCampWater(g, fx, byId, t, dn);
}

function drawCampWater(g, fx, byId, t, dn) {
  const e = fx.environment;
  for (const [i, [x, y, w, h]] of campPuddles.entries()) {
    const wet = e.puddles[i];
    if (wet < .03) continue;
    const size = .62 + .38 * wet, width = Math.round(w * size);
    const height = Math.max(1, Math.round(h * size));
    g.globalAlpha = wet * .7;
    farmOval(g, x, y, width, height, PAL.se2);
    farmOval(g, x - 1, y, width - 2, Math.max(1, height - 1), PAL.fb1);
    g.globalAlpha = wet * .55;
    rect(g, x - width / 2 + Math.sin(t * 1.3 + i) * 2, y - 1, width * .7, 1, PAL.m);
    const lantern = campLanterns.find(lantern => lantern.puddle === i);
    if (lantern && dn?.lit > .02) {
      const glowX = Math.round(lerp(lantern.x, x, .35) + Math.sin(t * 3.5 + i) * 1.1);
      g.globalAlpha = wet * dn.lit * .69;
      rect(g, glowX - 1, y - 1, 3, 1, PAL.br1);
      rect(g, glowX - 2, y, 5, 1, PAL.e);
      g.globalAlpha *= .58;
      px(g, glowX + 1, y + 1, PAL.y);
    }
  }

  g.globalAlpha = 1;
  if (e.wildlife.coneAway === 0) drawCampPinecone(g, campPinecone.x, campPinecone.y);
  drawCampFish(g, e.wildlife);

  const flow = byId.stream.vis;
  if (flow > .02) {
    for (let i = 0; i < 29; i++) {
      const x = Math.round((i * 67 + e.streamTime * (14 + i % 4 * 2)) % (W + 16)) - 8;
      const y = campBankY(x) + 2 + i % 13;
      g.globalAlpha = flow * (.2 + .22 * Math.sin(i * 2 + e.streamTime) ** 2);
      rect(g, x, y, 4 + i % 7, 1, i % 3 === 0 ? PAL.fn1 : PAL.m);
    }
  }
  if (fx.rainI > .06) {
    for (let i = 0; i < 8; i++) {
      const pulse = t * (1.33 + i * .03) + i * .39, cycle = Math.floor(pulse), age = pulse - cycle;
      const x = 6 + (i * 83 + cycle * 29) % (W - 12), y = campBankY(x) + 4 + i % 8;
      const span = Math.floor(1 + age * 4);
      g.globalAlpha = fx.rainI * (1 - age) * .38;
      px(g, x - span, y, PAL.m);
      px(g, x + span, y, PAL.m);
      if (age < .2) px(g, x, y - 1, PAL.fn1);
    }
  }
  if (dn?.lit > .1 && byId.fire.vis > .04) {
    for (let i = 0; i < 7; i++) {
      const x = 160 + Math.round(Math.sin(t * 3.3 + i * .88) * (2 + i * .7));
      const y = campBankY(160) + 2 + i * 2;
      g.globalAlpha = dn.lit * byId.fire.vis * (.36 - i * .033);
      rect(g, x - (i >> 1), y, 3 + i, 1, i % 3 === 0 ? PAL.y : PAL.e);
    }
  }
  g.globalAlpha = 1;
  drawCampStreamRock(g, flow, e.streamTime);
  drawCampDriftLeaf(g, e.driftLeaf, flow);
  if (dn?.lit > .02) {
    g.globalAlpha = dn.lit;
    for (const [i, { x, y }] of campLanterns.entries()) {
      rect(g, x - 1, y - 7, 3, 5, PAL.br1);
      rect(g, x, y - 6, 1, 3, Math.sin(t * 5 + i * 1.8) > .36 ? PAL.f : PAL.y);
      px(g, x + 1, y - 3, PAL.e);
    }
  }
  g.globalAlpha = 1;
}

function drawCampTentRunoff(g, runoff) {
  for (const { corner, age, slide } of runoff) {
    const { tent, side, x, y } = corner;
    if (age < slide) {
      const p = age / slide;
      const row = Math.round(lerp(7, tent.h - 1, p * (.67 + .33 * p)));
      for (let tail = 2; tail >= 0; tail--) {
        const r = row - tail;
        g.globalAlpha = .67 - tail * .16;
        px(g, tent.x + side * (campTentHalfWidth(tent, r) - 1), tent.y - tent.h + r, PAL.fn1);
      }
    } else {
      const p = (age - slide) / campGroundRunoffTime;
      g.globalAlpha = (1 - p) * .58;
      const distance = 2 + Math.floor(p * 7);
      for (let i = 0; i < distance; i++) px(g, x + side * i, y + Math.floor(i / 3), i < 3 ? PAL.fn1 : PAL.m);
    }
  }
  g.globalAlpha = 1;
}

function campReedBend(i, wind, t) {
  return Math.round(wind * 1.8 + Math.sin(t * 1.2 + i * 1.8) * .6);
}

function drawCampRainAndReeds(g, fx, byId, t) {
  const e = fx.environment;
  const snow=fx.snowCover;
  g.globalAlpha=.76*(1-snow);
  for (const [i, [x, y]] of campReeds.entries()) {
    const bend = campReedBend(i, e.wind, t);
    rect(g, x, y - 4, 1, 4, PAL.G);
    px(g, x + Math.sign(bend), y - 5, PAL.h);
    rect(g, x + bend, y - 7, 1, 2, i % 3 ? PAL.h : PAL.ck2);
  }
  g.globalAlpha=1;
  drawCampTentRunoff(g, e.runoff);
  drawFarmSplashes(g, e.splashes);
  drawCampSniffs(g, e.wildlife);
  drawCampDragonfly(g, e.wildlife.dragonfly, t);
}

function drawCampFireflies(g, fx, byId, t, dn) {
  const visible = smooth01(((dn?.lit ?? 0) - .15) / .65) * (1 - smooth01((fx.rainI - .13) / .55));
  if (visible < .02) return;
  g.save();
  for (const { bush, phase, speed, radius, height } of fx.environment.fireflies) {
    const a = t * speed + phase, pulse = Math.sin(t * 1.9 + phase * 2.1);
    if (pulse < -.28) continue;
    const alpha = visible * (Math.max(0, pulse) ** 2 * .76 + .20);
    const centerX = Math.min(bush.x, W - 22);
    const x = Math.round(centerX + Math.cos(a) * radius + Math.sin(a * 2.3) * 2);
    const y = Math.round(bush.y - 7 + Math.sin(a) * height + Math.sin(a * 1.9) * 2);
    g.globalCompositeOperation = 'lighter';
    const glow = g.createRadialGradient(x + .5, y + .5, 0, x + .5, y + .5, 5);
    glow.addColorStop(0, `rgba(200,225,93,${alpha * .20})`);
    glow.addColorStop(1, 'rgba(200,225,93,0)');
    g.fillStyle = glow;
    g.fillRect(x - 5, y - 5, 11, 11);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = alpha;
    px(g, x, y, PAL.f);
    g.globalAlpha = 1;
  }
  g.restore();
}

const campMoonLayer = makeCanvas(W, H);
let campMoonKey = '';
function eraseCampMoonPool(g, x, y, rx, ry, power) {
  g.save();
  g.translate(x, y);
  g.scale(1, ry / rx);
  const light = g.createRadialGradient(0, 0, rx * .11, 0, 0, rx);
  light.addColorStop(0, `rgba(0,0,0,${power})`);
  light.addColorStop(.58, `rgba(0,0,0,${power * .36})`);
  light.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = light;
  g.fillRect(-rx, -rx, rx * 2, rx * 2);
  g.restore();
}
function campMoonShadow(scene, silhouette, night, projectionKey, byId) {
  const fire = byId?.fire;
  const warmth = Math.round(night * Math.max(fire?.vis ?? 0, (fire?.ember ?? 0) * .21) * 32) / 32;
  const lantern = Math.round(night * 32) / 32;
  const key = projectionKey + '|' + warmth + '|' + lantern;
  if (key === campMoonKey) return campMoonLayer.c;
  campMoonKey = key;
  const g = campMoonLayer.g;
  g.clearRect(0, 0, W, H);
  g.save();
  g.filter = 'blur(1px)';
  g.globalAlpha = .69;
  g.drawImage(silhouette, 0, 0);
  g.filter = 'none';
  g.globalAlpha = .26;
  g.drawImage(silhouette, 0, 0);
  if (warmth || lantern) {
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'destination-out';
    if (warmth) eraseCampMoonPool(g, 160, 136, 62, 29, warmth * .90);
    if (lantern) for (const { x, y } of campLanterns) eraseCampMoonPool(g, x, y + 2, 17, 7, lantern * .65);
  }
  g.restore();
  g.clearRect(0, 0, W, scene.groundY);
  return campMoonLayer.c;
}
