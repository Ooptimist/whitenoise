'use strict';

function drawStudyCampus(g, dry) {
  g.save();
  g.clip(studyWindowClip);
  const ridge = dry ? PAL.studyDistantGreen : PAL.studyFarShade;
  for (const [x, y, w, h] of [[193, 49, 22, 6], [220, 48, 20, 7], [242, 52, 18, 8], [276, 48, 22, 7], [304, 47, 22, 6]]) {
    gardenClump(g, x, y, w, h, x, ridge);
  }
  const far = [[189, 43, 16, 26], [207, 37, 15, 32], [224, 45, 16, 25], [246, 38, 12, 30],
    [258, 32, 19, 39], [280, 43, 13, 25], [295, 38, 17, 30]];
  for (const [i, [x, y, w, h]] of far.entries()) {
    rect(g, x, y, w, h, dry ? PAL.studyFar : PAL.studyFarShade);
    rect(g, x + w - 4, y + 2, 4, h - 2, dry ? PAL.studyFarShade : PAL.studyRoof);
    rect(g, x + 2, y - 2, w - 5, 2, dry ? PAL.studyFarShade : PAL.studyRoof);
    if (i % 3 === 1) rect(g, x + 4, y - 4, 1, 3, PAL.studyRoof);
    const windows = dry ? PAL.studyMist : PAL.studyFar;
    for (let yy = y + 4; yy < y + h - 2; yy += 5) {
      for (let xx = x + 2; xx < x + w - 4; xx += 4) rect(g, xx, yy, 2, 1, windows);
    }
  }
  rect(g, 189, 68, 119, 18, dry ? PAL.studyDistantGreen : PAL.studyFarShade);
  drawStudyCampusBuilding(g, 208, 50, 41, 24, dry, false);
  drawStudyCampusBuilding(g, 268, 47, 37, 27, dry, true);
  rect(g, 190, 76, 120, 9, dry ? PAL.studyFarShade : PAL.studyRoof);
  rect(g, 190, 76, 120, 1, dry ? PAL.studyMist : PAL.studyFar);
  rect(g, 191, 81, 115, 1, dry ? PAL.studyFar : PAL.studyFarShade);
  for (let x = 196; x < 305; x += 16) rect(g, x, 79, 6, 1, dry ? PAL.studyFar : PAL.studyFarShade);
  drawStudyCampusForeground(g, dry);
  g.restore();
}

function drawStudyCampusForeground(g, dry) {
  drawStudyTree(g, 202, 61, 14, 79, dry);
  drawStudyTree(g, 222, 68, 9, 81, dry);
  drawStudyTree(g, 286, 66, 12, 81, dry);
  drawStudyTree(g, 303, 63, 10, 80, dry);
  const verge = dry ? PAL.studyLeaf : PAL.studyYew;
  for (const [x, y, w, h] of [[193, 83, 10, 2], [210, 83, 6, 2], [264, 84, 6, 2], [285, 84, 9, 2], [306, 84, 9, 2]]) {
    gardenClump(g, x, y, w, h, x, verge);
    rect(g, x - 3, y - 1, 5, 1, dry ? PAL.studyLeafLight : PAL.studyDistantGreen);
  }
  for (const x of [234, 263]) {
    rect(g, x, 68, 1, 14, PAL.studyRoof);
    rect(g, x - 1, 68, 3, 1, PAL.studyRoof);
    rect(g, x - 1, 69, 3, 1, PAL.D);
  }
}

function drawStudyCampusBuilding(g, x, y, w, h, dry, annex) {
  const body = dry ? annex ? PAL.studyFar : PAL.studyBrick : annex ? PAL.studyFarShade : PAL.studyBrickShade;
  const edge = annex ? PAL.studyRoof : PAL.studyBrickShade;
  for (let row = 0; row < 5; row++) rect(g, x - row, y + row, w + row * 2, 1, row < 3 ? PAL.studyRoof : PAL.studyFarShade);
  const frontW = w - 8, base = y + h;
  rect(g, x, y + 5, w, h - 5, body);
  rect(g, x + frontW, y + 5, 8, h - 5, edge);
  rect(g, x - 2, y + 5, w + 4, 1, edge);
  rect(g, x, y + 7, frontW, 1, dry ? PAL.studyMist : PAL.studyFar);
  for (let yy = y + 9, row = 0; yy < base - 2; yy += 7, row++) {
    for (let xx = x + 3, i = 0; xx + 3 < x + frontW; xx += 7, i++) {
      const on = (i * 13 + row * 7 + x) % 8 < 3;
      rect(g, xx, yy, 4, 4, edge);
      rect(g, xx, yy, 3, 3, on ? PAL.A : PAL.studyRoof);
      rect(g, xx, yy + 3, 4, 1, dry ? PAL.studyFar : PAL.studyBrickShade);
    }
    px(g, x + frontW + 4, yy + 1, PAL.studyRoof);
    px(g, x + frontW + 4, yy + 2, PAL.studyFarShade);
  }
  rect(g, x, base - 2, frontW, 2, edge);
}

function drawStudyTree(g, x, y, width, foot, dry) {
  const dark = dry ? PAL.studyYew : PAL.studyRoof;
  const mid = dry ? PAL.studyLeaf : PAL.studyYew;
  const light = dry ? PAL.studyLeafLight : PAL.studyDistantGreen;
  rect(g, x, y + 2, 2, foot - y - 1, dry ? PAL.studyWalnut : PAL.studyRoof);
  townPixelLine(g, x, foot - 6, x - Math.max(3, Math.floor(width / 2)), y + 1, PAL.studyWalnut);
  townPixelLine(g, x + 1, foot - 7, x + Math.floor(width / 2), y + 3, PAL.studyWalnut);
  gardenClump(g, x + 1, y + 2, width, 6, x, dark);
  gardenClump(g, x - 5, y - 2, Math.floor(width * .71), 5, y, mid);
  gardenClump(g, x + 3, y - 4, Math.floor(width * .68), 7, x + y, mid);
  gardenClump(g, x - 1, y - 6, Math.floor(width * .46), 4, x, light);
  const R = seeded(x * 297);
  for (let i = 0; i < 13; i++) {
    const dx = Math.round((R() - .5) * width * 1.24), dy = -6 + Math.round(R() * 10);
    rect(g, x + dx, y + dy, i % 3 === 0 ? 2 : 1, 1, dy < -2 ? (i % 2 ? mid : light) : dark);
  }
}

function drawStudyWindowFrame(g, contact = false) {
  const { x, y, w, h } = studyWindow;
  if (contact) {
    rect(g, x - 2, y + 2, 2, h - 3, PAL.studyWallShade);
    rect(g, x + w, y + 2, 3, h, PAL.studyWallShade);
    rect(g, x + 2, y + h, w - 3, 4, PAL.studyWallShade);
  }
  rect(g, x, y, w, 3, PAL.studyWalnut);
  rect(g, x + 1, y, w - 2, 1, PAL.studyEdge);
  for (const post of [x, x + w - 5]) {
    rect(g, post, y + 3, 5, h - 5, PAL.studySeam);
    rect(g, post + 1, y + 4, 2, h - 8, PAL.studyOak);
    rect(g, post + 3, y + 5, 1, h - 8, PAL.studyEdge);
  }
  rect(g, x + 4, 20, w - 8, 3, PAL.studyEdge);
  rect(g, x + 4, 21, w - 8, 1, PAL.studyOak);
  rect(g, 245, 23, 4, 62, PAL.studyWalnut);
  rect(g, 245, 23, 2, 62, PAL.studyOak);
  rect(g, 192, 50, 112, 4, PAL.studyWalnut);
  rect(g, 192, 50, 112, 2, PAL.studyOak);
  rect(g, 192, 53, 112, 1, PAL.studySeam);
  rect(g, 247, 52, 1, 8, PAL.studyEdge);
  rect(g, 247, 55, 2, 4, PAL.br1);
  px(g, 248, 56, PAL.wd2);
  rect(g, x - 3, 84, w + 6, 3, PAL.studyWalnut);
  rect(g, x - 3, 84, w + 6, 1, PAL.studyPaper);
  rect(g, x - 1, 85, w + 2, 1, PAL.studyOak);
  rect(g, x - 2, 87, w + 4, 2, PAL.studyEdge);
  rect(g, x, 89, w, 1, PAL.studySeam);
}

function paintStudyClouds(g, t, dn, wet) {
  const clear = 1 - smooth01((wet - .2) / .65);
  g.save();
  g.globalAlpha = clear * (.32 + .56 * dn.day);
  for (const [x, y, w, speed] of [[206, 31, 16, .71], [274, 26, 18, .56], [314, 40, 13, .82]]) {
    const offset = 174 + Math.floor((x - 174 + t * speed) % 155);
    farmOval(g, offset, y + 2, w, 3, PAL.studyMist);
    farmOval(g, offset - 2, y, w - 4, 3, PAL.L);
    farmOval(g, offset + 3, y - 2, Math.round(w * .53), 3, PAL.w);
  }
  g.globalAlpha = wet * (.42 + dn.day * .15);
  for (const [x, y, w, speed] of [[205, 23, 32, .68], [259, 28, 38, .4], [303, 22, 21, .78]]) {
    const center = 176 + Math.floor((x - 176 + t * speed) % 167);
    gardenClump(g, center, y, w, 7, x, PAL.studyStorm);
    gardenClump(g, center - 4, y - 2, w - 8, 6, y, PAL.studyOvercast);
  }
  g.restore();
}

const studyRainStreaks = (() => {
  const R = seeded(571);
  return Array.from({ length: 74 }, (_, i) => ({ x: R() * 120, offset: R() * 78, speed: 29 + R() * (i % 3 ? 38 : 19),
    length: 3 + Math.floor(R() * (i % 3 ? 7 : 4)), shade: .48 + R() * .52 }));
})();

function studyNewGlassDrop(pane, age = 0) {
  const [x, y, w, h] = pane;
  const start = rand(y + 2, y + h * .58);
  return { pane, x: rand(x + 3, x + w - 4), start, age, pause: rand(.38, 1.75), duration: rand(1.08, 2.65),
    trail: rand(2, 6), side: rand(-1.7, 1.7), size: Math.random() < .28 ? 2 : 1 };
}

function createStudyEffects() {
  return { cloudCover: .84, glassWet: .6, rainWait: .12,
    beads: studyPanes.flatMap(pane => Array.from({ length: 3 }, () => studyNewGlassDrop(pane, rand(.08, 1.05)))),
    fan: { spin: 15, phase: 0, yaw: 0 }, clock: { swing: 1, phase: 0, sec: 0 }, writing: 0, ...createStudyDetails() };
}

function updateStudyEffects(dt, fx, byId) {
  const e = fx.environment, rain = byId.rain.on;
  e.cloudCover = lerp(e.cloudCover, rain ? 1 : 0, 1 - Math.exp(-dt / (rain ? 1.75 : 2.35)));
  e.glassWet = lerp(e.glassWet, fx.rainI, 1 - Math.exp(-dt / (rain ? .95 : 2.2)));
  if (fx.rainI > .12 && (e.rainWait -= dt) <= 0) {
    e.rainWait = rand(.13, .27) / (.45 + fx.rainI * .55);
    if (e.beads.length < 21) e.beads.push(studyNewGlassDrop(pick(studyPanes)));
  }
  for (const p of e.beads) p.age += dt;
  e.beads = e.beads.filter(p => p.age < p.pause + p.duration);
  const fan = e.fan;
  fan.spin = lerp(fan.spin, byId.fan.on ? 25 : 0, 1 - Math.exp(-dt / (byId.fan.on ? .65 : .94)));
  if (!byId.fan.on && fan.spin < .08) fan.spin = 0;
  fan.phase = (fan.phase + fan.spin * dt) % TAU;
  fan.yaw += dt * (.77 * fan.spin / 25);
  const clock = e.clock;
  clock.swing = lerp(clock.swing, byId.clock.on ? 1 : 0, 1 - Math.exp(-dt / .35));
  clock.phase += dt * Math.PI;
  if (byId.clock.on) clock.sec = (clock.sec + dt) % 60;
  if (byId.pen.on) e.writing = (e.writing + dt * .045) % 1;
  updateStudyDetails(dt, fx, byId.corridor);
}

function studyGlassDropPoint(p, age) {
  const [, y, , h] = p.pane, time = clamp((age - p.pause) / p.duration, 0, 1);
  const run = time * (.22 + time * .78);
  return { x: Math.round(p.x + p.side * run), y: Math.round(lerp(p.start, y + h + 1, run)) };
}

function drawStudyWindowWeather(g, fx, t, dn) {
  const e = fx.environment, rain = fx.rainI;
  g.save();
  g.clip(studyWindowClip);
  const wash = e.cloudCover * .105 + e.glassWet * .08;
  g.globalAlpha = wash;
  rect(g, 192, 23, 112, 61, dn.day > .28 ? PAL.studyMist : PAL.studyRoof);
  if (rain > .015) {
    for (const [i, p] of studyRainStreaks.entries()) {
      const fade = clamp((rain - i / 77) * 4, 0, 1);
      if (!fade) continue;
      const y = 16 + (p.offset + p.speed * t) % 77;
      const x = 188 + (p.x + (p.offset + p.speed * t) % 77 * .16) % 120;
      g.globalAlpha = fade * p.shade * (i % 3 ? .23 : .17);
      townPixelLine(g, Math.round(x), Math.round(y), Math.round(x + p.length * .18), Math.round(y + p.length), PAL.L);
      if (i % 7 === 0) px(g, x + 1, y + p.length, PAL.studyMist);
    }
  }
  for (const x of [234, 263]) {
    if (dn.lit <= .03) continue;
    g.globalAlpha = dn.lit * (.18 + e.glassWet * .17);
    px(g, x, 70, PAL.y);
    if (e.glassWet > .2) {
      rect(g, x - 1 + Math.round(Math.sin(t * 3 + x)), 79, 3, 1, PAL.y);
      px(g, x, 81, PAL.studyPaper);
    }
  }
  g.globalAlpha = .17 + dn.day * .13;
  for (const [x, y, a, b] of [[195, 31, 208, 24], [202, 36, 207, 33], [263, 33, 277, 25], [252, 64, 268, 55], [276, 69, 284, 64]]) {
    townPixelLine(g, x, y, a, b, PAL.studyMist);
  }
  for (const drop of e.beads) {
    const opacity = clamp((drop.age + .02) * 4, 0, 1) * clamp(e.glassWet * 1.3, 0, 1);
    if (opacity <= .02) continue;
    const [left, top, w, h] = drop.pane;
    const { x, y } = studyGlassDropPoint(drop, drop.age), running = drop.age > drop.pause;
    g.save();
    g.beginPath(); g.rect(left, top, w, h); g.clip();
    if (running) {
      const last = studyGlassDropPoint(drop, drop.age - .33);
      g.globalAlpha = opacity * .35;
      townPixelLine(g, last.x, Math.max(last.y, y - Math.round(drop.trail)), x, y, PAL.studyRoof);
      g.globalAlpha = opacity * .45;
      townPixelLine(g, last.x + 1, Math.max(last.y, y - Math.round(drop.trail)), x + 1, y - 1, PAL.studyMist);
    }
    g.globalAlpha = opacity * .5;
    rect(g, x, y - 1, drop.size + 1, running ? 3 : 2, PAL.studyRoof);
    g.globalAlpha = opacity * (running ? .82 : .69);
    px(g, x, y, PAL.studyMist);
    if (drop.size > 1) px(g, x + 1, y + 1, PAL.L);
    g.restore();
  }
  if (e.glassWet > .03) {
    g.globalAlpha = e.glassWet * .3;
    for (const [x, y, w, h] of studyPanes) {
      for (let col = 7; col < w - 2; col += 11) px(g, x + col, y + h - 1, PAL.studyMist);
    }
  }
  g.restore();
}

function studyClockHandTips(clock) {
  return [[clock / 12, 4], [clock % 1, 6]].map(([phase, r]) => {
    const a = phase * TAU - Math.PI / 2;
    return [studyClock.x + Math.round(Math.cos(a) * r), studyClock.y + Math.round(Math.sin(a) * r)];
  });
}

function drawStudyClockMotion(g, e, clock) {
  const { x, y } = studyClock;
  const angle = Math.sin(e.clock.phase) * e.clock.swing * .29;
  const bx = x + Math.round(Math.sin(angle) * 14), by = 53 + Math.round(Math.cos(angle) * 14);
  townPixelLine(g, x, 53, bx, by, PAL.ck2);
  pixCircle(g, bx, by, 3, PAL.studyWalnut);
  pixCircle(g, bx, by, 2, PAL.br1);
  px(g, bx - 1, by - 1, PAL.y);
  px(g, bx + 1, by + 1, PAL.ck2);
  const [hour, minute] = studyClockHandTips(clock);
  townPixelLine(g, x, y, ...hour, PAL.dk2);
  townPixelLine(g, x, y, ...minute, PAL.studyInk);
  const a = (Math.floor(e.clock.sec) / 60 - .25) * TAU;
  townPixelLine(g, x, y, x + Math.round(Math.cos(a) * 5), y + Math.round(Math.sin(a) * 5), PAL.rg1);
  px(g, x, y, PAL.wd3);
}

function studyFanPose(e) {
  const angle = Math.sin(e.fan.yaw) * .68;
  return { x: studyFan.x + Math.round(Math.sin(angle) * 4), y: studyFan.y,
    rx: Math.round(11 * Math.cos(angle)), motor: angle < 0 ? -1 : 1 };
}

function drawStudyFanHead(g, e) {
  const { x, y, rx, motor } = studyFanPose(e), ry = 12;
  const mx = x + motor * (rx - 2);
  rect(g, mx - 2, y - 3, 5, 8, PAL.studyRoof);
  rect(g, mx - 2, y - 3, 4, 1, PAL.studyFar);
  rect(g, studyFan.x - 3, y + 9, 6, 3, PAL.se2);
  for (let row = -ry + 1; row < ry; row++) {
    const half = Math.round(rx * Math.sqrt(1 - (row / ry) ** 2));
    rect(g, x - half, y + row, half * 2 + 1, 1, row < 1 ? PAL.se2 : PAL.fb2);
  }
  const coordinate = (theta, r) => [x + Math.round(Math.cos(theta) * r * rx / 11), y + Math.round(Math.sin(theta) * r)];
  for (let b = 0; b < 3; b++) {
    const a = e.fan.phase + b * TAU / 3;
    if (e.fan.spin > 13) townPixelLine(g, ...coordinate(a - .24, 3), ...coordinate(a + .2, 9), PAL.studyYew);
    for (let row = 0; row < 4; row++) townPixelLine(g, ...coordinate(a + row * .11, 2), ...coordinate(a + .27 + row * .14, 9 - row * .46),
      row < 2 ? PAL.fn2 : PAL.fn1);
  }
  for (let i = 0; i < 12; i++) {
    const a = i * TAU / 12;
    const angle = Math.round(Math.sin(a) * 10), across = Math.round(Math.cos(a) * (rx - 1));
    if (i % 2) townPixelLine(g, x + Math.round(across * .43), y + Math.round(angle * .43), x + across, y + angle, PAL.studyFarShade);
  }
  for (let i = 0; i < 60; i++) {
    const a = i * TAU / 60;
    const dx = Math.cos(a), dy = Math.sin(a);
    px(g, x + Math.round(dx * (rx + 1)), y + Math.round(dy * ry), dy < 0 ? PAL.studyFarShade : PAL.se2);
    px(g, x + Math.round(dx * rx), y + Math.round(dy * (ry - 1)), i > 29 ? PAL.fn1 : PAL.fn2);
  }
  pixCircle(g, x, y, 3, PAL.studyRoof);
  pixCircle(g, x, y, 2, PAL.studyFar);
  px(g, x - 1, y - 1, PAL.fn1); px(g, x, y, PAL.se2);
}

function drawStudyPageTurn(g, item) {
  if (!item.on || item.vis < .5 || item.pageT <= 0) return;
  const { x, y } = studyBook;
  const phase = clamp(1 - item.pageT / .7, 0, 1), edge = Math.round(lerp(x + 14, x - 14, smooth01(phase)));
  const rise = Math.round(Math.sin(phase * Math.PI) * 8);
  const d = Math.max(1, Math.abs(edge - x));
  for (let step = 1; step <= d; step++) {
    const col = Math.round(lerp(x, edge, step / d));
    const up = Math.round(rise * (step / d) ** .78);
    rect(g, col, y - 7 - up, 1, 7, step === d ? PAL.studyWallShade : PAL.studyPaper);
    if (step > 2 && step % 4 !== 0) px(g, col, y - 4 - up, PAL.studyInk);
  }
}

function drawStudyWriting(g, e, pen, t) {
  const active = pen.on && pen.vis > .48;
  const { x, y } = studyNotebook;
  let tx = x - 8, ty = y - 7;
  for (let i = 0; i < Math.round(e.writing * 32); i++) {
    const row = Math.floor(i / 8), col = i % 8;
    tx = x - 8 + col * 2; ty = y - 7 + row * 3;
    if (col !== 3 && col !== 6) rect(g, tx, ty, col % 3 === 0 ? 2 : 1, 1, PAL.studyInk);
  }
  if (active) {
    const bounce = Math.floor(t * 11) % 2;
    townPixelLine(g, tx, ty - bounce, tx + 8, ty - 10 - bounce, PAL.ck2);
    townPixelLine(g, tx + 1, ty - 1 - bounce, tx + 8, ty - 9 - bounce, PAL.br1);
    px(g, tx, ty, PAL.dk2); px(g, tx + 8, ty - 10 - bounce, PAL.studyRose);
  } else {
    townPixelLine(g, x - 9, y + 1, x + 6, y + 1, PAL.br1);
    px(g, x - 10, y + 1, PAL.dk2); px(g, x + 6, y + 1, PAL.studyRose);
  }
}

function drawStudyLampLight(g, brightness, dn) {
  if (brightness < .02) return;
  const { x, shade } = studyLamp, level = brightness * (1 - dn.day * .46);
  g.save();
  g.globalCompositeOperation = 'screen';
  const bounce = g.createRadialGradient(x, 113, 1, x, 113, 35);
  bounce.addColorStop(0, 'rgba(255,179,92,.29)');
  bounce.addColorStop(1, 'rgba(255,179,92,0)');
  g.fillStyle = bounce;
  g.globalAlpha = level;
  g.fillRect(x - 35, shade + 8, 70, 28);
  g.translate(x - 12, 119);
  g.scale(1, .22);
  const light = g.createRadialGradient(0, 0, 2, 0, 0, 53);
  light.addColorStop(0, 'rgba(255,202,110,.58)');
  light.addColorStop(.42, 'rgba(255,191,103,.36)');
  light.addColorStop(1, 'rgba(255,179,93,0)');
  g.fillStyle = light;
  g.fillRect(-53, -35, 92, 50);
  g.restore();
}

function drawStudyLampRim(g, brightness) {
  if (brightness < .02) return;
  const { x, shade } = studyLamp;
  g.save();
  g.globalAlpha = brightness * .83;
  rect(g, x - 12, shade + 9, 25, 1, PAL.studyPaper);
  rect(g, x - 9, shade + 10, 19, 1, PAL.br1);
  rect(g, x - 4, shade + 10, 9, 1, PAL.f);
  g.restore();
}
