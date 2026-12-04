'use strict';

const pondCicadaSprites = [
  { d: PAL.pondBarkDark, b: PAL.studyWalnut, v: PAL.studyOak, w: PAL.ck1, h: PAL.gardenStoneLight },
  { d: PAL.dk2, b: PAL.studyInk, v: PAL.studyTrim, w: PAL.gardenStone, h: PAL.gardenStoneLight },
].map(colors => [
  sprite(['..oo..', '.odbo.', '.vbwv.', 'owhvd.', '.vwwd.', '..vw..'], colors),
  sprite(['..oo..', '.odbo.', '.vbwv.', 'ovwhd.', '.vwwd.', '..vw..'], colors),
  sprite(['......', '..oo..', '.odbo.', '.vvwd.', '.wvwd.', '..vw..'], colors),
]);

function pondCicadaSprite(n, t) {
  return pondCicadaSprites[n.y >= 130 ? 1 : 0][n.state === 'sleep' ? 2 : Math.floor(t * 4 + n.phase) % 7 < 2 ? 1 : 0];
}

function drawPondLaundry(g, t, wind) {
  const x = pondFarmhouse.x + 19, y = pondFarmhouse.base - 11;
  rect(g, x + 19, y - 1, 2, 12, PAL.studyWalnut);
  px(g, x + 19, y - 1, PAL.studyOak);
  townPixelLine(g, x, y, x + 10, y + 2, PAL.pondBark);
  townPixelLine(g, x + 10, y + 2, x + 19, y, PAL.pondBark);
  const cloth = [[4, 1, 4, 7, PAL.studyRose, PAL.rg7], [10, 2, 3, 5, PAL.studyMist, PAL.studyPaper],
    [15, 1, 3, 4, PAL.gardenPines, PAL.gardenMossLight]];
  for (const [i, [ox, oy, width, height, shade, light]] of cloth.entries()) {
    const left = x + ox, top = y + oy;
    const sway = wind * Math.sin(t * 1.65 - i * 1.02);
    for (let row = 1; row <= height; row++) {
      const shift = Math.round(sway * (row / height) ** 1.45 * 1.7);
      rect(g, left + shift, top + row, width + (i === 0 && row > 3 ? 1 : 0), 1, row === height ? shade : light);
      px(g, left + shift + width - 1, top + row, shade);
    }
    px(g, left, top, PAL.studyOak);
    if (i === 0) px(g, left + 3, top, PAL.studyOak);
  }
}

function drawPondStoneInlet(g, t, flow) {
  const phase = Math.floor(t * (7 + flow * 7));
  for (let y = pondInletTop; y <= pondInletBottom; y++) {
    const [left, right] = pondInletSpan(y);
    const mouth = y >= 90, seam = (y - pondInletTop) % 4;
    rect(g, left, y, right - left + 1, 1, PAL.pondBark);
    rect(g, left + 1, y, right - left - 1, 1, flow > .15 ? PAL.pondWater : PAL.pondMud);
    px(g, left, y, seam === 0 ? PAL.gardenStoneDark : seam === 1 ? PAL.gardenStoneLight : PAL.gardenStone);
    px(g, right, y, seam === 2 ? PAL.gardenStoneDark : PAL.gardenStone);
    if (mouth) {
      px(g, left + 1, y, seam === 0 ? PAL.gardenMossDark : PAL.gardenStoneDark);
      px(g, right - 1, y, seam === 3 ? PAL.pondBarkDark : PAL.gardenStoneLight);
    }
    if (flow <= .12) continue;
    const streak = (y + phase) % 9;
    if (streak < flow * 6) rect(g, left + 2 + (seam % 2), y, mouth ? 2 : 1, 1, streak < 2 ? PAL.pondGlint : PAL.pondShallows);
    if (mouth && streak === 4 && flow > .48) px(g, left + 4, y, PAL.studyMist);
  }
  for (const [y, side, width] of [[89, 0, 3], [91, 1, 2], [93, 0, 2], [95, 1, 2]]) {
    const edge = pondInletSpan(y)[side];
    const left = side ? edge : edge - width + 1;
    rect(g, left, y, width, 1, PAL.gardenStone);
    rect(g, left, y + 1, width, 1, PAL.gardenStoneDark);
    px(g, side ? left : left + 1, y, PAL.gardenStoneLight);
  }
}

const pondBoatShoal = [[232, 131], [242, 134], [235, 140], [250, 130]];
const pondFloatShoal = [[125, 137], [143, 141], [139, 148]];

function pondShoalPose([x, y], index, t, scare = Infinity) {
  const wave = t * .91 + index * .71;
  const bolt = (1 - Math.exp(-scare * 12)) * Math.exp(-scare * 1.45);
  const scatterX = index === 0 ? -1 : 1;
  return { x: Math.round(x + Math.sin(wave) * (5 + index % 3) + scatterX * bolt * 11),
    y: Math.round(y + Math.sin(wave * .65 + index) * 2 + (index === 2 ? 1 : -1) * bolt * 4),
    dir: bolt > .38 ? scatterX : Math.cos(wave) >= 0 ? 1 : -1 };
}

function drawPondShoals(g, e, t, day) {
  g.save(); g.clip(pondWaterClip);
  for (const [group, school] of [pondBoatShoal, pondFloatShoal].entries()) {
    for (const [i, fish] of school.entries()) {
      const { x, y, dir } = pondShoalPose(fish, i, t, group ? e.fishScatterAge : Infinity);
      const flash = day > .45 && Math.sin(t * 3.2 - i * 1.73 + group * .9) > .88;
      const near = !group || e.fishScatterAge < .8;
      rect(g, x - 1, y, 3, 1, near ? PAL.pondDeep : PAL.pondWater);
      px(g, x - 2 * dir, y + (Math.sin(t * 14 + i) > 0 ? -1 : 1), PAL.pondDeep);
      if (flash && near) rect(g, x - 1, y - 1, 2, 1, i % 2 ? PAL.pondGlint : PAL.gardenShallows);
    }
  }
  g.restore();
}

const pondEgretTimes = { arrive: 1.85, wade: 2.35, study: 2.2, leave: 2.15 };

function pondEgretPose(egret) {
  const { phase, age } = egret;
  const p = clamp(age / pondEgretTimes[phase], 0, 1);
  if (phase === 'arrive') return { x: lerp(336, 241, p), y: lerp(63, 99, p) - Math.sin(p * Math.PI) * 6, dir: -1 };
  if (phase === 'leave') return { x: lerp(egret.depart.x, 339, p), y: lerp(egret.depart.y, 59, p) - Math.sin(p * Math.PI) * 11, dir: 1 };
  if (phase === 'wade') return { x: lerp(241, 226, p), y: lerp(99, 101, p), dir: -1 };
  return { x: 226, y: 101, dir: -1 };
}

function updatePondEgret(e, dt, day) {
  if (!e.egret) {
    if (day && (e.egretWait -= dt) <= 0) e.egret = { phase: 'arrive', age: 0 };
    return;
  }
  const egret = e.egret;
  egret.age += dt;
  if ((!day || egret.phase === 'study' && egret.age >= pondEgretTimes.study) && egret.phase !== 'leave') {
    egret.depart = pondEgretPose(egret);
    egret.phase = 'leave'; egret.age = 0;
    return;
  }
  if (egret.age < pondEgretTimes[egret.phase]) return;
  if (egret.phase === 'leave') {
    e.egret = null;
    e.egretWait = rand(35, 62);
  } else {
    egret.phase = egret.phase === 'arrive' ? 'wade' : 'study';
    egret.age = 0;
  }
}

function drawPondEgret(g, egret, t) {
  if (!egret) return;
  const { phase, age } = egret, pose = pondEgretPose(egret);
  const x = Math.round(pose.x), y = Math.round(pose.y), d = pose.dir;
  const flying = phase === 'arrive' || phase === 'leave';
  if (flying) {
    farmOval(g, x, y - 7, 5, 2, PAL.studyMist);
    townPixelLine(g, x + d * 2, y - 8, x + d * 7, y - 7, PAL.studyPaper);
    px(g, x + d * 8, y - 7, PAL.ck1);
    const flap = Math.round(Math.sin(t * 20) * 6);
    townPixelLine(g, x, y - 7, x - d * 4, y - 7 + flap, PAL.L);
    townPixelLine(g, x - d, y - 8, x - d * 5, y - 8 + flap, PAL.studyPaper);
    townPixelLine(g, x - d * 4, y - 6, x - d * 8, y - 5, PAL.townShade);
    return;
  }
  const walking = phase === 'wade';
  const step = walking ? Math.sin(age * 12) : 0;
  const peek = phase === 'study' ? smooth01(age / .6) * (1 - smooth01((age - 1.37) / .53)) : 0;
  const head = { x: x + d * Math.round(3 + peek * 5), y: y - 17 + Math.round(peek * 10) };
  rect(g, x - 4, y + 1, 9, 1, PAL.pondShallows);
  for (const side of [-1, 1]) {
    const footX = x + side + Math.round(step * side * 3), lift = Math.max(0, Math.round(step * side * 2));
    townPixelLine(g, x + side, y - 8, footX, y - lift, PAL.studyInk);
    rect(g, footX - 1, y - lift, 3, 1, lift ? PAL.studyInk : PAL.townShade);
  }
  farmOval(g, x + 1, y - 8, 5, 3, PAL.studyMist);
  rect(g, x - 3, y - 10, 7, 2, PAL.studyPaper);
  townPixelLine(g, x - 2, y - 9, x - 3, y - 13 + Math.round(peek * 3), PAL.studyMist);
  townPixelLine(g, x - 3, y - 13 + Math.round(peek * 3), head.x, head.y, PAL.studyPaper);
  rect(g, head.x - 1, head.y - 1, 3, 2, PAL.studyPaper);
  px(g, head.x, head.y, PAL.o);
  townPixelLine(g, head.x - 1, head.y, head.x - 3, head.y + Math.round(peek * 2), PAL.ck1);
}
