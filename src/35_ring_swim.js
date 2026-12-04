'use strict';

const shoreRingStyles = [
  { name: '橙白游泳圈', home: { x: 152, y: 124 }, pickup: { x: 142, y: 134 }, launch: { x: 137, y: 122 },
    waterX: 134, offshore: 9, swell: 0, stripeAngle: 1, stripe: [PAL.ct2, PAL.ct1, PAL.e, PAL.P] },
  { name: '蓝白游泳圈', home: { x: 132, y: 119, tilt: -1 }, pickup: { x: 122, y: 126 }, launch: { x: 116, y: 121 },
    waterX: 109, offshore: 16, swell: 1.3, stripeAngle: 1.55, stripe: [PAL.sd, PAL.b, PAL.s, PAL.X] },
];
const shoreRingWhite = [PAL.m, PAL.L, PAL.w, PAL.Y];
const shoreRingTimes = { pick: .48, toss: .64, ready: .28, dive: .70, float: 5.6, exit: .73, take: .64, put: .54, reset: .35 };
const shoreRingWalkNext = { approach: 'pick', toSurf: 'toss', carryBack: 'put' };
const shoreRingWet = ['dive', 'float', 'exit'];

function createShoreSwimRings() {
  return shoreRingStyles.map(style => ({ style, phase: 'rest', age: 0, pet: null, target: null,
    anchor: null, from: null, recovery: null, splashes: [] }));
}

function shoreRingWater(ring, t, waves) {
  const { waterX, offshore, swell } = ring.style;
  const x = waterX + waves * Math.sin(t * 1.14 + swell) * 1.65;
  const y = shoreEdge(waterX) - offshore + waves * (Math.sin(t * 1.75 + .4 + swell) * 1.35 + Math.sin(t * .92) * .45);
  return { x, y, tilt: Math.round(Math.sin(t * 1.38 + .44 + swell) * waves) };
}

function shoreRingArc(from, to, p, height = 0) {
  return { x: lerp(from.x, to.x, p), y: lerp(from.y, to.y, p) - Math.sin(p * Math.PI) * height };
}

function shoreRingVisual(ring, t, waves) {
  const { phase, age, pet, style: { home } } = ring;
  if (phase === 'rest' || phase === 'approach') return home;
  if (phase === 'dragging') return ring.from;
  if (phase === 'reset') return shoreRingArc(ring.from, home, smooth01(age / shoreRingTimes.reset), 4);
  const water = shoreRingWater(ring, t, waves);
  const hand = { x: pet.x + pet.facing * 7, y: pet.y - 5 + (pet.state === 'walk' ? Math.sin(t * 16) * .8 : 0) };
  if (phase === 'toSurf' || phase === 'carryBack') return hand;
  if (phase === 'ready' || shoreRingWet.includes(phase)) return water;
  const p = smooth01(age / shoreRingTimes[phase]);
  if (phase === 'pick') return shoreRingArc(home, hand, p, 2);
  if (phase === 'put') return shoreRingArc(hand, home, p, 3);
  if (phase === 'toss') return shoreRingArc(hand, water, p, 19);
  if (phase === 'take') return shoreRingArc(water, hand, p, 8);
  return water;
}

function setShoreRingPhase(ring, phase, target = null) {
  ring.phase = phase;
  ring.age = 0;
  ring.target = target;
  const p = ring.pet;
  ring.anchor = { x: p.x, y: p.y };
  p.target = target;
  p.routeTarget = null;
  p.react = 0;
}

function shoreRingForPet(rings, pet) {
  return rings.find(ring => ring.pet === pet || ring.recovery?.pet === pet);
}

function availableShoreRingPet(fx) {
  return [activePet(), ...pets].find(pet => pet?.on && !pet.shoreSnack && !shoreRingForPet(fx.environment.swimRings, pet));
}

function startShoreRing(fx, ring) {
  if (ring.phase !== 'rest' || ring.recovery) return;
  const pet = availableShoreRingPet(fx);
  if (!pet) return;
  const { pickup, launch } = ring.style;
  const from = pet.seat?.approach ?? pet;
  if (!petNavigation.route(from, pickup).length || !petNavigation.route(pickup, launch).length) return;
  interruptPetInteractions(pet);
  standPet(pet);
  ring.pet = pet;
  setShoreRingPhase(ring, 'approach', pickup);
}

function releaseShoreRingPet(ring) {
  const pet = ring.pet;
  if (!pet) return;
  if (ring.target && pet.target === ring.target) pet.target = null;
  pet.timer = .8;
  ring.pet = ring.target = null;
}

function resetShoreRing(ring, t, waves) {
  ring.from = shoreRingVisual(ring, t, waves);
  releaseShoreRingPet(ring);
  ring.phase = 'reset';
  ring.age = 0;
}

function shoreRingSplash(ring, x, y, scale = 1) {
  ring.splashes.push({ x, y, scale, age: 0 });
}

function updateShoreSwimRing(ring, dt, t, waves) {
  ring.splashes = ring.splashes.filter(s => (s.age += dt) < .72);
  const recovery = ring.recovery;
  if (recovery && ((recovery.age += dt) >= .60 || !recovery.pet.on || recovery.pet.target || dragPet === recovery.pet)) {
    ring.recovery = null;
  }
  const { phase, pet, target, anchor, age } = ring;
  ring.age += dt;
  if (!pet) {
    if (phase === 'reset' && ring.age >= shoreRingTimes.reset) ring.phase = 'rest';
    return;
  }
  if (!pet.on || pet.seat || (dragPet === pet && moved) || (pet.target && pet.target !== target) ||
      (!target && Math.hypot(pet.x - anchor.x, pet.y - anchor.y) > .8)) {
    resetShoreRing(ring, t, waves);
    return;
  }
  if (target) {
    if (pet.target) return;
    if (pet.stuck || Math.hypot(pet.x - target.x, pet.y - target.y) > .8) {
      resetShoreRing(ring, t, waves);
      return;
    }
    pet.facing = 1;
    setShoreRingPhase(ring, shoreRingWalkNext[phase]);
    return;
  }
  const water = shoreRingWater(ring, t, waves);
  if (phase === 'float' && [.95, 2.72, 4.58].some(beat => age < beat && ring.age >= beat)) {
    shoreRingSplash(ring, water.x - 6, water.y + 3, .50);
  }
  if (ring.age < shoreRingTimes[phase]) return;
  switch (phase) {
    case 'pick': setShoreRingPhase(ring, 'toSurf', ring.style.launch); break;
    case 'toss':
      shoreRingSplash(ring, water.x, water.y + 3, .85);
      setShoreRingPhase(ring, 'ready'); break;
    case 'ready': setShoreRingPhase(ring, 'dive'); break;
    case 'dive':
      shoreRingSplash(ring, water.x, water.y + 3);
      setShoreRingPhase(ring, 'float'); break;
    case 'float':
      shoreRingSplash(ring, water.x, water.y + 3, .78);
      setShoreRingPhase(ring, 'exit'); break;
    case 'exit': setShoreRingPhase(ring, 'take'); break;
    case 'take': setShoreRingPhase(ring, 'carryBack', ring.style.pickup); break;
    case 'put':
      releaseShoreRingPet(ring);
      ring.phase = 'rest'; break;
  }
}

function shoreRingPetPose(pet, fx) {
  const ring = shoreRingForPet(fx.environment.swimRings, pet);
  if (!ring) return null;
  const { recovery } = ring;
  if (recovery?.pet === pet) return { ...shoreRingArc(recovery.from, pet, smooth01(recovery.age / .60), 7), overWater: true };
  if (!shoreRingWet.includes(ring.phase)) return null;
  const water = shoreRingWater(ring, time, itemById.waves.vis);
  const afloat = { x: water.x, y: water.y + 4, overWater: true };
  if (ring.phase === 'float') return afloat;
  const p = smooth01(ring.age / shoreRingTimes[ring.phase]);
  const arc = ring.phase === 'dive' ? shoreRingArc(pet, afloat, p, 13) : shoreRingArc(afloat, pet, p, 11);
  return { ...arc, overWater: true };
}

function poseShoreRingPet(pet, fx) {
  const ring = shoreRingForPet(fx.environment.swimRings, pet);
  if (!ring || pet.target || ring.target) return false;
  pet.state = ring.phase === 'float' ? 'sit' : 'idle';
  return true;
}

function dragShoreRing(fx, ring, point) {
  if (ring.phase !== 'dragging') {
    const pet = ring.pet;
    const from = pet && shoreRingPetPose(pet, fx);
    if (from) ring.recovery = { pet, from, age: 0 };
    releaseShoreRingPet(ring);
    ring.phase = 'dragging';
  }
  ring.from = { x: clamp(point.x, 11, W - 11), y: clamp(point.y, 12, H - 7) };
}

function dropShoreRing(fx, ring, point) {
  if (ring.phase !== 'dragging') return;
  if (point) dragShoreRing(fx, ring, point);
  resetShoreRing(ring, time, itemById.waves.vis);
}

function drawShoreRing(g, { x, y, tilt = 0 }, style, front = false) {
  x = Math.round(x); y = Math.round(y);
  for (let dy = front ? 0 : -8; dy <= 7; dy++) for (let dx = -10; dx <= 10; dx++) {
    const localY = dy - tilt * dx / 10;
    const topY = localY + 2;
    if (front && topY < 2) continue;
    const outer = (dx / 10.5) ** 2 + (topY / 5.1) ** 2;
    const hole = (dx / 5.7) ** 2 + ((topY + .25) / 2.6) ** 2;
    const side = (dx / 10.5) ** 2 + ((localY - 1) / 5.1) ** 2;
    if (outer > 1 && (localY < 0 || side > 1)) continue;
    if (hole < 1 && (front || topY > -.5 || hole < .52)) continue;
    const palette = Math.cos(Math.atan2(Math.min(topY, 5.1) * 1.9, dx) * 2 + style.stripeAngle) > 0
      ? style.stripe : shoreRingWhite;
    // The darker vinyl wraps around the hollow and below the curved top.
    const glint = topY < -2 && outer > .5 && outer < .88 && dx < 3;
    const shade = outer > 1 ? (side > .73 ? 0 : 1) : hole < 1 ? 0 : glint ? 3 : topY > 3.35 ? 1 : 2;
    px(g, x + dx, y + dy, palette[shade]);
  }
}

function drawShoreRingBack(g, ring, t, waves) {
  const p = shoreRingVisual(ring, t, waves);
  if (ring.phase === 'rest' || ring.phase === 'approach') flat(g, p.x, p.y + 6, 10, 2, PAL.sn3);
  if (['ready', 'dive', 'float', 'exit'].includes(ring.phase)) {
    flat(g, p.x, p.y + 5, 12, 2, PAL.coastMid);
    rect(g, p.x + 7, p.y + 6, 6, 1, PAL.coastWash);
  }
  drawShoreRing(g, p, ring.style);
}

function drawShoreRingFront(g, ring, t, waves) {
  const seated = ring.phase === 'float' || (ring.phase === 'dive' && ring.age > .58) || (ring.phase === 'exit' && ring.age < .14);
  if (seated) drawShoreRing(g, shoreRingVisual(ring, t, waves), ring.style, true);
  for (const { x, y, age, scale } of ring.splashes) {
    const p = age / .72;
    for (const side of [-1, 1]) {
      rect(g, Math.round(x + side * (5 + p * 9) * scale), Math.round(y + p * 3), 2, 1, p < .53 ? PAL.coastFoam : PAL.coastWash);
      if (p < .67) px(g, Math.round(x + side * (4 + p * 8) * scale), Math.round(y - Math.sin(p * Math.PI) * 10 * scale), PAL.coastFoam);
    }
  }
  if (ring.phase === 'float') {
    const p = (ring.age + .14) % 2.6 / 1.05;
    if (p < 1) {
      const { x, y } = shoreRingVisual(ring, t, waves);
      drawSpr(g, SPR.noteLit, x + 11 + p * 3, y - 8 - p * 7, false);
    }
  }
  return seated || ring.splashes.length > 0;
}

const shoreSwimRingActions = shoreRingStyles.map(({ name }, index) => ({
  name,
  hit(x, y, fx) {
    const ring = fx.environment.swimRings[index];
    if (ring.phase === 'reset' || ring.phase === 'dragging') return false;
    const pose = shoreRingVisual(ring, time, itemById.waves.vis);
    return ((x - pose.x) / 11) ** 2 + ((y - pose.y + .5) / 7.6) ** 2 <= 1;
  },
  tip(fx) {
    const { phase } = fx.environment.swimRings[index];
    if (phase !== 'rest') return phase === 'float' ? '玩水中，可拖回沙滩' : '正在使用，可拖回沙滩';
    const pet = availableShoreRingPet(fx);
    if (pet) return `让${pet.name}下水玩`;
    return pets.some(p => p.on) ? '等宠物空下来再试' : '先开启一只宠物';
  },
  activate(fx) { startShoreRing(fx, fx.environment.swimRings[index]); },
  drag: {
    move(fx, point) { dragShoreRing(fx, fx.environment.swimRings[index], point); },
    end(fx, point) { dropShoreRing(fx, fx.environment.swimRings[index], point); },
  },
  outline(g, fx) {
    const ring = fx.environment.swimRings[index];
    drawShoreRing(g, shoreRingVisual(ring, time, itemById.waves.vis), ring.style);
  },
}));
