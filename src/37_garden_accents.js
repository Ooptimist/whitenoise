'use strict';

const gardenBench = { id: 'gardenBench', x: 92, y: 108 };
const gardenBenchSeats = [-7, 7].map(offset => ({
  caster: gardenBench.id, x: gardenBench.x + offset, y: 101, hit: [78, 97, 106, 108],
  approach: { x: gardenBench.x + offset, y: 112 }, facing: offset < 0 ? 1 : -1,
}));
const gardenRainChain = { id: 'rainChain', x: 304, hook: 66, basin: 101, y: 107 };
const gardenFeeder = { x: 111, y: 129 };
const gardenInsects = { x: 146, y: 91 };
const gardenPavers = [
  [278, 94, 17, 5], [264, 101, 14, 5], [249, 109, 16, 5], [235, 116, 14, 5],
  [222, 123, 13, 4], [257, 136, 15, 5], [268, 155, 16, 5], [283, 175, 18, 6],
];

function drawGardenBench(g) {
  const { x, y } = gardenBench;
  mapContact(g, x, y, 16, 2, PAL.gardenMossDark, PAL.gardenMossDark);
  for (const dx of [-11, 10]) {
    rect(g, x + dx, y - 7, 3, 7, PAL.wd3);
    px(g, x + dx, y - 2, PAL.wd1);
  }
  rect(g, x - 14, y - 10, 28, 4, PAL.wd2);
  rect(g, x - 12, y - 11, 25, 2, PAL.T);
  rect(g, x - 11, y - 10, 21, 1, PAL.ck1);
  rect(g, x - 9, y - 7, 18, 1, PAL.wd3);
  px(g, x - 10, y - 9, PAL.br1); px(g, x + 10, y - 9, PAL.br1);
  px(g, x - 16, y, PAL.gardenBloomLight); px(g, x + 13, y + 1, PAL.gardenBloom);
}

function drawGardenRainChain(g) {
  const { x, hook, basin, y } = gardenRainChain;
  for (let row = hook; row < basin - 3; row += 3) {
    px(g, x + (row % 2), row, PAL.ck1);
    px(g, x - 1, row + 1, PAL.wd2); px(g, x + 1, row + 1, PAL.wd2);
    px(g, x, row + 2, PAL.ck2);
  }
  mapContact(g, x - 1, y, 10, 2, PAL.gardenSandShade, PAL.gardenStoneDark);
  rect(g, x - 8, basin, 16, 4, PAL.gardenStoneDark);
  rect(g, x - 6, basin + 3, 12, 3, PAL.gardenStone);
  farmOval(g, x, basin - 1, 9, 3, PAL.gardenStoneLight);
  farmOval(g, x, basin - 1, 6, 2, PAL.gardenDeep);
  rect(g, x - 3, basin - 1, 7, 1, PAL.gardenWater);
}

function drawGardenChainWater(g, e) {
  const { x, hook, basin } = gardenRainChain;
  for (const drop of e.chain) {
    const y = hook + drop.age * drop.age * 100;
    if (y < basin) {
      px(g, x + (Math.floor(y) % 2), y, PAL.L);
      if (y > hook + 12) px(g, x, y - 2, PAL.gardenShallows);
    } else {
      const radius = Math.min(5, Math.round((drop.age - .59) * 22));
      px(g, x - radius, basin - 1, PAL.gardenShallows);
      px(g, x + radius, basin - 1, PAL.gardenShallows);
    }
  }
}

function drawGardenFeeder(g) {
  const { x, y } = gardenFeeder;
  mapContact(g, x, y + 1, 6, 2, PAL.gardenMossDark, PAL.gardenMossDark);
  rect(g, x - 6, y - 3, 13, 3, PAL.wd2);
  rect(g, x - 5, y - 5, 11, 3, PAL.gardenStone);
  rect(g, x - 4, y - 5, 9, 1, PAL.gardenStoneLight);
  rect(g, x - 2, y - 4, 5, 1, PAL.ck2);
  px(g, x + 1, y - 4, PAL.B);
}

function drawGardenVerandaProps(g, t = 0, wind = 0) {
  const curtainY = 67;
  rect(g, 262, curtainY, 18, 1, PAL.wd2);
  for (let side = 0; side < 2; side++) {
    const x = 262 + side * 9;
    for (let y = curtainY + 1; y <= curtainY + 10; y++) {
      const offset = wind && y > curtainY + 7 ? Math.round(Math.sin(t * 2.4 + side) * wind) : 0;
      rect(g, x + offset, y, 8, 1, y === curtainY + 10 ? PAL.se2 : PAL.se1);
      if (y > curtainY + 6 && y < curtainY + 10) px(g, x + offset + 3, y, PAL.frm);
    }
  }
  townPixelLine(g, 312, 70, 317, 83, PAL.wd3);
  townPixelLine(g, 313, 73, 317, 81, PAL.ct2);
  townPixelLine(g, 314, 74, 317, 80, PAL.ck2);
  px(g, 314, 76, PAL.rg7); px(g, 317, 83, PAL.gardenStoneDark);
}

function drawGardenReeds(g, x, y, h, frost = false) {
  for (const [dx, rise, color] of [[-5, h - 2, PAL.gardenMossDark], [-2, h, PAL.G],
    [1, h + 1, PAL.gardenMossLight], [4, h - 1, PAL.gardenMossDark]]) {
    townPixelLine(g, x, y, x + dx, y - rise, frost ? PAL.seasonGardenReed : color);
    if(frost)px(g,x+dx,y-rise-1,PAL.seasonGardenReedTip);
  }
  rect(g, x - 4, y, 9, 1, PAL.gardenMossDark);
}

function drawGardenInsectReeds(g) {
  drawGardenReeds(g, gardenInsects.x, gardenInsects.y, 6);
}

function drawGardenPlanting(g) {
  for (const [x,y,h] of [[31,151,8],[55,167,7],[154,158,7],[151,136,7],[117,174,5]]) {
    drawGardenReeds(g, x, y, h, x<78);
  }
  for (const [x, y] of [[34,148], [58,162], [155,153], [149,90]]) {
    for (let i = 0; i < 3; i++) {
      px(g, x - i, y - i, PAL.gardenMossLight);
      px(g, x + i + 2, y - i, PAL.gardenMoss);
    }
  }
}

function gardenPetSurface(x, y) {
  const onStone = ([cx, cy, w, h]) =>
    ((x - cx) / (w * .53)) ** 2 + ((y - cy + 1) / (h + 1)) ** 2 <= 1;
  if (gardenPavers.some(onStone) || gardenCrossing.some(onStone)) return 'stone';
  return x >= gardenBrook(y)[1] + 5 && y >= 89 ? 'sand' : null;
}

function updateGardenAccents(dt, fx, byId, pets) {
  const e = fx.environment;
  e.tea = Math.max(0, e.tea - dt);
  updateGardenTeaGuests(dt, e, pets);
  if (byId.rainChain.on && fx.rainI > .23 && (e.chainWait -= dt) <= 0) {
    e.chainWait = rand(.24, .62) / (.4 + fx.rainI);
    e.chain.push({ age: 0 });
  }
  const impact = Math.sqrt((gardenRainChain.basin - gardenRainChain.hook) / 100);
  for (const drop of e.chain) {
    if (drop.age < impact && drop.age + dt >= impact && byId.rainChain.on && byId.rainChain.src) {
      ACCENTS.gardenDrip(byId.rainChain.src.gain, AE.ctx.currentTime + .02);
    }
    drop.age += dt;
  }
  e.chain = e.chain.filter(drop => drop.age < .84);

  if (e.feed > 0) {
    const before = e.feed;
    e.feed = Math.max(0, e.feed - dt);
    if (before > 5.2 && e.feed <= 5.2) {
      e.rings.push({ x: 111, y: 139, age: 0 });
    }
    if (e.feed < 5.2 && e.feed > .4) for (const [i, fish] of fx.koi.entries()) {
      const dx = 105 + i * 5 - fish.x, dy = 140 + (i % 2) * 4 - fish.y;
      const distance = Math.hypot(dx, dy), move = Math.min(.4, dt * 20 / Math.max(.001, distance));
      fish.x += dx * move; fish.y += dy * move;
      if (distance > 2) fish.a = Math.atan2(dy, dx);
      if (distance < 3 && (!fish.gardenRise || e.feed <= fish.gardenRise)) {
        fish.gardenRise = e.feed - rand(.8, 1.3);
        e.rings.push({ x: fish.x, y: fish.y, age: 0, landing: true });
        if (!e.feedSound && AE.ctx) {
          e.feedSound = true;
          ACCENTS.gardenKoi(AE.bus, AE.ctx.currentTime + .02);
        }
      }
    }
    if (e.feed === 0) for (const fish of fx.koi) fish.gardenRise = 0;
  }

  const steps = byId.gardenSteps;
  for (const p of pets) {
    const track = e.stepTracks.get(p) || { x: p.x, y: p.y, stride: 0 };
    const move = Math.hypot(p.x - track.x, p.y - track.y), surface = gardenPetSurface(p.x, p.y);
    track.x = p.x; track.y = p.y;
    if (p.on && p.state === 'walk' && move > 0 && move < 3 && surface) {
      if ((track.stride += move) >= 4.3) {
        track.stride -= 4.3;
        if (steps.on && steps.src) ACCENTS.gardenFoot(steps.src.gain, AE.ctx.currentTime + .02,
          { stone: surface === 'stone', wet: fx.wet });
      }
    } else track.stride = 0;
    e.stepTracks.set(p, track);
  }
}

function drawGardenFeed(g, remaining) {
  if (remaining <= 5.2) return;
  for (let i = 0; i < 3; i++) {
    const p = clamp((6 - remaining - i * .10) / .6, 0, 1);
    if (p > 0) px(g, 111 + i * 3 * p, lerp(125, 139, p) - Math.sin(p * Math.PI) * 5, PAL.sn2);
  }
}
