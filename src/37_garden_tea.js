'use strict';

const gardenTeaTray = { x: 272, y: 78 };
const gardenTeaSpots = [
  { stop: { x: 266, y: 90 }, cup: { x: 273, y: 76 }, facing: 1, glaze: PAL.frm },
  { stop: { x: 285, y: 90 }, cup: { x: 278, y: 76 }, facing: -1, glaze: PAL.coastWash },
];
const gardenTeaPourTime = 1.52;
const gardenTeaTake = .7, gardenTeaReturn = 2.89, gardenTeaRest = 3.28, gardenTeaDone = 3.82;
const gardenTeaSips = [1.15, 2.12];

function gardenTeaInHand(age) {
  return age !== null && age >= gardenTeaTake && age < gardenTeaRest;
}

function drawGardenTeaCup(g, x, y, glaze, tilt, t) {
  const lip = y - 3, edge = tilt ? x - 2 : x - 1;
  rect(g, edge, lip, 4, 1, glaze);
  rect(g, x - 1, y - 2, 3, 1, glaze);
  rect(g, x, y - 1, 2, 1, PAL.gardenStone);
  px(g, edge + 1, lip, PAL.ck2);
  if (t === undefined || tilt) return;
  const drift = (t * 1.52) % 1;
  if (drift > .16 && drift < .76) px(g, x + (drift > .51 ? 1 : 0), lip - 1 - Math.round(drift * 2), PAL.L);
}

function drawGardenTeaTray(g, e, t) {
  const { x, y } = gardenTeaTray;
  rect(g, x - 8, y - 2, 17, 2, PAL.wd3);
  rect(g, x - 7, y - 2, 15, 1, PAL.ck1);
  const age = gardenTeaPourTime - e.tea;
  const lift = e.tea > 0 ? smooth01((age - .06) / .28) * (1 - smooth01((age - 1.12) / .34)) : 0;
  const shift = Math.round(lift * e.teaPourCup * 4), rise = Math.round(lift * 2);
  rect(g, x - 6 + shift, y - 5 - rise, 6, 3, PAL.fb2);
  rect(g, x - 5 + shift, y - 6 - rise, 4, 1, PAL.coastWash);
  px(g, x - 4 + shift, y - 7 - rise, PAL.gardenStoneLight);
  px(g, x + shift, y - 5 - rise, PAL.fb1);
  for (const [i, { cup, glaze }] of gardenTeaSpots.entries()) {
    const guest = e.teaGuests[i]?.gardenTea;
    if (!guest || !gardenTeaInHand(guest.age)) drawGardenTeaCup(g, cup.x, cup.y, glaze, false, t === undefined ? t : t + i * .39);
  }
  if (age > .34 && age < 1.12) {
    const { cup } = gardenTeaSpots[e.teaPourCup];
    townPixelLine(g, x + shift + 1, y - 5 - rise, cup.x, cup.y - 3, PAL.ck1);
  }
}

function pourGardenTea(e) {
  if (e.tea > 0) return;
  const cup = e.teaGuests.indexOf(null);
  if (cup < 0) return;
  e.teaPourCup = cup;
  e.tea = gardenTeaPourTime;
  if (AE.ctx) ACCENTS.gardenTea(AE.bus, AE.ctx.currentTime + .02);
}

function updateGardenTeaGuests(dt, e, pets) {
  for (const pet of pets) {
    const last = e.teaFootfalls.get(pet);
    e.teaFootfalls.set(pet, { x: pet.x, y: pet.y });
    pet.gardenTeaCooldown = Math.max(0, (pet.gardenTeaCooldown || 0) - dt);
    if (!last || !pet.on || pet === dragPet || pet.seat || pet.seatTarget || pet.interaction?.manual || pet.gardenTea || pet.stuck || pet.gardenTeaCooldown ||
        (pet.state !== 'walk' && pet.state !== 'idle')) continue;
    const { x, y } = gardenTeaTray;
    if (Math.abs(pet.x - x) > 20 || pet.y < y + 11 || pet.y > y + 24) continue;
    const distance = Math.hypot(pet.x - last.x, pet.y - last.y);
    if (distance === 0 || distance > 2) continue;
    const preferred = pet.x < x ? 0 : 1;
    const slot = [preferred, 1 - preferred].find(i => !e.teaGuests[i] && !(e.tea > 0 && e.teaPourCup === i));
    if (slot === undefined) continue;
    pet.gardenTea = { slot, resume: pet.target, age: null, lift: 0 };
    pet.target = gardenTeaSpots[slot].stop;
    pet.routeTarget = null;
    pet.react = 0;
    e.teaGuests[slot] = pet;
  }
}

function updateGardenTeaPose(pet, e, dt) {
  const visit = pet.gardenTea, { stop, facing } = gardenTeaSpots[visit.slot];
  const atStop = Math.hypot(pet.x - stop.x, pet.y - stop.y) < .07;
  const interrupted = !pet.on || (pet === dragPet && moved) || pet.seat || pet.seatTarget ||
    (pet.target && pet.target !== stop) || (visit.age === null && !atStop && !pet.target);

  if (!interrupted && visit.age === null) {
    if (!atStop) return false;
    pet.target = pet.routeTarget = null;
    pet.route = [];
    visit.age = 0;
  }
  if (interrupted || (visit.age += dt) >= gardenTeaDone) {
    pet.gardenTeaCooldown = visit.age >= gardenTeaTake ? rand(27, 43) : 1.6;
    if (!interrupted) pet.target = visit.resume;
    else if (pet.target === stop) pet.target = null;
    pet.routeTarget = null;
    pet.route = [];
    pet.timer = .65;
    e.teaGuests[visit.slot] = null;
    pet.gardenTea = null;
    return false;
  }

  pet.facing = facing;
  pet.state = visit.age >= 1.02 && visit.age < gardenTeaReturn ? 'sit' : 'idle';
  visit.lift = 3.6 * smooth01(visit.age / .32) * (1 - smooth01((visit.age - 3.48) / .34));
  return true;
}

function drawGardenPetTea(g, pet, t) {
  const { age, slot, lift } = pet.gardenTea, { cup, glaze } = gardenTeaSpots[slot];
  if (age === null || !gardenTeaInHand(age)) return;
  const sip = gardenTeaSips.find(start => age >= start && age < start + .56);
  const tip = sip === undefined ? 0 : Math.sin(Math.PI * (age - sip) / .56) ** 2;
  const toCup = age < gardenTeaReturn ? 1 - smooth01((age - gardenTeaTake) / .32) :
    smooth01((age - gardenTeaReturn) / (gardenTeaRest - gardenTeaReturn));
  const cupX = Math.round(lerp(5, (cup.x - pet.x) * pet.facing, toCup) - tip * 2.35);
  const cupY = Math.round(lerp(-2, cup.y - Math.round(pet.y - lift), toCup) - tip * 1.55);
  if (tip > .55) {
    const fur = petStyles[pet.spr].fur;
    px(g, -2, -6, fur); px(g, 1, -6, fur);
    px(g, -2, -5, PAL.o); px(g, 1, -5, PAL.o);
  }
  drawGardenTeaCup(g, cupX, cupY, glaze, tip > .5, t);
}
