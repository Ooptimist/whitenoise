'use strict';

function createTownLife() {
  return { umbrella: null, takeaway: null, moths: null, crowd: [], crowdIn: 0, crowdLane: 0,
    umbrellaIn: rand(9, 16), takeawayIn: rand(9, 16), mothsIn: rand(8, 15) };
}

const townCrowdLanes = [
  { y: 128, dir: 1, speed: 25 },
  { y: 141, dir: -1, speed: 30 },
  { y: 153, dir: 1, speed: 28 },
];
const townCrowdLooks = [
  { coat: PAL.fb2, trim: PAL.fn2, hair: PAL.dk2, skin: PAL.T, head: 'cap', carry: 'satchel', cut: 'jacket', height: 0 },
  { coat: PAL.ck1, trim: PAL.rg7, hair: PAL.wd2, skin: PAL.rg7, head: 'beanie', carry: 'cup', cut: 'coat', height: -1 },
  { coat: PAL.rg1, trim: PAL.sp2, hair: PAL.wd3, skin: PAL.sn2, head: 'ponytail', carry: 'flowers', cut: 'skirt', height: 0 },
  { coat: PAL.b, trim: PAL.L, hair: PAL.dk2, skin: PAL.rg7, head: 'glasses', carry: 'backpack', cut: 'jacket', height: -1 },
  { coat: PAL.u, trim: PAL.a, hair: PAL.wd3, skin: PAL.T, head: 'hood', carry: 'bag', cut: 'coat', height: 1 },
  { coat: PAL.p, trim: PAL.sp1, hair: PAL.dk2, skin: PAL.sn2, head: 'beret', carry: 'umbrella', cut: 'skirt', height: 0 },
  { coat: PAL.ct1, trim: PAL.rg7, hair: PAL.wd2, skin: PAL.rg7, head: 'hairclip', carry: 'tote', cut: 'jacket', height: 1 },
  { coat: PAL.a, trim: PAL.br1, hair: PAL.wd3, skin: PAL.T, head: 'beanie', carry: 'book', cut: 'coat', height: -1 },
];

function updateTownCrowd(life, dt, source) {
  for (const walker of life.crowd) {
    walker.x += walker.dir * walker.speed * dt;
    walker.age += dt;
    walker.vis = source.vis;
  }
  life.crowd = life.crowd.filter(walker => walker.x >= -15 && walker.x <= W + 15);
  if (!source.on) {
    life.crowdIn = 0;
    if (source.vis < .025) life.crowd.length = 0;
    return;
  }
  life.crowdIn -= dt;
  if (life.crowdIn > 0 || life.crowd.length >= 7) return;
  const lane = townCrowdLanes[life.crowdLane];
  const x = lane.dir > 0 ? -14 : W + 14;
  if (life.crowd.some(walker => walker.y === lane.y && Math.abs(walker.x - x) < 27)) return;
  const look = pick(townCrowdLooks.filter(look => !life.crowd.some(walker => walker.look === look)));
  life.crowd.push({ ...lane, x, age: rand(0, 1), vis: source.vis, look, kind: 'crowd' });
  life.crowdLane = (life.crowdLane + 1) % townCrowdLanes.length;
  life.crowdIn = life.crowd.length < 3 ? rand(.45, .72) : rand(1.55, 2.45);
}

function updateTownLife(life, dt, rain, bakeryGuests, bell, clock) {
  if (life.umbrella) {
    const walker = life.umbrella;
    walker.age += dt;
    if (walker.wait > 0) walker.wait -= dt;
    else {
      walker.x += walker.dir * dt * 22;
      if (!walker.sheltered && (walker.x - walker.stop) * walker.dir >= 0) {
        walker.x = walker.stop;
        walker.wait = 1.65;
        walker.sheltered = true;
      }
    }
    if (walker.x < -23 || walker.x > W + 23) life.umbrella = null;
  } else if (rain > .35 && (life.umbrellaIn -= dt) <= 0) {
    const dir = Math.random() < .5 ? 1 : -1;
    life.umbrella = { kind: 'umbrella', dir, x: dir > 0 ? -21 : W + 21, y: 114,
      age: 0, wait: 0, sheltered: false, stop: dir > 0 ? 43 : 286 };
    life.umbrellaIn = rand(46, 83);
  }

  if (life.takeaway) {
    const walker = life.takeaway;
    walker.age += dt;
    const stepOut = smooth01((walker.age - .15) / 1.25);
    walker.y = lerp(TOWN.door.y + TOWN.door.h, 118, stepOut);
    walker.x = TOWN.door.x + TOWN.door.w / 2 + Math.max(0, walker.age - .95) * 21;
    if (walker.x > W + 15) life.takeaway = null;
  } else if (bakeryGuests.on && bakeryGuests.vis > .55 && (life.takeawayIn -= dt) <= 0) {
    life.takeaway = { kind: 'takeaway', x: TOWN.door.x + TOWN.door.w / 2, y: TOWN.door.y + TOWN.door.h, age: 0, dir: 1 };
    bell.doorT = .9;
    if (bell.on) triggerItem(bell);
    life.takeawayIn = rand(68, 116);
  }

  const mothWeather = daylight(clock) < .25 && rain < .16;
  if (life.moths) {
    const flight = life.moths;
    if (!mothWeather) flight.age = Math.max(flight.age, flight.duration - 1.1);
    flight.age += dt;
    if (flight.age >= flight.duration) life.moths = null;
  } else if (mothWeather && (life.mothsIn -= dt) <= 0) {
    life.moths = { x: pick(townLampXs) + 1, age: 0, duration: rand(5, 8), phase: rand(TAU), count: randi(1, 2) };
    life.mothsIn = rand(30, 58);
  }
}

function drawTownUmbrella(g, rest) {
  g.save();
  g.translate(2, rest ? -21 : -23);
  rect(g, -1, 0, 3, 1, PAL.rg8);
  rect(g, -4, 1, 9, 1, PAL.rg8);
  rect(g, -7, 2, 15, 2, PAL.rg8);
  rect(g, -9, 4, 19, 3, PAL.rg8);
  rect(g, -4, 2, 9, 1, PAL.sp1);
  rect(g, -6, 3, 13, 2, PAL.ct1);
  rect(g, -8, 5, 17, 1, PAL.ct1);
  rect(g, 4, 3, 3, 2, PAL.rg1);
  rect(g, 6, 5, 3, 1, PAL.rg1);
  px(g, -1, 3, PAL.sp2);
  rect(g, 1, 7, 1, rest ? 9 : 11, PAL.wd3);
  px(g, 2, rest ? 15 : 17, PAL.br1);
  g.restore();
}

function drawTownCrowdLook(g, look, step) {
  const { coat, trim, hair, skin, head, carry, cut, height } = look;
  const shoulder = -8 + height, crown = shoulder - 7;
  if (carry === 'backpack') {
    rect(g, -6, shoulder + 1, 4, 5, PAL.ct2);
    rect(g, -5, shoulder, 3, 5, PAL.T);
    px(g, -5, shoulder + 3, PAL.br1);
  }
  const coatLength = (cut === 'jacket' ? 5 : 7) - height;
  rect(g, -3, shoulder, 7, coatLength, coat);
  rect(g, -3, shoulder + 1, 1, coatLength - 1, PAL.dk2);
  if (cut === 'skirt') {
    rect(g, -4, -4, 9, 3, coat);
    rect(g, -3, -4, 7, 1, trim);
  } else {
    rect(g, -2, shoulder, 5, 1, trim);
    if (cut === 'coat') px(g, 0, -3, trim);
  }
  if (head === 'ponytail') rect(g, -5, crown + 3, 3, 4, hair);
  if (head === 'hood') rect(g, -4, crown + 1, 8, 6, coat);
  drawTownFace(g, 0, crown, 1, hair, skin);
  switch (head) {
    case 'cap':
      rect(g, -2, crown - 1, 5, 2, coat);
      rect(g, -3, crown + 1, 8, 1, trim);
      break;
    case 'beanie':
      rect(g, -3, crown, 6, 2, trim);
      px(g, -1, crown - 1, trim);
      break;
    case 'beret':
      rect(g, -4, crown, 7, 2, PAL.rg8);
      rect(g, -2, crown - 1, 4, 1, PAL.rg1);
      break;
    case 'hairclip': px(g, -1, crown + 2, PAL.br1); break;
    case 'glasses': rect(g, 1, crown + 4, 3, 1, PAL.n); break;
  }
  const handY = -6 + (step === 1 ? 1 : 0);
  if (carry !== 'backpack') px(g, 4, handY, skin);
  switch (carry) {
    case 'satchel':
      townPixelLine(g, -2, shoulder, 3, -3, PAL.B);
      rect(g, 3, -5, 5, 4, PAL.wd2);
      rect(g, 3, -5, 5, 1, PAL.T);
      px(g, 5, -4, PAL.br1);
      break;
    case 'cup':
      rect(g, 5, handY - 1, 3, 4, PAL.frm);
      rect(g, 4, handY - 2, 5, 1, PAL.wd2);
      px(g, 6, handY + 1, PAL.T);
      break;
    case 'flowers':
      townPixelLine(g, 4, handY + 1, 8, handY - 4, PAL.u);
      rect(g, 6, handY - 4, 3, 2, PAL.sp1);
      px(g, 9, handY - 5, PAL.sp2);
      px(g, 6, handY - 5, PAL.y);
      break;
    case 'bag':
    case 'tote': {
      const paper = carry === 'bag';
      outlineRect(g, 5, handY, 4, 4, paper ? PAL.wd1 : PAL.rg1);
      rect(g, 4, handY + 2, 6, 4, paper ? PAL.sn2 : PAL.sp2);
      px(g, 8, handY + 4, paper ? PAL.wd2 : PAL.rg1);
      break;
    }
    case 'umbrella':
      rect(g, 5, handY, 2, 5, PAL.se2);
      px(g, 5, handY - 1, PAL.T);
      px(g, 6, handY + 5, PAL.k);
      break;
    case 'book':
      rect(g, 5, handY - 2, 5, 5, PAL.fb2);
      rect(g, 5, handY - 2, 4, 1, PAL.frm);
      px(g, 8, handY, PAL.fn2);
      break;
  }
}

function drawTownWalker(g, scene, walker) {
  const { x, y, age, dir, kind } = walker;
  const crowd = kind === 'crowd', umbrella = kind === 'umbrella', rest = umbrella && walker.wait > 0;
  const step = rest ? 0 : Math.floor(age * (crowd ? walker.speed / 3.7 : 7)) % 4;
  const showing = crowd ? walker.vis : umbrella ? 1 : smooth01((age - .16) / .38);
  if (showing < .02) return;
  const masks = petMasksInFront(scene, walker, 0, { x: x - 13, y: y - 24, w: 26, h: 26 });
  drawPetLayer(g, masks, layer => {
    layer.save();
    layer.globalAlpha = showing * .4;
    farmOval(layer, Math.round(x), Math.round(y), 5, 1, PAL.dk2);
    layer.globalAlpha = showing;
    if (kind === 'takeaway' && age < .57) {
      const door = scene.door;
      layer.beginPath();
      layer.rect(door.x, door.y, door.w, H - door.y);
      layer.clip();
    }
    layer.translate(Math.round(x), Math.round(y));
    layer.scale(dir, 1);
    rect(layer, step === 1 ? -4 : -2, -2, 3, 2, PAL.dk2);
    rect(layer, step === 3 ? 2 : 0, -2, 3, 2, PAL.wd3);
    const bob = step === 2 ? 1 : 0;
    layer.translate(0, -bob);
    if (crowd) {
      drawTownCrowdLook(layer, walker.look, step);
      layer.restore();
      return;
    }
    const coat = umbrella ? PAL.ck1 : PAL.fb2;
    rect(layer, -3, -8, 7, 6, coat);
    rect(layer, -2, -8, 5, 1, umbrella ? PAL.rg7 : PAL.fn2);
    px(layer, 1, -5, PAL.rg7);
    drawTownFace(layer, 0, -15, 1, umbrella ? PAL.wd2 : PAL.dk2);
    if (umbrella) {
      drawTownUmbrella(layer, rest);
      px(layer, 4, -5, PAL.T);
      if (rest) {
        const drop = (age * 14) % 9;
        if (drop > 2) px(layer, 10, -15 + drop, PAL.X);
      }
    } else {
      const bagY = -6 + (step === 1 ? 1 : 0);
      px(layer, 4, bagY - 1, PAL.T);
      rect(layer, 5, bagY - 2, 3, 1, PAL.frm);
      rect(layer, 4, bagY, 5, 4, PAL.sn3);
      rect(layer, 5, bagY, 3, 3, PAL.sn1);
      px(layer, 7, bagY + 1, PAL.wd1);
    }
    layer.restore();
  });
}

function drawTownMoths(g, flight) {
  if (!flight) return;
  const { x, age, duration, phase, count } = flight;
  const fade = smooth01(Math.min(age, duration - age) / .95);
  g.save();
  g.globalAlpha = fade * .78;
  for (let i = 0; i < count; i++) {
    const a = age * (2.6 + i * .38) + phase + i * 2.3;
    const spread = 1 + (1 - fade) * .85;
    const mx = Math.round(x + Math.sin(a) * (11 + i * 3) * spread);
    const my = Math.round(townLampHeadY + 1 + Math.cos(a * 1.48) * (6 + i * 2) * spread);
    px(g, mx, my, PAL.frm);
    if (Math.floor(age * 18 + i) % 2) {
      px(g, mx - 1, my - 1, PAL.rg7);
      px(g, mx + 1, my - 1, PAL.q);
    }
  }
  g.restore();
}
