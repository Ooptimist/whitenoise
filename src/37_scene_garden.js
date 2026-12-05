'use strict';
/* ---------- 场景六：樱花庭院 ---------- */
/* 春日型石灯笼：基座、竿、中台、火袋（中间是灯窗）、笠、冠 */
function stoneLantern(g, cx, baseY) {
  rect(g, cx - 7, baseY - 3, 14, 3, PAL.gardenStoneDark);
  rect(g, cx - 6, baseY - 3, 12, 1, PAL.gardenStoneLight);
  rect(g, cx - 4, baseY - 5, 8, 2, PAL.gardenStone);
  rect(g, cx - 2, baseY - 14, 5, 9, PAL.gardenStone);
  rect(g, cx - 2, baseY - 13, 1, 7, PAL.gardenStoneLight);
  rect(g, cx + 2, baseY - 14, 1, 9, PAL.gardenStoneDark);
  rect(g, cx - 6, baseY - 17, 13, 3, PAL.gardenStoneDark);
  rect(g, cx - 5, baseY - 17, 11, 1, PAL.gardenStoneLight);
  rect(g, cx - 5, baseY - 25, 11, 8, PAL.gardenStone);
  rect(g, cx - 4, baseY - 24, 8, 6, PAL.gardenStoneDark);
  rect(g, cx - 3, baseY - 23, 5, 4, PAL.lt);
  rect(g, cx + 3, baseY - 24, 2, 6, PAL.gardenStoneDark);
  for (let row = 0; row < 5; row++) {
    const half = [2, 4, 5, 7, 9][row];
    rect(g, cx - half, baseY - 30 + row, 2 * half + 1, 1, row === 4 ? PAL.gardenStoneDark : PAL.gardenStone);
    if (row < 4) px(g, cx - half + 1, baseY - 30 + row, PAL.gardenStoneLight);
  }
  rect(g, cx - 1, baseY - 33, 3, 3, PAL.gardenStone);
}

function gardenShishiPose(it) {
  const cycle = it.def.knock, phase = it.kph;
  const active = it.on && it.vis > .1;
  let th;
  if (!active) th = -12;
  else if (phase < .44) th = 112;
  else if (phase < 1.2) th = lerp(112, -12, smooth01((phase - .44) / .76));
  else if (phase < cycle - .46) th = lerp(-12, -5, (phase - 1.2) / (cycle - 1.66));
  else th = lerp(-5, 112, ((phase - cycle + .46) / .46) ** 2);
  const angle = th * Math.PI / 180, dx = Math.sin(angle), dy = -Math.cos(angle);
  return {
    dx, dy, x: 182 + dx * 14, y: 104 + dy * 14,
    filling: active && th < 0,
    pouring: active && (phase < .36 || (phase > cycle - .46 && th > 58)),
    splash: active && phase < .44 ? phase : null,
  };
}

const gardenShishiMotion = { x: 176, y: 85, depth: 118, layer: makeCanvas(35, 32, { willReadFrequently: true }) };
const gardenSakuraMotion = makeCanvas(114, 103, { willReadFrequently: true });

function drawGardenShishi(g, it, t) {
  const { x, y, depth, layer } = gardenShishiMotion;
  return drawPetOccluder(g, layer, x, y, depth, motion => {
    motion.save();
    motion.translate(-x, -y);
    paintGardenShishi(motion, it, t);
    motion.restore();
  });
}

function paintGardenShishi(g, it, t) {
  const pose = gardenShishiPose(it), { x, y, dx, dy } = pose;
  if (pose.filling) {
    townPixelLine(g, 178, 86, Math.round(x), Math.round(y), PAL.gardenShallows);
    px(g, Math.round(lerp(178, x, .5)), 87 + Math.floor(t * 12) % 3, PAL.L);
  }
  if (pose.pouring) {
    const middleX = Math.round(lerp(x, 199, .58)), middleY = Math.round(lerp(y, 114, .34));
    townPixelLine(g, Math.round(x), Math.round(y), middleX, middleY, PAL.gardenShallows);
    townPixelLine(g, middleX, middleY, 199, 114, PAL.gardenWater);
    for (let i = 0; i <= 8; i++) {
      const travel = (i + (t * 24 % 1)) / 9;
      const xx = lerp(x, 199, travel), yy = lerp(y, 114, travel * travel);
      px(g, Math.round(xx), Math.round(yy), (i + Math.floor(t * 8)) % 3 ? PAL.gardenShallows : PAL.L);
    }
  }
  rod(g, 182 - dx * 3, 104 - dy * 3, x, y, PAL.bb2, PAL.gardenMossLight);
  px(g, Math.round(x), Math.round(y), PAL.gardenMossDark);
  if (pose.filling) px(g, Math.round(x), Math.round(y) - 1, PAL.gardenWater);
  px(g, Math.round(182 + dx * 7), Math.round(104 + dy * 7), PAL.gardenMossDark);
  px(g, 182, 104, PAL.o);
  if (pose.splash !== null) {
    const age = pose.splash, reach = age * 18;
    if (age < .22) {
      px(g, Math.round(198 - reach), Math.round(113 - Math.sin(age * 13) * 2), PAL.L);
      px(g, Math.round(199 + reach), Math.round(113 - Math.sin(age * 12) * 3), PAL.gardenShallows);
    }
    px(g, Math.round(198 - reach / 2), 115, PAL.gardenShallows);
    px(g, Math.round(200 + reach), 115, PAL.gardenWater);
  }
}

/* 风铃：檐下吊着的小玻璃铃，下面坠着一张纸片，风大就晃 */
function furin(g, x, y, t, wind, excite) {
  rect(g, x, y, 1, 3, PAL.n);
  rect(g, x - 2, y + 3, 5, 1, PAL.c); rect(g, x - 1, y + 4, 3, 2, PAL.w);
  px(g, x - 2, y + 4, PAL.c); px(g, x + 2, y + 4, PAL.c);
  const sw = Math.round(Math.sin(t * 1.9) * (wind * 2 + excite * 1.5));
  rect(g, x + sw, y + 6, 1, 2, PAL.n);
  rect(g, x - 1 + sw, y + 8, 3, 6, PAL.w);
  px(g, x + sw, y + 9, PAL.P);
}

function koi(g, k, t) {
  const c1 = [PAL.e, PAL.w, PAL.o][k.kind], c2 = [PAL.w, PAL.r, PAL.y][k.kind], d = Math.cos(k.a) >= 0 ? 1 : -1;
  const x = Math.round(k.x), y = Math.round(k.y);
  rect(g, x - 2, y, 5, 1, c1);
  px(g, x + d * 2, y, c2);
  px(g, x - d * 3, y - (Math.sin(t * 8 + k.a) > 0 ? 1 : 0), c2);
  if (k.kind !== 1) px(g, x - 1, y + 1, c1);
  px(g, x - d * 1, y - 1, c2);
}

const GARDEN = {
  id: 'garden', name: '樱花庭院', seed: 67, pageBg: '#7f8fae',
  animals: [gardenChameleon],
  rain: true, wind: false, wetBg: true,
  daynight: true, groundY: 73,
  skyGradient: FARM.skyGradient,
  paintClouds: FARM.paintClouds,
  horizon: gardenRidge,
  environment: {
    create: createGardenEffects, update: updateGardenEffects,
    ground(g, fx, byId, t, dn) {
      drawGardenSandShadow(g, fx, byId, t, dn);
      drawGardenGateLight(g, fx, byId, t, dn);
      drawGardenShojiSpill(g, fx, dn);
    },
    glow(g, fx, byId, t, dn) {
      drawGardenPaperGlow(g, fx, t, dn);
      drawGardenShojiInteriorGlow(g, fx, dn);
    },
  },
  /* 石灯笼的灯窗：夜里是暖黄的 */
  nightC: { lt: '#ffd98a' },
  casters: [
    { id: 'tree', y: 98 }, { id: 'fence', y: 86 }, { id: 'tea', y: 89 }, { id: 'lantern', y: 124 },
    { id: 'shishi', y: gardenShishiMotion.depth },
    { id: gardenBench.id, y: gardenBench.y }, { id: gardenRainChain.id, y: gardenRainChain.y },
    { id: gardenTanuki.id, y: gardenTanuki.y }, { id: gardenBasket.id, y: gardenBasket.y },
    { id: gardenRake.id, y: gardenRake.y },
    ...gardenStoneCasters,
  ],
  petOcclusion: { tree(g, sway) { drawGardenSakura(g, sway); } },
  seats: gardenBenchSeats,
  npcSprites: { gardenBlueBird: gardenBirdSprite, gardenAmberBird: gardenBirdSprite, frog: gardenFrogSprite },
  hoverCasters: { wind: 'tree', knock: 'shishi' },
  hitShapes: {
    rain(x, y) { return y < 75 && skyPixels[(y * W + x) * 4 + 3] === 0; },
    wind(x, y) { return fx.gardenTreeMask ? petMaskContains(fx.gardenTreeMask, x, y) : gardenCasterHit('tree', x, y); },
    birds(x, y, it) { return it.npcs.some(n => Math.abs(x - n.x) < 6 && y >= n.y - 8 && y <= n.y + 1); },
    frogs(x, y) { return inGardenPond(x, y); },
    stream(x, y) {
      const [a, b] = gardenBrook(y);
      return y >= 86 && x >= a && x <= b;
    },
  },
  hoverShapes: {
    stream(g) { g.fillStyle = PAL.w; g.fill(gardenBrookClip); },
    frogs(g) { g.fillStyle = PAL.w; g.fill(gardenPondClip); },
    wind(g, it, fx, t) { drawGardenSakura(g, fx.petSway || 0, t, it.vis, fx.season); },
    chime(g, it, fx, t) { furin(g, 252, 66, t, fx.windI, it.excite); },
    kettle: drawGardenKettle,
    rainChain(g) { drawGardenRainChain(g); },
    eveningInsects: drawGardenInsectReeds,
  },
  actions: [
    {
      name: '木格障子门',
      hit(x, y) {
        const door = gardenShoji;
        return x >= door.x - 1 && x <= door.x + door.w && y >= door.y - 1 && y < door.y + door.h;
      },
      tip: fx => fx.environment.shoji.open ? '拉上障子门' : '拉开障子门',
      activate(fx) { const door = fx.environment.shoji; door.open = !door.open; },
      outline(g, fx) { drawGardenShoji(g, fx.environment.shoji.travel); },
    },
    {
      name: '廊下茶盘', hit: (x, y) => x >= 263 && x <= 281 && y >= 69 && y <= 80,
      tip: fx => fx.environment.teaGuests.every(Boolean) ? '两只茶杯都在用' : '倒一杯茶',
      activate(fx) { pourGardenTea(fx.environment); },
      outline(g, fx) { drawGardenTeaTray(g, fx.environment); },
    },
    {
      name: '池畔鱼食', hit: (x, y) => x >= 104 && x <= 118 && y >= 123 && y <= 130,
      tip: () => '喂锦鲤',
      activate(fx) {
        if (fx.environment.feed) return;
        fx.environment.feed = 6;
        fx.environment.feedSound = false;
      },
      outline(g) { drawGardenFeeder(g); },
    },
  ],
  subs: { rain: ['庭院听雨', '落樱庭院'] },
  /* 小溪是场景自己画的，不用引擎那条横贯画面的水流 */
  stream: false,
  koi: gardenPond,
  walk: { x0: 6, y0: 89, x1: 314, y1: 174 },
  walkBehind: true,
  obstacles: [
    { x: 40, y: 94, w: 14, h: 5 }, { x: 209, y: 119, w: 10, h: 5 },
    { x: 177, y: 113, w: 9, h: 5 }, { x: 167, y: 114, w: 3, h: 4 },
    { x: gardenBench.x - 13, y: gardenBench.y - 4, w: 26, h: 4 },
    { x: gardenRainChain.x - 7, y: gardenRainChain.y - 4, w: 14, h: 4 },
    { x: gardenFeeder.x - 5, y: gardenFeeder.y - 2, w: 10, h: 2 },
    { x: gardenTanuki.x - 5, y: gardenTanuki.y - 3, w: 10, h: 4 },
    { x: gardenBasket.x - 4, y: gardenBasket.y - 3, w: 9, h: 4 },
    { x: gardenRake.x - 5, y: gardenRake.y - 2, w: 11, h: 3 },
    ...gardenWaterObstacles(133, 172, gardenPondSpan),
    ...gardenWaterObstacles(86, 115, gardenBrook),
    ...gardenWaterObstacles(131, 179, gardenBrook),
  ],
  lights: [
    { x: 214, y: 115, r: 49, rx: 49, ry: 30, halo: true, haloA: .23, dark: true, soft: true },
    { x: 278, y: 74, r: 44, halo: true, haloA: 0.2, dark: true, item: 'kettle' },
    { ...gardenPaperLamp, r: 21, rx: 21, ry: 16, halo: true, haloA: .19, a: .58, dark: true, soft: true },
  ],
  paint(g, R, dry, only) {
    const stone = gardenStoneCasters.find(item => item.id === only);
    if (stone) { gardenRock(g, ...stone.stone, !dry); return; }
    const all = !only, mask = only === 'mask';
    const on = id => all || mask || only === id;
    if (all || mask) {
      drawGardenDistance(g);
      drawGardenBanks(g, R, dry);
      drawGardenFeeder(g);
      drawGardenPlanting(g);
      drawGardenGateView(g);
    }
    if (on('fence')) drawGardenFence(g);
    if (all || mask) {
      drawGardenInsectReeds(g);
      drawGardenFlowerBorder(g);
      mapContact(g, gardenTanuki.x, gardenTanuki.y, 8, 2, PAL.gardenSandShade, PAL.gardenStoneDark);
      mapContact(g, gardenBasket.x, gardenBasket.y, 7, 2, PAL.gardenMossDark, PAL.gardenMossDark);
      mapContact(g, gardenRake.x, gardenRake.y, 7, 2, PAL.gardenSandShade, PAL.gardenSandShade);
    }
    if (on('tea')) {
      drawGardenTea(g);
      drawGardenShoji(g);
    }
    if (all || mask) {
      drawGardenEntry(g);
      drawGardenPaperLamp(g);
    }
    if (on(gardenBench.id)) drawGardenBench(g);
    if (on(gardenRainChain.id)) drawGardenRainChain(g);
    if (on(gardenTanuki.id)) drawGardenTanuki(g);
    if (on(gardenBasket.id)) drawGardenBasket(g);
    if (on(gardenRake.id)) drawGardenRake(g);
    if (only === 'tree') drawGardenSakura(g);
    if (on('lantern')) stoneLantern(g, 214, 124);
    if (on('shishi')) {
      /* 鹿威子固定的部分：垫底的石头、架子、引水的竹笕，和被敲的那块石头（竹筒每帧在动，见 overlay） */
      gardenRock(g, 182, 117, 12, 6);
      rect(g, 181, 96, 2, 20, PAL.B); rect(g, 181, 96, 1, 20, PAL.T);
      rect(g,181,96,2,1,PAL.seasonShishiPost);
      rect(g, 168, 84, 2, 32, PAL.B); rect(g, 168, 84, 1, 32, PAL.T);
      rect(g,168,84,11,2,PAL.bb1);
      rect(g,168,84,11,1,PAL.seasonShishiBamboo);
      px(g,178,85,PAL.bb2);
      gardenRock(g, 197, 113, 7, 5);
    }
  },
  overlay(g, layer, env) {
    const { t, fx, byId, dn } = env;
    if (layer === 'back') {
      const wind = byId.wind.vis;
      fx.gardenTreeMask = drawPetOccluder(g, gardenSakuraMotion, 0, 0, 98,
        tree => drawGardenSakura(tree, fx.petSway || 0, t, wind, dn.season));
      drawGardenPondMotion(g, fx, t);
      drawGardenBrookMotion(g, fx, byId.stream);
      drawGardenFeed(g, fx.environment.feed);
      drawGardenVerandaProps(g, t, wind);
      drawGardenTeaTray(g, fx.environment, t);
      if (gardenShojiGap(fx.environment.shoji.travel)) drawGardenShoji(g, fx.environment.shoji.travel);
      drawGardenBasketCloth(g, t, wind);
      drawGardenPlaque(g, gardenPlaqueSway(t, wind));
      drawGardenTanukiDrip(g, fx.environment.tanukiDrop, fx.rainI);
      drawGardenChainWater(g, fx.environment);
      fx.gardenShishiMask = drawGardenShishi(g, byId.knock, t);
      furin(g, 252, 66, t, fx.windI, byId.chime.excite);
      if (byId.kettle.on && byId.kettle.vis > 0.5) { px(g, 289, 75, PAL.e); px(g, 287, 75, PAL.r); }
      drawGardenButterfly(g, fx.environment.butterfly, t);
      return true;
    }
    if (layer === 'glow') {
      drawGardenTeaGlow(env.raw, Math.min(env.dn.lit, byId.kettle.vis));
    }
    if (layer === 'front') {
      drawGardenWeather(g, fx);
      drawGardenMaple(g, t, byId.wind.vis, dn.season.winter);
      drawGardenTanukiSniffs(g, fx.environment.sniff);
      return true;
    }
  },
  sources: [
    { id: 'chime', name: '檐下风铃', x: 252, y: 72, r: 44, base: 0.6, bed: [], accents: [{ type: 'chime', every: 5 }], color: '#73eff7', hit: { x: 242, y: 62, w: 20, h: 22 }, fade: 0.8, tip: ['点击让风铃安静', '点击让风铃响起来'] },
    { id: 'knock', name: '鹿威子', x: 182, y: 104, r: 48, base: 0.6, bed: [], accents: [], knock: 4.6, knockAcc: 'tok', ripple: false, color: '#a7c74f', hit: { x: 164, y: 80, w: 36, h: 38 }, fade: 0.3, tip: ['点击让它停下', '点击让它敲响'] },
    { id: 'stream', name: '庭中小溪', x: 196, y: 132, seg: [200, 88, 189, 178], r: 40, base: 0.55, bed: ['stream'], accents: [], color: '#41a6f6', hit: { x: 178, y: 88, w: 26, h: 90 }, fade: 0.7, tip: ['点击让溪水停住', '点击让溪水流起来'] },
    { id: 'birds', name: '枝头小鸟', x: 48, y: 58, r: 50, base: 0.6, bed: [], accents: [{ type: 'bird', every: 3.8 }], color: '#73c7ff', npc: { kind: 'bird', at: gardenBirdStarts }, tip: ['点击让它们入睡', '点击叫醒它们'] },
    { id: 'frogs', name: '池塘蛙鸣', x: 100, y: 150, r: 48, base: 0.55, bed: [], accents: [{ type: 'croak', every: 2.8 }], color: '#a7f070', npc: { kind: 'frog', at: gardenPads.slice(0, 2).map(([x, y]) => [x, y]) }, tip: ['点击让它们入睡', '点击叫醒它们'] },
    { id: 'kettle', name: '茶室煮水', x: 290, y: 72, r: 50, base: 0.5, bed: [], accents: [{ type: 'kettle', every: 11 }], color: '#c9d3d9', hit: { x: 283, y: 61, w: 12, h: 15 }, fade: 0.3, steam: [285, 63], tip: ['点击把水壶离火', '点击煮水'] },
    { id: 'wind', name: '落樱与风', x: 60, y: 60, ambient: true, base: 0.45, bed: ['wind'], accents: [], color: '#94b0c2', fade: 0.9, hit: { x: 0, y: 8, w: 100, h: 84 }, tip: ['点击让风停下', '点击起风'] },
    { id: 'rain', name: '庭院雨声', x: 151, y: 37, ambient: true, base: .54, bed: ['rain'], accents: [], defaultOn: false,
      color: '#94b0c2', fade: 1.1, tip: ['点击让雨停下', '点击下雨'] },
    { id: 'rainChain', name: '雨链滴水', x: gardenRainChain.x, y: gardenRainChain.basin, r: 135, base: .48, bed: [], accents: [],
      color: '#c9a26b', ripple: false, activeWhen: fx => fx.rainI > .23,
      hit: { x: 298, y: 65, w: 13, h: 43 }, tip: ['关闭石钵滴水', '打开石钵滴水'] },
    { id: 'eveningInsects', name: '竹篱暮虫', x: gardenInsects.x, y: gardenInsects.y, r: 100, base: .28, bed: [],
      accents: [{ type: 'cricket', every: 7.8 }], color: '#8fa171', ripple: false,
      activeWhen: (fx, state) => daylight(state.clock) < .48 && fx.rainI < .28,
      hit: { x: 140, y: 85, w: 13, h: 8 }, tip: ['关闭暮虫声', '打开暮虫声'] },
  ],
  pets: scenePetSpawns([150, 112], [256, 150], [86, 123], [218, 156],
    [33, 160], [125, 117], [230, 116], [290, 166], [265, 170]),
};
SCENES.push(GARDEN);
