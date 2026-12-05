'use strict';

const STUDY = {
  id: 'study', name: '自习室', seed: 71, pageBg: '#697e8a',
  rain: false, wind: false, wetBg: true, weather: 'rain',
  daynight: true, groundY: studySunFloorY, indoor: true, nightMax: .55, castShadows: false,
  skyGradient: { dry: ['studySky', 'V', 'studyMist'], wet: ['studyStorm', 'studyOvercast', 'studyFar'], y0: 18, y1: 74 },
  paintClouds: paintStudyClouds,
  nightC: Object.assign(dimAll(['studyWall', 'studyWallLight', 'studyWallShade', 'studyPanel', 'studyPanelShade', 'studyTrim',
    'studyFloor', 'studyFloorLight', 'studyFloorShade', 'studySeam', 'studyWalnut', 'studyEdge', 'studyOak', 'studyCork',
    'studyPaper', 'studyInk', 'studyCard', 'studyRose', 'wd2', 'wd3', 'T', 'ck1', 'ck2', 'br1', 'gl1', 'gl2', 'fn1', 'fn2', 'frm'], .62),
  { A: '#ffd69a', D: '#ffe6af', studySky: '#233854', studyMist: '#56657e', studyStorm: '#2e3c53', studyOvercast: '#4d586e' }),
  subs: { rain: ['雨打窗户', '窗外放晴'] },
  environment: { create: createStudyEffects, update: updateStudyEffects },
  casters: [{ id: studyShelf.id, y: studyShelf.y }, ...studyDesks.map(({ id, y }) => ({ id, y })),
    { id: studyBin.id, y: studyBin.y }, { id: 'studyFanStand', y: studyFan.foot }],
  petOcclusion: {},
  walkBehind: true,
  walk: { x0: 6, y0: 149, x1: 313, y1: 176 },
  obstacles: [
    ...studyDesks.flatMap(desk => studyDeskFeet(desk).map(({ x, y }) => ({ x: x - 2, y: y - 4, w: 4, h: 4 }))),
    { x: studyBin.x - 5, y: studyBin.y - 4, w: 11, h: 4 },
    { x: studyFan.x - 11, y: studyFan.foot - 5, w: 23, h: 5 },
  ],
  lights: [
    { x: 146, y: 119, r: 53, rx: 53, ry: 26, a: .85, halo: true, haloK: .71, haloA: .19, soft: true, item: 'lamp' },
    { x: 248, y: 53, rx: 77, ry: 52, a: .79, soft: true },
  ],
  actions: [
    {
      name: '保温壶和热水杯',
      hit(x, y) {
        const { x: thermos, cup, y: base } = studyDrink;
        return y <= base && ((x >= cup - 6 && x <= cup + 9 && y >= base - 10) || (Math.abs(x - thermos) <= 6 && y >= base - 21));
      },
      tip: fx => fx.environment.pourAge === null ? '倒一杯热水' : '正在倒水',
      activate(fx) { startStudyPour(fx.environment); },
      outline(g, fx) { drawStudyMug(g, 0, 0); drawStudyThermos(g, studyThermosPose(fx.environment.pourAge)); },
    },
    {
      name: '借阅卡盒',
      hit(x, y) { return x >= studyLoan.x - 9 && x <= studyLoan.x + 11 && y >= studyLoan.y - 10 && y <= studyLoan.y + 2; },
      tip: () => '给借阅卡盖章',
      activate(fx) { startStudyLoan(fx.environment); },
      outline(g, fx) { drawStudyLoanBox(g, fx.environment); },
    },
    {
      name: '木百叶帘',
      hit(x, y) { return (x >= studyBlind.cord - 3 && x <= studyBlind.cord + 3 && y >= 22 && y <= 61) ||
        (x >= studyBlind.left && x <= studyBlind.right && y >= 20 && y <= 24); },
      tip: fx => fx.environment.blind.lowered ? '收起百叶帘' : '放下百叶帘',
      activate(fx) { toggleStudyBlind(fx.environment); },
      outline(g, fx) { drawStudyBlindCord(g, fx.environment.blind, true); },
    },
  ],
  hitShapes: {
    corridor: studyCorridorHit,
    rain(x, y) { return x >= 184 && x <= 312 && y >= 17 && y <= 88; },
    piano: studyVentHit,
    fan(x, y) {
      const head = studyFanPose(fx.environment);
      return ((x - head.x) / (head.rx + 3)) ** 2 + ((y - head.y) / 13) ** 2 <= 1 ||
        (Math.abs(x - studyFan.x) <= 4 && y >= head.y && y < 148) ||
        (Math.abs(x - studyFan.x) <= 12 && y >= 147 && y <= 154);
    },
  },
  hoverShapes: {
    corridor: drawStudyCorridorOutline,
    rain(g) { rect(g, 187, 17, 123, 70, PAL.w); rect(g, 184, 84, 129, 5, PAL.w); },
    lamp(g) { drawStudyLamp(g); },
    book(g) { drawStudyOpenBook(g); },
    pen(g) { drawStudyNotebook(g); },
    fan(g, it, fx) { drawStudyFanStand(g); drawStudyFanHead(g, fx.environment); },
    clock(g) { drawStudyClock(g); },
    piano(g) { drawStudyVent(g); },
  },
  paint(g, R, dry, only) {
    if (only && only !== 'mask') {
      if (only === studyShelf.id) drawStudyBookshelf(g);
      else if (only === studyBin.id) drawStudyBin(g);
      else if (only === 'studyFanStand') drawStudyFanStand(g);
      else drawStudyDesk(g, studyDesks.find(desk => desk.id === only));
      return;
    }
    drawStudyRoom(g, R);
    for (const pane of studyPanes) g.clearRect(...pane);
    drawStudyCampus(g, dry);
    drawStudyWindowFrame(g, true);
    drawStudyBookshelf(g, true);
    drawStudyBoard(g);
    drawStudyClock(g, true);
    for (const desk of studyDesks) drawStudyDesk(g, desk, true);
    drawStudyOpenBook(g);
    drawStudyLamp(g);
    drawStudyBookStack(g);
    rect(g, 217, 119, 16, 1, PAL.studyEdge);
    rect(g, 236, 119, 15, 1, PAL.studyEdge);
    drawStudyNotebook(g);
    drawStudyVent(g);
    drawStudyBin(g, true);
    drawStudyFanStand(g, true);
  },
  overlay(g, layer, env) {
    const { t, byId, fx, dn, raw } = env;
    if (layer === 'glow') {
      drawStudyLampRim(raw, byId.lamp.vis);
      return;
    }
    if (layer !== 'back') return false;
    const e = fx.environment;
    drawStudyWalker(raw, e.walk, dn);
    raw.save();raw.clip(studyWindowClip);
    const snow = farmSeasonTone(dn,'farmSnow'), shade = farmSeasonTone(dn,'farmSnowSlope');
    for (const [x,y,w,d] of [[212,35,9,1],[259,30,14,1],[295,36,12,1],[208,50,41,2],[268,47,35,2],
      [198,55,10,1],[282,60,10,1],[298,57,10,1],[231,76,38,2],[254,83,21,2]]) {
      seasonSnowLedge(raw,x,y,w,d,dn.snowCover*.92,snow,shade);
    }
    raw.restore();
    drawSceneSnowfall(raw,dn,t,fx.season.snowfall,studyWindowClip);
    drawStudyWindowWeather(raw, fx, t, dn);
    drawStudySunlight(raw, fx, dn, pets);
    drawStudyLampLight(raw, byId.lamp.vis, dn);
    drawStudyClockMotion(g, e, env.clock);
    drawStudyFanHead(g, e);
    drawStudyPageTurn(g, byId.book);
    drawStudyWriting(g, e, byId.pen, t);
    drawStudyDrink(g, e, t);
    drawStudyLoanBox(g, e);
    drawStudyBagLoose(g, e, t);
    drawStudyBlind(g, e.blind);
    return true;
  },
  sources: [
    { id: 'corridor', name: '窗外连廊的脚步', x: studyCorridor.x, y: studyCorridor.y, ambient: true, base: .43,
      bed: [], accents: [], color: '#96afba', fade: .3, tip: ['点击关闭连廊脚步', '点击打开连廊脚步'] },
    { id: 'rain', name: '雨打窗户', x: 248, y: 60, ambient: true, base: 0.55, bed: ['rain'], accents: [{ type: 'drop', every: 1.3 }], color: '#73a0c0', fade: 0.9, tip: ['点击让雨停下', '点击开始下雨'] },
    { id: 'lamp', name: '台灯', x: studyLamp.x, y: 106, r: 74, base: 0.35, bed: ['hum'], accents: [], color: '#ffcd75', hit: { x: 131, y: 89, w: 33, h: 32 }, fade: 0.3, ripple: false, tip: ['点击关灯', '点击开灯'] },
    { id: 'book', name: '翻书', x: studyBook.x, y: 116, r: 70, base: 0.5, bed: [], accents: [{ type: 'page', every: 5 }], color: '#c9d3d9', hit: { x: 76, y: 111, w: 35, h: 12 }, fade: 0.2, ripple: false, tip: ['点击把书合上', '点击接着翻书'] },
    { id: 'pen', name: '写字', x: studyNotebook.x, y: 113, r: 70, base: 0.5, bed: [], accents: [{ type: 'scribble', every: 2.2 }], color: '#c98b5e', hit: { x: 250, y: 102, w: 29, h: 20 }, fade: 0.2, ripple: false, tip: ['点击放下笔', '点击接着写'] },
    { id: 'fan', name: '老式风扇', x: studyFan.x, y: studyFan.y, r: 76, base: 0.5, bed: ['fan'], accents: [], color: '#9fd8c8', fade: 1.6, ripple: false, tip: ['点击让风扇停下', '点击打开风扇'] },
    { id: 'clock', name: '挂钟', x: studyClock.x, y: 56, r: 72, base: 0.5, bed: [], accents: [{ type: 'tick', every: 1, steady: true }], color: '#ffcd75', hit: { x: 154, y: 20, w: 24, h: 61 }, fade: 0.2, ripple: false, tip: ['点击让钟摆停下', '点击让钟摆摆动'] },
    { id: 'piano', name: '楼下的钢琴', x: studyVentSoundX, y: studyVent.y, r: 64, base: 0.6, bed: [], accents: [{ type: 'note', every: 0.62 }], color: '#e597a8', hit: studyVentBounds, spots: [[studyVentSoundX, studyVent.y]], fade: 0.3, ripple: false, tip: ['点击让琴声停下', '点击继续弹'] },
  ],
  pets: scenePetSpawns([96, 168], [210, 166], [146, 169], [260, 165],
    [52, 172], [116, 159], [178, 173], [292, 169], [74, 164]),
};
SCENES.push(STUDY);
