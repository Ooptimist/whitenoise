'use strict';
/* ---------- 场景九：列车车厢（室内，车窗外是往后退的风景） ---------- */
const TRAIN_WIN = [[12, 34, 86, 50], [110, 34, 86, 50], [208, 34, 48, 50]];

const CARRIAGE = {
  id: 'train', name: '列车车厢', seed: 97, pageBg: '#5d6673',
  animals: [trainBat],
  /* 雨是「天气」：打在车窗上。列车开不开由「轨道哐当」这个声源决定 */
  rain: false, wind: false, wetBg: true,
  weather: 'rain',
  daynight: true, groundY: 152, indoor: true, nightMax: 0.6,
  nightC: Object.assign(
    dimAll(['tr1', 'tr2', 'tr3', 'tr4', 'se1', 'se2', 't', 'r', 'x', 'e', 'b', 'q', 'z', 'T', 'B',
      'trCarpet', 'trCarpetLight', 'trCarpetDark', 'trFloor', 'trFloorLight', 'trFloorDark',
      'trSeatLight', 'trSeatDark', 'trCream', 'trCreamShade', 'trGlassDark', 'trPole', 'trPoleLight', 'trWire'], 0.72),
    dimAll(['trRim', 'trHaze', 'trFar', 'trFarDeep', 'trWetHaze', 'trWetFar', 'trWetDeep',
      'trFieldA', 'trFieldB', 'trFieldC', 'trHedge', 'trHedgeDark', 'trHedgeLight',
      'trGrass', 'trGrassLight', 'trGrassDark', 'trWater', 'trWaterLight'], 0.4),
    dimAll(['trPlaster', 'trPlasterShade', 'trTimber', 'trRoof', 'trRoofLight', 'trRoofDark',
      'trBarn', 'trBarnShade', 'trChurch', 'trRoad', 'trRoadShade'], 0.45),
    { A: '#ffd98a' }),
  /* 连续天空：玻璃在 mask 里是透明的，这三档颜色直接按 y 插值，不起抖动 */
  skyGradient: { dry: ['E', 'Z', 'V'], wet: ['k', 'm', 'L'], y0: 24, y1: 70 },
  horizon(x) { return trainRidgeY(x + Math.floor(itemById.rail?.offF ?? 0)); },
  paintClouds(g, t, dn, cover) { paintTrainClouds(g, t, dn, cover); },
  environment: {
    create() { return createTrainEffects(); },
    update(dt, fx, byId) { updateTrainEffects(dt, fx, byId); },
    posePet: poseTrainPet, petPose: trainPetPose, finishPetDrag: finishTrainPetDrag, drawPetAccessory: drawTrainPetDrink,
  },
  subs: { rail: ['列车行进', '列车停靠'] },
  seats: trainSeats,
  actions: [trainDrinkAction],
  hitShapes: {
    rain(x, y) { return TRAIN_WIN.some(pane => trainInRect(x, y, pane)); },
    rail(x, y) { return trainInRect(x, y, [2, 157, 316, 16]) || trainInRect(x, y, [4, 154, 312, 22]); },
    announce(x, y) { return trainInRect(x, y, TRAIN_SPEAKER) || trainInRect(x, y, TRAIN_DISPLAY); },
    vendor(x, y) { return trainInRect(x, y, [261, 86, 28, 66]); },
    wind(x, y) { return trainInRect(x, y, [290, 50, 30, 103]); },
    clock(x, y) { return (x - 202) ** 2 + (y - 52) ** 2 <= 6 ** 2; },
  },
  hoverShapes: {
    rain: drawTrainWindowArea, rail: drawTrainAisleShape, announce: drawTrainBroadcast,
    vendor: drawTrainVending, wind: drawTrainDoor, clock: drawTrainClockFace,
  },
  walk: { x0: 8, y0: 158, x1: 276, y1: 176 },
  obstacles: [{ x: 258, y: 86, w: 32, h: 66 }],
  /* 车顶的灯一直亮着；售货机的光跟着它的开关 */
  lights: [
    { x: 80, y: 60, r: 112, a: 0.95 }, { x: 210, y: 60, r: 112, a: 0.95 },
    { x: 275, y: 110, r: 48, halo: true, haloA: 0.2, item: 'vendor' },
  ],
  paint(g, R, dry, only) {
    if (only && only !== 'mask') return;
    /* 先铺满墙，保证 mask 没有破洞；车窗最后再挖空 */
    rect(g, 0, 0, W, H, PAL.tr1);
    drawTrainCeiling(g);
    drawTrainWall(g);
    drawTrainLuggage(g);
    drawTrainWindowFrames(g);
    drawTrainSeats(g);
    drawTrainFloor(g, R);
    drawTrainClockFace(g);
    drawTrainVending(g);
    drawTrainDoor(g);
    drawTrainProps(g);
    for (const [x, y, w, h] of TRAIN_WIN) g.clearRect(x, y, w, h);
  },
  overlay(g, layer, env) {
    const { t, byId, fx, dn, raw } = env;
    if (layer === 'back') {
      const rl = byId.rail, spd = spd01(rl);
      drawTrainOutside(raw, rl, t, fx, dn.outside);
      drawTrainSunlight(raw, fx, dn, t, rl);
      drawTrainWindowDressing(g);
      for (const p of pets) if (p.trainRack && p.on && p !== dragPet) {
        rect(g, p.x - 4, trainRack.y - 1, 9, 1, PAL.trFloorDark);
        rect(g, p.x - 3, trainRack.y - 2, 7, 1, PAL.tr3);
      }
      /* 吊环：车开着的时候前后晃，停了以后基本垂直 */
      for (const x of [55, 153, 232]) {
        const ang = spd * (0.13 * Math.sin(t * 5.3 + x) + 0.05 * Math.sin(t * 9.1)) + fx.windI * 0.05 * Math.sin(t * 6 + x);
        const ox = Math.round(Math.sin(ang) * 22);
        rod(g, x, 28, x + ox, 47, PAL.n, PAL.n);
        rect(g, x + ox - 2, 47, 5, 2, PAL.tr3);
        px(g, x + ox - 2, 47, PAL.L);
        rect(g, x + ox - 2, 49, 5, 1, PAL.s);
        px(g, x + ox, 50, PAL.tr1);
        rect(g, x + ox - 1, 51, 3, 1, PAL.s);
        px(g, x + ox, 52, PAL.b);
      }
      /* 时钟 */
      const ck = byId.clock, on = ck.on && ck.vis > 0.5, sec = on ? Math.floor(t) : -1;
      const hand = (ang, len, c) => rod(g, 202, 52, 202 + Math.round(Math.cos(ang) * len), 52 + Math.round(Math.sin(ang) * len), c, c);
      hand((env.clock % 12) / 12 * TAU - Math.PI / 2, 2, PAL.n);
      hand((env.clock % 1) * TAU - Math.PI / 2, 3, PAL.n);
      if (sec >= 0) hand((sec % 60) / 60 * TAU - Math.PI / 2, 3, PAL.r);
      /* 连接处漏风：门缝里钻进来的一股股冷风 */
      const wd = byId.wind;
      if (wd.on && wd.vis > 0.05) {
        for (let k = 0; k < 4; k++) {
          const ph = (t * 2.2 + k * 0.37) % 1, x = 307 - Math.round(ph * 18), y = 100 + k * 11 + Math.round(Math.sin(t * 5 + k) * 2);
          if (wd.vis * (1 - ph) > 0.25) { px(g, x, y, PAL.L); px(g, x - 1, y, PAL.L); }
        }
        if (Math.floor(t * 14) % 4 === 0) px(g, 306, 66, PAL.L);
      }
      drawTrainVendedCan(g, byId.vendor, fx.environment.vendorVisit);
      return true;
    }
    if (layer === 'front' && dragPet && moved && trainRackHit({ x: state.px, y: state.py })) {
      rect(g, clamp(state.px, trainRack.left, trainRack.right) - 5, trainRack.y, 11, 1, PAL.w);
      return true;
    }
    if (layer === 'glow') {
      const c = env.raw;
      /* 售货机的橱窗：开着的时候亮 */
      const vd = byId.vendor;
      if (vd.vis > 0.02) {
        c.save();
        c.globalCompositeOperation = 'screen';
        c.globalAlpha = vd.vis * .20;
        rect(c, 265, 100, 15, 32, '#f0d99e');
        c.globalAlpha = vd.vis * .63;
        rect(c, 265, 100, 15, 1, '#fff2cc');
        rect(c, 283, 119, 3, 1, '#fff2a6');
        c.restore();
      }
      drawTrainBroadcastLights(c, byId.announce, t);
    }
  },
  sources: [
    { id: 'rail', name: '轨道哐当', x: 160, y: 166, ambient: true, base: 0.6, bed: ['rail'], accents: [], knock: 1.15, knockAcc: 'clack', color: '#c98b5e', fade: 2.4, tip: ['点击让列车停下', '点击让列车开动'] },
    { id: 'announce', name: '车厢广播', x: 274, y: 45, r: 134, base: 0.6, bed: [], accents: [{ type: 'announce', every: 24 }], color: '#ef7d57', fade: 0.3, tip: ['点击关掉广播', '点击打开广播'] },
    { id: 'vendor', name: '自动售货机', x: 275, y: 120, r: 72, base: 0.4, bed: ['hum'],
      accents: [{ type: 'vend', every: 26, recording: trainVendorDispense, recordingOffset: 0.34 }], color: '#b13e53', petReact: false,
      hit: { x: 261, y: 86, w: 28, h: 65 }, fade: 0.6, tip: ['点击关掉售货机', '点击打开售货机'] },
    { id: 'wind', name: '连接处漏风', x: 298, y: 128, r: 74, base: 0.45, bed: ['wind'], accents: [], color: '#94b0c2', fade: 0.9, tip: ['点击把门关严', '点击让风灌进来'] },
    { id: 'rain', name: '雨打车窗', x: 130, y: 60, ambient: true, base: 0.55, bed: ['rain'], accents: [{ type: 'drop', every: 1.1 }], color: '#73a0c0', fade: 0.9, tip: ['点击让雨停下', '点击开始下雨'] },
    { id: 'clock', name: '车厢时钟', x: 202, y: 52, r: 86, base: 0.5, bed: [], accents: [{ type: 'tick', every: 1, steady: true }], color: '#ffcd75', fade: 0.2, tip: ['点击让钟停下', '点击让钟走起来'] },
  ],
  pets: scenePetSpawns([70, 168], [180, 166], [116, 164], [228, 170],
    [36, 161], [94, 173], [153, 173], [260, 175], [199, 160]),
};
SCENES.push(CARRIAGE);
