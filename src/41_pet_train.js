'use strict';

const trainSeats = TRAIN_SEAT_GROUPS.flatMap(([left, right, count]) => {
  const width = (right - left) / count;
  return Array.from({ length: count }, (_, i) => {
    const edge = left + i * width, x = count === 1 ? edge + 10 : edge + width / 2;
    return { x, y: 139, hit: [edge + 2, 96, edge + width - 2, 150], approach: { x, y: 160 }, facing: i ? -1 : 1 };
  });
});

const trainRack = { left: 13, right: 305, y: 26, spacing: 16 };

function trainRackHit(point) {
  return point && point.x >= 6 && point.x <= 313 && point.y >= 10 && point.y <= 30;
}

function finishTrainPetDrag(pet, point, fx, moved) {
  const e = fx.environment;
  if (!moved) return !!pet.trainRack || e.vendorVisit?.pet === pet;
  pet.trainRack = null;
  if (e.vendorVisit?.pet === pet) finishTrainDrink(e);
  if (!trainRackHit(point)) return false;
  const { left, right, y, spacing } = trainRack;
  const desired = clamp(point.x, left, right);
  const occupants = pets.filter(p => p !== pet && p.trainRack);
  const clear = [desired, ...occupants.flatMap(({ x }) => [x - spacing, x + spacing])]
    .filter(x => x >= left && x <= right && occupants.every(p => Math.abs(p.x - x) >= spacing - .001));
  const x = clear.reduce((best, pos) => Math.abs(pos - desired) < Math.abs(best - desired) ? pos : best);
  pet.trainRack = { pause: .28 };
  pet.x = x;
  pet.y = y;
  pet.facing = x < (left + right) / 2 ? 1 : -1;
  pet.state = 'idle';
  pet.target = pet.routeTarget = pet.seatTarget = null;
  pet.route = [];
  pet.react = pet.stuck = 0;
  return true;
}

function trainPetPose(pet, fx) {
  if (pet === dragPet && moved) return { x: clamp(state.px, 8, W - 8), y: clamp(state.py, 13, H - 2), shadow: false };
  if (pet.trainRack) return { x: pet.x, y: pet.y, shadow: false };
  const job = fx.environment.vendorVisit;
  if (job?.pet === pet && job.phase === 'drink') return { x: pet.x, y: pet.y - trainDrinkLift(job.age) };
  return null;
}

function poseTrainPet(pet, fx, dt) {
  const job = fx.environment.vendorVisit;
  if (job?.pet === pet && job.phase !== 'approach' && !pet.target) {
    pet.facing = 1;
    pet.state = job.phase === 'drink' && job.age > .68 ? 'sit' : 'idle';
    return true;
  }
  if (!pet.target && fx.environment.vendorQueue?.some(entry=>entry.pet===pet)) {
    pet.state='idle';
    pet.facing=1;
    return true;
  }
  const rack = pet.trainRack;
  if (!rack) return false;
  pet.target = null;
  if (rack.pause > 0) {
    rack.pause -= dt;
    pet.state = 'idle';
    return true;
  }
  const { left, right, spacing } = trainRack;
  let end = pet.facing < 0 ? left : right;
  for (const neighbor of pets) {
    if (neighbor === pet || !neighbor.trainRack || (neighbor === dragPet && moved) ||
      (neighbor.x - pet.x) * pet.facing <= 0) continue;
    const limit = neighbor.x - pet.facing * spacing;
    end = pet.facing < 0 ? Math.max(end, limit) : Math.min(end, limit);
  }
  const next = pet.x + pet.facing * 19 * dt;
  if (next * pet.facing >= end * pet.facing) {
    pet.x = end;
    pet.facing *= -1;
    rack.pause = rand(.35, .78);
  } else pet.x = next;
  pet.anim += dt;
  pet.state = 'walk';
  return true;
}

const trainDrinkStop = { x: 269, y: 158 };
const trainDrinkTray = { x: 275, y: 144 };
const trainDrinkDropTime = 1.27, trainDrinkTakeTime = .28, trainDrinkDone = 3.05;
const trainDrinkSips = [.8, 1.47, 2.12];

function trainCanPetDrink(pet) {
  return pet?.on && pet !== dragPet && !pet.trainRack;
}

function startTrainDrink(e, pet) {
  if (e.vendorVisit || !itemById.vendor.on || !trainCanPetDrink(pet)) return false;
  if (!petNavigation.route(pet.seat?.approach ?? pet, trainDrinkStop).length) return false;
  interruptPetInteractions(pet);
  standPet(pet);
  pet.target = trainDrinkStop;
  pet.routeTarget = null;
  pet.react = 0;
  e.vendorVisit = { pet, phase: 'approach', age: 0 };
  return true;
}

function finishTrainDrink(e) {
  const { pet } = e.vendorVisit;
  if (pet.target === trainDrinkStop) pet.target = null;
  pet.trainVendorVisited = true;
  pet.timer = .8;
  e.vendorVisit = null;
}

function queueTrainDrink(e,pet) {
  if (!itemById.vendor.on || !trainCanPetDrink(pet)) return false;
  if (!e.vendorVisit) return startTrainDrink(e,pet);
  if (e.vendorVisit.pet===pet) return false;
  const queue=e.vendorQueue ??= [];
  if (queue.some(entry=>entry.pet===pet)) return false;
  const slot=Array.from({length:pets.length},(_,i)=>i).find(i=>!queue.some(entry=>entry.slot===i));
  const stop={x:246-slot*13,y:167};
  if (!petNavigation.route(pet.seat?.approach ?? pet,stop).length) return false;
  interruptPetInteractions(pet);
  standPet(pet);
  pet.target=stop;
  pet.routeTarget=null;
  pet.react=0;
  queue.push({pet,stop,slot});
  return true;
}

function updateTrainDrink(e, vendor, dt) {
  if (e.vendorQueue?.length) {
    e.vendorQueue=e.vendorQueue.filter(({pet,stop})=>{
      const waiting=pet.target===stop || (!pet.target && Math.hypot(pet.x-stop.x,pet.y-stop.y)<1);
      const valid=vendor.on && trainCanPetDrink(pet) && !pet.seat && waiting;
      if (!valid && pet.target===stop) pet.target=null;
      return valid;
    });
    if (!e.vendorVisit && e.vendorQueue.length) startTrainDrink(e,e.vendorQueue.shift().pet);
  }
  for (const pet of pets) {
    const nearby = pet.x >= 252 && pet.y >= trainDrinkStop.y && pet.y <= 171;
    if (!nearby) pet.trainVendorVisited = false;
    if (nearby && !pet.trainVendorVisited && !pet.seat && !pet.seatTarget &&
      !pet.interaction?.manual && queueTrainDrink(e, pet)) pet.trainVendorVisited = true;
  }
  const job = e.vendorVisit;
  if (!job) return;
  const { pet, phase } = job;
  if (!pet.on || pet.seat || pet.trainRack || (pet === dragPet && moved) ||
    (pet.target && pet.target !== trainDrinkStop) || (!vendor.on && (phase !== 'drink' || job.age < trainDrinkTakeTime))) {
    finishTrainDrink(e);
    return;
  }
  job.age += dt;
  if (phase === 'approach') {
    if (pet.target) return;
    if (pet.stuck || Math.hypot(pet.x - trainDrinkStop.x, pet.y - trainDrinkStop.y) > .8) {
      finishTrainDrink(e);
      return;
    }
    job.phase = 'vend';
    job.age = 0;
    pet.trainVendorVisited = true;
    const accent = vendor.src?.acc[0];
    if (accent) accent.next = Math.max(accent.next, AE.ctx.currentTime + 5);
    triggerItem(vendor);
    vendor.vendT = 0;
  } else if (phase === 'vend' && job.age >= trainDrinkDropTime) {
    job.phase = 'drink';
    job.age = 0;
  } else if (phase === 'drink' && job.age >= trainDrinkDone) finishTrainDrink(e);
}

function trainDrinkLift(age) {
  return 3 * Math.sin(Math.PI * clamp(age / .55, 0, 1));
}

function drawTrainPetDrink(g, pet, fx) {
  const job = fx.environment.vendorVisit;
  if (job?.pet !== pet || job.phase !== 'drink' || (pet === dragPet && moved)) return;
  const { age } = job;
  if (age < trainDrinkTakeTime) return;
  const sip = trainDrinkSips.find(start => age >= start && age < start + .45);
  const lift = sip === undefined ? 0 : Math.sin(Math.PI * (age - sip) / .45);
  const carry = smooth01((age - trainDrinkTakeTime) / .36);
  const lower = smooth01((age - 2.62) / .43);
  const x = lerp(trainDrinkTray.x - pet.x, 7 - lift, carry);
  const y = lerp(trainDrinkTray.y - pet.y + trainDrinkLift(age), -2 - lift * 1.5 + lower * 2, carry);
  g.save();
  g.globalAlpha *= 1 - smooth01((age - 2.88) / .17);
  drawTrainDrinkCan(g, x, y, lift > .62);
  g.restore();
}

function trainDrinkGuest() {
  const active = activePet();
  return trainCanPetDrink(active) ? active : pets.find(trainCanPetDrink);
}

const trainDrinkAction = {
  name: '售货机取货口',
  hit(x, y) { return trainInRect(x, y, [264, 136, 21, 11]) || trainInRect(x, y, [252, 153, 29, 21]); },
  tip(fx) {
    if (!itemById.vendor.on) return '先打开售货机';
    if (fx.environment.vendorVisit) return '让宠物排队取饮料';
    const pet = trainDrinkGuest();
    return pet ? `让${pet.name}去拿饮料` : '把宠物放到过道再来取饮料';
  },
  activate(fx) { queueTrainDrink(fx.environment, trainDrinkGuest()); },
  outline(g) { rect(g, 264, 136, 21, 11, PAL.o); },
};
