'use strict';

function pondHouseWindowLevel(clock) {
  const hour = clock < 12 ? clock + 24 : clock;
  return smooth01((hour - 18.75) / .5) * (1 - smooth01((hour - 24.75) / .75));
}

function updatePondHouse(e, dt, t, clock) {
  e.houseLight = pondHouseWindowLevel(clock);
  const rate = sceneMealSmokeLevel(clock);
  if (rate > .02 && (e.cookSmokeWait -= dt * rate) <= 0) {
    const { x, y } = pondFarmhouseChimney;
    e.cookSmoke.push({ x: x + rand(-.7, .7), y: y - 1, age: 0, life: rand(3.1, 4.1),
      speed: rand(5, 7), phase: rand(TAU) });
    e.cookSmokeWait = rand(.46, .69);
  }
  if (rate <= .02) e.cookSmokeWait = 0;
  for (const puff of e.cookSmoke) {
    puff.age += dt;
    puff.y -= puff.speed * dt;
    const drift = 1.4 + e.barkSway * 3.5 + Math.sin(t * 1.4 + puff.phase) * (1 + puff.age * .65);
    puff.x += drift * dt;
  }
  e.cookSmoke = e.cookSmoke.filter(puff => puff.age < puff.life);
}

function drawPondCookSmoke(g, fx) {
  g.save();
  for (const puff of fx.environment.cookSmoke) {
    const p = puff.age / puff.life, x = Math.round(puff.x), y = Math.round(puff.y);
    const span = Math.round(1 + p * 4);
    const opacity = .60 * smooth01(puff.age / .24) * (1 - smooth01((p - .25) / .75));
    const ink = p < .62 ? PAL.studyPaper : PAL.studyMist;
    const drift = Math.sin(puff.phase + p * 2) > 0 ? 1 : -1;
    g.globalAlpha = opacity;
    rect(g, x - span, y, span * 2 + 1, 1, ink);
    rect(g, x - Math.floor(span / 2) + drift, y - 1, span + 1, 1, ink);
    if (p > .24) {
      g.globalAlpha = opacity * .52;
      rect(g, x - span + 1, y + 1, span + 1, 1, ink);
      rect(g, x + drift, y - 2, span, 1, PAL.studyMist);
    }
  }
  g.restore();
}

function drawPondHouseLights(g, fx, byId, t) {
  const glow = fx.environment.houseLight;
  if (glow <= .01) return;
  g.save();
  for (const [i, w] of pondFarmhouseWindows.entries()) {
    const drift = .96 + Math.sin(t * .85 + i * 1.5) * .04;
    g.globalAlpha = glow * w.level * drift;
    rect(g, w.x + 1, w.y + 1, 3, w.side ? 2 : 3, PAL.ck1);
    rect(g, w.x + 2, w.y + 1, 1, 2, PAL.pondWheatTip);
    if (!w.side) px(g, w.x + 1, w.y + 1, PAL.studyOak);
  }
  g.restore();
}

const pondFrogLandingTime = .64;
const pondFrogCrouch = sprite(['........', '........', '.o....o.', '.ogo.ogo', '.ogggggo', '.oooooo.']);

function pondFrogPadDip(remaining = 0) {
  return 2.2 * smooth01(remaining / pondFrogLandingTime);
}

function pondFrogSpot(pad, e, t) {
  return pondPadPose(pad, t, e.barkSway, pondFrogPadDip(e.frogLandings.get(pad)));
}

function updatePondFrog(frog, pads, e, on, dt, t, index) {
  const move = frog.pondRoute ||= { pad: pads[0], wait: rand(3.5, 6) + index * 2, jump: null };
  const [x, y] = pondFrogSpot(move.pad, e, t);
  frog.pondLeap = frog.pondCrouch = false;
  if (move.jump?.age < 0 && !on) {
    move.jump = null;
    move.wait = rand(1.25, 2.6);
  }
  if (!move.jump && on && (move.wait -= dt) <= 0) {
    const near = pads.filter(pad => pad !== move.pad && Math.hypot(pad[0] - move.pad[0], pad[1] - move.pad[1]) <= 34);
    const pad = pick(near);
    move.jump = { pad, age: -.15, duration: rand(.48, .62) };
    frog.flip = pad[0] > move.pad[0];
  }
  if (!move.jump) {
    frog.x = x; frog.y = y;
    frog.state = on ? 'sit' : 'sleep';
    return;
  }
  const jump = move.jump;
  jump.age += dt;
  frog.state = 'sit';
  if (jump.age < 0) {
    frog.x = x; frog.y = y;
    frog.pondCrouch = true;
    return;
  }
  const [toX, toY] = pondFrogSpot(jump.pad, e, t);
  const p = clamp(jump.age / jump.duration, 0, 1);
  frog.x = lerp(x, toX, p);
  frog.y = lerp(y, toY, p) - Math.sin(p * Math.PI) * (8 + Math.min(3, Math.abs(toX - x) / 10));
  frog.pondLeap = p < 1;
  if (p < 1) return;
  move.pad = jump.pad;
  move.jump = null;
  move.wait = rand(6, 12);
  e.frogLandings.set(move.pad, pondFrogLandingTime);
  [frog.x, frog.y] = pondFrogSpot(move.pad, e, t);
  frog.state = on ? 'sit' : 'sleep';
}

function updatePondFrogs(e, item, dt, t) {
  for (const [pad, remaining] of e.frogLandings) {
    if (remaining <= dt) e.frogLandings.delete(pad);
    else e.frogLandings.set(pad, remaining - dt);
  }
  item.npcs.forEach((frog, i) => updatePondFrog(frog, pondFrogRoutes[i], e, item.on, dt, t, i));
}

function pondFrogSprite(frog, t) {
  if (frog.pondLeap) return gardenFrogLeap;
  if (frog.pondCrouch) return pondFrogCrouch;
  return SPR.frog[frog.state === 'sleep' ? 2 : Math.floor(t * 4 + frog.phase) % 9 === 0 ? 1 : 0];
}

function drawPondFrogRipples(g, e, t) {
  if (!e.frogLandings.size) return;
  g.save(); g.clip(pondWaterClip);
  for (const [pad, remaining] of e.frogLandings) {
    const [x, y] = pondFrogSpot(pad, e, t);
    const spread = 1 - remaining / pondFrogLandingTime;
    const r = pad[2] + 1 + Math.round(spread * 7);
    const color = spread < .5 ? PAL.pondGlint : PAL.pondShallows;
    rect(g, x - r, y, 3, 1, color);
    rect(g, x + r - 2, y, 3, 1, color);
    rect(g, x - 3, y + 3 + spread * 3, 7, 1, PAL.pondShallows);
  }
  g.restore();
}
