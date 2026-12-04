'use strict';

const hermitInk = { o: '#493047', S: '#785582', V: '#9d71a0', P: '#c99db7', A: '#e6795d', D: '#a84a4f', H: '#f5a673' };
const batInk = { o: '#29233d', B: '#45365c', M: '#6c5482', E: '#c58eaf', W: '#f5d7bb' };
const chameleonInks = [
  { o: '#315441', G: '#548853', L: '#92b870', D: '#38694c', B: '#cbcf77', W: '#f1e8b0' },
  { o: '#504838', G: '#a58a4c', L: '#dbc276', D: '#807344', B: '#e3cd87', W: '#f5eac5' },
];
const axolotlInk = { o: '#895879', P: '#d88baf', H: '#f3b4c9', W: '#f9cdd4', R: '#b25f88', E: '#7f506b' };

const hermitFrames = [
  ['...oooo.....', '..oPVVSo....', '.oPPVVSSo...', '.oVVoVSSo...', '.oVSVSSSo.o.', '..oSSSoo.oAo', '...ooDDAAHHo', '..oDDADADoo.', '.o.oo.o.oo..'],
  ['...oooo.....', '..oPVVSo....', '.oPPVVSSo...', '.oVVoVSSo...', '.oVSVSSSo.oo', '..oSSSoo.oHo', '...ooDDAAAo.', '..oDDADADo..', '..o.oo.o.o..'],
  ['...oooo.....', '..oPVVSo....', '.oPPVVSSo...', '.oVVoVSSo...', '.oVSVSSSo...', '..oSSSSoo...', '...ooSSDDo..', '....ooooo...', '............'],
  ['...oooo.....', '..oPVVSo....', '.oPPVVSSo...', '.oVVoVSSo...', '.oVSVSSSo...', '..oSSSSoo.o.', '...ooSDDAAHo', '....oooooo..', '............'],
].map(rows => sprite(rows, hermitInk));

const batFrames = [
  ['....oo....', '...oMMo...', '..oBMMBo..', '..oMBMBo..', '.oBMBMBBo.', '.oBBMMBBo.', '.oEoBBoEo.', '.oEMBBMEo.', '..oMWMWo..', '...oooo...'],
  ['...o..........o...', '..oMo...oo...oMo..', '.oMMoo.oEEo.ooMMo.', 'oMBBMMoBMMoMMBBMMo', 'ooBBBMBBWWBBMBBooo', '..oooMBBBBMoooo...', '.....oMBBo........', '......ooo.........'],
  ['..................', '.......o..o.......', '...oo.oEEoEo.oo...', '..oMMooBMMBooMMo..', '.oMBBMBBWWBBMBBMo.', 'oMBooooBBBBooooBMo', 'ooo....oBBo....ooo', '........oo........'],
].map(rows => sprite(rows, batInk));

const chameleonFrames = chameleonInks.map(ink => [
  ['........oo...', '.......oLBo..', '..ooo.oLLWBo.', '.oLGo.oGLWBoo', 'oGDo.ooGGGGo.', 'oGoGGGLGGDo..', '.ooDDGGoDo...', '...o.o..o....'],
  ['........oo...', '.......oLBo..', '..ooo.oLLWBo.', '.oLGo.oGLWBoo', 'oGDo.ooGGGGo.', 'oGoGGGLGGDo..', '.ooDDGGoDo...', '....oo.oo....'],
].map(rows => sprite(rows, ink)));

const penguinFrames = [
  ['...oooo...', '..onnnno..', '.onwnwnoo.', '.onnwonyo.', '.onwwnno..', 'onwwwno...', 'onwwwwno..', '.onwwno...', '..oyoyo...', '...ooo....'],
  ['...oooo...', '..onnnno..', '.onwnwnoo.', '.onnwonyo.', '.onwwnno..', 'onwwwno...', 'onwwwwno..', '.onwwno...', '..ooyoyo..', '...o.oo...'],
  ['.............', '.............', '.............', '.............', '.............', '.......ooo...', '..ooooonnoo..', '.onnnnnwwnyo.', 'onwwwwwwwno..', '.ooyoonooo...'],
].map(rows => sprite(rows));

const axolotlFrames = [
  ['...oo...........', '...oRo...Ro.....', '..oRPo.oRPoo....', '.oRPHoRPHPPoo...', 'oPHHPPHWWWWPoooo', '.ooRPPWWoWWPHPPo', '...ooPHWWoWPPoo.', '.....ooRPPooo...', '.......ooo......'],
  ['..oo............', '..oRo....Ro.....', '..oRPo.oRPoo....', '.oRPHoRPHPPoo...', 'oPHHPPHWWWWPoo..', '.ooRPPWWoWWPHooo', '...ooPHWWoWPPPPo', '.....ooRPPooooo.', '.......ooo......'],
].map(rows => sprite(rows, axolotlInk));

const beachHermit = { type: 'hermit', x: 190, y: 148 };
const campBat = { type: 'bat', x: 281, y: 86, side: -1, range: 45, drop: 23 };
const trainBat = { type: 'bat', x: 177, y: 37, side: 1, range: 38, drop: 22 };
const gardenChameleon = { type: 'chameleon', x: 62, y: 68 };
const cabinPenguin = { type: 'penguin', x: 64, y: 78, otherX: 91, layer: 'window' };
const pondAxolotl = { type: 'axolotl', x: 241, y: 129 };

function capybaraNeighbor(p) {
  return pets.find(q => q !== p && q.on && Math.abs(q.y - p.y) <= 6 && Math.abs(q.x - p.x) <= 16);
}

const sceneAnimalKinds = {
  hermit: {
    name: '寄居蟹 壳壳', tip: '轻点让壳壳缩进壳里', duration: 2.5,
    pose(animal) {
      const { x, y } = animal.home, wave = animal.clock * .53, tucked = animal.age >= 0;
      const frame = tucked ? animal.age < 1.40 ? 2 : 3 : Math.floor(animal.clock * 9) % 2;
      return { x: x + Math.sin(wave) * 11, y: y + Math.sin(wave * 2) * .8,
        flip: Math.cos(wave) < 0, img: hermitFrames[frame], phase: ['walk','walk','shell','peek'][frame] };
    },
    ground(g, { x, y }) { groundShadow(x, y + 1, 11, g); },
  },
  bat: {
    name: '小蝙蝠 暮暮', tip: '轻点让暮暮飞一圈', duration: 3.2, interval: [27, 49],
    ready(clock) { return daylight(clock) < .46; },
    pose(animal) {
      const { x, y, side, range, drop } = animal.home;
      if (animal.age < 0) return { x, y, img: batFrames[0], phase: 'hang' };
      const p = animal.age / this.duration, arc = Math.sin(Math.PI * p);
      return { x: x + side * Math.sin(TAU * p) * range * arc,
        y: y + arc * drop + Math.sin(TAU * p) * 4,
        flip: side * (Math.sin(3 * Math.PI * p) > 0 ? 1 : -1) < 0,
        img: batFrames[1 + Math.floor(animal.age * 12) % 2], phase: 'flight' };
    },
  },
  chameleon: {
    name: '变色龙 卷卷', tip: '轻点看卷卷伸舌捕虫', duration: 3.3, interval: [15, 25],
    pose(animal, fx) {
      const { x, y } = animal.home, age = animal.age;
      const step = smooth01(age / .85) * (1 - smooth01((age - 2.2) / 1.1));
      const feet = y - step * 4;
      const walking = (age > 0 && age < .85) || age > 2.2;
      return { x: x + step * 11 + gardenTreeShift(feet, fx.petSway || 0), y: feet,
        img: chameleonFrames[animal.turn % 2][walking ? Math.floor(age * 8) % 2 : 0],
        phase: age < 0 ? 'perch' : walking ? 'creep' : age < 1.5 ? 'aim' : age < 1.91 ? 'tongue' : 'chew' };
    },
    detail(g, pose, animal) {
      const { x, y, phase } = pose, age = animal.age;
      px(g, x + (phase === 'aim' || phase === 'tongue' ? 4 : 3), y - 5, PAL.o);
      if (age < .91 || age > 1.91) return;
      const insectX = x + 14 + Math.sin(age * 16), insectY = y - 6 - Math.sin(age * 21);
      let flyX = insectX, flyY = insectY;
      if (phase === 'tongue') {
        const reach = smooth01((age - 1.5) / .13) * (1 - smooth01((age - 1.66) / .25));
        const tipX = lerp(x + 5, insectX, reach), tipY = lerp(y - 4, insectY, reach);
        townPixelLine(g, x + 5, y - 4, tipX, tipY, PAL.sp1);
        px(g, tipX, tipY, PAL.sp2);
        if (age >= 1.63) { flyX = tipX; flyY = tipY; }
      }
      if (age > 1.87) return;
      px(g, flyX, flyY, PAL.studyInk);
      px(g, flyX + (Math.floor(age * 24) % 2 ? 1 : -1), flyY - 1, PAL.w);
    },
  },
  penguin: {
    name: '小企鹅 圆圆', tip: '轻点看圆圆在雪地上滑行', duration: 2.6, interval: [15, 24],
    pose(animal) {
      const { x, y, otherX } = animal.home, age = animal.age, flip = animal.turn % 2 !== 0;
      const from = flip ? otherX : x, to = flip ? x : otherX;
      const walk = smooth01(age / .64) * .27, slide = smooth01((age - .64) / 1.56) * .73;
      const sliding = age >= .64 && age < 2.11;
      return { x: lerp(from, to, walk + slide), y: y - (!sliding && age >= 0 && age < .64 ? Math.floor(age * 11) % 2 : 0),
        flip, img: penguinFrames[sliding ? 2 : age >= 0 && age < .64 ? Math.floor(age * 10) % 2 : 0],
        phase: age < 0 ? 'snow' : age < .64 ? 'waddle' : sliding ? 'slide' : 'stand' };
    },
    ground(g, { x, y, phase, flip }, animal) {
      rect(g, x - 4, y - 1, 9, 1, PAL.m);
      if (phase === 'slide') {
        const side = flip ? 1 : -1;
        for (let i = 0; i < 4; i++) px(g, x + side * (5 + i * 2), y - 1 - Math.round((1 + Math.sin(animal.age * 14 + i)) * (i + 1) / 3), i % 2 ? PAL.Y : PAL.w);
      }
    },
  },
  axolotl: {
    name: '美西螈 露露', tip: '轻点让露露冒小泡泡', duration: 1.8,
    pose(animal) {
      const { x, y } = animal.home;
      const u = animal.clock % 10 / 10, p = clamp((u - .15) / .70, 0, 1) * TAU;
      const still = u <= .15 || u >= .85 || animal.age >= 0;
      return { x: x + Math.cos(p) * 11, y: y + Math.sin(p) * 5 + Math.sin(animal.clock * 1.9) * .7,
        flip: p > .01 && p < Math.PI - .01, img: axolotlFrames[Math.floor(animal.clock * (still ? 2 : 7)) % 2],
        phase: animal.age >= 0 ? 'bubble' : still ? 'float' : 'swim' };
    },
    ground(g, { x, y, phase }, animal) {
      g.save();
      g.globalAlpha = .52;
      farmOval(g, x, y + 1, 10, 2, PAL.pondDeep);
      if (phase === 'swim') rect(g, x - 8, y + 1, 16, 1, PAL.pondWater);
      g.restore();
    },
    detail(g, { x, y, phase }, animal) {
      const rise = phase === 'bubble' ? animal.age : animal.clock % 10 - 8.55;
      for (let i = 0; i < 2; i++) {
        const age = rise - i * .32;
        if (age < .06 || age > .85) continue;
        const bx = x + 4 + i * 4 + Math.sin(age * 6) * 1.4, by = y - 7 - age * 8;
        px(g, bx, by - 1, PAL.coastFoam); px(g, bx + 1, by, PAL.pondShallows); px(g, bx, by + 1, PAL.pondShallows);
      }
    },
  },
};

const wildAnimalMasks = new WeakMap();

function createSceneAnimals(placements) {
  return placements?.map(home => {
    const kind = sceneAnimalKinds[home.type];
    const animal = { home, kind, age: -1, clock: 0, turn: 0, wait: kind.interval ? rand(...kind.interval) : Infinity };
    animal.action = {
      name: kind.name,
      tip() { return animal.age < 0 ? kind.tip : '正在活动'; },
      activate() { if (animal.age < 0) animal.age = 0; },
      outline(g, fx) { drawSceneAnimal(g, animal, fx, true); },
    };
    return animal;
  }) ?? [];
}

function updateSceneAnimals(animals, dt, clock) {
  for (const animal of animals) {
    const { kind, home } = animal;
    if (animal.age < 0 || home.type !== 'hermit' && home.type !== 'axolotl') animal.clock += dt;
    if (animal.age >= 0) {
      animal.age += dt;
      if (animal.age >= kind.duration) {
        animal.age = -1;
        animal.turn++;
        animal.wait = kind.interval ? rand(...kind.interval) : Infinity;
      }
    } else if (kind.interval && (!kind.ready || kind.ready(clock)) && (animal.wait -= dt) <= 0) animal.age = 0;
  }
}

function cabinAnimalVisibleAt(x, y, fx) {
  const [left, right] = cabinCurtainOpening(smooth01(fx.environment.curtain.travel), y);
  return x >= Math.round(left) && x < Math.round(right) && cabinGlassPanes.some(([a, b, c, d]) => x >= a && x < c && y >= b && y < d);
}

function hitSceneAnimal(animal, x, y, fx) {
  if (animal.home.layer === 'window' && !cabinAnimalVisibleAt(x, y, fx)) return false;
  const pose = animal.kind.pose(animal, fx), { img, flip } = pose;
  const dx = x - Math.round(pose.x), dy = y - Math.round(pose.y) + img.height;
  const ix = (flip ? -dx - 1 : dx) + Math.floor(img.width / 2);
  if (ix < 0 || dy < 0 || ix >= img.width || dy >= img.height) return false;
  if (!wildAnimalMasks.has(img)) wildAnimalMasks.set(img, img.getContext('2d').getImageData(0, 0, img.width, img.height).data);
  return wildAnimalMasks.get(img)[(dy * img.width + ix) * 4 + 3] > 0;
}

function drawSceneAnimal(g, animal, fx, outline = false) {
  const pose = animal.kind.pose(animal, fx);
  const windowAnimal = animal.home.layer === 'window';
  g.save();
  if (windowAnimal) {
    g.beginPath();
    const curtain = smooth01(fx.environment.curtain.travel);
    for (const [left, top, right, bottom] of cabinGlassPanes) {
      if (!outline) g.rect(left, top, right - left, bottom - top);
      else for (let y = top; y < bottom; y++) {
        const [openLeft, openRight] = cabinCurtainOpening(curtain, y);
        const x0 = Math.max(left, Math.round(openLeft)), x1 = Math.min(right, Math.round(openRight));
        if (x1 > x0) g.rect(x0, y, x1 - x0, 1);
      }
    }
    g.clip();
  }
  if (!outline) animal.kind.ground?.(g, pose, animal);
  drawSpr(g, pose.img, pose.x, pose.y, pose.flip);
  if (!outline) animal.kind.detail?.(g, pose, animal);
  g.restore();
}
