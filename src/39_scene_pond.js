'use strict';

let pondRailLayer, pondFarmhouseMask;
const pondBridgeMasks = [];
const pondBridgeWalkHalf = 7;
const pondPierWalkTop = pondPierY + 7;

function drawPondBridgeMask(depth, start, paint) {
  const left = pondBridge.x - 25, top = start - 18;
  const layer = makeCanvas(51, depth - top + 1, { willReadFrequently: true });
  pondBridgeMasks.push(drawPetOccluder(pondRailLayer.g, layer, left, top, depth, g => {
    g.translate(-left, -top);
    paint(g);
  }));
}

function pondForeground(fx, pet, box) {
  return [...pondBridgeMasks, ...fx.environment.wheatMasks]
    .filter(mask => pet.y < mask.depth && petMaskIntersects(mask, box));
}

function pondWheatHoverOcclusion() {
  if (!pondFarmhouseMask) {
    const house = makeCanvas(W, H);
    drawPondFarmhouse(house.g);
    pondFarmhouseMask = { image: house.c };
  }
  return [pondFarmhouseMask, { image: casterHoverShape(POND.casters[0]) }, { image: casterHoverShape(pondScarecrow) }, ...pondBridgeMasks];
}

function projectPondPetDrag(point) {
  if (walkable(point.x, point.y)) return point;
  const bridgeReach = pondBridgeWalkHalf - 2;
  const bridgeX = clamp(point.x, pondBridge.x - bridgeReach, pondBridge.x + bridgeReach);
  const dryPoints = [{ x: point.x, y: pondPierY + 17 }, { x: point.x, y: pondPierWalkTop },
    { x: bridgeX, y: point.y }, { x: point.x, y: pondBridge.far + 5 }];
  const distance = spot => (spot.x - point.x) ** 2 + (spot.y - point.y) ** 2;
  return dryPoints.reduce((nearest, spot) =>
    walkable(spot.x, spot.y) && distance(spot) < distance(nearest) ? spot : nearest);
}

function drawPondSceneObjects(g, e, t, day, season) {
  if (!pondRailLayer) {
    pondRailLayer = makeCanvas(W, H);
    for (let i = 1; i < pondBridgeStops.length; i++) {
      const end = pondBridgeStops[i];
      for (let start = pondBridgeStops[i - 1]; start < end; start += 5) {
        const stop = Math.min(end, start + 5);
        drawPondBridgeMask(stop, start, target => drawPondBridgeRailSpan(target, start, stop));
      }
    }
    for (const y of pondBridgeStops) drawPondBridgeMask(y, y, target => drawPondBridgePosts(target, y));
    drawPondPierFence(pondRailLayer.g);
    drawPondLantern(pondRailLayer.g);
  }
  drawPondDragonflyRipple(g, e.dragonflyRipple);
  drawPondShoals(g, e, t, day);
  drawPondFrogRipples(g, e, t);
  drawPondLotuses(g, t, e.barkSway, e.frogLandings, season);
  drawPondFishingWater(g, e.fishing, t);
  drawPondWheel(g, -e.wheelTravel, e.wheelSpeed / .94, t);
  drawPondWheelSpills(g, e, t);
  drawPondMooredBoat(g, t, e.barkSway);
  drawPondEgret(g, e.egret, t);
  drawPondReeds(g, t, e.barkSway, pondDragonflyReed, e.reedLoad);
  drawPondWillow(g, t, e.barkSway, season);
  if(season.winter<.32)drawCampDragonfly(g, e.dragonfly, t);
  if (!(fx.moment?.playing && fx.moment.def.id==='feed-field-bird' && fx.moment.age>=fx.moment.def.duration*.56)) {
    drawPondFieldBird(g,e.fieldBird,t);
  }
  g.drawImage(pondRailLayer.c, 0, 0);
  drawPondFishingRod(g, e.fishing, t);
  drawPondFishOnDeck(g, e.fishing);
  for (const stool of pondStools) drawPondStool(g, stool);
  drawPondOilLamp(g, e.oilLampGlow, t);
  drawPondFishBasket(g, e.fishInBasket);
  drawPondLeafTray(g, t, e.barkSway);
}

function pondWheelHit(x, y) {
  const { x: cx, y: cy, rx, ry, water } = pondWheel;
  return ((x - cx - 1) / (rx + 4)) ** 2 + ((y - cy) / (ry + 2)) ** 2 <= 1 ||
    (Math.abs(x - cx) <= 15 && y >= cy + 8 && y <= water + 6) ||
    pondInletHit(x, y) ||
    (x >= cx + 10 && x <= pondTroughEnd && y >= pondTroughY(x) - 1 && y <= pondTroughY(x) + 4);
}

function pondWillowCovers(x, y) {
  return !!POND.casters[0].own[y * W + x];
}

function pondWheatHit(x, y) {
  return y >= pondWheatTop[x] && y < pondFieldBottom(x) && !pondWillowCovers(x, y);
}

function drawPondFront(g, fx, byId, t) {
  drawPondCookSmoke(g, fx);
  const bird = fx.environment.fieldBird;
  if (bird.asleep) drawSleepZ(g, bird, t);
}

const POND = {
  id: 'pond', name: '夏日荷塘', seed: 83, pageBg: '#568579',
  animals: [pondAxolotl],
  rain: false, wind: false, daynight: true, groundY: 82,
  skyGradient: { dry: FARM.skyGradient.dry, wet: FARM.skyGradient.dry, y1: 73 },
  paintClouds: paintPondClouds,
  horizon(x) { return Math.min(pondRidge(x, 0), pondRidge(x, 1), pondRidge(x, 2)); },
  flies: [104, 151], flyCount: 15,
  nightC: { lt: '#ffd98a', A: '#ffc991', pondDeep: '#254353', pondWater: '#2b575f', pondShallows: '#3b636b' },
  environment: { create: createPondEffects, update: updatePondEffects, ground: drawPondGroundEffects,
    front: drawPondFront, glow: drawPondHouseLights,
    petForeground: pondForeground, posePet: posePondFishingPet, petLift: pondCatchPetLift, drawPetAccessory: drawPondFishingPet },
  casters: [{ id: 'willow', y: pondWillow.y }, { id: 'pierFence', y: pondPierY + 1 },
    { id: 'lantern', y: pondLantern.foot }, { id: 'wheelFrame', y: pondWheel.water + 5 }, ...pondStools, pondBasket, pondLeafTray,
    pondFishingStand, pondScarecrow, pondOilLamp],
  petOcclusion: {},
  npcSprites: { frog: pondFrogSprite, cicada: pondCicadaSprite },
  seats: pondStoolSeats,
  actions: [pondFishingAction, pondOilLampAction],
  subs: { wind: ['麦浪起伏', '风停了'] },
  stream: false,
  walkBehind: true,
  projectPetDrag: projectPondPetDrag,
  walk: { x0: 8, y0: pondFieldWalkTop, x1: 313, y1: 174 },
  obstacles: [
    // Continue the narrow crossing past the last posts before allowing a turn onto the pier.
    { x: 0, y: 93, w: pondBridge.x - pondBridgeWalkHalf, h: pondPierWalkTop - 96 },
    { x: pondBridge.x + pondBridgeWalkHalf, y: 93, w: W - pondBridge.x, h: pondPierWalkTop - 96 },
    ...pondStools.map(({ x, y }) => ({ x: x - 6, y: y - 3, w: 12, h: 1 })),
    { x: pondBasket.x - 5, y: pondBasket.y - 3, w: 10, h: 1 },
    { x: pondLeafTray.x - 10, y: pondLeafTray.y - 3, w: 20, h: 1 },
    { x: pondFishingStand.x - 2, y: pondFishingStand.y - 2, w: 4, h: 0 },
    { x: pondOilLamp.x - 3, y: pondOilLamp.y - 2, w: 6, h: 0 },
    { x: pondScarecrow.x - 1, y: pondScarecrow.y - 3, w: 2, h: 1 },
    { x: pondTroughEnd - 4, y: pondInletTop, w: 8, h: pondInletBottom - pondInletTop },
  ],
  lights: [
    { x: pondLantern.x, y: pondLantern.top + 6, r: 47, rx: 46, ry: 37, halo: true, haloA: .27, dark: true, soft: true },
    { x: pondOilLamp.x + 1, y: pondOilLamp.y - 5, r: 39, rx: 39, ry: 29, halo: true, haloK: .88, haloA: .42, a: .98,
      dark: true, soft: true, flicker: true, strength: fx => fx.environment.oilLampGlow },
    ...pondFarmhouseWindows.map(w => ({ x: w.x + 2, y: w.y + 2, r: 10, rx: 10, ry: 8, a: .38,
      halo: true, haloA: .17, dark: true, soft: true, strength: fx => fx.environment.houseLight * w.level })),
  ],
  hitShapes: {
    wheel: pondWheelHit,
    boat: pondBoatHit,
    fieldBird: pondFieldBirdHit,
    cicada: () => false, // The insects are hit as NPCs. No fallback area on the tree.
    wind(x, y) { return pondWheatHit(x, y) && (freeMode() || !activePet() || y < pondFieldWalkTop); },
    frogs(x, y) {
      return itemById.frogs.npcs.some((frog, i) => {
        const pad = frog.pondRoute?.pad ?? pondFrogPads[i];
        return !frog.pondLeap && Math.abs(x - frog.x) <= pad[2] && Math.abs(y - frog.y) <= 4;
      });
    },
    thunder(x, y) { return x >= 179 && y < 66 && skyPixels[(y * W + x) * 4 + 3] === 0; },
    firefly(x, y) { return x >= 99 && x < 155 && y >= 124 && y < 151 && !pondWillowCovers(x, y); },
    cricket(x, y) { return x >= 59 && x <= 99 && y >= 127 && y < 154 && x < pondBankEdge(y) + 4 && !pondWillowCovers(x, y); },
  },
  walkTargetHover: { wind: pondWheatHit },
  hoverShapes: {
    wheel(g, it, fx) { drawPondStoneInlet(g, 0, 0); drawPondWheel(g, -fx.environment.wheelTravel); },
    boat(g, it, fx, t) { drawPondBoat(g, pondBoatPose(t, fx.environment.barkSway)); },
    fieldBird(g, it, fx, t) { drawPondScarecrow(g); drawPondFieldBird(g, fx.environment.fieldBird, t); },
    cricket(g) { drawPondReeds(g, 0, 0); },
    wind: drawPondWheatShape,
  },
  hoverOcclusion: { wind: pondWheatHoverOcclusion, boat: () => [{ image: casterHoverShape(POND.casters[1]) }] },
  paint(g, R, dry, only) {
    if (only === 'willow') { drawPondWillow(g); return; }
    if (only === 'pierFence') { drawPondPierFence(g); return; }
    if (only === 'lantern') { drawPondLantern(g); return; }
    if (only === 'wheelFrame') { drawPondWheel(g, 0); return; }
    const stool = pondStools.find(stool => stool.id === only);
    if (stool) { drawPondStool(g, stool); return; }
    if (only === pondBasket.id) { drawPondFishBasket(g); return; }
    if (only === pondLeafTray.id) { drawPondLeafTray(g); return; }
    if (only === pondFishingStand.id) { drawPondFishingStand(g); return; }
    if (only === pondScarecrow.id) { drawPondScarecrow(g); return; }
    if (only === pondOilLamp.id) { drawPondOilLamp(g); return; }
    drawPondDistance(g);
    drawPondFields(g);
    drawPondGround(g);
    drawPondBridgeDeck(g);
    drawPondPier(g);
    drawPondPropContacts(g);
    mapContact(g, pondFishingStand.x, pondFishingStand.y, 5, 2, PAL.studyFloorShade, PAL.pondBark);
    if (only === 'mask') drawPondScarecrow(g);
  },
  overlay(g, layer, { fx, t, dn }) {
    if (layer === 'front') {
      const deposit = drawPondFishDeposit(g, fx.environment.fishing);
      const notes = drawPondCatchNotes(g, fx.environment.fishing);
      return drawPondBasketSniffs(g, pets, t) || deposit || notes;
    }
    if (layer !== 'back') return false;
    const e = fx.environment;
    drawPondLaundry(g, t, e.barkSway);
    drawPondScarecrowStake(g);
    drawPondWaterMotion(g, e, t);
    drawPondStoneInlet(g, t, e.wheelSpeed / .94);
    drawPondWheat(g, e, t, dn.season);
    drawPondScarecrow(g);
    drawPondSceneObjects(g, e, t, dn.day, dn.season);
    return true;
  },
  sources: [
    { id: 'frogs', name: '荷塘蛙鸣', x: 145, y: 112, r: 84, base: .6, bed: [], accents: [{ type: 'croak', every: 1.9 }], color: '#a7f070',
      npc: { kind: 'frog', at: pondFrogPads.map(([x, y]) => [x, y]), perch: true }, ripple: false, tip: ['点击让它们入睡', '点击叫醒它们'] },
    { id: 'cicada', name: '树上蝉鸣', x: leanPondWillowX(54, 125), y: 125, r: 74, base: .5, bed: ['cicada'], accents: [], color: '#a49476',
      present: fx => fx.season.summer >= .5,
      npc: { kind: 'cicada', at: [[52, 119], [57, 138]].map(([x, y]) => [leanPondWillowX(x, y), y]), perch: true },
      ripple: false, fade: .6, tip: ['点击让蝉停下来', '点击让蝉叫起来'] },
    { id: 'wheel', name: '灌溉水车', x: pondWheel.x, y: pondWheel.y, r: 96, base: .6, bed: ['wheel'], accents: [{ type: 'wheel', every: .85 }],
      color: '#41a6f6', fade: 1.4, ripple: false, tip: ['点击让水车停下', '点击让水车转起来'] },
    { id: 'boat', name: '木船碰桩', x: pondBoat.x, y: pondBoat.y, ambient: true, base: .46, bed: [], accents: [],
      color: '#c9a26b', fade: .65, tip: ['点击关闭船舷轻响', '点击开启船舷轻响'] },
    { id: 'fieldBird', name: '麦田鸟鸣', x: pondScarecrow.x + 6, y: pondScarecrow.y - 21, r: 75, base: .52,
      bed: [], accents: [{ type: 'bird', every: 5.8 }], color: '#8ccbf0', fade: .45, ripple: false,
      tip: ['点击让小鸟睡觉', '点击叫醒小鸟'] },
    { id: 'wind', name: '麦田风浪', x: 160, y: 72, ambient: true, base: .45, bed: ['wind'], accents: [], color: '#94b0c2',
      fade: .9, tip: ['点击让风停下', '点击起风'] },
    { id: 'cricket', name: '草丛蟋蟀', x: 78, y: 142, r: 54, base: .55, bed: [], accents: [{ type: 'cricket', every: .7 }], color: '#a7f070',
      fade: .2, ripple: false, tip: ['点击让虫子安静', '点击让虫子叫起来'] },
    { id: 'thunder', name: '远处雷声', x: 270, y: 42, ambient: true, base: .6, bed: [], accents: [{ type: 'thunder', every: 13 }],
      color: '#94b0c2', fade: 1.5, tip: ['点击让雷声远去', '点击听远处的雷'] },
    { id: 'firefly', name: '萤火虫', x: 126, y: 137, ambient: true, base: .3, bed: ['shimmer'], accents: [], color: '#ffcd75',
      fade: 1.2, tip: ['点击让萤火虫飞走', '点击招来萤火虫'] },
  ],
  pets: scenePetSpawns([96, 168], [244, 164], [65, 172], [278, 168],
    [39, 173], [120, 172], [186, 165], [222, 171], [201, 173]),
};
SCENES.push(POND);
