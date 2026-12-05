'use strict';
/* ---------- 场景五：雪山木屋（室内，带一扇窗） ---------- */
const cabinWindow = { x: 48, y: 37, w: 58, h: 43 };
const cabinFloorY = 129;
const cabinChair = { x: 140, y: 160, tilt: .043 };
const cabinChairSeat = {
  caster: 'chair', x: cabinChair.x + 3, y: cabinChair.y - 16,
  hit: [128, 127, 156, 149], approach: { x: cabinChair.x + 3, y: cabinChair.y + 5 }, facing: 1,
  pose(fx) {
    const rock = fx.petSway || 0, angle = rock * cabinChair.tilt;
    const x = this.x - cabinChair.x, y = this.y - cabinChair.y;
    return {
      dx: rock + x * (Math.cos(angle) - 1) - y * Math.sin(angle),
      dy: x * Math.sin(angle) + y * (Math.cos(angle) - 1),
    };
  },
};
const cabinTable = { x: 183, y: 156 };
const cabinClock = { x: 162, y: 63 };
const cabinLogBasket = { id: 'logBasket', x: 302, y: 145 };
const cabinGlassPanes = [[48, 37, 76, 57], [79, 37, 106, 57], [48, 61, 76, 80], [79, 61, 106, 80]];

function drawCabinChair(g, rock, armOnly = false) {
  const { x, y } = cabinChair;
  g.save();
  g.translate(x + rock, y);
  g.rotate(rock * cabinChair.tilt);
  g.translate(-x, -y);
  if (!armOnly) drawCabinChairBody(g, x, y);
  rect(g, x - 5, y - 19, 20, 2, PAL.wd3);
  rect(g, x - 4, y - 19, 18, 1, PAL.T);
  rod(g, x + 13, y - 17, x + 10, y - 8, PAL.wd2, PAL.T);
  g.restore();
}

function drawCabinChairBody(g, x, y) {
  for (let dx = -21; dx <= 18; dx++) {
    const curve = Math.round(5 * ((dx + 2) / 22) ** 2);
    rect(g, x + dx, y - 2 - curve, 1, 2, PAL.wd3);
    px(g, x + dx, y - 2 - curve, PAL.T);
  }
  rod(g, x - 14, y - 15, x - 13, y - 3, PAL.wd2, PAL.T);
  rod(g, x + 12, y - 14, x + 8, y - 3, PAL.wd2, PAL.T);
  rect(g, x - 11, y - 7, 19, 2, PAL.wd1);
  for (let r = 0; r < 26; r++) {
    const dx = Math.round(lerp(-20, -12, r / 25));
    const yy = y - 42 + r;
    rect(g, x + dx, yy, r < 2 ? 13 : 12, 1, PAL.wd2);
    rect(g, x + dx + 2, yy, 8, 1, r < 3 ? PAL.T : PAL.fb1);
    px(g, x + dx + 2, yy, PAL.fb2);
    if (r % 5 === 0) px(g, x + dx + 8, yy, PAL.coastWash);
  }
  rect(g, x - 14, y - 17, 27, 6, PAL.fb2);
  rect(g, x - 13, y - 17, 24, 3, PAL.fb1);
  rect(g, x - 9, y - 16, 19, 1, PAL.coastWash);
  rect(g, x - 10, y - 21, 9, 6, PAL.fb2);
  rect(g, x - 9, y - 22, 7, 5, PAL.fb1);
  rect(g, x - 8, y - 21, 5, 1, PAL.coastWash);
  rect(g, x - 15, y - 11, 30, 2, PAL.wd2);
  rect(g, x - 14, y - 11, 28, 1, PAL.T);
  /* 搭过椅背的织毯顺着椅身一起晃。 */
  for (let r = 0; r < 21; r++) {
    const dx = Math.round(lerp(-15, -8, r / 20));
    const yy = y - 39 + r;
    rect(g, x + dx, yy, 5, 1, r % 5 === 2 ? PAL.sn2 : PAL.ct2);
    px(g, x + dx + 4, yy, r % 5 === 2 ? PAL.frm : PAL.ct1);
  }
  for (const dx of [-8, -6, -4]) px(g, x + dx, y - 18, PAL.rg7);
  rect(g, x - 12, y - 24, 22, 2, PAL.wd3);
  rect(g, x - 11, y - 24, 20, 1, PAL.T);
  rod(g, x + 7, y - 22, x + 5, y - 15, PAL.wd2, PAL.T);
}

function cabinSideTable(g) {
  const { x, y } = cabinTable;
  rect(g, x - 8, y - 8, 2, 8, PAL.wd3);
  rect(g, x + 6, y - 8, 2, 8, PAL.wd3);
  rect(g, x - 7, y - 4, 14, 2, PAL.wd2);
  rect(g, x - 6, y - 6, 9, 2, PAL.ct2);
  rect(g, x - 5, y - 5, 8, 1, PAL.rg7);
  rect(g, x - 10, y - 10, 21, 3, PAL.wd2);
  rect(g, x - 9, y - 12, 19, 3, PAL.T);
  rect(g, x - 9, y - 9, 18, 1, PAL.wd1);
  rect(g, x + 3, y - 12, 7, 1, PAL.rg7);
  rect(g, x + 4, y - 16, 4, 5, PAL.fb2);
  rect(g, x + 4, y - 16, 4, 1, PAL.frm);
  px(g, x + 8, y - 15, PAL.fb1);
  rect(g, x + 8, y - 13, 2, 1, PAL.fb1);
}

function cabinReadingShelf(g) {
  rect(g, 181, 99, 24, 3, PAL.wd2);
  rect(g, 181, 99, 24, 1, PAL.T);
  for (const [x, h, color] of [[183, 9, PAL.fb2], [187, 7, PAL.rg8], [191, 11, PAL.ck2]]) {
    rect(g, x, 99 - h, 3, h, color);
    px(g, x + 1, 101 - h, PAL.rg7);
  }
  rect(g, 197, 96, 6, 3, PAL.wd3);
  rect(g, 198, 95, 5, 2, PAL.frm);
  rect(g, 197, 94, 7, 1, PAL.ct2);
}

function drawCabinLogBasket(g) {
  const { x, y } = cabinLogBasket;
  for (const [dx, dy] of [[-7, -9], [-2, -12], [4, -10], [0, -7]]) {
    rect(g, x + dx, y + dy, 5, 7, PAL.wd3);
    rect(g, x + dx, y + dy, 5, 2, PAL.T);
    px(g, x + dx + 1, y + dy, PAL.sn2);
    rect(g, x + dx + 1, y + dy + 2, 1, 4, PAL.wd1);
  }
  rect(g, x - 10, y - 7, 20, 2, PAL.wd3);
  rect(g, x - 8, y - 5, 16, 5, PAL.wd2);
  for (let dx = -7; dx <= 6; dx += 3) {
    px(g, x + dx, y - 4, PAL.T);
    px(g, x + dx + 1, y - 2, PAL.ck2);
  }
  rect(g, x - 8, y - 1, 16, 1, PAL.wd3);
}

function cabinClockHands(g, hours) {
  const { x, y } = cabinClock, minutes = Math.round(hours * 60);
  for (const [turn, length, color] of [[minutes / 60, 6, PAL.fb2], [minutes / 720, 4, PAL.dk2]]) {
    const a = (turn - .25) * TAU;
    townPixelLine(g, x, y, Math.round(x + Math.cos(a) * length), Math.round(y + Math.sin(a) * length), color);
  }
  px(g, x, y, PAL.rg8);
}
function cabinKettle(g, x, warm) {
  x = Math.round(x);
  pixCircle(g, x, 121, 4, PAL.n); pixCircle(g, x, 121, 3, PAL.o);
  px(g, x - 2, 119, warm ? PAL.T : PAL.m); rect(g, x - 5, 120, 2, 1, PAL.n); px(g, x - 5, 119, PAL.n);
  px(g, x - 1, 115, PAL.n); px(g, x, 114, PAL.n); px(g, x + 1, 115, PAL.n); px(g, x, 116, PAL.n);
}

const cabinWindowLight = makeCanvas(W, H), cabinPaneLight = makeCanvas(W, H), cabinLightShadow = makeCanvas(W, H);

/* 窗上越高的点投得越远。低角度的太阳会把窗棂和窗格一起拉长。 */
function cabinFloorPoint(x, y, body) {
  const center = cabinWindow.x + cabinWindow.w / 2;
  const depth = (cabinFloorY - y) * lerp(1.07, .43, clamp(body.alt, 0, 1));
  const lateral = (W / 2 - body.x) / (W / 2);
  return [center + (x - center) * (1 + depth * .0038) + lateral * depth * .62, cabinFloorY + depth * .57];
}

function paintCabinPanes(g, body, color, strength, curtain = 0) {
  const near = cabinFloorPoint(77, 80, body)[1], far = cabinFloorPoint(77, 37, body)[1];
  const gradient = g.createLinearGradient(0, near, 0, far);
  gradient.addColorStop(0, `rgba(${color},${strength * .9})`);
  gradient.addColorStop(.58, `rgba(${color},${strength * .66})`);
  gradient.addColorStop(1, `rgba(${color},${strength * .42})`);
  g.fillStyle = g.strokeStyle = gradient;
  g.lineJoin = 'round';
  g.lineWidth = 1.65;
  for (const [left, top, right, bottom] of cabinGlassPanes) {
    const [leftTop, rightTop] = cabinCurtainOpening(curtain, top).map(x => clamp(x, left, right));
    const [leftBottom, rightBottom] = cabinCurtainOpening(curtain, bottom).map(x => clamp(x, left, right));
    if (rightTop <= leftTop && rightBottom <= leftBottom) continue;
    const points = [[leftTop, top], [rightTop, top], [rightBottom, bottom], [leftBottom, bottom]]
      .map(([x, y]) => cabinFloorPoint(x, y, body));
    g.beginPath();
    g.moveTo(...points[0]);
    for (const point of points.slice(1)) g.lineTo(...point);
    g.closePath();
    g.globalAlpha = .20;
    g.stroke();
    g.globalAlpha = 1;
    g.fill();
  }
}

function drawCabinWindowLight(g, fx, byId, t, dn) {
  if (!dn) return;
  const curtain = smooth01(fx.environment.curtain.travel);
  if (curtain === 1) return;
  const wash = cabinWindowLight.g, panes = cabinPaneLight.g, shadows = cabinLightShadow.g;
  wash.clearRect(0, 0, W, H);
  wash.save();
  wash.beginPath();
  wash.rect(0, cabinFloorY, W, H - cabinFloorY);
  wash.clip();
  /* 雪天留一层浅亮的散射光，窗格的直射光随风雪退去。 */
  const bounce = (dn.day * (.11 + .045 * fx.wet) + dn.moon.k * .055) * (1 - curtain);
  wash.save();
  wash.translate(77, cabinFloorY + 12);
  wash.scale(1, .44);
  const diffuse = wash.createRadialGradient(0, 0, 0, 0, 0, 62);
  diffuse.addColorStop(0, `rgba(193,214,237,${bounce})`);
  diffuse.addColorStop(1, 'rgba(193,214,237,0)');
  wash.fillStyle = diffuse;
  wash.fillRect(-62, -62, 124, 124);
  wash.restore();

  const sunColor = `255,${Math.round(lerp(225, 186, dn.warm))},${Math.round(lerp(173, 126, dn.warm))}`;
  for (const [src, body, color, amount] of [['sun', dn.sun, sunColor, .61], ['moon', dn.moon, '176,202,255', .19]]) {
    const strength = amount * body.k * (1 - .85 * fx.wet);
    if (strength < .014) continue;
    panes.clearRect(0, 0, W, H);
    paintCabinPanes(panes, body, color, strength, curtain);
    shadows.clearRect(0, 0, W, H);
    drawShadows(shadows, CABIN, { src, x: body.x, alt: body.alt, h: dn.h, alpha: .7 });
    panes.save();
    panes.globalCompositeOperation = 'destination-out';
    panes.drawImage(cabinLightShadow.c, 0, 0);
    panes.restore();
    wash.drawImage(cabinPaneLight.c, 0, 0);
  }
  wash.globalCompositeOperation = 'destination-out';
  for (const caster of CABIN.casters) wash.drawImage(casterHoverShape(caster), 0, 0);
  wash.restore();
  g.save();
  g.globalCompositeOperation = 'screen';
  g.drawImage(cabinWindowLight.c, 0, 0);
  g.restore();
}

function drawCabinCandle(c, t) {
  const fl = Math.sin(t * 13) + Math.sin(t * 7.3) > 0.3 ? 1 : 0;
  px(c, 237, 66 - fl, PAL.y); px(c, 237, 67, PAL.e);
}

const CABIN = {
  id: 'cabin', name: '雪山木屋', seed: 53, pageBg: '#6b5546',
  animals: [cabinPenguin],
  rain: false, wind: false, wetBg: true,
  /* 雪是这个场景的「天气」：下雪时窗外是阴天，雪停了窗外放晴。雪花只落在窗户里 */
  snow: [48, 37, 58, 43],
  daynight: true, groundY: 130, indoor: true, nightMax: 0.7,
  skyGradient: { dry: ['E', 'V', 'Y'], wet: ['k', 'm', 'L'], y0: 37, y1: 80 },
  environment: {
    create: createCabinEffects, update: updateCabinEffects,
    ground(g, fx, byId, t, dn) {
      drawCabinWindowLight(g, fx, byId, t, dn);
      drawCabinFireboxLight(g, byId.fire, t);
    },
    glow(g, fx, byId, t) { drawCabinRadiatorHeat(g, byId.radiator, t); },
    seatTaken(seat, fx) { return fx.environment.cat.seat === seat; },
  },
  movingSources: ['kettle', 'cat'],
  movingHits: { kettle: d => ({ x: d.x - 6, y: 112, w: 12, h: 14 }) },
  npcOcclusion: ['cat'],
  npcSprites: { cat: cabinCatSprite },
  actions: [
    {
      name: '窗帘',
      hit(x, y, fx) {
        if (y < 30 || y >= 101) return false;
        const curtain = smooth01(fx.environment.curtain.travel);
        return cabinCurtainSpan(curtain, y).some(([left, right], side) =>
          y < 98 + (right - left + side) % 3 && x >= left - 1 && x <= right);
      },
      tip: fx => fx.environment.curtain.closed ? '拉开窗帘' : '拉上窗帘',
      activate(fx) { const curtain = fx.environment.curtain; curtain.closed = !curtain.closed; },
      outline(g, fx) { drawCabinCurtains(g, smooth01(fx.environment.curtain.travel)); },
    },
    {
      name: '书',
      hit: (x, y) => x >= cabinTable.x - 10 && x <= cabinTable.x + 3 &&
        y >= cabinTable.y - 18 && y <= cabinTable.y - 11,
      tip: () => '翻一页',
      activate(fx) {
        const book = fx.environment.book;
        if (book.turn) return;
        book.turn = .001;
        playCabinPropSound('page', { volume: .21 });
      },
      outline(g, fx) { drawCabinBook(g, fx.environment.book); },
    },
    {
      name: '挂墙木吉他',
      hit: (x, y) => hitCabinProp(x, y, cabinGuitar.hit),
      tip: () => '轻拨琴弦',
      activate(fx) {
        if (fx.environment.pluck > .72) return;
        fx.environment.pluck = cabinGuitar.duration;
        playCabinPropSound('cabinGuitar');
      },
      outline(g, fx) { drawCabinGuitar(g, fx.environment.pluck); },
    },
    {
      name: '手摇磨豆机',
      hit: (x, y) => hitCabinProp(x, y, cabinCoffeeStand.hit),
      tip: () => '磨一小把咖啡豆',
      activate(fx) {
        if (fx.environment.grind > 0) return;
        fx.environment.grind = cabinCoffeeStand.duration;
        playCabinPropSound('cabinGrinder');
      },
      outline(g, fx) { drawCabinGrinder(g, fx.environment.grind); },
    },
    {
      name: '热咖啡',
      hit: (x, y, fx) => !fx.environment.coffee.owner &&
        x >= cabinCoffeeCup.x - 3 && x <= cabinCoffeeCup.x + 4 &&
        y >= cabinCoffeeCup.y - 6 && y <= cabinCoffeeCup.y,
      tip: () => '让宠物过去喝咖啡',
      activate(fx) {
        const p = activePet(), coffee = fx.environment.coffee;
        if (!p || coffee.owner) return;
        standPet(p);
        p.react = 0;
        p.target = cabinCoffeeStop;
        if (nearCabinCoffee(p)) startCabinCoffee(p, coffee);
      },
      outline(g) { drawCabinCoffeeCup(g, cabinCoffeeCup.x, cabinCoffeeCup.y, 0); },
    },
  ],
  castShadows: false,
  casters: [{ id: 'chair', y: cabinChair.y }, { id: 'chairArm', y: cabinChair.y - 10 }, { id: 'table', y: cabinTable.y },
    { id: cabinLogBasket.id, y: cabinLogBasket.y }, { id: cabinStool.id, y: cabinStool.y },
    { id: cabinBoots.id, y: cabinBoots.y }, { id: cabinCoffeeStand.id, y: cabinCoffeeStand.y }],
  seats: [cabinStoolSeat, cabinChairSeat],
  petOcclusion: {
    chair(g, sway) { drawCabinChair(g, sway); },
    chairArm(g, sway) { drawCabinChair(g, sway, true); },
  },
  hoverShapes: {
    chair(g, it, fx) { drawCabinChair(g, fx.petSway || 0); },
    kettle(g, it) { cabinKettle(g, it.def.x, false); },
    clock(g) { rect(g, 152, 52, 20, 54, PAL.wd2); },
    radio(g) { drawCabinRadio(g); },
    radiator(g, it) { drawCabinRadiator(g, it.vis); },
    snow(g, it, fx) {
      const progress = smooth01(fx.environment.curtain.travel);
      for (let y = 33; y < 87; y++) {
        const [left, right] = cabinCurtainOpening(progress, y);
        const x = Math.max(44, Math.round(left));
        const w = Math.min(110, Math.round(right)) - x;
        if (w > 0) rect(g, x, y, w, 1, PAL.frm);
      }
    },
  },
  /* 室内的东西夜里只压暗一些、偏暖（室外的雪地照常变蓝变暗），亮处来自壁炉、蜡烛和窗户 */
  nightC: {
    wd1: '#5c4436', wd2: '#47332b', wd3: '#33241f', fl1: '#6d4d39', fl2: '#533a2d',
    rg1: '#6b3641', rg7: '#93826f', rg8: '#4f2730', st1: '#6c6873', st2: '#4d4a55', st3: '#7d7986',
    fb1: '#36585d', fb2: '#284448', ct1: '#7d4b45', ct2: '#61393b', br1: '#a47f3f', frm: '#8f8a99', dk2: '#242130',
    w: '#9aa6d0', L: '#7a86ae', sr1: '#978a7b', sr2: '#756a62',
    coastWash: '#557477',
  },
  sub: '木屋窗景',
  walk: { x0: 8, y0: 134, x1: 312, y1: 176 },
  walkBehind: true,
  obstacles: [
    { x: 4, y: 40, w: 32, h: 90 }, { x: 120, y: 155, w: 37, h: 5 },
    { x: cabinTable.x - 8, y: cabinTable.y - 5, w: 16, h: 5 }, { x: 214, y: 84, w: 74, h: 46 },
    { x: cabinLogBasket.x - 8, y: cabinLogBasket.y - 4, w: 16, h: 4 },
    { x: cabinStool.x - 7, y: cabinStool.y - 4, w: 14, h: 4 },
    { x: cabinBoots.x - 10, y: cabinBoots.y - 3, w: 20, h: 3 },
    { x: cabinCoffeeStand.x - 9, y: cabinCoffeeStand.y - 5, w: 18, h: 5 },
  ],
  lights: [
    ...fireGroundLights(250, 138, 75, 'fire', 40),
    { x: 250, y: 111, r: 38, a: .72, soft: true, flicker: true, halo: true, haloA: .18, item: 'fire', ember: .39 },
    { x: 237, y: 70, r: 30, halo: true, haloA: 0.3, dark: true, a: 0.75 },
    { x: 77, y: 58, rx: 38, ry: 30, a: 1, strength: fx => 1 - smooth01(fx.environment.curtain.travel) },
  ],
  paint(g, R, dry, only) {
    if (only === 'table') { cabinSideTable(g); return; }
    if (only === 'chair' || only === 'chairArm') { drawCabinChair(g, 0, only === 'chairArm'); return; }
    if (only === cabinLogBasket.id) { drawCabinLogBasket(g); return; }
    if (only === cabinStool.id) { drawCabinStool(g); return; }
    if (only === cabinBoots.id) { drawCabinWinterGear(g, true); return; }
    if (only === cabinCoffeeStand.id) {
      drawCabinCoffeeStand(g);
      drawCabinGrinder(g);
      return;
    }
    const all = !only, mask = only === 'mask';
    /* 原木墙：一根根横着的圆木，靠近天花板的两根更暗；木节随机撒在墙上 */
    for (let y = 0; y < 126; y += 6) {
      rect(g, 0, y, W, 6, y < 12 ? PAL.wd2 : PAL.wd1);
      rect(g, 0, y, W, 1, y < 12 ? PAL.wd1 : PAL.T);
      rect(g, 0, y + 5, W, 1, PAL.wd3);
    }
    for (let i = 0; i < 14; i++) {
      const x = (R() * W) | 0, y = 8 + ((R() * 18) | 0) * 6 + 2;
      px(g, x, y, PAL.wd3); px(g, x + 1, y, PAL.wd2); px(g, x, y + 1, PAL.wd2);
    }
    drawCabinFloor(g, R);
    rect(g, 0, 126, W, 2, PAL.wd3);
    rect(g, 0, 128, W, 1, PAL.o);

    /* 树也进入天空遮罩，日月从树梢后方经过。 */
    const { x: wx, y: wy, w: ww, h: wh } = cabinWindow;
    if (all || mask) {
      g.clearRect(wx, wy, ww, wh);
      drawCabinForest(g);
    }
    drawCabinWindowFrame(g);
    rect(g, 28, 27, 100, 2, PAL.br1); px(g, 26, 26, PAL.br1); px(g, 129, 26, PAL.br1);

    drawCabinPainting(g);

    drawCabinBookcase(g);
    cabinReadingShelf(g);

    /* 挂钟的刻度和木壳。指针、摆锤各自按时间与声音开关绘制。 */
    rect(g, 152, 52, 20, 54, PAL.wd2);
    outlineRect(g, 152, 52, 20, 54, PAL.o);
    rect(g, 153, 53, 17, 1, PAL.wd1);
    pixCircle(g, cabinClock.x, cabinClock.y, 9, PAL.br1);
    pixCircle(g, cabinClock.x, cabinClock.y, 8, PAL.frm);
    for (let i = 0; i < 12; i++) {
      const a = i * TAU / 12;
      px(g, cabinClock.x + Math.round(Math.sin(a) * 7), cabinClock.y - Math.round(Math.cos(a) * 7),
        i % 3 ? PAL.st2 : PAL.n);
    }
    rect(g, 155, 76, 14, 27, PAL.dk2);
    rect(g, 155, 76, 14, 1, PAL.wd3);
    rect(g, 155, 79, 1, 21, PAL.wd1);
    rect(g, 168, 78, 1, 24, PAL.wd3);

    /* 壁炉：石砌的烟囱墙、拱形的炉膛、壁炉架 */
    drawCabinChimney(g, R);
    drawCabinFireplaceMouth(g);
    drawCabinMantel(g);
    /* 架上的东西：蜡烛、旧收音机 */
    rect(g, 236, 69, 3, 8, PAL.w); rect(g, 233, 77, 9, 1, PAL.br1);
    drawCabinRadio(g);

    drawCabinRug(g);

    /* 摇椅旁边的小几、书和一杯茶。 */
    mapContact(g, cabinChair.x - 2, cabinChair.y - 1, 23, 3, PAL.rg8, PAL.wd3);
    mapContact(g, cabinTable.x, cabinTable.y, 12, 2, PAL.rg8, PAL.wd3);
    mapContact(g, 250, 130, 31, 3, PAL.wd2, PAL.wd3);
    mapContact(g, cabinLogBasket.x, cabinLogBasket.y, 11, 2, PAL.fl2, PAL.wd3);
    mapContact(g, cabinStool.x, cabinStool.y, 9, 2, PAL.rg8, PAL.wd3);
    mapContact(g, cabinBoots.x, cabinBoots.y, 13, 2, PAL.fl2, PAL.wd3);
    mapContact(g, cabinCoffeeStand.x, cabinCoffeeStand.y, 14, 2, PAL.fl2, PAL.wd3);
    cabinSideTable(g);
    drawCabinStool(g);
    drawCabinWinterGear(g);
    drawCabinCoffeeStand(g);
    drawCabinHearthTools(g);
    drawCabinLogBasket(g);
  },
  overlay(g, layer, env) {
    const { t, byId, fx } = env;
    if (layer === 'back') {
      for (const animal of fx.animals) drawSceneAnimal(g, animal, fx);
      drawCabinWindowWeather(g, fx);
      drawCabinCurtains(g, smooth01(fx.environment.curtain.travel));
      drawCabinBook(g, fx.environment.book);
      drawCabinGuitar(g, fx.environment.pluck);
      drawCabinGrinder(g, fx.environment.grind);
      const visit = fx.environment.coffee.owner?.cabinCoffee;
      fx.coffeeCupMask = !visit || visit.age - visit.approach < cabinCoffeeTake
        ? drawCabinShelfCup(g, t) : null;
      drawCabinRadiator(g, byId.radiator.vis);
      if (fx.environment.frost > .65) {
        px(g, cabinBoots.x + 7, cabinBoots.y - 3, PAL.L);
        px(g, cabinBoots.x - 1, cabinBoots.y - 2, PAL.L);
      }
      /* 钟摆：开着的时候一秒一个来回 */
      const bx = 162 + Math.round((byId.clock.on ? Math.sin(t * Math.PI) : 0) * 6);
      rod(g, 162, 77, bx, 97, PAL.br1, PAL.o);
      pixCircle(g, bx, 98, 2, PAL.br1); px(g, bx - 1, 97, PAL.y);
      cabinClockHands(g, env.clock);
      drawCabinChair(g, fx.petSway || 0);
      cabinKettle(g, byId.kettle.def.x, byId.fire.vis > .12 && byId.kettle.vis > .45);
      return true;
    }
    if (layer === 'glow') {
      drawCabinCandle(env.raw, t);
      drawCabinHearthGlints(env.raw, byId.fire, t);
      drawCabinRadioDial(env.raw, byId.radio, fx.environment.radioTune, t);
    }
  },
  sources: [
    { id: 'fire', name: '壁炉', x: 250, y: 125, r: 92, base: 0.8, bed: ['fire'], accents: [{ type: 'crackle', every: 0.12 }], color: '#ef7d57', hit: { x: 226, y: 86, w: 48, h: 42 }, fire: { big: true }, fade: 0.5, tip: ['点击熄灭壁炉', '点击点燃壁炉'] },
    { id: 'kettle', name: '烧水壶', x: 238, y: 120, r: 60, base: 0.4, bed: [], accents: [{ type: 'kettle', every: 11 }], color: '#c9d3d9', hit: { x: 230, y: 110, w: 14, h: 16 }, fade: 0.3, steam: [233, 117], heatedBy: 'fire', tip: ['点击把水壶挪开', '点击烧水'] },
    { id: 'clock', name: '挂钟', x: 162, y: 80, r: 56, base: 0.5, bed: [], accents: [{ type: 'tick', every: 1, steady: true }], color: '#ffcd75', hit: { x: 150, y: 50, w: 24, h: 58 }, fade: 0.2, tip: ['点击让钟摆停下', '点击让钟摆摆动'] },
    { id: 'cat', name: '炉边的猫', x: cabinCatHome.x, y: cabinCatHome.y, r: 52, base: 0.6, bed: [], accents: [{ type: 'purr', every: 5 }], color: '#e597a8', npc: { kind: 'cat', ...cabinCatHome, flip: true }, tip: ['点击让它睡觉', '点击叫醒它'] },
    { id: 'chair', name: '摇椅', x: 140, y: 150, r: 60, base: 0.5, bed: [], accents: [{ type: 'creak', every: 3.2 }], color: '#c98b5e', hit: { x: 118, y: 116, w: 44, h: 44 }, fade: 0.3, tip: ['点击让摇椅停下', '点击让它摇起来'] },
    { id: 'snow', name: '窗外风雪', x: 77, y: 58, ambient: true, base: 0.5, bed: ['snow'], accents: [], color: '#c9d3d9', fade: 1.2, hit: { x: 44, y: 33, w: 66, h: 54 }, tip: ['点击让雪停下', '点击开始下雪'] },
    { id: 'wind', name: '木屋风声', x: 77, y: 120, ambient: true, base: 0.4, bed: ['wind'], accents: [], color: '#94b0c2', fade: 0.9, hit: { x: 0, y: 0, w: 40, h: 120 }, tip: ['点击让风停下', '点击起风'] },
    { id: 'radio', name: '老收音机', x: 260, y: 72, r: 190, base: .57, bed: ['cabinRadio'], murmur: 'town-cafe',
      accents: [], defaultOn: false, color: '#e0b45a', fade: .34, ripple: false,
      hit: { x: cabinRadio.x, y: cabinRadio.y - 6, w: cabinRadio.w, h: cabinRadio.h + 6 }, tip: ['点击关闭收音机', '点击打开收音机'] },
    { id: 'radiator', name: '铸铁暖气片', x: 79, y: 117, r: 130, base: .48, bed: ['cabinRadiator'],
      accents: [], defaultOn: false, color: '#c4bdb2', fade: 1.1, ripple: false, hit: cabinRadiator,
      tip: ['点击关掉暖气', '点击打开暖气'] },
  ],
  pets: scenePetSpawns([150, 172], [232, 160], [89, 160], [272, 170],
    [56, 169], [119, 171], [189, 165], [295, 159], [212, 175]),
};
SCENES.push(CABIN);
