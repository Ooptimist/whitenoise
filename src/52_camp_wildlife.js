'use strict';

const campSquirrelTree = { x: 299, y: 111 };
const campSquirrelPeek = { x: 294, y: 111 };
const campSquirrelPickup = { x: campPinecone.x + 3, y: campPinecone.y + 1 };

function createCampWildlife() {
  return { fish: [], ripples: [], fishWait: rand(4, 8), sniffs: new Map(),
    squirrel: null, squirrelWait: rand(18, 30), coneAway: 0, dragonfly: null, dragonflyWait: rand(9, 15) };
}

function campFishY(fish) {
  const bank = Math.max(campBankY(fish.x - 4), campBankY(fish.x), campBankY(fish.x + 4));
  const nearSurface = 1 - smooth01(Math.abs(fish.age - fish.surfaceAt) / .8);
  return bank + 7 - nearSurface * 4 + Math.sin(fish.age * 2 + fish.phase);
}

function updateCampFish(life, dt) {
  for (const fish of life.fish) {
    fish.x += fish.dir * fish.speed * dt;
    const before = fish.age;
    fish.age += dt;
    if (before < fish.surfaceAt && fish.age >= fish.surfaceAt) {
      life.ripples.push({ x: fish.x, y: campFishY(fish), age: 0 });
    }
  }
  life.fish = life.fish.filter(fish => fish.age < fish.life);
  for (const ripple of life.ripples) ripple.age += dt;
  life.ripples = life.ripples.filter(ripple => ripple.age < .74);
  life.fishWait -= dt;
  if (life.fishWait > 0) return;
  const dir = Math.random() < .5 ? 1 : -1;
  const x = dir > 0 ? rand(24, 226) : rand(94, 297);
  for (let i = 0, count = randi(1, 2); i < count; i++) {
    life.fish.push({ x: x - i * dir * 11, dir, speed: rand(10, 13), age: 0,
      life: rand(3.7, 5.1), surfaceAt: rand(1.4, 2.8), phase: rand(TAU) });
  }
  life.fishWait = rand(11, 21);
}

function drawCampFish(g, life) {
  for (const fish of life.fish) {
    const x = Math.round(fish.x), y = Math.round(campFishY(fish)), dir = fish.dir;
    g.globalAlpha = Math.min(1, fish.age * 2, (fish.life - fish.age) * 2) * .63;
    rect(g, x - 2, y, 5, 2, PAL.se2);
    rect(g, x - 1, y - 1, 3, 1, PAL.t);
    px(g, x - dir * 3, y + (Math.sin(fish.age * 19 + fish.phase) > 0 ? 0 : 1), PAL.se2);
    px(g, x + dir * 2, y, PAL.fn2);
  }
  for (const { x, y, age } of life.ripples) {
    const radius = Math.round(1 + age * 8), row = Math.max(campBankY(x) + 2, Math.round(y));
    g.globalAlpha = (1 - age / .74) * .55;
    rect(g, x - radius, row, 2, 1, PAL.fn1);
    rect(g, x + radius - 1, row, 2, 1, PAL.fn1);
    if (radius > 2) rect(g, x - 1, row + 1, 3, 1, PAL.m);
  }
  g.globalAlpha = 1;
}

function updateCampSniffs(life, pets, dt) {
  for (const pet of pets) {
    let reaction = life.sniffs.get(pet);
    if (!reaction) {
      reaction = { patch: null, pause: 0, cooldown: 0 };
      life.sniffs.set(pet, reaction);
    }
    reaction.pause = Math.max(0, reaction.pause - dt);
    reaction.cooldown = Math.max(0, reaction.cooldown - dt);
    if (!pet.on || pet === dragPet || pet.seat) { reaction.patch = null; reaction.pause = 0; continue; }
    const patch = campForagePatches.find(p => Math.abs(p.x - pet.x) < 9 && Math.abs(p.y - pet.y) < 5) || null;
    if (patch === reaction.patch) continue;
    reaction.patch = patch;
    if (patch && pet.state === 'walk' && !pet.seatTarget && reaction.cooldown === 0 && Math.random() < .44) {
      pet.react = reaction.pause = .94;
      pet.facing = patch.x < pet.x ? -1 : 1;
      reaction.cooldown = rand(18, 31);
    }
  }
}

function drawCampSniffs(g, life) {
  for (const [pet, reaction] of life.sniffs) {
    if (reaction.pause <= 0 || pet.state !== 'react') continue;
    const phase = (.94 - reaction.pause) * 2.65 % 1;
    g.globalAlpha = (1 - phase) * .55;
    px(g, pet.x + pet.facing * (4 + phase * 3), pet.y - 5 - phase * 2, PAL.frm);
    px(g, pet.x + pet.facing * (5 + phase * 3), pet.y - 4, PAL.m);
  }
  g.globalAlpha = 1;
}

function campSquirrelPhase(squirrel, phase) {
  squirrel.phase = phase;
  squirrel.age = 0;
  squirrel.from = { x: squirrel.x, y: squirrel.y };
}

function campSquirrelStep(squirrel, destination, duration) {
  const p = clamp(squirrel.age / duration, 0, 1);
  const { from } = squirrel;
  squirrel.x = lerp(from.x, destination.x, smooth01(p));
  squirrel.y = lerp(from.y, destination.y, smooth01(p));
  if (Math.abs(destination.x - from.x) > 1) squirrel.dir = destination.x > from.x ? 1 : -1;
  return p === 1;
}

function updateCampSquirrel(life, dt, pets, clear) {
  life.coneAway = Math.max(0, life.coneAway - dt);
  const squirrel = life.squirrel;
  if (!squirrel) {
    if (clear && (life.squirrelWait -= dt) <= 0) {
      life.squirrel = { ...campSquirrelTree, dir: -1, hasCone: false, phase: 'peek', age: 0, from: campSquirrelTree };
      life.squirrelWait = rand(110, 180);
    }
    return;
  }
  squirrel.age += dt;
  if (['peek', 'approach', 'collect'].includes(squirrel.phase)) {
    if (!clear) campSquirrelPhase(squirrel, 'return');
    else if (pets.some(p => p.on && p !== dragPet && Math.hypot(p.x - squirrel.x, p.y - squirrel.y) < 13)) {
      campSquirrelPhase(squirrel, 'freeze');
    }
  }
  switch (squirrel.phase) {
    case 'peek':
      campSquirrelStep(squirrel, campSquirrelPeek, .45);
      if (squirrel.age > 1.05) campSquirrelPhase(squirrel, 'approach');
      break;
    case 'approach':
      if (campSquirrelStep(squirrel, campSquirrelPickup, .68)) campSquirrelPhase(squirrel, life.coneAway > 0 ? 'return' : 'collect');
      break;
    case 'collect':
      if (squirrel.age > .55) {
        squirrel.hasCone = true;
        life.coneAway = rand(48, 77);
        campSquirrelPhase(squirrel, 'return');
      }
      break;
    case 'freeze':
      if (squirrel.age > .40) campSquirrelPhase(squirrel, 'return');
      break;
    case 'return':
      if (campSquirrelStep(squirrel, campSquirrelTree, .58)) campSquirrelPhase(squirrel, 'climb');
      break;
    case 'climb':
      if (campSquirrelStep(squirrel, { x: 294, y: 77 }, 1)) life.squirrel = null;
      break;
  }
}

function drawCampSquirrel(g, scene, squirrel) {
  const { x, y, phase, age, dir, hasCone } = squirrel;
  if (phase === 'climb' && y < 81) return;
  const front = petMasksInFront(scene, squirrel, 0, { x: x - 9, y: y - 12, w: 18, h: 15 });
  const trunk = scene.petMasks.find(o => o.id === 'treeR').masks[0];
  const masks = phase === 'climb' ? front.filter(mask => mask !== trunk) : front;
  const moving = ['approach', 'return', 'climb'].includes(phase);
  drawPetLayer(g, masks, layer => {
    layer.save();
    layer.translate(Math.round(x), Math.round(y));
    layer.scale(dir, 1);
    if (phase !== 'climb') {
      layer.globalAlpha = .44;
      farmOval(layer, 0, 0, 4, 1, PAL.a);
    }
    layer.globalAlpha = phase === 'climb' ? smooth01((y - 81) / 8) : 1;
    const bounce = moving && Math.floor(age * 13) % 2 ? 1 : 0;
    const head = phase === 'collect' ? -5 : -8;
    layer.translate(0, -bounce);
    rect(layer, -6, -8, 3, 4, PAL.wd3);
    rect(layer, -5, -9, 3, 5, PAL.ct2);
    rect(layer, -5, -8, 1, 3, PAL.T);
    rect(layer, -4, -6, 3, 4, PAL.ct2);
    rect(layer, -3, -5, 7, 4, PAL.wd3);
    rect(layer, -2, -5, 5, 3, PAL.ct1);
    rect(layer, 0, -4, 3, 2, PAL.rg7);
    rect(layer, 0, head + 1, 5, 3, PAL.ct1);
    rect(layer, 1, head, 3, 1, PAL.wd3);
    px(layer, 1, head - 1, PAL.wd2);
    px(layer, 3, head + 1, PAL.dk2);
    px(layer, 4, head + 3, PAL.rg7);
    px(layer, moving ? -1 + bounce : -1, -1, PAL.wd3);
    px(layer, 2, -1, PAL.wd3);
    if (hasCone) {
      rect(layer, 4, -4, 2, 2, PAL.wd2);
      px(layer, 5, -4, PAL.T);
    }
    layer.restore();
  });
}

function updateCampDragonfly(life, dt, pets, clear, wind, t) {
  const fly = life.dragonfly;
  if (!fly) {
    if (clear && (life.dragonflyWait -= dt) <= 0) {
      const reed = 6 + Math.floor(rand(3));
      const [x, y] = campReeds[reed], side = reed === 8 ? -1 : 1;
      const from = { x: x + side * 31, y: y + 9 };
      life.dragonfly = { ...from, from, reed, side, phase: 'approach', age: 0 };
      life.dragonflyWait = rand(32, 58);
    }
    return;
  }

  const [reedX, reedY] = campReeds[fly.reed];
  const tipX = reedX + campReedBend(fly.reed, wind, t), tipY = reedY - 8;
  const startled = !clear || pets.some(p => p.on && Math.hypot(p.x - fly.x, p.y - fly.y) < 11);
  fly.age += dt;
  if (fly.phase !== 'leave' && (startled || (fly.phase === 'perch' && fly.age >= 1.9))) {
    fly.phase = 'leave';
    fly.age = 0;
    fly.from = { x: fly.x, y: fly.y };
  }
  if (fly.phase === 'perch') {
    fly.x = tipX;
    fly.y = tipY;
  } else if (fly.phase === 'approach') {
    const p = clamp(fly.age / 1.45, 0, 1);
    fly.x = lerp(fly.from.x, tipX, smooth01(p));
    fly.y = lerp(fly.from.y, tipY, p) - Math.sin(Math.PI * p) * 11;
    if (p === 1) {
      fly.phase = 'perch';
      fly.age = 0;
    }
  } else {
    const p = clamp(fly.age / 1.2, 0, 1);
    fly.x = fly.from.x + fly.side * 36 * p;
    fly.y = fly.from.y - 13 * Math.sin(Math.PI * p * .75) + 14 * p;
    if (p === 1) life.dragonfly = null;
  }
}

function drawCampDragonfly(g, fly, t) {
  if (!fly) return;
  const x = Math.round(fly.x), y = Math.round(fly.y), perch = fly.phase === 'perch';
  const dir = fly.phase === 'leave' ? fly.side : -fly.side;
  const wing = !perch && Math.floor(t * 24) % 2 ? 2 : 1;
  const opacity = fly.phase === 'leave' ? 1 - smooth01((fly.age - .8) / .4) :
    fly.phase === 'approach' ? smooth01(fly.age / .24) : 1;
  g.save();
  g.globalAlpha = .84 * opacity;
  rect(g, x - 1, y - 2 - wing, 3, 1, PAL.L);
  rect(g, x - 1, y - 1 + wing, 3, 1, PAL.fn1);
  g.globalAlpha = opacity;
  rect(g, x - 2, y - 2, 5, 1, PAL.se1);
  px(g, x, y - 2, '#65c4be');
  px(g, x + dir * 2, y - 2, PAL.dk2);
  if (perch) px(g, x, y, PAL.se1);
  g.restore();
}

function updateCampWildlife(life, dt, pets, clear, wind, t) {
  updateCampFish(life, dt);
  updateCampSniffs(life, pets, dt);
  updateCampSquirrel(life, dt, pets, clear);
  updateCampDragonfly(life, dt, pets, clear, wind, t);
}
