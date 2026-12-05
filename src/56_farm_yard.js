'use strict';

const farmPots = [[21, 99], [29, 98], [79, 99]];
const farmFeedSpots = [{ x: 280, y: 111 }, { x: 300, y: 114 }];

function createFarmYard() {
  return {
    mud: 0, tracks: [], steps: new Map(),
    feed: { wait: rand(7, 13), index: 0, visitor: null, ripple: 0 },
    bird: { phase: 'absent', age: 0, flight: 0 },
    lights: [], fireflyWait: rand(5, 10),
  };
}

function drawFarmWoodpile(g, wet, withGround = true) {
  if (withGround) farmOval(g, 95, 94, 10, 3, wet ? PAL.G : PAL.u);
  for (const [x, y, w] of [[88, 92, 10], [94, 91, 9], [90, 89, 11], [91, 87, 8]]) {
    rect(g, x, y - 1, w, 3, wet ? PAL.wd3 : PAL.wd2);
    rect(g, x, y - 1, Math.min(w - 1, 91 - Math.min(90, x) + 3), 1, PAL.wd1);
    rect(g, x + w - 2, y - 1, 2, 2, PAL.ck1);
    px(g, x + w - 1, y, PAL.wd1);
  }
  for (let i = 0; i < 6; i++) px(g, 104 - (i >> 1), 95 - i, PAL.wd2);
  rect(g, 100, 89, 5, 2, PAL.st1);
  px(g, 99, 90, PAL.st2);
  if (withGround) {
    rect(g, 90, 96, 2, 1, wet ? PAL.wd2 : PAL.ck1);
    px(g, 97, 97, wet ? PAL.wd2 : PAL.ck1);
  }
}

function drawFarmYardProps(g, wet) {
  for (const [x, y] of farmPots) {
    farmOval(g, x, y, 5, 2, wet ? PAL.G : PAL.u);
    rect(g, x - 3, y - 5, 7, 2, PAL.ct2);
    rect(g, x - 2, y - 3, 5, 3, PAL.ct2);
    rect(g, x - 2, y - 4, 3, 3, PAL.ct1);
    rect(g, x - 3, y - 5, 7, 1, PAL.wd3);
  }

  const food = farmFeedSpots[0], water = farmFeedSpots[1];
  farmOval(g, food.x, food.y + 3, 9, 3, PAL.u);
  rect(g, food.x - 7, food.y, 15, 4, PAL.wd3);
  rect(g, food.x - 6, food.y + 1, 13, 2, PAL.wd2);
  rect(g, food.x - 8, food.y - 2, 17, 2, PAL.wd1);
  rect(g, food.x - 6, food.y - 2, 13, 1, PAL.q);
  for (const dx of [-5, -2, 1, 4]) px(g, food.x + dx, food.y - 2, PAL.y);
  px(g, food.x - 6, food.y + 3, PAL.wd3);
  px(g, food.x + 6, food.y + 3, PAL.wd3);
  px(g, food.x - 4, food.y + 4, PAL.y); px(g, food.x + 2, food.y + 5, PAL.br1);
  farmOval(g, water.x, water.y + 2, 6, 2, PAL.G);
  farmOval(g, water.x, water.y, 6, 3, PAL.st2);
  farmOval(g, water.x, water.y - 1, 5, 2, PAL.st3);
  farmOval(g, water.x, water.y - 1, 4, 1, PAL.t);
  rect(g, water.x - 2, water.y - 1, 3, 1, PAL.m);
}

function updateFarmTracks(yard, pets, rain, dt, winter, snowSurface) {
  yard.mud += (rain - yard.mud) * (1 - Math.exp(-dt / (rain > yard.mud ? 1.4 : 11)));
  const snow = winter > .32;
  for (const pet of pets) {
    const step = yard.steps.get(pet) || { x: pet.x, y: pet.y, dist: 0, side: 1 };
    yard.steps.set(pet, step);
    const dx = pet.x - step.x, dy = pet.y - step.y, distance = Math.hypot(dx, dy);
    step.x = pet.x;
    step.y = pet.y;
    const path = yard.mud >= .22 ? farmPathAt(Math.round(pet.y)) : null;
    const mud = yard.mud >= .22 && path && Math.abs(pet.x - path[0]) <= path[1] - 2;
    const onSnow = snow && (!snowSurface || snowSurface(pet.x,pet.y));
    if ((!onSnow && !mud) || pet.state !== 'walk' || pet.stuck !== 0 || distance > 2.3) {
      step.dist = 0;
      continue;
    }
    step.dist += distance;
    if (!distance || step.dist < 5.8) continue;
    step.dist -= 5.8;
    step.side *= -1;
    yard.tracks.push({
      x: Math.round(pet.x - step.side * dy / distance * 1.6),
      y: Math.round(pet.y + step.side * dx / distance * 1.6),
      age: 0, snow: onSnow, strength: onSnow ? winter : yard.mud, dx: Math.sign(dx), dy: Math.sign(dy),
    });
  }
  for (const track of yard.tracks) track.age += dt;
  yard.tracks = yard.tracks.filter(track => track.age < (track.snow ? 8 : 5.5));
}

function drawFarmTracks(g, tracks, dn) {
  const winter = dn.snowCover ?? dn.season.winter;
  const dent = farmSeasonTone(dn, 'farmSnowDent'), rim = farmSeasonTone(dn, 'farmSnowRim');
  for (const { x, y, age, strength, dx, dy, snow } of tracks) {
    g.globalAlpha = snow
      ? .88 * strength * winter * (1 - smooth01(age / 8))
      : .59 * strength * (1 - winter) * (1 - age / 5.5);
    px(g, x, y, snow ? dent : PAL.wd3);
    px(g, x + (dx || (dy ? 0 : 1)), y + (dy || 0), snow ? dent : PAL.wd2);
    if (snow) px(g, x - 1, y + 1, rim);
  }
  g.globalAlpha = 1;
}

function claimFarmFeed(chicken, feed) {
  if (feed.wait > 0 || feed.visitor) return false;
  const target = farmFeedSpots[feed.index];
  feed.visitor = chicken;
  const facing = target.x >= chicken.x ? 1 : -1;
  chicken.flip = facing < 0;
  chicken.tx = { x: target.x - facing * 5, y: target.y + 5 };
  chicken.state = 'walk';
  return true;
}

function feedFarmChicken(chicken, feed, dt) {
  const previous = chicken.peckTime;
  chicken.peckTime += dt;
  if (feed.index === 1 && previous < .46 && chicken.peckTime >= .46) feed.ripple = .62;
  if (chicken.peckTime < 1.4) return;
  chicken.state = 'idle';
  chicken.timer = rand(1, 2);
  feed.visitor = null;
  feed.index = 1 - feed.index;
  feed.wait = rand(16, 30);
}

function updateFarmYard(dt, yard, hen, birdSource, pets, rain, hour, fireLit, winter) {
  const feet = pets.filter(pet => pet.on && pet.vis > .3);
  updateFarmTracks(yard, feet, rain, dt, winter,(x,y)=>groundHasSnow(FARM,x,y,winter));
  const feed = yard.feed;
  if (hen.on && !feed.visitor) feed.wait -= dt;
  if (!hen.on && feed.visitor) {
    feed.visitor.state = 'sleep';
    feed.visitor = null;
    feed.wait = rand(16, 30);
  }
  feed.ripple = Math.max(0, feed.ripple - dt);

  const bird = yard.bird, day = daylight(hour);
  bird.flight = clamp(bird.flight + (birdSource.on ? dt / 1.65 : -dt / 1.2), 0, 1);
  const phase = bird.flight === 0 ? 'absent' : bird.flight === 1 ? 'perch' : birdSource.on ? 'arrive' : 'leave';
  bird.age = bird.phase === phase ? bird.age + dt : 0;
  if (phase === 'perch' && bird.phase !== phase && birdSource.src) {
    for (const accent of birdSource.src.acc) accent.next = 0;
  }
  bird.phase = phase;

  const dark = day < .22 && rain < .2;
  if (dark) {
    if (yard.fireLit && !fireLit) yard.fireflyWait = Math.min(yard.fireflyWait, rand(4, 7));
    yard.fireflyWait -= dt;
    if (yard.fireflyWait <= 0) {
      const x = Math.random() < .5 ? rand(14, 38) : rand(274, 309);
      const y = x < 50 ? rand(142, 165) : rand(113, 135);
      const count = Math.random() < .5 ? 1 : 2;
      for (let i = 0; i < count; i++) yard.lights.push({ x: x + i * 6, y: y - i * 4, age: 0, phase: rand(TAU), life: rand(3, 5) });
      yard.fireflyWait = fireLit ? rand(27, 45) : rand(13, 29);
    }
  }
  yard.fireLit = fireLit;
  for (const light of yard.lights) {
    light.age += dt * (dark ? 1 : 6);
    const nearby = feet.find(p => Math.hypot(p.x - light.x, p.y - light.y) < 12);
    if (nearby) {
      light.x += Math.sign(light.x - nearby.x || 1) * dt * 11;
      light.y -= dt * 6;
      light.life = Math.min(light.life, light.age + .65);
    }
    light.x += Math.sin(time * 2 + light.phase) * dt * 4;
    light.y += Math.cos(time * 2.4 + light.phase) * dt * 2;
  }
  yard.lights = yard.lights.filter(light => light.age < light.life);
}

function drawFarmYardDetails(g, yard, pets, rain, wind, t, dn) {
  const { winter, autumn, summer } = dn.season;
  const leaf = farmSeasonTone(dn, 'farmGrassLight'), stem = farmSeasonTone(dn, 'farmGrassShade');
  const snow = farmSeasonTone(dn, 'farmSnow'), frost = farmSeasonTone(dn, 'farmSnowSlope');
  farmPots.forEach(([x, y], i) => {
    const near = pets.find(p => p.on && p.state === 'walk' && Math.abs(p.x - x) < 9 && Math.abs(p.y - y) < 6);
    const sway = Math.round(wind * 1.2 + (near ? Math.sign(x - near.x || 1) * 1.4 : 0));
    const height = Math.round(6 + summer * 2 - autumn * 2 - winter * 5);
    if (winter > .70) {
      rect(g, x - 3, y - 6, 7, 1, frost);
      rect(g, x - 2, y - 7, 4, 1, snow);
      return;
    }
    for (let j = 0; j <= height; j++) {
      px(g, x + Math.round(sway * j / height), y - 5 - j, stem);
    }
    const tip = x + sway;
    rect(g, tip - 3, y - height - 2, 3, 1, leaf);
    rect(g, tip, y - height - 3, 3, 1, leaf);
    px(g, tip + 1, y - height - 6, farmSeasonTone(dn, autumn > .45 ? 'br1' : i === 2 ? 'P' : 'y'));
    if (rain > .16) {
      const drip = (t + i * .8) % 3;
      if (drip < .3) px(g, tip + 3, y - 9 + Math.floor(drip * 28), PAL.X);
    }
  });
  if (winter > .30) {
    const [food, water] = farmFeedSpots;
    g.globalAlpha = winter;
    rect(g, food.x - 7, food.y - 3, 4, 1, snow);
    rect(g, food.x + 5, food.y - 3, 3, 1, snow);
    rect(g, water.x - 5, water.y - 2, 3, 1, frost);
    rect(g, water.x + 3, water.y - 2, 3, 1, frost);
    g.globalAlpha = 1;
  }
  if (yard.feed.ripple > 0) {
    const { x, y } = farmFeedSpots[1], r = Math.min(4, Math.floor((.62 - yard.feed.ripple) * 8));
    g.globalAlpha = yard.feed.ripple;
    px(g, x - r, y - 1, PAL.Y);
    px(g, x + r, y - 1, PAL.Y);
    g.globalAlpha = 1;
  }
}

const farmBirdLayer = makeCanvas(20, 18);
function drawFarmBird(g, bird) {
  if (bird.phase === 'absent') return null;
  const { x, y } = farmBirdPerch;
  if (bird.phase === 'perch') {
    const age = bird.age % 13;
    const tending = age > 1.1 && age < 2.9 && Math.floor(age * 5) % 3 !== 0;
    return drawPetOccluder(g, farmBirdLayer, x - 10, y - 15, farmFenceDepth, layer => {
      layer.save();
      if (tending) {
        layer.translate(0, 15);
        layer.scale(1, .78);
        layer.translate(0, -15);
      }
      drawSpr(layer, SPR.bird[tending ? 1 : 0], 10, 15, false);
      layer.restore();
    });
  }
  const entering = bird.phase === 'arrive', progress = 1 - smooth01(bird.flight);
  const left = Math.round(x + progress * 43) - 10, top = Math.round(y - progress * 55) - 15;
  return drawPetOccluder(g, farmBirdLayer, left, top, Infinity, layer =>
    drawSpr(layer, SPR.bird[Math.floor(bird.age * 12) % 2], 10, 15, !entering));
}

function drawFarmFireflies(g, yard, t) {
  for (const light of yard.lights) {
    const alpha = Math.min(1, light.age * 2, (light.life - light.age) * 2) * (.24 + .76 * Math.sin(t * 3.7 + light.phase) ** 4);
    g.globalAlpha = alpha * .18;
    rect(g, light.x - 1, light.y, 3, 1, PAL.R);
    rect(g, light.x, light.y - 1, 1, 3, PAL.R);
    g.globalAlpha = alpha * .7;
    px(g, light.x, light.y, PAL.y);
  }
  g.globalAlpha = 1;
}
