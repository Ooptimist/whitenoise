'use strict';

function mapContact(g, x, y, width, height, edge, core) {
  farmOval(g, x, y, width, height, edge);
  farmOval(g, x, y, width - 3, height - 1, core);
}

function fireGroundLights(x, y, radius, item, height) {
  return [
    { x, y, r: radius, rx: radius, ry: height, a: .79, haloK: .98, haloA: .21,
      flicker: true, halo: true, soft: true, item, ember: .27 },
    { x, y: y - 3, r: radius * .39, rx: radius * .39, ry: height * .59, a: .56, haloK: .88, haloA: .23,
      flicker: true, halo: true, soft: true, item, ember: .46 },
  ];
}

const streetPuddles = [[82, 131, 21, 3, 3.5], [233, 147, 24, 4, 6]];
const streetAwnings = [townCafeAwning, townBakeryAwning].flatMap(({ x, y, w }, i) => [
  [x + 1, y + 6, 101], [x + w - 2, y + 6, 103 + i],
]);
const { x: shelterX, w: shelterW, rim: shelterRim, base: shelterBase } = townBenchShelter;
streetAwnings.push([shelterX, shelterRim, shelterBase], [shelterX + shelterW - 1, shelterRim, shelterBase]);
function createStreetEffects() {
  return { cloudCover: .12, awningWet: .12, water: [.18, .22],
    timers: streetAwnings.map((_, i) => i * .31), drips: [], splashes: [], life: createTownLife() };
}

function addWetSteps(pets, wetAt, splashes, dt) {
  for (const p of pets) {
    const wet = p.on && p !== dragPet && p.state === 'walk' && p.stuck === 0 ? wetAt(p) : 0;
    p.wetStep = wet ? Math.max(0, (p.wetStep || 0) - dt) : 0;
    if (wet && p.wetStep === 0) {
      p.wetStep = .23;
      splashes.push({ x: p.x, y: p.y, age: 0, strength: wet });
    }
  }
  for (const s of splashes) s.age += dt;
  for (let i = splashes.length - 1; i >= 0; i--) {
    if (splashes[i].age >= .32) splashes.splice(i, 1);
  }
}

function updateStreetEffects(dt, fx, byId, pets, t, clock) {
  const e = fx.environment, rain = byId.rain.on ? 1 : 0;
  e.cloudCover = lerp(e.cloudCover, rain, 1 - Math.exp(-dt / (rain ? 2.4 : 3.1)));
  e.awningWet = lerp(e.awningWet, fx.rainI, 1 - Math.exp(-dt / (rain ? .8 : 1.4)));
  for (const [i, [, , , , drain]] of streetPuddles.entries()) {
    e.water[i] = clamp(e.water[i] + dt * (rain && fx.rainI > .1 ? .38 * fx.rainI : -1 / drain), 0, 1);
  }
  streetAwnings.forEach(([x, y, floor], i) => {
    e.timers[i] -= dt;
    if (e.awningWet < .14 || e.timers[i] > 0) return;
    const hang = rand(.28, .56), fall = Math.sqrt((floor - y) / 61);
    e.timers[i] = hang + rand(.5, 1.3) / (.35 + e.awningWet);
    e.drips.push({ x, y, floor, hang, fall, age: 0 });
  });
  for (const d of e.drips) d.age += dt;
  e.drips = e.drips.filter(d => d.age < d.hang + d.fall + .23);
  updateTownLife(e.life, dt, fx.rainI, byId.bakeryGuests, byId.bell, clock);
  updateTownCrowd(e.life, dt, byId.crowd);
}

function drawStreetWater(g, fx, byId, t) {
  const e = fx.environment;
  streetPuddles.forEach(([x, y, w, h], i) => {
    const wet = e.water[i], size = .6 + .4 * wet;
    if (wet < .02) return;
    const width = Math.round(w * size), height = Math.max(1, Math.round(h * size));
    g.globalAlpha = wet * .84;
    farmOval(g, x, y, width, height, PAL.n);
    farmOval(g, x, y - 1, width - 3, Math.max(1, height - 1), PAL.m);
    const lit = i === 0 ? Math.max(byId.cafe.vis, byId.cafeGuests.vis) : Math.max(byId.bell.vis, byId.bakeryGuests.vis);
    g.globalAlpha = wet * lit * .5;
    const shimmer = Math.sin(t * 2.3 + i) * 3;
    rect(g, x - width * .46 + shimmer, y - 1, width * .8, 1, PAL.q);
    rect(g, x + width * .05 - shimmer, y + 1, width * .45, 1, PAL.L);
  });
  g.globalAlpha = 1;
  drawTownManholeWater(g, Math.max(...e.water));
}

function drawStreetRunoff(g, fx) {
  const { awningWet, drips, splashes, life } = fx.environment;
  if (awningWet > .08) {
    g.globalAlpha = awningWet * .44;
    rect(g, shelterX + 1, shelterRim - 2, 8, 1, PAL.X);
    rect(g, shelterX + Math.floor(shelterW / 2) - 4, shelterRim - 2, 5, 1, PAL.L);
    rect(g, shelterX + shelterW - 10, shelterRim - 2, 9, 1, PAL.X);
  }
  for (const d of drips) {
    const t = d.age - d.hang, p = t - d.fall;
    if (t < 0) {
      g.globalAlpha = .58;
      px(g, d.x, d.y, PAL.X);
    } else if (p < 0) {
      g.globalAlpha = .75;
      rect(g, d.x, d.y + 61 * t * t, 1, t > .38 ? 2 : 1, PAL.L);
    } else {
      g.globalAlpha = .64 * (1 - p / .23);
      px(g, d.x - 1 - p * 8, d.floor, PAL.X);
      px(g, d.x + 1 + p * 8, d.floor - 1, PAL.m);
    }
  }
  g.globalAlpha = 1;
  drawFarmSplashes(g, splashes);
  drawTownMoths(g, life.moths);
}

function createShoreEffects() {
  return { wind: 0, splashes: [], tracks: [], steps: new Map(),
    beachBall: { ...seaBeachBallHome, vx: 0, vy: 0, angle: .45, wait: 0 },
    swimRings: createShoreSwimRings(),
    fishing: { travel: 0, pose: seaFishingStart, wake: [], wakeWait: 0 },
    grillSmoke: .16, grillRefill: seaGrillSkewers.map(() => 0),
    sound: { pebbles: 0, bell: 0, grass: 0, canvas: 0, shingleCovered: false, lastSwell: 0,
      pebblesWait: 0, bellWait: 1.3, grassWait: 1.6, canvasWait: 3.1 },
    crab: createShoreCrab(), gullFlight: null, gullWait: rand(8, 13), gullVisit: 0 };
}
function updateShoreEffects(dt, fx, byId, pets, t, clock) {
  const e = fx.environment, air = byId.wind.vis;
  const gust = air * (.58 * Math.sin(t * 1.03) + .4 * Math.sin(t * .43 + 1));
  e.wind = lerp(e.wind, gust, 1 - Math.exp(-dt * 3));
  fx.petSway = clamp(Math.round(e.wind * 2), -2, 2);
  updateShoreCrab(e.crab, pets, dt);
  updateShoreGull(e, byId.gulls, clock, dt);
  if (!(fx.moment?.playing && fx.moment.def.id==='beach-ball-pass')) updateShoreBeachBall(e.beachBall, pets, dt);
  const waves = byId.waves.vis;
  for (const ring of e.swimRings) updateShoreSwimRing(ring, dt, t, waves);
  updateSeaFishing(e.fishing, byId.boat, waves, t, dt);
  const grill = byId.grill;
  if (grill.on && grill.vis > .12 && (e.grillSmoke -= dt) <= 0) {
    e.grillSmoke = rand(.24, .49);
    for (let i = 0, count = randi(2, 4); i < count; i++) {
      fx.smoke.push({ x: seaGrill.x + rand(-6, 7), y: seaGrill.y - 15,
        t: i * .06, vy: rand(6, 10), life: rand(1.35, 2.02), p: rand(TAU), a: grill.vis * .98,
        c: i % 3 === 0 ? PAL.L : PAL.st3 });
    }
  }
  updateShoreGrillSnacks(e, grill, pets, dt);
  updateShoreSounds(e, byId, t, dt);
  updateShoreTracks(e, pets, t, waves, dt);
}

function drawShoreSplashes(g, fx, byId, t) {
  if (!fx.environment.splashes.length) return;
  const { g: layer, c } = seaEffectsLayer;
  layer.clearRect(0, 0, W, H);
  drawFarmSplashes(layer, fx.environment.splashes);
  eraseSeaForeground(layer, fx, byId, t);
  g.drawImage(c, 0, 0);
}

function createCabinEffects() {
  return {
    wind: 0, teaWait: .3,
    radioOn: false, radioTune: 0, radiatorOn: false, pluck: 0, grind: 0,
    curtain: { closed: false, travel: 0 },
    book: { page: 0, turn: 0 },
    coffee: { owner: null, last: new WeakMap() },
    frost: .86, sillSnow: .72,
    drift: { wait: rand(105, 175), age: 0, active: false, flakes: [] },
    melt: { wait: 4, age: 0, x: 0 },
    cat: { phase: 'home', wait: rand(85, 155), stretchWait: rand(110, 180), stretch: 0,
      seat: null, route: [], age: 0, hold: 0 },
  };
}

function updateCabinWindowWeather(e, wet, clock, dt, winter) {
  const sun = daylight(clock), thaw = (1 - wet) * sun;
  const followSeason = 1-Math.exp(-dt/.36);
  e.frost += (lerp(.94, .34, thaw)*winter - e.frost) * followSeason;
  e.sillSnow += (lerp(.88, .55, thaw)*winter - e.sillSnow) * followSeason;

  const drift = e.drift;
  if (!drift.active && e.sillSnow > .3 && (drift.wait -= dt) <= 0) {
    drift.active = true;
    drift.age = 0;
    drift.flakes = Array.from({ length: 17 }, () => ({
      x: randi(-5, 6), y: rand(-2, 2), vx: rand(-5, 5), delay: rand(0, .37), life: rand(.53, 1.17),
    }));
  }
  if (drift.active && ((drift.age += dt) > 1.58 || winter<.3)) {
    drift.active = false;
    drift.wait = rand(110, 200);
  }
  const melt = e.melt;
  if (melt.age > 0) {
    melt.age += dt;
    if (melt.age > .57) {
      melt.age = 0;
      melt.wait = rand(5, 10);
    }
  } else if (thaw > .8 && e.sillSnow > .22 && (melt.wait -= dt) <= 0) {
    melt.age = dt;
    melt.x = randi(55, 75);
  }
}

function startCabinCoffee(p, coffee) {
  const from = { x: p.x, y: p.y };
  p.cabinCoffee = { from, target: p.target, age: 0,
    approach: Math.hypot(p.x - cabinCoffeeStop.x, p.y - cabinCoffeeStop.y) / 24 };
  p.routeTarget = null;
  p.route = [];
  p.react = 0;
  coffee.owner = p;
}

function nearCabinCoffee(p) {
  return p.x >= 27 && p.x <= 46 && p.y >= 149 && p.y <= 170;
}

function updateCabinCoffee(dt, coffee, pets) {
  for (const p of pets) {
    const last = coffee.last.get(p);
    coffee.last.set(p, { x: p.x, y: p.y });
    p.cabinCoffeeCooldown = Math.max(0, (p.cabinCoffeeCooldown || 0) - dt);
    if (coffee.owner || !p.on || p === dragPet || p.seat || p.seatTarget || !nearCabinCoffee(p)) continue;
    const moved = last && Math.hypot(last.x - p.x, last.y - p.y);
    const walkedPast = !p.interaction?.manual && !p.cabinCoffeeCooldown && moved > 0 && moved <= 2 &&
      !p.stuck && (p.state === 'walk' || p.state === 'idle');
    if (p.target === cabinCoffeeStop || walkedPast) startCabinCoffee(p, coffee);
  }
}

function updateCabinCoffeePose(p, dt) {
  const visit = p.cabinCoffee;
  const interrupted = !p.on || p === dragPet || p.seat || p.target !== visit.target;
  const age = (visit.age += dt) - visit.approach;
  if (interrupted || age >= cabinCoffeeDone) {
    if (age >= cabinCoffeeTake) p.cabinCoffeeCooldown = rand(32, 52);
    if (!interrupted && p.target === cabinCoffeeStop) p.target = null;
    fx.environment.coffee.owner = null;
    p.cabinCoffee = null;
    p.timer = .6;
    return false;
  }
  if (age < 0) {
    const progress = visit.age / visit.approach;
    p.x = lerp(visit.from.x, cabinCoffeeStop.x, progress);
    p.y = lerp(visit.from.y, cabinCoffeeStop.y, progress);
    p.state = 'walk';
    p.facing = cabinCoffeeStop.x < visit.from.x ? -1 : 1;
    p.anim += dt;
  } else {
    p.x = cabinCoffeeStop.x;
    p.y = cabinCoffeeStop.y;
    p.facing = -1;
    p.state = age > .6 ? 'sit' : 'idle';
  }
  return true;
}

function stepCabinCat(n, route, dt) {
  let remaining = 16 * dt;
  n.state = 'walk';
  n.cabinPose = 'walk';
  while (route.length && remaining > 0) {
    const next = route[0], dx = next.x - n.x, dy = next.y - n.y, distance = Math.hypot(dx, dy);
    if (Math.abs(dx) > .08) n.flip = dx > 0;
    if (distance <= remaining) {
      n.x = next.x; n.y = next.y;
      remaining -= distance;
      route.shift();
    } else {
      n.x += dx * remaining / distance;
      n.y += dy * remaining / distance;
      remaining = 0;
    }
  }
}

function startCabinCatReturn(n, motion) {
  motion.seat = n.seat = null;
  n.perch = false;
  motion.phase = 'return';
  motion.route = petNavigation.route(n, cabinCatHome);
}

function cabinCatOnSeat(n, motion, fx, dt, awake) {
  const seat = motion.seat, pose = seat.pose?.(fx);
  const x = seat.x + (pose?.dx || 0), y = seat.y + (pose?.dy || 0);
  if (motion.phase === 'perch') {
    n.x = x; n.y = y;
    n.state = awake ? 'sit' : 'sleep';
    n.cabinPose = 'sit';
    if (awake && (motion.hold -= dt) <= 0) {
      motion.phase = 'hopDown';
      motion.age = 0;
    }
    return;
  }
  const progress = clamp((motion.age += dt) / .48, 0, 1);
  const up = motion.phase === 'hopUp', travel = smooth01(up ? progress : 1 - progress);
  n.x = lerp(seat.approach.x, x, travel);
  n.y = lerp(seat.approach.y, y, travel) - Math.sin(progress * Math.PI) * 5;
  n.seat = travel > .32 ? seat : null;
  n.perch = true;
  n.state = 'walk';
  n.cabinPose = 'jump';
  if (progress < 1) return;
  if (up) {
    motion.phase = 'perch';
    motion.hold = rand(5, 9);
    n.seat = seat;
    n.state = awake ? 'sit' : 'sleep';
    n.cabinPose = 'sit';
  } else startCabinCatReturn(n, motion);
}

function updateCabinCatMotion(n, motion, fx, dt, awake) {
  if (motion.seat && motion.phase !== 'out') {
    cabinCatOnSeat(n, motion, fx, dt, awake);
    return;
  }
  if (!awake) {
    if (motion.phase === 'out' || motion.phase === 'return') {
      motion.seat = null;
      motion.phase = 'paused';
      motion.route = [];
    }
    n.state = 'sleep';
    return;
  }
  if (motion.phase === 'paused') startCabinCatReturn(n, motion);
  if (motion.phase === 'out' || motion.phase === 'return') {
    stepCabinCat(n, motion.route, dt);
    if (motion.route.length) return;
    if (motion.phase === 'out') {
      motion.phase = 'hopUp';
      motion.age = 0;
      n.flip = motion.seat.facing > 0;
      return;
    }
    motion.phase = 'home';
    motion.wait = rand(95, 170);
    n.flip = true;
  }
  n.state = 'sit';
  if ((motion.wait -= dt) <= 0) {
    const free = CABIN.seats.filter(seat => petSeatAvailable(seat, n));
    if (free.length) {
      const seat = pick(free);
      const route = petNavigation.route(n, seat.approach);
      if (route.length) {
        motion.seat = seat;
        motion.phase = 'out';
        motion.route = route;
        motion.stretch = 0;
        return;
      }
    }
    motion.wait = rand(12, 22);
  }
  if (motion.stretch === 0 && (motion.stretchWait -= dt) <= 0) {
    motion.stretch = 1.65;
    motion.stretchWait = rand(115, 220);
  }
  const before = motion.stretch;
  motion.stretch = Math.max(0, motion.stretch - dt);
  n.cabinPose = motion.stretch > .5 ? 'stretch' : 'sit';
  if (before > .5 && motion.stretch <= .5) n.flip = !n.flip;
}

function updateCabinEffects(dt, fx, byId, pets, t, clock) {
  const e = fx.environment;
  const kettle = byId.kettle, x = lerp(225, 238, kettle.vis);
  kettle.def.x = x;
  kettle.def.steam = [x - 5, 117];
  e.wind = byId.wind.vis * .1;
  fx.petSway = Math.round(Math.sin(t * 2.2) * 2 * byId.chair.vis);
  const { radio, radiator } = byId;
  if (e.radioOn !== radio.on) {
    e.radioOn = radio.on;
    e.radioTune = radio.on ? cabinRadio.tuneDuration : 0;
    if (radio.on) radio.src?.beds[0].tune(cabinRadio.tuneDuration);
  }
  if (e.radiatorOn !== radiator.on) {
    e.radiatorOn = radiator.on;
    if (radiator.on && radiator.src) ACCENTS.cabinRadiatorClick(radiator.src.gain, AE.ctx.currentTime + .10);
  }
  e.radioTune = Math.max(0, e.radioTune - dt);
  e.pluck = Math.max(0, e.pluck - dt);
  e.grind = Math.max(0, e.grind - dt);
  const curtain = e.curtain;
  curtain.travel = clamp(curtain.travel + (curtain.closed ? 1 : -1) * dt / 1.25, 0, 1);
  const book = e.book;
  if (book.turn && (book.turn += dt / .62) >= 1) {
    book.page = (book.page + 1) % 4;
    book.turn = 0;
  }
  updateCabinWindowWeather(e, fx.wet, clock, dt, fx.season.winter);
  updateCabinCoffee(dt, e.coffee, pets);
  const cat = byId.cat, n = cat.npcs[0];
  updateCabinCatMotion(n, e.cat, fx, dt, cat.on);
  cat.def.x = n.x;
  cat.def.y = n.y;
  if (byId.fire.vis > .24 && (e.teaWait -= dt) <= 0) {
    e.teaWait = rand(1.6, 3.1);
    fx.smoke.push({ x: cabinTable.x + 5 + rand(-.6, .6), y: cabinTable.y - 17,
      t: 0, vy: rand(4, 6), life: rand(1.18, 1.65), p: rand(TAU), a: .58, c: PAL.rg7 });
  }
}
