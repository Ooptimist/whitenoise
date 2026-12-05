'use strict';

const shoreCrabHome = { x: seaTidepool.x - 12, y: seaTidepool.y - 2 };
const shoreCrabEdge = { x: seaTidepool.x + 12, y: seaTidepool.y + 2 };

function updateShoreBeachBall(ball, pets, dt) {
  ball.wait = Math.max(0, ball.wait - dt);
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > .5) {
    const x = ball.x + ball.vx * dt, y = ball.y + ball.vy * dt;
    if (!walkable(x, y) || inSeaTidepool(x, y)) {
      ball.vx = ball.vy = 0;
      return;
    }
    ball.x = x;
    ball.y = y;
    ball.angle += Math.sign(ball.vx || ball.vy) * speed * dt / 4;
    ball.vx *= Math.exp(-dt * 3.1);
    ball.vy *= Math.exp(-dt * 3.1);
    return;
  }

  if (ball.wait > 0) return;
  const pet = pets.find(p => p.on && p.state === 'walk' && !p.stuck && Math.hypot(ball.x - p.x, ball.y - p.y) < 5.4);
  if (!pet) return;
  const dx = ball.x - pet.x, dy = ball.y - pet.y, distance = Math.hypot(dx, dy);
  const push = rand(19, 24);
  ball.vx = distance < .5 ? push * pet.facing : push * dx / distance;
  ball.vy = distance < .5 ? 0 : push * dy / distance;
  ball.wait = rand(3.8, 5.8);
}

function updateSeaFishing(fishing, motor, waves, t, dt) {
  const speed = motor.vis > .025 ? motor.vis : 0;
  fishing.travel = (fishing.travel + speed * dt) % seaFishingRoute.period;
  const pose = fishing.pose = seaFishingPose(fishing.travel, t, waves);
  motor.def.x = pose.x;
  motor.def.y = pose.y - 6;
  for (const mark of fishing.wake) mark.age += dt;
  while (fishing.wake.length && fishing.wake[0].age > 2.3) fishing.wake.shift();
  if (speed < .22) return;
  fishing.wakeWait -= dt;
  if (fishing.wakeWait > 0) return;
  fishing.wakeWait = lerp(.42, .22, speed);
  const { heading, depthHeading } = pose;
  fishing.wake.push({
    x: pose.x - heading * 8 + rand(-.55, .55), y: pose.y - depthHeading * 1.15,
    dx: -heading * rand(1.6, 2.8), dy: -.5 * depthHeading,
    age: 0, width: Math.round(lerp(2, 5, speed)),
  });
}

function playShoreSound(item, strength) {
  if (!item.on || !item.src || item.level < (freeMode() ? .001 : .012)) return;
  if (item.def.recording?.oneShot === false) return;
  const start = AE.ctx.currentTime + .025;
  const play = item.src.beds[0]?.play;
  if (play) play(start);
  else ACCENTS[item.def.id](item.src.gain, start, strength);
}

function updateShoreSounds(e, byId, t, dt) {
  const sound = e.sound;
  const manual = freeMode();
  for (const name of ['pebbles', 'bell', 'grass', 'canvas']) sound[name] = Math.max(0, sound[name] - dt);
  sound.bellWait -= dt;
  sound.grassWait -= dt;
  sound.canvasWait -= dt;
  sound.pebblesWait -= dt;
  const waves = byId.waves, swell = seaBuoySwell(t);
  const wet = waves.on && shoreWaterY(seaShingle.x, t, waves.vis) > seaShingle.y - .1;
  if (manual ? byId.shorePebbles.on && sound.pebblesWait <= 0 : !wet && sound.shingleCovered && waves.on) {
    sound.pebbles = .89;
    if (manual) sound.pebblesWait = rand(4.5, 7);
    playShoreSound(byId.shorePebbles, .88);
  }
  sound.shingleCovered = wet;
  const buoyMoving = waves.on && waves.vis > .5 && swell > .86 && sound.lastSwell <= .86;
  if (sound.bellWait <= 0 && (manual ? byId.buoyBell.on : buoyMoving)) {
    sound.bell = .82;
    sound.bellWait = rand(9, 15);
    playShoreSound(byId.buoyBell, .91);
  }
  sound.lastSwell = swell;
  const wind = Math.abs(e.wind);
  if (byId.wind.on && wind > .32 && sound.grassWait <= 0) {
    sound.grass = 1.08;
    sound.grassWait = rand(4.1, 7.2);
    playShoreSound(byId.beachGrass, clamp(.46 + wind * .58, 0, 1));
  }
  if (sound.canvasWait <= 0 && (manual ? byId.canvasFlap.on : byId.wind.on && wind > .46)) {
    sound.canvas = .68;
    sound.canvasWait = rand(7, 10);
    playShoreSound(byId.canvasFlap, clamp(.38 + wind * .6, 0, 1));
  }
}

function inSeaTidepool(x, y) {
  return ((x - seaTidepool.x) / 15) ** 2 + ((y - seaTidepool.y) / 3.6) ** 2 < 1;
}

function updateShoreTracks(e, pets, t, vis, dt) {
  for (const pet of pets) {
    const step = e.steps.get(pet) || { x: pet.x, y: pet.y, dist: 0, side: 1 };
    e.steps.set(pet, step);
    const dx = pet.x - step.x, dy = pet.y - step.y, distance = Math.hypot(dx, dy);
    step.x = pet.x;
    step.y = pet.y;
    if (!pet.on || pet.state !== 'walk' || pet.stuck || distance > 2.3) {
      step.dist = 0;
      continue;
    }
    step.dist += distance;
    if (step.dist < 5.6) continue;
    step.dist -= 5.6;
    step.side *= -1;
    const x = Math.round(pet.x - step.side * dy / distance * 1.35);
    const y = Math.round(pet.y + step.side * dx / distance * 1.35);
    if (y <= shoreWaterY(x, t, vis) || !walkable(x, y) || inSeaTidepool(x, y)) continue;
    const wet = smooth01((shoreEdge(x) + 19 - y) / 16);
    e.tracks.push({ x, y, wet, age: 0, wash: 0, dx: Math.round(dx / distance), dy: Math.round(dy / distance) });
  }
  for (const track of e.tracks) {
    track.age += dt;
    const cover = shoreWaterY(track.x, t, vis) - track.y;
    if (cover > 0) track.wash += dt * (2 + smooth01(cover / 2) * 1.5);
  }
  for (let i = e.tracks.length - 1; i >= 0; i--) {
    if (e.tracks[i].age >= 15 || e.tracks[i].wash >= 1) e.tracks.splice(i, 1);
  }
}

function drawShoreTracks(g, tracks) {
  if (!tracks.length) return;
  g.save();
  g.globalCompositeOperation = 'multiply';
  for (const { x, y, wet, dx, dy, age, wash } of tracks) {
    g.globalAlpha = (.24 + wet * .34) * (1 - smooth01((age - 5) / 10)) * (1 - wash);
    px(g, x, y, PAL.wd1);
    px(g, x - dy, y + dx, PAL.wd1);
    g.globalAlpha *= .58;
    px(g, x - dx, y - dy, PAL.wd1);
    px(g, x + dx + dy, y + dy - dx, PAL.wd1);
    px(g, x + dx - dy, y + dy + dx, PAL.wd1);
  }
  g.restore();
}

const shoreSnackTake = .31, shoreSnackBites = [1, 1.61, 2.19];
const shoreSnackSpots = [-9, 9].map(dx => ({ x: seaGrill.x + dx, y: seaGrill.y + 5 }));

function updateShoreGrillSnacks(e, grill, pets, dt) {
  if (grill.on) {
    for (let i = 0; i < e.grillRefill.length; i++) e.grillRefill[i] = Math.max(0, e.grillRefill[i] - dt);
  }
  for (const p of pets) {
    p.shoreSnackCooldown = Math.max(0, (p.shoreSnackCooldown || 0) - dt);
    if (!grill.on || grill.vis < .45 || !p.on || p === dragPet || p.seat || p.seatTarget || shoreRingForPet(e.swimRings, p) ||
      p.interaction?.manual || p.shoreSnack || p.shoreSnackCooldown > 0 || Math.abs(p.x - seaGrill.x) > 14 ||
      p.y < seaGrill.y + 3 || p.y > seaGrill.y + 12) continue;
    const last = e.steps.get(p);
    const step = last && Math.hypot(p.x - last.x, p.y - last.y);
    if (!(step > 0 && step <= 2.3) || !['walk', 'idle'].includes(p.state) || p.stuck) continue;

    const preferred = p.x > seaGrill.x ? 1 : 0;
    const slot = [preferred, 1 - preferred].find(i => !pets.some(q => q.shoreSnack?.slot === i));
    if (slot === undefined) continue;
    const skewer = (slot === 0 ? [0, 1, 2] : [2, 1, 0]).find(i =>
      e.grillRefill[i] === 0 && !pets.some(q => q.shoreSnack?.skewer === i));
    if (skewer === undefined) continue;
    const from = { x: p.x, y: p.y }, to = shoreSnackSpots[slot];
    p.shoreSnack = { slot, skewer, from, target: p.target, age: 0, taken: false,
      approach: Math.max(.18, Math.hypot(from.x - to.x, from.y - to.y) / 24) };
    p.routeTarget = null;
    p.route = [];
    p.react = 0;
    p.cool[seaGrill.id] = 6;
  }
}

function updateShoreSnackPose(p, dt) {
  const meal = p.shoreSnack, grill = itemById.grill;
  if (!p.on || p === dragPet || p.seat || p.target !== meal.target || (!grill.on && !meal.taken)) {
    p.shoreSnack = null;
    return false;
  }
  meal.age += dt;
  const to = shoreSnackSpots[meal.slot], elapsed = meal.age - meal.approach;
  if (elapsed < 0) {
    p.x = lerp(meal.from.x, to.x, meal.age / meal.approach);
    p.y = lerp(meal.from.y, to.y, meal.age / meal.approach);
    p.state = 'walk';
    p.anim += dt;
    p.facing = to.x < meal.from.x ? -1 : 1;
    return true;
  }
  p.x = to.x;
  p.y = to.y;
  p.facing = meal.slot === 0 ? 1 : -1;
  p.state = elapsed < .55 ? 'idle' : 'sit';
  if (!meal.taken && elapsed >= shoreSnackTake) {
    meal.taken = true;
    p.shoreSnackCooldown = rand(26, 43);
    fx.environment.grillRefill[meal.skewer] = rand(9, 14);
  }
  if (elapsed < 2.73) return true;
  p.shoreSnack = null;
  p.state = 'idle';
  p.timer = .45;
  return false;
}

function drawShorePetMeal(g, p) {
  const meal = p.shoreSnack, t = meal.age - meal.approach;
  if (t < 0 || !meal.taken) return;
  const [dx, meat, vegetable] = seaGrillSkewers[meal.skewer];
  const carry = smooth01((t - shoreSnackTake) / .34);
  const bite = shoreSnackBites.find(when => t >= when && t < when + .23);
  const sx = Math.round(lerp((seaGrill.x + dx + 1 - p.x) * p.facing, 5, carry));
  const sy = Math.round(lerp(seaGrill.y - 13 - p.y, bite ? -7 : -5, carry) - Math.sin(carry * Math.PI) * 2);
  const pieces = 3 - shoreSnackBites.filter(when => t >= when).length;
  if (t < 2.48) {
    rect(g, sx - 1, sy, 5, 1, PAL.wd2);
    px(g, sx + 3, sy, PAL.sn2);
    for (let i = 0; i < pieces; i++) px(g, sx + i - 1, sy - 1, i === 1 ? vegetable : meat);
  }
  if (bite) {
    const biteProgress = (t - bite) / .23;
    px(g, 4, -6, PAL.dk2);
    px(g, 5 + Math.floor(biteProgress * 4), -9 + Math.floor(biteProgress * 3), PAL.ck1);
    if (biteProgress < .62) px(g, 6 + Math.floor(biteProgress * 2), -10, meat);
  }
}

function createShoreCrab() {
  return { ...shoreCrabHome, phase: 'hide', age: 0, wait: rand(6, 12) };
}

function shoreCrabPhase(crab, phase) {
  crab.phase = phase;
  crab.age = 0;
  crab.from = { x: crab.x, y: crab.y };
}

function updateShoreCrab(crab, pets, dt) {
  const near = pets.some(p => p.on && Math.hypot(p.x - crab.x, p.y - crab.y) < 11);
  if (crab.phase === 'hide') {
    if (!near && (crab.wait -= dt) <= 0) shoreCrabPhase(crab, 'out');
    return;
  }
  crab.age += dt;
  if (near && crab.phase !== 'tuck') shoreCrabPhase(crab, 'tuck');
  if (crab.phase === 'tuck') {
    if (!near && crab.age >= .9) shoreCrabPhase(crab, 'return');
    return;
  }
  if (crab.phase === 'forage') {
    if (crab.age >= 1.6) shoreCrabPhase(crab, 'return');
    return;
  }
  const leaving = crab.phase === 'out', dest = leaving ? shoreCrabEdge : shoreCrabHome;
  const p = clamp(crab.age / (leaving ? 3.25 : 2.4), 0, 1);
  crab.x = lerp(crab.from.x, dest.x, smooth01(p));
  crab.y = lerp(crab.from.y, dest.y, p) + Math.sin(p * Math.PI) * 1.5;
  if (p === 1) {
    shoreCrabPhase(crab, leaving ? 'forage' : 'hide');
    if (!leaving) crab.wait = rand(34, 63);
  }
}

function drawShoreCrab(g, crab) {
  if (crab.phase === 'hide') return;
  const x = Math.round(crab.x), y = Math.round(crab.y);
  const tucked = crab.phase === 'tuck';
  const right = crab.phase !== 'return', sign = right ? 1 : -1;
  rect(g, x - 3, y, 6, 1, PAL.se1);
  if (!tucked) {
    const step = Math.floor(crab.age * 11) % 2;
    px(g, x - 2, y + step, PAL.ct2);
    px(g, x + 1, y + 1 - step, PAL.ct2);
    px(g, x + sign * 3, y - 1, PAL.T);
    px(g, x + sign * 2, y - 2, PAL.dk2);
  }
  rect(g, x - 2, y - 3, 4, 3, PAL.wd2);
  rect(g, x - 1, y - 4, 2, 1, PAL.ck1);
  rect(g, x - 2, y - 3, 3, 1, PAL.rg7);
  px(g, x, y - 2, PAL.T);
}

const shoreGullWings = [
  sprite([
    '........o........',
    '.......owoo......',
    '......oLwLoo.....',
    '..ooo.oLwLLLo....',
    '.owwwowwwwwLLo...',
    'oyowwwwwwwLLLoo..',
    '.ooLLLLLLLLoooo..',
    '...oooooooo......',
  ]),
  sprite([
    '.................',
    '.................',
    '........wwwo.....',
    '..ooo.owwwwwLo...',
    '.owwwowLLLLLLLoo.',
    'oyowwwwwwwLLLoooo',
    '.ooLLLLLLLLoo....',
    '...oooooooo......',
  ]),
  sprite([
    '.................',
    '.................',
    '..ooo............',
    '.owwwowwwwwwo....',
    'oyowwwwwwwLLLo...',
    '.ooLLowwLLLLLoo..',
    '...oooLLLoooo....',
    '......oooo.......',
  ]),
  sprite([
    '.................',
    '..ooo............',
    '.owwwo..wwwo.....',
    'oyowwwowwwLLoo...',
    '.oLLwwwwwLLLoo...',
    '..ooLLLLoooo.....',
    '....e...e........',
    '...ee..ee........',
  ]),
];
const shoreGullPerch = { x: 248, y: 117 };
const shoreGullApproach = { x: 236, y: 105 };
const shoreGullBeach = { x: 220, y: 126 };

function shoreGullPhase(flight, phase) {
  flight.phase = phase;
  flight.age = 0;
  const { x, y } = flight.bird;
  flight.from = { x, y };
}

function moveShoreGull(flight, dt, dest, duration, lift, wing) {
  flight.age += dt;
  const { bird, from } = flight;
  const p = clamp(flight.age / duration, 0, 1);
  bird.x = lerp(from.x, dest.x, p);
  bird.y = lerp(from.y, dest.y, smooth01(p)) - lift * Math.sin(p * Math.PI);
  bird.flip = dest.x > from.x;
  bird.shoreWings = wing;
  return p === 1;
}

function finishShoreGull(e, it) {
  const { bird } = e.gullFlight;
  delete bird.shoreWings;
  bird.perch = false;
  bird.state = it.on ? 'idle' : 'sleep';
  bird.tx = null;
  bird.timer = rand(2, 4);
  e.gullFlight = null;
}

function updateShoreGull(e, it, clock, dt) {
  const flight = e.gullFlight;
  if (!flight) {
    if (it.on && daylight(clock) > .45 && (e.gullWait -= dt) <= 0) {
      const visit = e.gullVisit++, bird = it.npcs[visit % it.npcs.length];
      const reef = visit % 3 === 2;
      const beach = { x: clamp(bird.x + (bird.x > 196 ? -36 : 36), 174, 221), y: rand(124, 131) };
      const skim = reef ? { x: bird.x + 10, y: 106 } : { x: lerp(bird.x, beach.x, .24), y: 104 };
      const approach = reef ? shoreGullApproach : { x: lerp(bird.x, beach.x, .78), y: 100 };
      bird.perch = true;
      bird.pop = 0;
      bird.state = 'sit';
      e.gullFlight = { bird, reef, skim, approach, landing: reef ? shoreGullPerch : beach,
        beach: reef ? shoreGullBeach : beach, perchTime: rand(3.3, 5.3) };
      shoreGullPhase(e.gullFlight, 'lift');
      e.gullWait = rand(29, 51);
    }
    return;
  }
  if (!it.on && flight.phase !== 'hop' && (flight.phase !== 'land' || flight.reef)) shoreGullPhase(flight, 'hop');
  const { bird } = flight, flap = Math.floor(flight.age * 10) % 3;
  switch (flight.phase) {
    case 'lift':
      if (moveShoreGull(flight, dt, flight.skim, .64, 4, flap)) shoreGullPhase(flight, 'glide');
      break;
    case 'glide':
      if (moveShoreGull(flight, dt, flight.approach, Math.max(.43, Math.abs(flight.approach.x - flight.from.x) / 29),
        flight.reef ? 1.4 : 4.3, 1))
        shoreGullPhase(flight, 'land');
      break;
    case 'land':
      if (moveShoreGull(flight, dt, flight.landing, flight.reef ? .66 : .92, 0, flight.age < .43 ? 2 : 3)) {
        if (flight.reef) {
          delete bird.shoreWings;
          shoreGullPhase(flight, 'perch');
        } else finishShoreGull(e, it);
      }
      break;
    case 'perch':
      flight.age += dt;
      bird.flip = flight.age > 1.35 && flight.age < flight.perchTime - .45;
      if (flight.age >= flight.perchTime) shoreGullPhase(flight, 'hop');
      break;
    case 'hop':
      if (moveShoreGull(flight, dt, flight.beach, .75 + Math.abs(flight.beach.x - flight.from.x) / 75,
        it.on ? 7 : 2.6, flight.age > .56 ? 3 : flap)) finishShoreGull(e, it);
      break;
  }
}
