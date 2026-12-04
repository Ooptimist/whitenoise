'use strict';

const pondFishingStand = { id: 'pondFishingStand', x: 146, y: 165 };
const pondFishingSpot = { x: 153, y: 170 };
const pondFishingFloat = { x: 133, y: 142 };
const pondCatchLanding = { x: 122, y: 172 };
const pondCatchPickup = { x: 128, y: 173 };
const pondCatchBasket = { x: pondBasket.x + 11, y: 173 };
const pondFishingTime = { pull: .92, leap: .91, celebrate: 1.38, pickup: .56, deposit: .79 };
const pondCatchStyles = [
  { back: PAL.pondWater, side: PAL.fn1, belly: PAL.coastFoam, tail: PAL.fn2, fins: PAL.pondDeep, body: 7 },
  { back: PAL.ct2, side: PAL.br1, belly: PAL.studyPaper, tail: PAL.e, fins: PAL.ct1, body: 8, spot: PAL.ct2 },
  { back: PAL.gardenMossDark, side: PAL.pondWillowLight, belly: PAL.gardenMapleLight, tail: PAL.pondPad,
    fins: PAL.pondForest, body: 6, spot: PAL.pondPadShade },
];

function pondFishingPhase(job, phase, destination = null) {
  job.phase = phase;
  job.age = 0;
  job.destination = destination;
  job.anchor = destination ?? { x: job.pet.x, y: job.pet.y };
  job.pet.target = destination;
  job.pet.routeTarget = null;
  job.pet.react = 0;
}

function startPondFishing(fx) {
  const pet = activePet(), e = fx.environment;
  if (!pet || e.fishing) return;
  if (!petNavigation.route(pet.seat?.approach ?? pet, pondFishingSpot).length) return;
  interruptPetInteractions(pet);
  standPet(pet);
  e.fishing = { pet };
  pondFishingPhase(e.fishing, 'approach', pondFishingSpot);
}

function updatePondFishing(e, dt) {
  const job = e.fishing;
  if (!job) return;
  const { pet, phase, destination, anchor } = job;
  const offset = Math.hypot(pet.x - anchor.x, pet.y - anchor.y);
  if (!pet.on || pet.seat || (pet === dragPet && moved) || (pet.target && pet.target !== destination) || (!destination && offset > .75)) {
    if (destination && pet.target === destination) pet.target = null;
    e.fishing = null;
    return;
  }
  job.age += dt;
  if (phase === 'celebrate' && job.age >= pondFloatDropTime && job.age - dt < pondFloatDropTime) e.fishScatterAge = 0;
  if (destination) {
    if (pet.target) return;
    if (pet.stuck || offset > .75) {
      e.fishing = null;
      return;
    }
    pet.facing = -1;
    pondFishingPhase(job, phase === 'approach' ? 'pull' : phase === 'reachFish' ? 'pickup' : 'deposit');
    return;
  }
  if (job.age < pondFishingTime[phase]) return;
  if (phase === 'pull') {
    const count = pondCatchStyles.length;
    const kind = e.lastCatch === -1 ? randi(0, count - 1) : (e.lastCatch + randi(1, count - 1)) % count;
    e.lastCatch = job.kind = kind;
    pondFishingPhase(job, 'leap');
  } else if (phase === 'leap') pondFishingPhase(job, 'celebrate');
  else if (phase === 'celebrate') pondFishingPhase(job, 'reachFish', pondCatchPickup);
  else if (phase === 'pickup') pondFishingPhase(job, 'carry', pondCatchBasket);
  else if (phase === 'deposit') {
    e.fishInBasket = [...e.fishInBasket.slice(-1), job.kind];
    pet.timer = .9;
    e.fishing = null;
  }
}

function pondCatchPetLift(pet, fx) {
  const job = fx.environment.fishing;
  if (job?.phase !== 'celebrate' || job.pet !== pet) return 0;
  const beat = clamp(job.age / pondFishingTime.celebrate * 3, 0, 3);
  const arc = Math.sin(Math.PI * clamp(((beat % 1) - .09) / .75, 0, 1));
  return Math.round(arc * (5 - Math.floor(beat) * .65));
}

function drawPondCatchNotes(g, job) {
  if (job?.phase !== 'celebrate') return false;
  const { pet, age } = job;
  for (const [i, dx] of [7, 13, -10].entries()) {
    const p = (age - i * .26) / .78;
    if (p < 0 || p > 1) continue;
    const x = Math.round(pet.x + dx + p * Math.sign(dx) * 2);
    const y = Math.round(pet.y - 13 - p * 8 - Math.sin(p * Math.PI) * 3);
    const ink = i === 1 ? PAL.coastFoam : PAL.f;
    rect(g, x - 1, y + 3, 4, 3, PAL.pondBarkDark);
    rect(g, x + 1, y - 1, 3, 2, PAL.pondBarkDark);
    rect(g, x + 3, y + 1, 2, 2, PAL.pondBarkDark);
    rect(g, x, y + 4, 2, 1, ink);
    rect(g, x + 2, y, 1, 4, ink);
    px(g, x + 3, y + 1, ink);
  }
  return true;
}

function posePondFishingPet(pet, fx) {
  const job = fx.environment.fishing;
  if (job?.pet !== pet || job.destination || pet.target) return false;
  const crouch = job.phase === 'pickup' || job.phase === 'deposit' || (job.phase === 'pull' && job.age < .37);
  pet.state = crouch ? 'sit' : 'idle';
  return true;
}

const pondFloatDropTime = .36;

function pondFishingFloatY(job, t) {
  const tug = job?.phase === 'pull';
  const fall = job?.phase === 'celebrate' ? 1 - clamp(job.age / pondFloatDropTime, 0, 1) ** 2 : 0;
  return pondFishingFloat.y + Math.round(Math.sin(t * 2.15) + (tug ? Math.sin(job.age * 18) * 1.4 : 0) - fall * 8);
}

function pondFishingShaft(job) {
  const held = job?.phase === 'pull' || job?.phase === 'leap';
  const grip = held ? { x: job.pet.x - 5, y: job.pet.y - 6 } : { x: pondFishingStand.x + 2, y: pondFishingStand.y - 3 };
  const lift = held ? job.phase === 'pull' ? smooth01((job.age - .19) / .60) : 1 - smooth01((job.age - .57) / .34) : 0;
  const angle = lerp(-2.10, -1.35, lift), dx = Math.cos(angle), dy = Math.sin(angle);
  const middle = { x: grip.x + dx * 19 - lift * 2, y: grip.y + dy * 19 };
  const tip = { x: grip.x + dx * 31 - lift * 5, y: grip.y + dy * 31 + lift * 2 };
  return { grip, middle, tip, held };
}

function drawPondFishingStand(g) {
  const { x, y } = pondFishingStand;
  rect(g, x - 3, y - 1, 7, 2, PAL.studyWalnut);
  rect(g, x - 2, y - 5, 5, 4, PAL.wd2);
  rect(g, x - 2, y - 7, 1, 3, PAL.studyOak);
  rect(g, x + 2, y - 7, 1, 3, PAL.ck1);
  px(g, x - 2, y, PAL.studyOak);
}

function pondAirborneFish(job) {
  const p = clamp(job.age / pondFishingTime.leap, 0, 1);
  return { x: lerp(pondFishingFloat.x, pondCatchLanding.x, p),
    y: lerp(pondFishingFloat.y, pondCatchLanding.y - 2, p) - Math.sin(Math.PI * p) * 27 };
}

function drawPondFishingRod(g, job, t, line = true) {
  drawPondFishingStand(g);
  const { grip, middle, tip, held } = pondFishingShaft(job);
  townPixelLine(g, grip.x, grip.y + 1, middle.x, middle.y, PAL.studyWalnut);
  townPixelLine(g, grip.x - 1, grip.y, middle.x, middle.y, PAL.ck1);
  townPixelLine(g, middle.x, middle.y, tip.x, tip.y, PAL.studyOak);
  const buttX = grip.x + 3;
  rect(g, Math.round(grip.x) - 1, Math.round(grip.y), 5, 2, PAL.pondBarkDark);
  px(g, Math.round(buttX), Math.round(grip.y + 1), PAL.ck2);
  px(g, Math.round(grip.x), Math.round(grip.y + 2), PAL.wd3);
  if (!line) return;
  if (job?.phase === 'leap' && job.age > .45) return;
  const end = job?.phase === 'leap' ? pondAirborneFish(job) : { x: pondFishingFloat.x, y: pondFishingFloatY(job, t) - 2 };
  const guideX = lerp(tip.x, end.x, .55) + (held ? 0 : 1);
  const guideY = lerp(tip.y, end.y, .55) + (held ? 0 : 2);
  townPixelLine(g, tip.x, tip.y, guideX, guideY, PAL.pondGlint);
  townPixelLine(g, guideX, guideY, end.x, end.y, PAL.pondGlint);
}

function drawPondFishingWater(g, job, t) {
  const { x, y } = pondFishingFloat;
  if (job?.phase === 'leap') {
    if (job.age > .62) return;
    const span = 2 + Math.round(job.age * 11);
    rect(g, x - span, y, 3, 1, PAL.pondGlint);
    rect(g, x + span - 2, y + 1, 3, 1, PAL.pondGlint);
    if (job.age < .32) {
      const height = Math.round(Math.sin(job.age / .32 * Math.PI) * 7);
      px(g, x - 2, y - height, PAL.studyMist);
      px(g, x + 3, y - Math.round(height * .69), PAL.pondGlint);
    }
    return;
  }
  const bob = pondFishingFloatY(job, t);
  if (job?.phase === 'celebrate' && job.age >= pondFloatDropTime && job.age < pondFloatDropTime + .49) {
    const span = 3 + Math.round((job.age - pondFloatDropTime) * 12);
    rect(g, x - span, y + 1, 3, 1, PAL.pondGlint);
    rect(g, x + span - 2, y + 1, 3, 1, PAL.pondGlint);
  }
  rect(g, x - 4, y + 1, 9, 1, PAL.pondShallows);
  rect(g, x - 1, bob - 2, 3, 2, PAL.ct1);
  px(g, x, bob - 3, PAL.studyPaper);
  rect(g, x - 1, bob, 3, 1, PAL.pondDeep);
}

function drawPondCaughtFish(g, x, y, flip, flick, kind) {
  const style = pondCatchStyles[kind];
  const right = style.body - 4;
  g.save();
  g.translate(Math.round(x), Math.round(y));
  if (flip) g.scale(-1, 1);
  rect(g, -3, -1, style.body, 3, PAL.se2);
  rect(g, -2, -2, style.body - 2, 1, style.back);
  rect(g, -2, 0, style.body - 1, 1, style.side);
  rect(g, -1, 1, style.body - 3, 1, style.belly);
  if (style.spot) px(g, -1, 0, style.spot);
  px(g, right - 1, -1, PAL.o);
  px(g, right, 0, PAL.studyPaper);
  rect(g, -5, flick ? -2 : 0, 2, 2, style.tail);
  px(g, -2, 2, style.fins);
  g.restore();
}

function drawPondFishOnDeck(g, job) {
  if (job?.phase === 'leap') {
    const fish = pondAirborneFish(job);
    drawPondCaughtFish(g, fish.x, fish.y, true, Math.floor(job.age * 17) % 2, job.kind);
  } else if (job?.phase === 'celebrate' || job?.phase === 'reachFish') {
    const landed = job.age + (job.phase === 'reachFish' ? pondFishingTime.celebrate : 0);
    const hop = Math.abs(Math.sin(landed * 12)) * Math.max(.45, 2.4 - landed);
    rect(g, pondCatchLanding.x - 4, pondCatchLanding.y, 8, 1, PAL.studyWalnut);
    drawPondCaughtFish(g, pondCatchLanding.x, pondCatchLanding.y - 2 - hop, true, Math.floor(landed * 15) % 2, job.kind);
  } else if (job?.phase === 'pickup') {
    const p = smooth01((job.age - .12) / .43), { pet } = job;
    drawPondCaughtFish(g, lerp(pondCatchLanding.x, pet.x - 6, p), lerp(pondCatchLanding.y - 2, pet.y - 6, p), true, false, job.kind);
  }
}

function drawPondFishingPet(g, pet, fx) {
  const job = fx.environment.fishing;
  if (job?.pet !== pet || job.phase !== 'carry') return;
  drawPondCaughtFish(g, 7, -6, false, Math.floor(time * 7) % 2, job.kind);
}

function drawPondFishDeposit(g, job) {
  if (job?.phase !== 'deposit') return false;
  const reach = smooth01(job.age / .44), drop = smooth01((job.age - .41) / .27), { pet } = job;
  if (drop >= 1) return false;
  g.save();
  g.beginPath();
  g.rect(0, 0, W, pondBasket.y - 9);
  g.rect(pondBasket.x + 6, pondBasket.y - 9, W - pondBasket.x - 6, H - pondBasket.y + 9);
  g.clip();
  drawPondCaughtFish(g, lerp(pet.x - 6, pondBasket.x, reach), lerp(lerp(pet.y - 6, pondBasket.y - 15, reach), pondBasket.y - 8, drop), true, false, job.kind);
  g.restore();
  return true;
}

const pondFishingAction = {
  name: '栈道鱼竿',
  hit(x, y, fx) {
    if (x >= 141 && x <= 152 && y >= 157 && y <= 166) return true;
    const { grip, middle, tip } = pondFishingShaft(fx.environment.fishing);
    for (const [low, high] of [[tip, middle], [middle, grip]]) {
      if (y < low.y - 2 || y > high.y + 2) continue;
      const atX = lerp(low.x, high.x, clamp((y - low.y) / (high.y - low.y), 0, 1));
      if (Math.abs(x - atX) <= 3) return true;
    }
    return Math.abs(x - pondFishingFloat.x) <= 3 && Math.abs(y - pondFishingFloat.y) <= 3;
  },
  tip(fx) {
    const job = fx.environment.fishing;
    if (job) return job.phase === 'carry' || job.phase === 'deposit' ? '正在把鱼送回鱼篓' : '正在钓鱼';
    const pet = activePet();
    return pet ? `让${pet.name}去钓鱼` : '选中一只宠物即可垂钓';
  },
  activate: startPondFishing,
  outline(g, fx) { drawPondFishingRod(g, fx.environment.fishing, time, false); },
};
