'use strict';

const gardenBirdColors = {
  gardenBlueBird: { H: PAL.s, h: PAL.c, B: PAL.b, W: PAL.t, C: PAL.frm, p: PAL.y, f: PAL.wd1 },
  gardenAmberBird: { H: PAL.y, h: PAL.f, B: PAL.e, W: PAL.r, C: PAL.sn1, p: PAL.br1, f: PAL.wd2 },
};
const gardenBirdWings = {};
for (const [name, colors] of Object.entries(gardenBirdColors)) {
  SPR[name] = townBirdFrames(colors);
  gardenBirdWings[name] = [
    sprite(['...oo......', '..oWWo.....', '..oWBooo...', '..oBBHHHo..',
      '.ooBBHohop.', 'oWBCCCCoo..', '.oooooo....'], colors),
    sprite(['...........', '......ooo..', '.....oHHHo.', '.oooooHohop',
      'oWBBCCCCoo.', '.oWWBCCo...', '..oo.o.....'], colors),
  ];
}

const gardenBirdBranches = [
  [[18, 68], [29, 69], [40, 72]],
  [[80, 62], [69, 65], [88, 58]],
];
const gardenBirdStarts = [[18, 68, false, 'gardenBlueBird'], [80, 62, true, 'gardenAmberBird']];
const gardenFrogSites = [
  [{ pad: 0 }, { x: 103, y: 153 }, { pad: 2 }],
  [{ pad: 1 }, { x: 118, y: 163 }, { pad: 3 }],
];

const gardenFrogLeap = sprite([
  '..........', '..o....o..', '..oho.ogo.', '..oghgggo.',
  '.ogggggg..', 'og......go', 'o........o',
]);
const gardenFrogWater = sprite([
  '........', '........', '........', '..o...o.',
  '.ogo.ogo', '..ogggo.', '.t....t.',
]);

function gardenBirdSprite(n, t) {
  if (n.gardenFlight) return gardenBirdWings[n.spr][Math.floor(t * 12) % 2];
  const frame = n.state === 'sleep' ? 2 : Math.floor(n.anim * 1.7) % 4 === 0 ? 1 : 0;
  return SPR[n.spr][frame];
}

function gardenFrogSprite(n, t) {
  if (n.gardenLeap) return gardenFrogLeap;
  if (n.gardenWet) return gardenFrogWater;
  return SPR.frog[n.state === 'sleep' ? 2 : Math.floor(t * 4 + n.phase) % 8 === 0 ? 1 : 0];
}

function updateGardenBird(n, item, spots, sway, dt) {
  const move = n.gardenRoute ||= { site: 0, wait: rand(4, 8), jump: null };
  if (!move.jump && item.on && (move.wait -= dt) <= 0) {
    const site = (move.site + randi(1, spots.length - 1)) % spots.length;
    const flight = Math.random() < .44;
    move.jump = { to: site, age: 0, duration: flight ? rand(.72, 1.12) : rand(.30, .45),
      height: flight ? rand(11, 17) : rand(4, 7), flight };
    n.flip = spots[site][0] < spots[move.site][0];
  }
  const [x, y] = spots[move.site];
  if (!move.jump) {
    n.x = x + gardenTreeShift(y, sway);
    n.y = y;
    n.gardenFlight = false;
    return;
  }

  const jump = move.jump, [toX, toY] = spots[jump.to];
  const phase = clamp((jump.age += dt) / jump.duration, 0, 1), travel = smooth01(phase);
  n.x = lerp(x + gardenTreeShift(y, sway), toX + gardenTreeShift(toY, sway), travel);
  n.y = lerp(y, toY, travel) - Math.sin(phase * Math.PI) * jump.height;
  n.state = 'sit';
  n.gardenFlight = jump.flight && phase < 1;
  if (phase === 1) {
    move.site = jump.to;
    move.jump = null;
    move.wait = rand(7.5, 15);
    n.state = item.on ? 'sit' : 'sleep';
  }
}

function gardenPadOffset(e, i) {
  return e.padDips[i] > .15 ? Math.round(Math.sin((.69 - e.padDips[i]) * 12)) : 0;
}

function gardenFrogPoint(e, site) {
  if (site.pad === undefined) return site;
  const [x, y] = gardenPads[site.pad];
  return { x, y: y + gardenPadOffset(e, site.pad) };
}

function updateGardenFrog(n, item, sites, e, dt) {
  const move = n.gardenRoute ||= { site: 0, lastPad: 0, wait: rand(5, 10), jump: null };
  const waitingInWater = move.site === 1;
  if (!move.jump && (item.on ? (move.wait -= dt) <= 0 : waitingInWater)) {
    const to = waitingInWater ? (move.lastPad === 0 ? 2 : 0) : 1;
    const target = gardenFrogPoint(e, sites[to]);
    move.jump = { to, age: 0, duration: rand(.47, .64) };
    n.flip = target.x > n.x;
  }
  const from = gardenFrogPoint(e, sites[move.site]);
  if (!move.jump) {
    n.x = from.x;
    n.y = from.y;
    n.gardenWet = waitingInWater;
    n.gardenLeap = false;
    return;
  }
  const jump = move.jump, target = gardenFrogPoint(e, sites[jump.to]);
  const phase = clamp((jump.age += dt) / jump.duration, 0, 1), travel = smooth01(phase);
  n.x = lerp(from.x, target.x, travel);
  n.y = lerp(from.y, target.y, travel) - Math.sin(phase * Math.PI) * 10;
  n.gardenLeap = phase < 1;
  n.gardenWet = false;
  n.state = 'sit';
  if (phase === 1) {
    move.site = jump.to;
    move.jump = null;
    n.gardenWet = move.site === 1;
    move.wait = n.gardenWet ? rand(1.7, 3.2) : rand(7, 14);
    if (!n.gardenWet) {
      move.lastPad = move.site;
      e.padDips[sites[move.site].pad] = .59;
      if (!item.on) n.state = 'sleep';
    }
    e.rings.push({ x: target.x, y: target.y, age: 0, landing: true });
  }
}

function updateGardenLife(dt, fx, byId) {
  const e = fx.environment;
  for (let i = 0; i < e.padDips.length; i++) e.padDips[i] = Math.max(0, e.padDips[i] - dt);
  byId.birds.npcs.forEach((n, i) => updateGardenBird(n, byId.birds, gardenBirdBranches[i], fx.petSway, dt));
  byId.frogs.npcs.forEach((n, i) => updateGardenFrog(n, byId.frogs, gardenFrogSites[i], e, dt));
}

const gardenButterflyFrames = [
  sprite(['ac...ca', 'acc.acc', '.acbca.', '..aba..', '...b...'], { a: PAL.gardenViolet, b: PAL.j, c: PAL.rg7 }),
  sprite(['.......', '..c.c..', '.acbca.', '..aba..', '...b...'], { a: PAL.gardenViolet, b: PAL.j, c: PAL.rg7 }),
  sprite(['...c...', '..ac...', '..cb...', '...b...', '...b...'], { a: PAL.gardenViolet, b: PAL.j, c: PAL.rg7 }),
];

function gardenButterflyTrip(b, phase, x, y, duration) {
  b.phase = phase;
  b.elapsed = 0;
  b.duration = duration;
  b.fromX = b.x;
  b.fromY = b.y;
  b.toX = x;
  b.toY = y;
}

function updateGardenButterfly(dt, fx, pets, clock, rain) {
  const e = fx.environment;
  const clear = daylight(clock) > .46 && !rain && fx.wet < .5;
  let b = e.butterfly;
  if (!b) {
    if (!clear || (e.butterflyWait -= dt) > 0) return;
    const plant = pick(gardenFlowers);
    const perchX = plant.x + 2, perchY = plant.y - plant.h - 1;
    b = e.butterfly = { x: perchX - 24, y: perchY - 15, perchX, perchY, canStartle: true };
    gardenButterflyTrip(b, 'arrive', perchX, perchY, rand(1.8, 2.55));
  }
  if (!clear && b.phase !== 'leave') gardenButterflyTrip(b, 'leave', b.x - 24, b.y - 18, 1.2);

  b.elapsed += dt;
  if (b.phase === 'rest') {
    const near = pets.some(p => p.on && (p.x - b.perchX) ** 2 + (p.y - b.perchY - 7) ** 2 < 12 ** 2);
    if (!near) b.canStartle = true;
    if (near && b.canStartle) {
      b.canStartle = false;
      gardenButterflyTrip(b, 'circle', b.perchX, b.perchY, rand(1.55, 1.9));
    } else if (b.elapsed > b.duration) {
      gardenButterflyTrip(b, 'leave', b.perchX - 30, b.perchY - 20, rand(1.45, 1.85));
    }
    return;
  }

  const progress = clamp(b.elapsed / b.duration, 0, 1), p = smooth01(progress);
  const arc = Math.sin(p * Math.PI), beat = p * TAU;
  if (b.phase === 'circle') {
    b.x = b.perchX + Math.sin(beat) * 9 + (1 - Math.cos(beat)) * 4;
    b.y = b.perchY - arc * (12 + 2 * Math.sin(beat * 2));
  } else {
    b.x = lerp(b.fromX, b.toX, p) + Math.sin(beat * 2) * arc * 2;
    b.y = lerp(b.fromY, b.toY, p) - arc * (5 + Math.sin(beat * 3) * 1.5);
  }
  if (progress < 1) return;
  if (b.phase === 'leave') {
    e.butterfly = null;
    e.butterflyWait = rand(38, 66);
  } else {
    b.phase = 'rest';
    b.elapsed = 0;
    b.duration = rand(6, 9);
  }
}

function drawGardenButterfly(g, b, t) {
  if (!b) return;
  if ((b.phase === 'arrive' && b.elapsed < .18) || (b.phase === 'leave' && b.duration - b.elapsed < .2)) {
    const wink = Math.floor(t * 17) % 3;
    if (wink !== 1) px(g, b.x, b.y - 1, PAL.gardenVioletLight);
    return;
  }
  const frame = b.phase === 'rest' ? (b.elapsed % 1.8 < .16 ? 1 : 2) : Math.floor(t * 16) % 3;
  drawSpr(g, gardenButterflyFrames[frame], b.x, b.y + 1, false);
}
