'use strict';

const studyDrink = { x: 243, cup: 223, y: 119 };
const studyPourStart = .68, studyPourEnd = 1.69, studyPourDone = 2.38;
const studyLoan = { x: 40, y: 82 };
const studyStampAt = 1.02, studyLoanDone = 1.94;
const studyBlind = { left: 191, right: 305, top: 23, cord: 313 };
const studyCorridor = { x: 248, y: 80, left: 215, right: 279, top: 75, bottom: 83 };

function createStudyDetails() {
  return { pourAge: null, cupHeat: 0, loanAge: null, blind: { lowered: false, amount: 0, tug: 0 },
    bagBreeze: 0, walk: null, walkWait: rand(7, 13), walkOn: true };
}

function playStudyAccent(kind) {
  const recording = kind === 'studyPour' ? gardenPropRecordings.gardenTea : studyPropRecordings[kind];
  playScenePropSound(recording, kind, AE.bus);
}

function startStudyPour(e) {
  if (e.pourAge === null) e.pourAge = 0;
}

function startStudyLoan(e) {
  if (e.loanAge !== null) return;
  e.loanAge = 0;
  playStudyAccent('studyLoanSlide');
}

function toggleStudyBlind(e) {
  e.blind.lowered = !e.blind.lowered;
  e.blind.tug = .35;
}

function updateStudyDetails(dt, fx, corridor) {
  const e = fx.environment;
  if (e.pourAge !== null) {
    const last = e.pourAge;
    e.pourAge += dt;
    if (last < studyPourStart && e.pourAge >= studyPourStart) playStudyAccent('studyPour');
    if (e.pourAge >= studyPourStart && e.pourAge < studyPourEnd) e.cupHeat = Math.min(1, e.cupHeat + dt * 1.35);
    if (e.pourAge >= studyPourDone) e.pourAge = null;
  }
  e.cupHeat = Math.max(0, e.cupHeat - dt / 16);
  if (e.loanAge !== null) {
    const last = e.loanAge;
    e.loanAge += dt;
    if (last < studyStampAt && e.loanAge >= studyStampAt) playStudyAccent('studyLoanStamp');
    if (last < 1.37 && e.loanAge >= 1.37) playStudyAccent('studyLoanSlide');
    if (e.loanAge >= studyLoanDone) e.loanAge = null;
  }
  const blind = e.blind;
  blind.amount = clamp(blind.amount + (blind.lowered ? 1 : -1) * dt / 1.12, 0, 1);
  blind.tug = Math.max(0, blind.tug - dt);
  const breeze = e.fan.spin / 25 * smooth01((.28 - Math.sin(e.fan.yaw)) / 1.28);
  e.bagBreeze = lerp(e.bagBreeze, breeze, 1 - Math.exp(-dt * 4));
  updateStudyWalker(dt, fx, corridor);
}

function drawStudyMug(g, heat, t) {
  const { cup: x, y } = studyDrink;
  rect(g, x + 4, y - 7, 5, 5, PAL.studyFarShade);
  rect(g, x + 5, y - 6, 3, 3, PAL.studyOak);
  rect(g, x - 5, y - 9, 11, 7, PAL.fb2);
  rect(g, x - 4, y - 8, 7, 6, PAL.studyFar);
  rect(g, x - 3, y - 7, 2, 4, PAL.studyMist);
  rect(g, x - 5, y - 9, 11, 1, PAL.studyPaper);
  rect(g, x - 3, y - 8, 7, 1, heat > .15 ? PAL.studyWalnut : PAL.se2);
  rect(g, x - 4, y - 2, 9, 1, PAL.se2);
  if (heat < .03) return;
  for (const [i, phase] of [0, .39, .72].entries()) {
    const p = (t * .54 + phase) % 1;
    if (p < .12 || p > .32 + heat * .62) continue;
    const drift = Math.round(Math.sin(t * 2.1 + i) * p * 2);
    px(g, x + i * 2 - 2 + drift, y - 11 - Math.round(p * 9), i === 1 ? PAL.studyPaper : PAL.studyFar);
    if (p < .38) px(g, x + i * 2 - 2 + drift, y - 10 - Math.round(p * 9), PAL.studyMist);
  }
}

const studyThermosArtwork = (() => {
  const { c, g } = makeCanvas(15, 22);
  const x = 7, y = 21;
  for (let row = 0; row < 16; row++) {
    const cy = y - 16 + row;
    const half = row === 0 || row === 15 ? 3 : row < 3 ? 4 : 5;
    rect(g, x - half, cy, half * 2 + 1, 1, row > 13 ? PAL.wd3 : PAL.ct2);
    if (row < 14) rect(g, x - half + 1, cy, half * 2 - 2, 1, row < 2 ? PAL.studyEdge : PAL.ct1);
    if (row > 2 && row < 13) px(g, x - 3, cy, row < 6 ? PAL.studyRose : PAL.T);
    if (row === 8 || row === 9) rect(g, x - 2, cy, 4, 1, row === 8 ? PAL.studyPaper : PAL.studyOak);
  }
  const top = y - 17;
  rect(g, x - 3, top, 7, 2, PAL.wd2);
  rect(g, x - 4, top - 3, 9, 3, PAL.studyInk);
  rect(g, x - 3, top - 3, 7, 1, PAL.studyFar);
  rect(g, x - 3, top - 2, 3, 1, PAL.studyPaper);
  rect(g, x - 6, top, 3, 1, PAL.studyFarShade);
  px(g, x - 6, top + 1, PAL.studyInk);
  return { image: c, pivotX: x, pivotY: 11, nozzleX: -5.5, nozzleY: -6.5 };
})();

function studyThermosPose(age) {
  const amount = age === null ? 0 : smooth01((age - .19) / .48) * (1 - smooth01((age - 1.73) / .57));
  return { x: studyDrink.x - amount * 9, y: studyDrink.y - 10 - amount * 9, angle: -Math.PI * .4 * amount };
}

function drawStudyThermos(g, pose) {
  const { image, pivotX, pivotY } = studyThermosArtwork;
  g.save();
  g.translate(pose.x, pose.y);
  g.rotate(pose.angle);
  g.drawImage(image, -pivotX, -pivotY);
  g.restore();
}

function drawStudyPourStream(g, age, pose) {
  if (age === null || age < studyPourStart || age >= studyPourEnd + .16) return;
  const { cup, y } = studyDrink;
  const nozzlePose = age < studyPourEnd ? pose : studyThermosPose(studyPourEnd);
  const { nozzleX, nozzleY } = studyThermosArtwork;
  const cos = Math.cos(nozzlePose.angle), sin = Math.sin(nozzlePose.angle);
  const spoutX = nozzlePose.x + nozzleX * cos - nozzleY * sin;
  const spoutY = nozzlePose.y + nozzleX * sin + nozzleY * cos;
  const head = clamp((age - studyPourStart) / .16, 0, 1);
  const tail = clamp((age - studyPourEnd) / .16, 0, 1);
  for (let i = Math.ceil(tail * 15); i <= Math.floor(head * 15); i++) {
    const p = i / 15;
    const sx = lerp(spoutX, cup, p), sy = lerp(spoutY, y - 8, p * (.32 + .68 * p));
    px(g, Math.round(sx), Math.round(sy), (i + Math.floor(age * 19)) % 4 ? PAL.studyPaper : PAL.ck1);
  }
  if (head === 1 && Math.floor(age * 21) % 3 === 0) px(g, cup + 1, y - 10, PAL.studyMist);
}

function drawStudyDrink(g, e, t) {
  const pose = studyThermosPose(e.pourAge);
  drawStudyMug(g, e.cupHeat, t);
  drawStudyPourStream(g, e.pourAge, pose);
  drawStudyThermos(g, pose);
}

function drawStudyLoanBox(g, e) {
  const { x, y } = studyLoan, age = e.loanAge;
  const slide = age === null ? 0 : smooth01(age / .43) * (1 - smooth01((age - 1.36) / .46));
  rect(g, x - 8, y - 6, 16, 7, PAL.wd3);
  rect(g, x - 7, y - 6, 14, 6, PAL.studyWalnut);
  rect(g, x - 6, y - 7, 13, 2, PAL.studyEdge);
  rect(g, x - 6, y - 7, 11, 1, PAL.studySeam);
  rect(g, x - 5, y - 3, 8, 2, PAL.studyOak);
  rect(g, x - 4, y - 3, 4, 1, PAL.studyInk);
  px(g, x + 5, y - 2, PAL.br1);

  const cardX = x - 4 - Math.round(slide * 10), cardY = y - 9 + Math.round(slide * 7);
  rect(g, cardX - 1, cardY + 1, 10, 4, PAL.studySeam);
  rect(g, cardX, cardY, 9, 4, PAL.studyPaper);
  rect(g, cardX + 1, cardY + 1, 6, 1, PAL.studyFarShade);
  rect(g, cardX + 1, cardY + 2, 4, 1, PAL.studyEdge);
  if (age !== null && age >= studyStampAt) rect(g, cardX + 5, cardY + 2, 3, 2, PAL.studyRose);

  const stampTravel = age === null ? 0 : smooth01((age - .44) / .33) * (1 - smooth01((age - 1.18) / .33));
  const press = age === null ? 0 : smooth01((age - .84) / .18) * (1 - smooth01((age - 1.04) / .14));
  const stampX = Math.round(lerp(x + 9, cardX + 6, stampTravel));
  const stampY = Math.round(lerp(y - 1, cardY - 4 + 6 * press, stampTravel));
  rect(g, stampX - 2, stampY - 2, 5, 2, PAL.rg8);
  rect(g, stampX - 1, stampY - 5, 3, 4, PAL.wd2);
  rect(g, stampX - 1, stampY - 6, 3, 2, PAL.studyEdge);
}

function drawStudyBag(g) {
  townPixelLine(g, 238, 106, 241, 110, PAL.studySeam);
  townPixelLine(g, 241, 110, 241, 130, PAL.wd3);
  townPixelLine(g, 242, 110, 242, 130, PAL.studyEdge);
  rect(g, 239, 128, 7, 2, PAL.se2);
  rect(g, 237, 130, 12, 13, PAL.se2);
  rect(g, 238, 131, 10, 11, PAL.fb2);
  rect(g, 239, 131, 8, 2, PAL.studyFarShade);
  rect(g, 239, 134, 7, 1, PAL.se2);
  rect(g, 238, 137, 9, 4, PAL.fb1);
  rect(g, 239, 137, 7, 1, PAL.studyFarShade);
  px(g, 241, 134, PAL.br1);
  rect(g, 242, 138, 2, 1, PAL.studyPaper);
  rect(g, 239, 142, 9, 1, PAL.studyWalnut);
  px(g, 248, 140, PAL.studyEdge);
}

function drawStudyBagLoose(g, e, t) {
  const swing = Math.round(e.bagBreeze * (1.6 + Math.sin(t * 4.2) * 1.9));
  const flutter = Math.round(e.bagBreeze * Math.sin(t * 7 + .6) * 2.6);
  townPixelLine(g, 248, 136, 249 - swing, 141, PAL.studySeam);
  townPixelLine(g, 249 - swing, 141, 248 - swing + flutter, 148 - Math.abs(flutter), PAL.studyWalnut);
  px(g, 248 - swing + flutter, 148 - Math.abs(flutter), PAL.studyEdge);
  townPixelLine(g, 241, 134, 241 + flutter, 137 - Math.abs(flutter), PAL.ck2);
  px(g, 241 + flutter, 137 - Math.abs(flutter), PAL.br1);
}

function studyBlindBottom(blind) { return studyBlind.top + 7 + Math.round(smooth01(blind.amount) * 18); }

function drawStudyBlind(g, blind) {
  const { left, right, top } = studyBlind;
  const bottom = studyBlindBottom(blind);
  rect(g, left - 1, top - 2, right - left + 3, 3, PAL.studyWalnut);
  rect(g, left, top - 2, right - left + 1, 1, PAL.studyEdge);
  for (let y = top + 1; y < bottom; y += 3) {
    const clipped = Math.min(3, bottom - y);
    rect(g, left, y, right - left + 1, clipped, PAL.studyWalnut);
    rect(g, left + 1, y, right - left - 1, 1, PAL.studyOak);
    if (clipped > 1) rect(g, left + 1, y + 1, right - left - 1, 1, PAL.studyEdge);
    if (clipped > 2 && y < bottom - 3) rect(g, left + 2, y + 2, right - left - 3, 1, PAL.studyFarShade);
  }
  for (const x of [left + 17, right - 17]) {
    rect(g, x, top + 1, 1, bottom - top, PAL.studySeam);
    px(g, x, bottom, PAL.studyWalnut);
  }
  rect(g, left - 1, bottom, right - left + 3, 2, PAL.studyWalnut);
  rect(g, left, bottom, right - left + 1, 1, PAL.studyEdge);
  drawStudyBlindCord(g, blind);
}

function drawStudyBlindCord(g, blind, outline = false) {
  const { right, top, cord } = studyBlind;
  const end = 54 + Math.round(Math.sin(blind.tug / .35 * Math.PI) * 4);
  townPixelLine(g, right, top - 1, cord, top + 4, outline ? PAL.w : PAL.studySeam);
  rect(g, cord, top + 1, 1, end - top - 1, outline ? PAL.w : PAL.ck2);
  rect(g, cord - 1, end, 3, 4, outline ? PAL.w : PAL.studyWalnut);
  if (!outline) rect(g, cord, end, 1, 3, PAL.dk3);
}

const studyWalkerLayer = makeCanvas(112, 30);
const studyWalkerMask = makeCanvas(112, 30);
let studyWalkerMaskReady = false;

function studyWalkerX(walker) {
  const p = clamp(walker.age / walker.duration, 0, 1);
  return walker.dir > 0 ? lerp(184, 312, p) : lerp(312, 184, p);
}

function updateStudyWalker(dt, fx, item) {
  const e = fx.environment;
  if (item.on && !e.walkOn) e.walkWait = Math.min(e.walkWait, rand(2.2, 4.6));
  e.walkOn = item.on;
  if (!e.walk) {
    if (item.on && (e.walkWait -= dt) <= 0) {
      e.walk = { age: 0, duration: rand(9.8, 14.3), dir: Math.random() < .5 ? -1 : 1, pace: rand(.47, .58),
        nextFoot: .38, coat: pick(['studyRoof', 'studyBrickShade', 'studyYew']), umbrella: fx.rainI > .35 ? 1 : 0 };
      e.walkWait = rand(36, 64);
    }
    return;
  }
  const walker = e.walk;
  walker.age += dt;
  if (walker.age >= walker.duration) { e.walk = null; return; }
  const wet = fx.rainI > .35;
  walker.umbrella = lerp(walker.umbrella, wet ? 1 : 0, 1 - Math.exp(-dt * 4.5));
  if (walker.age < walker.nextFoot) return;
  walker.nextFoot += walker.pace;
  if (item.on && item.src) {
    const distance = Math.abs(studyWalkerX(walker) - studyCorridor.x);
    const strength = .24 + .48 * clamp(1 - distance / 63, 0, 1);
    const track = studyPropRecordings[wet ? 'corridorWet' : 'corridorDry'];
    const recording = track ? { ...track, gain: track.gain * strength } : null;
    playScenePropSound(recording, 'studyCorridorStep', item.src.gain, { wet, strength });
  }
}

function studyCorridorHit(x, y) {
  return x >= studyCorridor.left && x <= studyCorridor.right && y >= studyCorridor.top && y <= studyCorridor.bottom &&
    (x < 245 || x >= 249);
}

function drawStudyCorridorOutline(g) {
  const { left, right, top, bottom } = studyCorridor;
  rect(g, left, top, 245 - left, bottom - top + 1, PAL.w);
  rect(g, 249, top, right - 248, bottom - top + 1, PAL.w);
}

function drawStudyWalker(g, walker, dn) {
  if (!walker) return;
  const ink = key => {
    const i = PAL_KEYS.indexOf(key) * 3;
    return 'rgb(' + dn.table.slice(i, i + 3).join(',') + ')';
  };
  if (!studyWalkerMaskReady) {
    const mask = studyWalkerMask.g;
    mask.save(); mask.translate(-192, -54); drawStudyCampusForeground(mask, true); mask.restore();
    studyWalkerMaskReady = true;
  }
  const layer = studyWalkerLayer.g;
  layer.clearRect(0, 0, 112, 30);
  const x = Math.round(studyWalkerX(walker)) - 192, y = studyCorridor.y - 54;
  const phase = Math.floor(walker.age / walker.pace) % 2 ? -1 : 1;
  const dir = walker.dir;
  rect(layer, x - 3, y, 7, 1, ink('studyFarShade'));
  rect(layer, x - 1, y - 10, 3, 3, ink('studyBrickShade'));
  px(layer, x + dir, y - 8, ink('studyMist'));
  rect(layer, x - 2, y - 7, 5, 5, ink(walker.coat));
  rect(layer, x - 2, y - 6, 1, 3, ink('studyFarShade'));
  townPixelLine(layer, x - 1, y - 3, x - 1 - phase, y - 1, ink('studyRoof'));
  townPixelLine(layer, x + 1, y - 3, x + 1 + phase, y - 1, ink('studyRoof'));
  if (walker.umbrella > .13) {
    const half = Math.round(5 * walker.umbrella), handle = x + dir * 2;
    const edging = ink('rg8');
    townPixelLine(layer, handle, y - 5, handle, y - 11, ink('studyRoof'));
    rect(layer, handle - half, y - 11, half * 2 + 1, 1, edging);
    const crown = Math.max(1, half - 2);
    rect(layer, handle - crown, y - 12, crown * 2 + 1, 1, ink('studyRose'));
    if (half >= 4) rect(layer, handle - 1, y - 13, 3, 1, ink('studyBrickShade'));
  }
  layer.save();
  layer.globalCompositeOperation = 'destination-out';
  layer.drawImage(studyWalkerMask.c, 0, 0);
  layer.restore();
  g.save(); g.clip(studyWindowClip); g.drawImage(studyWalkerLayer.c, 192, 54); g.restore();
}
