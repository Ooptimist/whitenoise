'use strict';
/* ---------- 列车车厢：窗外的风景、玻璃上的雨、车里的光 ----------
   窗外的远山、村落和近处树篱按不同速度向车尾退去，
   电线杆单独一层跑得最快。天空不在这里画，交给 scene.skyGradient 做连续渐变；
   这层画完以后按当前时刻的颜色表重新映射一遍，再叠到主画面上。 */

const TRAIN_FAR_W = 960, TRAIN_MID_W = 1024, TRAIN_NEAR_W = 768, TRAIN_POLE_GAP = 176, TRAIN_BANK_GAP = 380;
const trainView = makeCanvas(W, 96, { willReadFrequently: true });
const trainFarLayer = makeCanvas(TRAIN_FAR_W, 96);
const trainLandscapeFrames = new Map();
const trainTravelLayers = [['offF', 5, TRAIN_FAR_W], ['offM', 24, TRAIN_MID_W], ['offN', 64, TRAIN_NEAR_W],
  ['offP', 128, TRAIN_POLE_GAP], ['offB', 176, TRAIN_BANK_GAP]];
const TRAIN_PAL_INDEX = new Map();
PAL_RGB.forEach((p, i) => TRAIN_PAL_INDEX.set((p[0] << 16) | (p[1] << 8) | p[2], i));

const trainRidges = [
  { peaks: [[0,52],[38,47],[69,43],[93,45],[125,51],[153,49],[202,40],[229,43],[255,49],[290,53],[334,46],
    [375,43],[414,51],[455,49],[506,39],[525,42],[560,50],[611,53],[676,44],[719,47],[756,52],[815,44],[853,42],[896,50],[960,52]],
    tones: [PAL.trRim, PAL.trHaze, PAL.trFar] },
  { peaks: [[0,57],[29,53],[74,55],[117,49],[153,52],[192,56],[242,52],[269,47],[316,55],[367,58],[421,52],
    [457,47],[494,54],[544,56],[591,50],[624,48],[667,54],[709,57],[763,51],[798,49],[846,55],[916,50],[960,57]],
    tones: [PAL.trHaze, PAL.trFar, PAL.trFarDeep] },
  { peaks: [[0,63],[40,59],[75,61],[124,57],[163,60],[208,62],[254,55],[280,56],[320,61],[391,63],[430,57],
    [481,60],[530,63],[587,57],[622,60],[670,63],[716,58],[769,61],[800,56],[840,58],[891,63],[926,60],[960,63]],
    tones: [PAL.trFar, PAL.trFarDeep, PAL.trWetDeep] },
].map(({ peaks, tones }, i) => {
  let j = 1;
  const rows = Array.from({ length: TRAIN_FAR_W }, (_, x) => {
    if (x > peaks[j][0]) j++;
    const [[a, ya], [b, yb]] = peaks.slice(j - 1, j + 1);
    const p = (x - a) / (b - a);
    const ripple = Math.sin(TAU * x / TRAIN_FAR_W * 37 + i * 2) * .6;
    return Math.round(lerp(ya, yb, lerp(p, smooth01(p), .56)) + ripple);
  });
  return { rows, tones };
});

function trainRidgeY(x) { return trainRidges[0].rows[x % TRAIN_FAR_W]; }

/* 中间和近处的山脊都做成 1024 / 768 的周期函数，重复的时候接缝看不出来 */
const trainMidTop = x => 64.4 + 1.5 * Math.sin(TAU * x / TRAIN_MID_W * 3 + 1) + .9 * Math.sin(TAU * x / TRAIN_MID_W * 7 + .5);
const trainMidBand = x => 70.2 + 1.6 * Math.sin(TAU * x / TRAIN_MID_W * 2 + 2.2) + .7 * Math.sin(TAU * x / TRAIN_MID_W * 5 + 1.1);
const trainMidNear = x => 77.4 + 1.3 * Math.sin(TAU * x / TRAIN_MID_W * 4 + .3) + .6 * Math.sin(TAU * x / TRAIN_MID_W * 9 + 2.2);
const trainNearTop = x => 72.4 + 1.8 * Math.sin(TAU * x / TRAIN_NEAR_W * 2 + .8) + .8 * Math.sin(TAU * x / TRAIN_NEAR_W * 5 + 2.6);

/* ---------- 远山：起伏不同的山脊、斜向的受光坡面和山脚林带 ---------- */
function buildTrainFar() {
  const g = trainFarLayer.g;
  const R = seeded(3401);
  for (const [i, { rows, tones }] of trainRidges.entries()) {
    const [mist, base, shade] = tones;
    for (let x = 0; x < TRAIN_FAR_W; x++) {
      const y = rows[x], foot = 58 + i * 4;
      const fold = Math.max(y + 2, foot - 5 + Math.round(Math.sin(x * TAU / TRAIN_FAR_W * 22 + i) * 2));
      rect(g, x, y, 1, 96 - y, base);
      for (let py = y + 1; py < fold; py++) {
        const xv = (x + TRAIN_FAR_W - (py - y) * 2) % TRAIN_FAR_W;
        if (rows[(xv + 5) % TRAIN_FAR_W] > rows[xv] + 1) px(g, x, py, shade);
      }
      if (Math.sin(x * TAU / TRAIN_FAR_W * 18 + i * 2) > .8) px(g, x, fold, mist);
    }
  }
  for (let x = 3; x < TRAIN_FAR_W - 3; x += 3 + Math.floor(R() * 6)) {
    const y = 65 + Math.floor(R() * 2), h = 2 + Math.floor(R() * 4);
    const color = x % 3 ? PAL.trFarDeep : PAL.trHedge;
    rect(g, x, y - h, 1, h, color);
    rect(g, x - 1, y - 2, h > 3 ? 3 : 2, 2, color);
  }
  for (const [x, w] of [[63,5],[71,4],[263,4],[272,6],[441,6],[454,4],[690,5],[702,4],[867,6]]) {
    rect(g, x, 61, w, 4, PAL.trPlasterShade);
    rect(g, x + 1, 59, w - 2, 1, PAL.trRoofLight);
    rect(g, x - 1, 60, w + 2, 1, PAL.trRoof);
    px(g, x + 1, 62, PAL.A);
  }
}

/* ---------- 田和村：中间的慢层 ---------- */
function trainCottage(g, x, base, w, h, opts = {}) {
  const wall = opts.wall ?? PAL.trPlaster, shade = opts.shade ?? PAL.trPlasterShade;
  const roof = opts.roof ?? PAL.trRoof, roofLight = opts.roofLight ?? PAL.trRoofLight;
  const rh = Math.max(3, Math.round(h * .5));
  /* 地基和背光的墙面 */
  rect(g, x, base - h, w, h, wall);
  rect(g, x + w - Math.max(2, Math.round(w * .22)), base - h, Math.max(2, Math.round(w * .22)), h, shade);
  rect(g, x, base, w + 1, 1, PAL.trHedgeDark);
  /* 屋顶：一行行往上收，最上面一行是屋脊 */
  for (let i = 0; i < rh; i++) {
    const half = Math.round((i + 1) / rh * (w / 2 + 2));
    rect(g, x + Math.round(w / 2) - half, base - h - rh + i, half * 2, 1, (i + rh) % 3 === 0 ? roofLight : roof);
  }
  rect(g, x - 2, base - h - 1, w + 4, 1, PAL.trRoofDark);
  if (opts.chimney !== false) {
    const cx = x + Math.round(w * .72);
    rect(g, cx, base - h - rh - 2, 2, 3, PAL.trPlasterShade);
    px(g, cx, base - h - rh - 2, PAL.trRoofDark);
  }
  /* 门和窗：窗用 A，夜里整片村子会亮起来 */
  const door = x + Math.max(2, Math.round(w * .18));
  rect(g, door, base - Math.max(2, Math.round(h * .46)), 2, Math.max(2, Math.round(h * .46)), PAL.trTimber);
  const winY = base - h + Math.max(1, Math.round(h * .3));
  for (let i = 0; i < (w > 12 ? 2 : 1); i++) {
    const wx = x + Math.round(w * .48) + i * 5;
    if (wx > x + w - 3) continue;
    rect(g, wx, winY, 2, 2, PAL.A);
    px(g, wx, winY + 2, PAL.trTimber);
  }
}

function trainBarn(g, x, base, w, h) {
  rect(g, x, base - h, w, h, PAL.trBarn);
  rect(g, x + Math.round(w * .7), base - h, Math.round(w * .3), h, PAL.trBarnShade);
  const rh = 4;
  for (let i = 0; i < rh; i++) {
    const half = Math.round((i + 1) / rh * (w / 2 + 1));
    rect(g, x + Math.round(w / 2) - half, base - h - rh + i, half * 2, 1, i === rh - 1 ? PAL.trRoofDark : PAL.trRoof);
  }
  rect(g, x + Math.round(w * .42), base - Math.round(h * .55), Math.round(w * .2), Math.round(h * .55), PAL.trRoofDark);
  px(g, x + Math.round(w * .42) + 1, base - Math.round(h * .55) + 1, PAL.trTimber);
  px(g, x + 2, base - h + 2, PAL.trRoofLight);
}

function trainChurch(g, x, base) {
  rect(g, x, base - 8, 9, 8, PAL.trChurch);
  rect(g, x + 6, base - 8, 3, 8, PAL.trPlasterShade);
  for (let i = 0; i < 5; i++) {
    const half = Math.round((i + 1) / 5 * 6);
    rect(g, x + 4 - half, base - 12 + i, half * 2, 1, i === 4 ? PAL.trRoofDark : PAL.trRoof);
  }
  rect(g, x + 3, base - 8, 2, 3, PAL.A);
  px(g, x + 1, base - 3, PAL.A);
  /* 钟楼 */
  rect(g, x + 2, base - 19, 4, 8, PAL.trChurch);
  rect(g, x + 5, base - 19, 1, 8, PAL.trPlasterShade);
  rect(g, x + 3, base - 20, 2, 1, PAL.trTimber);
  for (let i = 0; i < 4; i++) {
    const half = i + 1;
    rect(g, x + 4 - half, base - 23 + i, half * 2 + 1, 1, PAL.trRoofDark);
  }
  rect(g, x + 3, base - 14, 2, 2, PAL.A);
  px(g, x + 4, base - 13, PAL.trTimber);
}

function trainWindmill(g, x, base) {
  /* 塔身 */
  for (let row = 0; row < 8; row++) {
    const half = 1 + Math.round(row * .22);
    rect(g, x - half, base - 8 + row, half * 2 + 1, 1, PAL.trPlaster);
    px(g, x + half, base - 8 + row, PAL.trPlasterShade);
  }
  rect(g, x - 2, base - 9, 5, 1, PAL.trRoof);
  /* 风车叶子：十字形，远看是个带缺口的圆 */
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    for (let i = 2; i < 6; i++) {
      px(g, x + dx * i, base - 9 + dy * i, PAL.trTimber);
      if (i < 5) px(g, x + dx * i + (dy ? 1 : 0), base - 9 + dy * i + (dx ? 1 : 0), PAL.trRoad);
    }
  }
  px(g, x, base - 9, PAL.trRoofDark);
}

function trainTree(g, x, base, r, winter, opts = {}) {
  const dark = opts.dark ?? PAL.trHedgeDark, mid = opts.mid ?? PAL.trHedge, light = opts.light ?? PAL.trHedgeLight;
  const th = Math.max(4, Math.round(r * 1.25));
  rect(g, x - Math.max(1, Math.round(r * .14)), base - th, Math.max(2, Math.round(r * .28)), th, PAL.trTimber);
  rect(g, x, base - th, 1, th, PAL.trBarnShade);
  const cy = base - th - Math.round(r * .55);
  if (winter>0) {
    townPixelLine(g,x,base-th+2,x-1,cy-Math.round(r*.63),PAL.trTimber);
    for (const [dir,spread,lift] of [[-1,.85,.34],[1,.97,.14],[-1,.46,.65],[1,.60,.58]]) {
      const tip=x+dir*Math.max(1,Math.round(r*spread)), top=cy-Math.max(0,Math.round(r*lift));
      const elbow=x+Math.round((tip-x)*.57), elbowY=top+Math.max(1,Math.round(r*.16));
      townPixelLine(g,x,cy+Math.round(r*(.90-spread*.46)),elbow,elbowY,PAL.trBarnShade);
      townPixelLine(g,elbow,elbowY,tip,top,PAL.trTimber);
      if(winter>=.5)townPixelLine(g,elbow,elbowY-1,tip,top-1,r>6?PAL.farmSnow:PAL.farmSnowSlope);
    }
  }
  const crown=Math.round(r*(1-winter));
  if(crown<=1)return;
  gardenClump(g, x, cy + 2, crown, Math.max(1, Math.round(crown * .55)), x, dark);
  gardenClump(g, x - 1, cy, crown - 1, Math.max(1, Math.round(crown * .48)), x + 3, mid);
  gardenClump(g, x - Math.round(crown * .25), cy - 2, Math.max(1, crown - 3), Math.max(1, Math.round(crown * .34)), x + 7, light);
  rect(g, x-Math.round(crown*.5),cy-3,Math.max(2,Math.round(crown*.8)),1,PAL.seasonTrainTreeTip);
  px(g, x + Math.round(crown * .4), cy - 1, PAL.seasonTrainTreeTip);
}

function trainBush(g, x, y, rx, ry, color) {
  gardenClump(g, x, y, rx, ry, x, color);
  if (rx > 4) {
    px(g, x - 1, y - ry + 1, PAL.trHedgeLight);
    px(g, x + 2, y - ry + 1, PAL.trHedgeLight);
  }
}

function trainHaystack(g, x, base, r) {
  farmOval(g, x, base - r, r, r, PAL.trRoad);
  farmOval(g, x + 1, base - r + 1, r - 2, Math.max(1, r - 2), PAL.trRoadShade);
  rect(g, x - r, base, r * 2 + 1, 1, PAL.trHedgeDark);
  px(g, x - 2, base - r * 2 + 1, PAL.trPlaster);
}

function trainSheep(g, x, base) {
  rect(g, x, base - 2, 3, 2, PAL.trPlaster);
  px(g, x + 3, base - 2, PAL.trTimber);
  px(g, x + 1, base, PAL.trTimber);
  px(g, x + 2, base - 3, PAL.trPlasterShade);
}

function trainCow(g, x, base) {
  rect(g, x, base - 3, 6, 3, PAL.trPlaster);
  px(g, x + 1, base - 3, PAL.trTimber);
  px(g, x + 4, base - 2, PAL.trTimber);
  rect(g, x - 1, base - 3, 1, 2, PAL.trTimber);
  px(g, x + 1, base, PAL.trTimber);
  px(g, x + 4, base, PAL.trTimber);
}

function trainMidPond(g, x, y, rx, ry) {
  farmOval(g, x, y, rx, ry, PAL.trWater);
  farmOval(g, x - 2, y, rx - 4, Math.max(1, ry - 1), PAL.trWaterLight);
  for (let i = 0; i < 4; i++) px(g, x - rx + 4 + i * 7, y - 1, PAL.trWaterLight);
  rect(g, x - rx - 1, y + ry, rx * 2 + 2, 1, PAL.trHedgeDark);
  for (const off of [-rx + 2, rx - 3]) rect(g, x + off, y - 3, 1, 3, PAL.trHedgeDark);
}

function buildTrainMid(g,winter) {
  const tree=(x,y,r,opts)=>trainTree(g,x,y,r,winter,opts);
  g.clearRect(0, 0, TRAIN_MID_W, 96);
  const R = seeded(7741);
  /* 三层田：最上面是浅色的新苗，往下越来越深 */
  for (let x = 0; x < TRAIN_MID_W; x++) {
    const y0 = Math.round(trainMidTop(x)), y1 = Math.round(trainMidBand(x)), y2 = Math.round(trainMidNear(x));
    rect(g, x, y0, 1, 96 - y0, PAL.trFieldA);
    rect(g, x, y1, 1, 96 - y1, PAL.trFieldB);
    rect(g, x, y2, 1, 96 - y2, PAL.trFieldC);
    px(g, x, y0, PAL.trHedge);
    if (y1 > y0 + 1) px(g, x, y1, PAL.trHedge);
    if (y2 > y1 + 1) px(g, x, y2, PAL.trHedgeDark);
  }
  /* 田块之间斜着插几块深浅不一样的，别全是横条 */
  for (const [x0, w, top, bottom, color] of [[42, 150, 68, 81, PAL.trFieldB], [690, 120, 70, 83, PAL.trFieldC]]) {
    for (let x = x0; x < x0 + w; x++) {
      const t = (x - x0) / w;
      const a = Math.round(top + Math.sin(t * Math.PI) * 2), b = Math.round(bottom - t * 2);
      rect(g, x, a, 1, Math.max(0, b - a), color);
      px(g, x, a, PAL.trHedgeDark);
    }
    rect(g, x0, bottom, w, 1, PAL.trHedgeDark);
  }
  /* 田的最上沿：断续的树篱，不要拉成一条直线 */
  for (let x = 0; x < TRAIN_MID_W; x += 2) {
    const y = Math.round(trainMidTop(x));
    if ((x * 7) % 13 < 9) px(g, x, y, PAL.trHedgeDark);
    if ((x * 5) % 17 < 3) px(g, x, y - 1, PAL.trHedgeDark);
    if ((x * 11) % 41 < 2) { rect(g, x, y - 2, 2, 1, PAL.trHedgeDark); px(g, x, y - 3, PAL.trHedgeDark); }
  }
  /* 田里一行行的庄稼：长横线，按田块的走向排 */
  for (let x = 2; x < TRAIN_MID_W - 2; x += 7 + Math.floor(R() * 6)) {
    const y = Math.round(trainMidBand(x)) + 3 + Math.floor(R() * 3);
    rect(g, x, y, 4 + Math.floor(R() * 7), 1, R() < .6 ? PAL.trFieldC : PAL.trHedge);
  }
  /* 田埂上的小树和树篱 */
  for (let x = 8; x < TRAIN_MID_W - 8; x += 11 + Math.floor(R() * 16)) {
    const y = Math.round(trainMidNear(x)) - 1;
    if (R() < .5) trainBush(g, x, y, 1 + Math.floor(R() * 3), 1, PAL.trHedge);
    else tree(x, y + 1, 3 + Math.floor(R() * 4), { dark: PAL.trHedgeDark });
  }
  /* 村子一：三间小屋、一座谷仓和一座教堂 */
  trainCottage(g, 108, 73, 14, 8);
  trainCottage(g, 127, 74, 11, 7, { roof: PAL.trRoofDark });
  trainBarn(g, 142, 76, 18, 9);
  trainChurch(g, 176, 75);
  tree(99, 75, 7);
  tree(163, 76, 6);
  tree(198, 77, 8);
  trainBush(g, 90, 75, 4, 2, PAL.trHedge);
  for (const [x, y] of [[68, 78], [78, 80], [214, 79], [224, 81]]) trainSheep(g, x, y);
  /* 村子二：大农场、风车、草垛 */
  trainBarn(g, 486, 80, 26, 11);
  trainCottage(g, 521, 79, 16, 9);
  trainCottage(g, 546, 81, 12, 7, { roof: PAL.trRoofLight });
  trainWindmill(g, 574, 77);
  tree(462, 80, 9);
  tree(606, 81, 8);
  trainHaystack(g, 452, 82, 3);
  trainHaystack(g, 470, 84, 2);
  for (const [x, base] of [[636, 84], [648, 85]]) trainCow(g, x, base);
  trainMidPond(g, 700, 82, 24, 3);
  for (let x = 678; x < 724; x += 6) px(g, x, 80, PAL.trHedgeDark);
  /* 村子三：更远一点的几户人家 */
  trainCottage(g, 802, 76, 12, 7);
  trainCottage(g, 818, 78, 9, 6, { roof: PAL.trRoofDark });
  tree(790, 77, 6);
  tree(838, 80, 7);
  for (const [x, y] of [[860, 81], [872, 80], [881, 82]]) trainSheep(g, x, y);
  /* 山脚果园：树冠按地势错开，保留能看见田垄的空隙。 */
  for (const [x0, base, count] of [[294, 69, 7], [333, 75, 7], [897, 75, 5]]) {
    for (let i = 0; i < count; i++) {
      const x = x0 + i * 9, y = base + Math.floor(i / 3);
      tree(x, y, 2 + i % 2);
      if(winter<.5)px(g, x + 1, y - 6, i % 3 ? PAL.trHedgeLight : PAL.trRoofLight);
    }
  }
  /* 一条土路从左下斜着穿过去 */
  for (let x = 300; x < 470; x++) {
    const t = (x - 300) / 170, y = Math.round(88 - t * 12 + Math.sin(t * 8) * .8);
    rect(g, x, y, 1, 2, PAL.trRoad);
    px(g, x, y + 2, PAL.trRoadShade);
  }
  /* 一条小溪从田里横过去 */
  for (let x = 720; x < 770; x++) {
    const y = Math.round(74 + Math.sin((x - 720) * .18) * 2);
    rect(g, x, y, 1, 2, PAL.trWater);
    px(g, x, y, PAL.trWaterLight);
    px(g, x, y + 2, PAL.trHedgeDark);
  }
  /* 一座铺石的短桥横跨水渠。 */
  rect(g, 744, 71, 11, 2, PAL.trPlasterShade);
  rect(g, 743, 73, 13, 1, PAL.trRoad);
  rect(g, 745, 73, 1, 5, PAL.trTimber);
  rect(g, 753, 73, 1, 5, PAL.trTimber);
}

/* ---------- 近处：树篱、房子、篱笆，跑得快 ---------- */
function buildTrainNear(g,winter) {
  g.clearRect(0, 0, TRAIN_NEAR_W, 96);
  const R = seeded(9917);
  for (let x = 0; x < TRAIN_NEAR_W; x++) {
    const y0 = Math.round(trainNearTop(x));
    rect(g, x, y0, 1, 96 - y0, PAL.trGrass);
    px(g, x, y0, PAL.trGrassLight);
    if (y0 < 76) rect(g, x, 78, 1, 18, PAL.trGrassDark);
    else rect(g, x, 82, 1, 14, PAL.trGrassDark);
  }
  /* 近处的树篱和大树 */
  for (let x = 10; x < TRAIN_NEAR_W - 10; x += 24 + Math.floor(R() * 26)) {
    const y = Math.round(trainNearTop(x)) + 1;
    const rx = 5 + Math.floor(R() * 7);
    trainBush(g, x, y + 1, rx, 2 + Math.floor(R() * 2), R() < .3 ? PAL.trHedgeDark : PAL.trHedge);
  }
  trainTree(g, 78, 92, 13, winter);
  trainTree(g, 222, 91, 8, winter, { dark: PAL.trHedgeDark });
  trainTree(g, 352, 93, 14, winter, { dark: PAL.trHedgeDark });
  trainTree(g, 548, 92, 8, winter);
  trainTree(g, 648, 92, 13, winter);
  /* 果园边的小站台，随近景掠过。 */
  trainCottage(g, 480, 83, 21, 10, { roof: PAL.trRoofDark, chimney: false });
  rect(g, 478, 83, 36, 2, PAL.trRoadShade);
  rect(g, 477, 83, 38, 1, PAL.trPlasterShade);
  rect(g, 508, 76, 1, 7, PAL.trTimber);
  rect(g, 505, 75, 7, 3, PAL.trPlaster);
  rect(g, 506, 76, 5, 1, PAL.trFarDeep);
  /* 一段木篱笆 */
  for (let x = 214; x < 330; x += 9) {
    rect(g, x, 80, 2, 6, PAL.trTimber);
    px(g, x + 1, 80, PAL.trPlasterShade);
  }
  rect(g, 214, 82, 116, 1, PAL.trBarnShade);
  rect(g, 214, 85, 116, 1, PAL.trTimber);
  /* 贴近车窗的一排高草，给画面一个前景 */
  for (let x = 0; x < TRAIN_NEAR_W; x += 3 + Math.floor(R() * 5)) {
    const y = 78 + Math.floor(R() * 4), h = 3 + Math.floor(R() * 5);
    rect(g, x, y, 1, h, R() < .6 ? PAL.trGrassDark : PAL.trGrass);
    if (R() < .18) px(g, x, y - 1, PAL.trGrassLight);
  }
  for (let i = 0; i < 130; i++) {
    const x = 2 + Math.floor(R() * (TRAIN_NEAR_W - 4)), y = 82 + Math.floor(R() * 12);
    const c = R() < .7 ? PAL.trGrassDark : (R() < .5 ? PAL.trGrassLight : PAL.trFieldA);
    rect(g, x, y, 1, 1 + Math.floor(R() * 2), c);
    if (R() < .06) px(g, x, y - 1, R() < .5 ? PAL.w : PAL.y);
  }
  /* 牧场里的几头牛 */
  for (const [x, base] of [[380, 88], [394, 90], [414, 89], [742, 87]]) trainCow(g, x, base);
}

/* ---------- 每帧拼起来的窗外 ---------- */
function trainBlitStrip(g, layer, off = 0) {
  const w = layer.c.width;
  let x = -Math.floor(off % w);
  if (x > 0) x -= w;
  for (; x < W; x += w) g.drawImage(layer.c, x, 0);
}

function trainWire(g, x0, x1, y, sag, color) {
  for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) {
    const t = (x - x0) / Math.max(1, x1 - x0);
    px(g, x, y + Math.round(Math.sin(t * Math.PI) * sag), color);
  }
}

function drawTrainPoles(g, off = 0) {
  for (let j = -1; j <= Math.ceil((W + TRAIN_POLE_GAP) / TRAIN_POLE_GAP) + 1; j++) {
    const x = Math.round(j * TRAIN_POLE_GAP - off);
    trainWire(g, x - TRAIN_POLE_GAP, x, 43, 2, PAL.trFarDeep);
    trainWire(g, x - TRAIN_POLE_GAP, x, 49, 3, PAL.trPoleLight);
    if (x < -30 || x > W + 30) continue;
    /* 木质电线杆：杆身有亮暗两面，两道横担，瓷瓶 */
    rect(g, x, 38, 2, 58, PAL.trPole);
    rect(g, x + 1, 38, 1, 58, PAL.trPoleLight);
    px(g, x, 38, PAL.n);
    rect(g, x - 6, 43, 13, 1, PAL.trPole);
    rect(g, x - 5, 49, 11, 1, PAL.trPole);
    rect(g, x - 6, 44, 1, 4, PAL.trPoleLight);
    rect(g, x - 4, 44, 1, 4, PAL.trPoleLight);
    rect(g, x + 4, 44, 1, 4, PAL.trPoleLight);
    rect(g, x + 6, 44, 1, 4, PAL.trPoleLight);
    px(g, x - 7, 42, PAL.L); px(g, x + 8, 42, PAL.L);
    px(g, x - 5, 48, PAL.L); px(g, x + 6, 48, PAL.L);
    /* 横担下面的斜撑 */
    rect(g, x + 1, 45, 1, 3, PAL.trPole);
  }
}

function drawTrainBank(g, off = 0) {
  for (let j = -1; j <= Math.ceil((W + TRAIN_BANK_GAP) / TRAIN_BANK_GAP) + 1; j++) {
    const x = Math.round(j * TRAIN_BANK_GAP - off);
    if (x + 8 * 42 < -16 || x > W + 16) continue;
    for (let i = 0; i < 9; i++) {
      const bx = x + i * 42, r = 7 + (i * 5) % 7;
      gardenClump(g, bx, 84, r, 4, i + 2, i % 3 ? PAL.trHedgeDark : PAL.trHedge);
      for (let k = 0; k < 3; k++) {
        const gx = bx - 5 + ((i * 7 + k * 5) % 11);
        rect(g, gx, 78 + ((i + k) % 3), 1, 6, PAL.trGrassDark);
      }
      if (i % 4 === 1) px(g, bx + 2, 79, PAL.y);
    }
  }
}

/* 把窗外的一帧画到主画面上：先拼三层景，按昼夜颜色表压一遍，再叠雨雾，最后画到 raw */
function drawTrainOutside(raw, rl, t, fx, dn) {
  const {mid,near}=trainSeasonLayers(dn.season.winter);
  const v = trainView.g;
  v.clearRect(0, 0, W, 96);
  v.save();
  v.beginPath();
  TRAIN_WIN.forEach(([x, y, w, h]) => v.rect(x, y, w, h));
  v.clip();
  trainBlitStrip(v, trainFarLayer, rl.offF);
  trainBlitStrip(v, mid, rl.offM);
  trainBlitStrip(v, near, rl.offN);
  drawTrainPoles(v, rl.offP);
  drawTrainBank(v, rl.offB);
  v.restore();
  /* 昼夜：整层风景按当前时刻换色，跟底图用的是同一张表 */
  if (dn) {
    const img = v.getImageData(0, 34, W, 52), d = img.data, T = dn.table;
    const snowOffset=Math.floor(rl.offN ?? 0)%W;
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      const k = TRAIN_PAL_INDEX.get((d[i] << 16) | (d[i + 1] << 8) | d[i + 2]);
      if (k === undefined) continue;
      const position=i/4, x=(position%W+snowOffset)%W,y=34+Math.floor(position/W);
      const colors=dn.snowTable?snowMaterialTable(dn,k,y*W+x):T;
      d[i] = colors[k * 3]; d[i + 1] = colors[k * 3 + 1]; d[i + 2] = colors[k * 3 + 2]; d[i + 3] = 255;
    }
    v.putImageData(img, 0, 34);
  }
  const rain = fx.rainI, e = fx.environment;
  if (rain > .01) {
    /* 雨天的灰雾：整层往灰蓝里压一点，天和地都是湿的 */
    const m = TRAIN_PAL_INDEX.get(parseInt(PAL.trWetHaze.slice(1), 16)), T = dn ? dn.table : null;
    const c = T ? [T[m * 3], T[m * 3 + 1], T[m * 3 + 2]] : [170, 185, 183];
    v.save();
    v.beginPath(); TRAIN_WIN.forEach(([x, y, w, h]) => v.rect(x, y, w, h)); v.clip();
    v.globalAlpha = .12 * rain;
    v.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`;
    v.fillRect(0, 34, W, 52);
    v.restore();
    v.save();
    v.beginPath(); TRAIN_WIN.forEach(([x, y, w, h]) => v.rect(x, y, w, h)); v.clip();
    for (const [i, drop] of trainWindowRain.entries()) {
      const fade = clamp((rain - i / 78) * 3, 0, 1);
      if (fade <= 0) continue;
      const { x, y, dx, dy } = trainRainStreak(drop, t, e.rainTravel, spd01(rl));
      v.globalAlpha = fade * drop.alpha;
      townPixelLine(v, x, y, x + dx, y + dy, i % 6 ? PAL.Y : PAL.V);
    }
    v.restore();
  }
  raw.save();
  raw.beginPath(); TRAIN_WIN.forEach(([x, y, w, h]) => raw.rect(x, y, w, h)); raw.clip();
  raw.drawImage(trainView.c, 0, 0);
  raw.restore();
  drawSceneSnowfall(raw,dn,t,fx.season.snowfall,TRAIN_WIN,e.rainTravel*.29);
  drawTrainGlass(raw, fx, t, dn);
}

function spd01(rl) { return clamp(rl.vis, 0, 1); }

function trainSeasonLayers(winter) {
  const level=Math.round(winter*6)/6;
  if(!trainLandscapeFrames.size)buildTrainFar();
  if(!trainLandscapeFrames.has(level)) {
    const mid=makeCanvas(TRAIN_MID_W,96), near=makeCanvas(TRAIN_NEAR_W,96);
    buildTrainMid(mid.g,level);
    buildTrainNear(near.g,level);
    trainLandscapeFrames.set(level,{mid,near});
  }
  return trainLandscapeFrames.get(level);
}

/* ---------- 玻璃上的雨 ---------- */
const TRAIN_RAIN_SPAN = W + 64;
const TRAIN_RAIN_PUSH = 152;
const trainWindowRain = (() => {
  const R = seeded(661);
  return Array.from({ length: 67 }, () => ({ x: R() * TRAIN_RAIN_SPAN, y: R() * 74,
    fall: 118 + R() * 124, drift: 5 + R() * 14, duration: .017 + R() * .027, alpha: .21 + R() * .30 }));
})();

function trainRainStreak(drop, t, travel, speed) {
  const offset = (drop.x - (travel + t * drop.drift) % TRAIN_RAIN_SPAN + TRAIN_RAIN_SPAN) % TRAIN_RAIN_SPAN;
  return { x: Math.round(offset) - 32, y: 24 + Math.round((drop.y + t * drop.fall) % 74),
    dx: -Math.round((drop.drift + speed * TRAIN_RAIN_PUSH) * drop.duration), dy: Math.round(drop.fall * drop.duration) };
}

function trainNewBead(pane) {
  const [x, y, w, h] = pane;
  const start = rand(y + 2, y + h * .6);
  const head = rand(x + 3, x + w - 4);
  return { pane, x: head, y: start, start, age: 0, pause: rand(.45, 2.1), duration: rand(1.2, 3),
    trail: rand(3, 9), slope: rand(.38, .63), track: [{ x: head, y: start }], size: Math.random() < .5 ? 2 : 1 };
}
function updateTrainBead(drop, dt, speed) {
  const [, top, , h] = drop.pane;
  const p = clamp(((drop.age += dt) - drop.pause) / drop.duration, 0, 1);
  const y = lerp(drop.start, top + h - 1, p * (.18 + p * .82));
  const fall = y - drop.y;
  if (fall <= 0) return;
  const slant = .025 + speed * drop.slope;
  for (let row = Math.floor(drop.y) + 1; row <= y; row++) {
    drop.track.push({ x: drop.x - (row - drop.y) * slant, y: row });
  }
  drop.x -= fall * slant;
  drop.y = y;
  while (drop.track.length > 1 && drop.track[1].y < y - drop.trail) drop.track.shift();
}
function createTrainEffects() {
  return { cloudCover: .62, glassWet: .35, rainWait: .2, beads: [], rainTravel: 0, vendorVisit: null };
}
function updateTrainEffects(dt, fx, byId) {
  const e = fx.environment, rain = byId.rain.on;
  const rail = byId.rail, speed = spd01(rail);
  for (const [key, pace, width] of trainTravelLayers) rail[key] = ((rail[key] ?? 0) + pace * speed * dt) % width;
  e.rainTravel = (e.rainTravel + TRAIN_RAIN_PUSH * speed * dt) % TRAIN_RAIN_SPAN;
  e.cloudCover = lerp(e.cloudCover, rain ? 1 : 0, 1 - Math.exp(-dt / (rain ? 1.9 : 2.6)));
  e.glassWet = lerp(e.glassWet, fx.rainI, 1 - Math.exp(-dt / (rain ? 1.1 : 2.4)));
  if (fx.rainI > .1 && (e.rainWait -= dt) <= 0) {
    e.rainWait = rand(.11, .3) / (.4 + fx.rainI * .7);
    if (e.beads.length < 34) e.beads.push(trainNewBead(pick(TRAIN_WIN)));
  }
  for (const p of e.beads) updateTrainBead(p, dt, speed);
  e.beads = e.beads.filter(p => p.age < p.pause + p.duration);
  updateTrainDrink(e, byId.vendor, dt);
}
function drawTrainGlass(g, fx, t, dn) {
  const e = fx.environment, wet = e.glassWet;
  g.save();
  g.beginPath(); TRAIN_WIN.forEach(([x, y, w, h]) => g.rect(x, y, w, h)); g.clip();
  /* 玻璃下沿积起来的一线水汽 */
  if (wet > .03) {
    g.globalAlpha = wet * .3;
    for (const [x, y, w, h] of TRAIN_WIN) rect(g, x, y + h - 1, w, 1, PAL.trGlassDark);
  }
  /* 玻璃内沿的暗边和底部反光，让窗户有凹进去的厚度 */
  for (const [x, y, w, h] of TRAIN_WIN) {
    g.globalAlpha = .28;
    rect(g, x, y, w, 1, PAL.trGlassDark);
    g.globalAlpha = .12;
    rect(g, x, y + 1, w, 1, PAL.trGlassDark);
    g.globalAlpha = .05;
    rect(g, x, y + h - 2, w, 1, PAL.L);
  }
  /* 玻璃上的斜反光：很淡，只是让玻璃有厚度 */
  g.globalAlpha = .05 + dn.day * .035;
  for (const [x, y, w, h] of TRAIN_WIN) {
    townPixelLine(g, x + 5, y + 9, x + 27, y + h - 3, PAL.L);
    townPixelLine(g, x + 9, y + 7, x + 22, y + h - 8, PAL.L);
    if (w > 40) townPixelLine(g, x + w - 18, y + 10, x + w - 5, y + 31, PAL.L);
  }
  /* 水珠：先一道深色轨迹，再一颗亮珠，滑到一半停一下 */
  for (const drop of e.beads) {
    const opacity = clamp((drop.age + .02) * 4, 0, 1) * clamp(wet * 1.35, 0, 1);
    if (opacity <= .02) continue;
    const [left, top, w, h] = drop.pane;
    const x = Math.round(drop.x), y = Math.round(drop.y), running = drop.age > drop.pause;
    g.save();
    g.beginPath(); g.rect(left, top, w, h); g.clip();
    if (running) {
      for (const point of drop.track) {
        const alpha = opacity * smooth01(1 - (drop.y - point.y) / drop.trail);
        g.globalAlpha = alpha * .4;
        px(g, Math.round(point.x), Math.round(point.y), PAL.trGlassDark);
        g.globalAlpha = alpha * .32;
        px(g, Math.round(point.x) + 1, Math.round(point.y), PAL.L);
      }
    }
    g.globalAlpha = opacity * .72;
    rect(g, x, y - 1, drop.size + 1, running ? 3 : 2, PAL.trGlassDark);
    g.globalAlpha = opacity * (running ? 1 : .95);
    px(g, x, y, PAL.L);
    if (drop.size > 1) px(g, x + 1, y + 1, PAL.w);
    g.restore();
  }
  g.restore();
}

/* 复用小院的晴云和积聚的雨云，调整到车窗能看到的高度。 */
function paintTrainClouds(g, t, dn, cover) {
  g.save();
  g.translate(0, 35);
  g.scale(1, .65);
  FARM.paintClouds(g, t, dn, cover);
  g.restore();
}

/* ---------- 车里：车顶、行李架、墙、窗框 ---------- */
const TRAIN_SEAT_GROUPS = [[14, 98, 2], [110, 194, 2], [208, 256, 1]];
const TRAIN_SPEAKER = [264, 39, 21, 11], TRAIN_DISPLAY = [291, 31, 28, 10];

function trainInRect(x, y, [left, top, w, h]) {
  return x >= left && x < left + w && y >= top && y < top + h;
}

function drawTrainCeiling(g) {
  rect(g, 0, 0, W, 2, PAL.tr3);
  rect(g, 0, 2, W, 9, PAL.trCream);
  rect(g, 0, 2, W, 1, PAL.trCreamShade);
  rect(g, 0, 10, W, 1, PAL.trCreamShade);
  rect(g, 0, 11, W, 2, PAL.tr2);
  rect(g, 0, 13, W, 1, PAL.tr3);
  for (let x = 26; x < W; x += 52) rect(g, x, 3, 1, 8, PAL.trCreamShade);
  /* 两条灯带：外面是金属灯槽，里面是暖黄灯管 */
  for (const [x0, x1] of [[34, 146], [172, 284]]) {
    rect(g, x0, 3, x1 - x0, 7, PAL.tr2);
    rect(g, x0, 3, x1 - x0, 1, PAL.L);
    rect(g, x0 + 2, 4, x1 - x0 - 4, 5, PAL.L);
    rect(g, x0 + 3, 5, x1 - x0 - 6, 3, PAL.y);
    rect(g, x0 + 5, 6, x1 - x0 - 10, 1, PAL.w);
    rect(g, x0, 3, 2, 7, PAL.tr3);
    rect(g, x1 - 2, 3, 2, 7, PAL.tr3);
    for (let x = x0 + 8; x < x1 - 6; x += 18) px(g, x, 4, PAL.studyCard);
  }
  /* 中间的通风格栅 */
  rect(g, 152, 3, 16, 8, PAL.tr2);
  rect(g, 152, 3, 16, 1, PAL.L);
  for (let i = 0; i < 5; i++) rect(g, 153, 4 + i, 14, 1, PAL.tr4);
  rect(g, 0, 12, W, 1, PAL.tr3);
}

function drawTrainLuggage(g) {
  /* 行李架：背轨、前轨、支撑、底板 */
  rect(g, 6, 15, W - 12, 1, PAL.tr3);
  for (const x of [20, 72, 124, 176, 228, 280]) {
    rect(g, x, 15, 2, 9, PAL.tr3);
    px(g, x, 15, PAL.L);
    rect(g, x + 1, 16, 1, 7, PAL.tr4);
  }
  rect(g, 6, 23, W - 12, 2, PAL.tr4);
  rect(g, 6, 23, W - 12, 1, PAL.L);
  rect(g, 6, 25, W - 12, 1, PAL.tr3);
  /* 架上投在墙上的影子 */
  rect(g, 8, 26, W - 16, 2, PAL.trCreamShade);
  /* 硬壳箱的侧板、筋条、轮子和挂签。 */
  rect(g, 30, 21, 4, 3, PAL.n);
  rect(g, 52, 21, 4, 3, PAL.n);
  rect(g, 36, 9, 10, 3, PAL.x);
  rect(g, 38, 9, 6, 1, PAL.ct1);
  rect(g, 26, 11, 29, 12, PAL.x);
  rect(g, 27, 10, 24, 1, PAL.P);
  rect(g, 25, 12, 27, 10, PAL.r);
  rect(g, 25, 13, 2, 8, PAL.ct1);
  rect(g, 52, 12, 2, 9, PAL.ct2);
  for (const y of [14, 17, 20]) {
    rect(g, 28, y, 20, 1, PAL.ct1);
    px(g, 48, y + 1, PAL.x);
  }
  rect(g, 34, 13, 2, 9, PAL.x);
  rect(g, 33, 15, 4, 2, PAL.br1);
  rect(g, 45, 15, 5, 4, PAL.studyPaper);
  rect(g, 46, 16, 3, 1, PAL.trPlasterShade);
  px(g, 46, 20, PAL.studyOak);
  /* 帆布背包，前袋和拉链都留在正面。 */
  rect(g, 98, 10, 6, 3, PAL.trGlassDark);
  rect(g, 99, 10, 4, 1, PAL.trSeatLight);
  rect(g, 94, 11, 14, 2, PAL.trSeatLight);
  rect(g, 92, 13, 18, 9, PAL.trSeatDark);
  rect(g, 93, 13, 15, 8, PAL.se1);
  rect(g, 96, 16, 9, 5, PAL.trSeatLight);
  rect(g, 97, 17, 7, 1, PAL.trSeatDark);
  px(g, 102, 18, PAL.br1);
  rect(g, 94, 15, 1, 5, PAL.trSeatLight);
  rect(g, 96, 21, 10, 2, PAL.se2);
  /* 圆鼓的帆布旅行袋，皮提手与绑带压在包身外侧。 */
  rect(g, 199, 13, 25, 2, PAL.studyPaper);
  rect(g, 196, 15, 32, 6, PAL.trRoad);
  rect(g, 198, 21, 27, 2, PAL.trRoadShade);
  rect(g, 223, 15, 5, 6, PAL.trRoadShade);
  rect(g, 199, 15, 24, 1, PAL.trPlaster);
  rect(g, 205, 10, 14, 1, PAL.studyWalnut);
  for (const x of [204, 219]) {
    rect(g, x, 11, 2, 12, PAL.studyOak);
    px(g, x, 17, PAL.br1);
  }
  rect(g, 210, 18, 6, 3, PAL.trPlaster);
  rect(g, 211, 19, 3, 1, PAL.ct2);
  /* 纸袋 + 法棍 */
  rect(g, 266, 15, 15, 8, PAL.studyPaper);
  rect(g, 267, 15, 3, 8, PAL.studyCard);
  rect(g, 272, 12, 2, 4, PAL.z);
  rect(g, 275, 13, 2, 3, PAL.z);
  rect(g, 271, 8, 3, 7, PAL.trRoad);
  px(g, 272, 8, PAL.trRoadShade); px(g, 271, 9, PAL.studyPaper); px(g, 273, 10, PAL.studyPaper);
  rect(g, 137, 16, 16, 6, PAL.trCreamShade);
  rect(g, 135, 17, 20, 2, PAL.studyPaper);
  rect(g, 136, 19, 18, 3, PAL.trCream);
  rect(g, 137, 22, 16, 1, PAL.trRoadShade);
  rect(g, 142, 17, 2, 6, PAL.studyOak);
  rect(g, 144, 20, 4, 2, PAL.studyCard);
  /* 搭在架子上的围巾 */
  rect(g, 232, 23, 10, 3, PAL.r);
  rect(g, 238, 25, 3, 9, PAL.r);
  px(g, 232, 24, PAL.w); px(g, 235, 23, PAL.w);
  rect(g, 238, 31, 3, 1, PAL.w);
  rect(g, 7, 24, W - 14, 2, PAL.tr3);
  for (let x = 9; x < W - 10; x += 6) px(g, x, 25, PAL.tr2);
  rect(g, 7, 26, W - 14, 1, PAL.L);
  rect(g, 7, 27, W - 14, 1, PAL.trSeatDark);
  for (const [x, y] of [[60, 22], [122, 22], [186, 22], [248, 22]]) px(g, x, y, PAL.L);
}

function drawTrainWall(g) {
  /* 车顶和行李架之间的墙板：奶油色，带竖缝 */
  rect(g, 0, 13, W, 1, PAL.trCreamShade);
  rect(g, 0, 14, W, 13, PAL.trCream);
  for (let x = 5; x < W; x += 24) {
    rect(g, x, 14, 1, 13, PAL.trCreamShade);
    px(g, x, 15, PAL.studyCard);
  }
  rect(g, 0, 26, W, 1, PAL.trCreamShade);
  rect(g, 0, 27, W, 1, PAL.tr2);
  /* 窗上沿和窗下沿 */
  rect(g, 0, 28, W, 5, PAL.trCream);
  rect(g, 0, 28, W, 1, PAL.trCreamShade);
  rect(g, 0, 32, W, 1, PAL.trCreamShade);
  rect(g, 0, 33, W, 1, PAL.tr3);
  /* 窗下：腰线、木饰条、奶油墙裙 */
  rect(g, 0, 84, W, 1, PAL.tr2);
  rect(g, 0, 85, W, 3, PAL.trCreamShade);
  rect(g, 0, 88, W, 1, PAL.studyOak);
  rect(g, 0, 89, W, 1, PAL.studyWalnut);
  rect(g, 0, 90, W, 4, PAL.trCream);
  rect(g, 0, 94, W, 1, PAL.trCreamShade);
  rect(g, 0, 95, W, 1, PAL.tr3);
  /* 窗间墙垛：留出竖缝和铆钉 */
  for (const [x0, x1] of [[0, 12], [98, 110], [196, 208], [256, 320]]) {
    rect(g, x0, 34, x1 - x0, 50, PAL.trCream);
    rect(g, x0, 34, 1, 50, PAL.trCreamShade);
    rect(g, x1 - 1, 34, 1, 50, PAL.trCreamShade);
    rect(g, x0 + 1, 90, x1 - x0 - 2, 1, PAL.trCreamShade);
    for (let y = 38; y < 84; y += 12) px(g, x0 + 1, y, PAL.tr2);
  }
  rect(g, 198, 36, 7, 2, PAL.tr3);
  rect(g, 198, 36, 7, 1, PAL.tr2);
  /* 墙上的检修盖板 */
  rect(g, 2, 70, 7, 9, PAL.trCreamShade);
  rect(g, 2, 70, 7, 1, PAL.tr2);
  rect(g, 3, 72, 5, 1, PAL.tr3);
}

function drawTrainWindowFrames(g) {
  for (const [x, y, w, h] of TRAIN_WIN) {
    /* 外层金属框：只画玻璃外面的一圈，玻璃矩形必须保持干净 */
    rect(g, x - 3, y - 3, w + 6, 1, PAL.L);
    rect(g, x - 3, y - 2, w + 6, 1, PAL.tr2);
    rect(g, x - 3, y - 1, w + 6, 1, PAL.tr3);
    rect(g, x - 3, y + h, w + 6, 1, PAL.tr3);
    rect(g, x - 3, y + h + 1, w + 6, 1, PAL.tr4);
    rect(g, x - 3, y + h + 2, w + 6, 1, PAL.tr3);
    rect(g, x - 3, y - 2, 1, h + 4, PAL.L);
    rect(g, x - 2, y - 2, 1, h + 4, PAL.tr3);
    rect(g, x - 1, y - 2, 1, h + 4, PAL.tr4);
    rect(g, x + w, y - 2, 1, h + 4, PAL.tr3);
    rect(g, x + w + 1, y - 2, 1, h + 4, PAL.tr4);
    rect(g, x + w + 2, y - 2, 1, h + 4, PAL.tr4);
    /* 切掉四角，看起来是圆角金属件 */
    for (const [cx, cy] of [[x - 3, y - 3], [x + w + 2, y - 3], [x - 3, y + h + 2], [x + w + 2, y + h + 2]]) {
      px(g, cx, cy, PAL.trCream);
    }
    /* 框上的铆钉 */
    for (let i = 10; i < w; i += 22) {
      px(g, x + i, y - 1, PAL.tr4);
      px(g, x + i, y + h + 2, PAL.tr4);
    }
    /* 顶部的遮阳板滑槽 */
    rect(g, x + 2, y - 2, w - 4, 1, PAL.trGlassDark);
    rect(g, x + w - 12, y - 2, 5, 1, PAL.tr3);
  }
}

/* 玻璃边、窗台、窗台上的小东西：必须在 clearRect 之后画 */
function drawTrainWindowDressing(g) {
  for (const [x, y, w, h] of TRAIN_WIN) {
    /* 玻璃四周的胶条 */
    rect(g, x, y, w, 1, PAL.trGlassDark);
    rect(g, x, y + h - 1, w, 1, PAL.trGlassDark);
    rect(g, x, y, 1, h, PAL.trGlassDark);
    rect(g, x + w - 1, y, 1, h, PAL.trGlassDark);
    /* 底部的小锁扣 */
    rect(g, x + Math.round(w / 2) - 4, y + h - 3, 8, 2, PAL.tr3);
    px(g, x + Math.round(w / 2) - 4, y + h - 3, PAL.L);
    px(g, x + Math.round(w / 2) + 3, y + h - 2, PAL.tr4);
    /* 木窗台：上面一条亮边，下面一条阴影 */
    rect(g, x - 4, y + h + 1, w + 8, 1, PAL.studyPaper);
    rect(g, x - 4, y + h + 2, w + 8, 2, PAL.studyOak);
    rect(g, x - 4, y + h + 4, w + 8, 1, PAL.studyWalnut);
    rect(g, x - 4, y + h + 1, 1, 4, PAL.studyOak);
    rect(g, x + w + 3, y + h + 1, 1, 4, PAL.studyWalnut);
    for (let i = 18; i < w; i += 28) rect(g, x + i, y + h + 5, 1, 1, PAL.studyWalnut);
    rect(g, x - 4, y + h + 6, w + 8, 1, PAL.trCreamShade);
  }
  /* 窗台上的纸杯 */
  rect(g, 87, 84, 9, 1, PAL.studyWalnut);
  rect(g, 89, 78, 6, 6, PAL.trPlasterShade);
  rect(g, 89, 78, 5, 5, PAL.studyPaper);
  rect(g, 90, 80, 4, 3, PAL.ct1);
  rect(g, 88, 77, 8, 2, PAL.trGlassDark);
  rect(g, 89, 77, 6, 1, PAL.tr4);
  /* 第三扇窗上的小多肉 */
  rect(g, 246, 80, 7, 4, PAL.ct2);
  rect(g, 246, 80, 7, 1, PAL.ct1);
  px(g, 247, 79, PAL.trHedge); px(g, 249, 78, PAL.trGrass); px(g, 251, 79, PAL.trHedgeLight);
  px(g, 250, 77, PAL.trGrassLight);
  /* 第二扇窗台上的车票 */
  rect(g, 176, 82, 5, 1, PAL.y);
  px(g, 178, 82, PAL.studyPaper);
}

function drawTrainWindowArea(g) {
  for (const [x, y, w, h] of TRAIN_WIN) {
    rect(g, x + 2, y, w - 4, h, PAL.w);
    rect(g, x, y + 2, w, h - 4, PAL.w);
  }
}

/* ---------- 座椅 ---------- */
function drawTrainSeat(g, sx, sw, edgeL, edgeR) {
  /* 椅背比坐垫窄，两侧留出扶手的位置 */
  const bx0 = sx + 4, bx1 = sx + sw - 5, bw = bx1 - bx0;
  const hx0 = bx0 + 5, hx1 = bx1 - 5, hw = hx1 - hx0;
  const cx = Math.round((bx0 + bx1) / 2);
  /* 椅背：上窄下宽，腰靠处鼓出来 */
  rect(g, bx0, 100, bw, 33, PAL.trSeatDark);
  rect(g, bx0 + 1, 101, bw - 2, 31, PAL.se2);
  rect(g, bx0 + 2, 102, bw - 4, 29, PAL.se1);
  rect(g, bx0 + 1, 101, bw - 2, 1, PAL.trSeatLight);
  rect(g, bx0 + 1, 110, 3, 22, PAL.se2);
  rect(g, bx1 - 4, 110, 3, 22, PAL.se2);
  rect(g, bx0 + 3, 110, 1, 22, PAL.trSeatLight);
  rect(g, bx1 - 5, 110, 1, 22, PAL.trSeatLight);
  rect(g, bx0 + 5, 119, bw - 10, 2, PAL.trSeatDark);
  rect(g, bx0 + 5, 121, bw - 10, 1, PAL.trSeatLight);
  for (const y of [110, 124]) {
    px(g, cx - 4, y, PAL.trSeatDark);
    px(g, cx + 3, y, PAL.trSeatDark);
  }
  for (let y = 108; y < 120; y += 2) {
    for (let x = bx0 + 5 + y % 4; x < bx1 - 5; x += 6) px(g, x, y, PAL.trSeatLight);
  }
  /* 头枕：独立软垫，两根金属杆撑着，不再像贴上去的标签 */
  rect(g, hx0, 96, hw, 2, PAL.trCreamShade);
  rect(g, hx0 + 1, 95, hw - 2, 1, PAL.trCream);
  rect(g, hx0, 98, hw, 8, PAL.trCream);
  rect(g, hx0 + 1, 105, hw - 2, 1, PAL.trCreamShade);
  rect(g, hx0, 97, 1, 8, PAL.trSeatDark);
  rect(g, hx1 - 1, 97, 1, 8, PAL.trSeatDark);
  rect(g, hx0, 104, hw, 1, PAL.trSeatDark);
  rect(g, hx0 + 1, 98, hw - 2, 1, PAL.studyPaper);
  rect(g, cx, 98, 1, 5, PAL.trCreamShade);
  rect(g, cx - 4, 106, 1, 5, PAL.tr4);
  rect(g, cx + 3, 106, 1, 5, PAL.tr4);
  rect(g, cx - 3, 92, 6, 2, PAL.tr3);
  px(g, cx - 3, 92, PAL.L);
  /* 椅背袋：只放一本杂志，颜色收敛一点 */
  const pw = Math.round(bw * .62), px0 = cx - Math.round(pw / 2);
  rect(g, px0, 126, pw, 7, PAL.se2);
  rect(g, px0, 126, pw, 1, PAL.trSeatDark);
  rect(g, px0 + 1, 132, pw - 2, 1, PAL.trSeatDark);
  rect(g, px0 + 2, 123, 5, 4, PAL.studyPaper);
  rect(g, px0 + 2, 123, 5, 1, PAL.b);
  rect(g, px0 + 2, 126, 5, 1, PAL.studyCard);
  /* 坐垫：前缘圆角、顶面亮、前脸暗 */
  rect(g, sx + 2, 134, sw - 4, 2, PAL.se2);
  rect(g, sx + 1, 136, sw - 2, 3, PAL.se1);
  rect(g, sx + 1, 136, sw - 2, 1, PAL.trSeatLight);
  rect(g, sx, 139, sw, 10, PAL.se1);
  rect(g, sx + 1, 140, sw - 2, 1, PAL.trSeatLight);
  rect(g, sx, 145, sw, 3, PAL.se2);
  rect(g, sx, 148, sw, 2, PAL.trSeatDark);
  px(g, sx, 139, PAL.trSeatDark); px(g, sx + sw - 1, 139, PAL.trSeatDark);
  px(g, sx, 149, PAL.trSeatDark); px(g, sx + sw - 1, 149, PAL.trSeatDark);
  rect(g, sx + 4, 142, sw - 8, 1, PAL.se2);
  rect(g, sx + 4, 143, sw - 8, 1, PAL.trSeatLight);
  rect(g, cx, 140, 1, 5, PAL.se2);
  /* 扶手：只在座位侧面，短杆加一块软垫 */
  const arm = (ax) => {
    rect(g, ax, 127, 4, 3, PAL.tr3);
    rect(g, ax, 127, 4, 1, PAL.L);
    rect(g, ax + 1, 130, 2, 6, PAL.tr4);
    rect(g, ax + 1, 130, 1, 6, PAL.L);
  };
  if (edgeL) arm(sx + 1);
  if (edgeR) arm(sx + sw - 5);
}

function drawTrainSeats(g) {
  for (const [x0, x1, n] of TRAIN_SEAT_GROUPS) {
    const sw = Math.floor((x1 - x0) / n);
    for (let i = 0; i < n; i++) {
      const sx = x0 + i * sw;
      drawTrainSeat(g, sx, sw, i === 0, i === n - 1);
      if (i > 0) rect(g, sx, 134, 1, 16, PAL.trSeatDark);
    }
    /* 长椅的两端和中间加支脚，别让坐垫悬空 */
    for (const lx of [x0 + 4, Math.round((x0 + x1) / 2) - 1, x1 - 7]) {
      rect(g, lx, 150, 3, 2, PAL.tr4);
      px(g, lx, 150, PAL.L);
    }
    rect(g, x0, 96, x1 - x0, 1, PAL.trSeatDark);
    rect(g, x0, 151, x1 - x0, 1, PAL.trSeatDark);
  }
  /* 第一格头枕上搭一条红围巾，给画面一点暖色 */
  rect(g, 20, 96, 9, 2, PAL.r);
  rect(g, 27, 98, 2, 7, PAL.r);
  rect(g, 20, 98, 2, 5, PAL.r);
  px(g, 22, 97, PAL.w); px(g, 24, 96, PAL.w); px(g, 27, 101, PAL.w);
  /* 单人座上放一只帆布手提袋，袋口露出一截围巾 */
  rect(g, 222, 135, 16, 14, PAL.trRoad);
  rect(g, 222, 135, 16, 1, PAL.studyPaper);
  rect(g, 224, 137, 12, 2, PAL.trRoadShade);
  rect(g, 224, 141, 12, 1, PAL.trRoadShade);
  rect(g, 224, 133, 1, 5, PAL.trTimber);
  rect(g, 235, 133, 1, 5, PAL.trTimber);
  rect(g, 226, 140, 7, 2, PAL.trBarn);
  rect(g, 228, 133, 2, 4, PAL.r);
  rect(g, 229, 136, 1, 2, PAL.r);
  rect(g, 222, 148, 16, 1, PAL.trSeatDark);
  /* 第二格坐垫上留一张报纸 */
  rect(g, 157, 137, 11, 4, PAL.studyPaper);
  rect(g, 157, 137, 11, 1, PAL.studyCard);
  for (let i = 0; i < 3; i++) rect(g, 159, 138 + i, 7, 1, PAL.tr4);
}

function drawTrainAisleShape(g) {
  rect(g, 4, 154, 312, 22, PAL.trCarpet);
  rect(g, 2, 157, 316, 16, PAL.trCarpet);
}

function drawTrainFloor(g, R) {
  rect(g, 0, 152, W, 1, PAL.tr3);
  rect(g, 0, 152, W, 1, PAL.L);
  rect(g, 0, 153, W, 24, PAL.trFloorDark);
  drawTrainAisleShape(g);
  /* 编织地毯：细小的十字纹，不要棋盘格 */
  for (let y = 156; y < 175; y += 3) {
    for (let x = (y * 3) % 7; x < W; x += 7) {
      px(g, x, y, PAL.trCarpetLight);
      if (y + 1 < 175) px(g, x, y + 1, PAL.trCarpetDark);
    }
  }
  rect(g, 7, 155, W - 14, 1, PAL.trCarpetLight);
  rect(g, 7, 173, W - 14, 1, PAL.trCarpetLight);
  /* 座椅和机器下面的影子 */
  for (const [x0, x1] of TRAIN_SEAT_GROUPS) rect(g, x0 - 1, 152, x1 - x0 + 2, 4, PAL.trCarpetDark);
  rect(g, 258, 152, 32, 3, PAL.trCarpetDark);
  rect(g, 290, 152, 30, 3, PAL.trCarpetDark);
  /* 磨损和反光 */
  for (let i = 0; i < 26; i++) {
    const x = 4 + Math.floor(R() * (W - 10)), y = 156 + Math.floor(R() * 18);
    rect(g, x, y, 2 + Math.floor(R() * 5), 1, R() < .5 ? PAL.trCarpetLight : PAL.trCarpetDark);
  }
  /* 地毯收边和黄铜压条 */
  rect(g, 0, 175, W, 1, PAL.trCarpetLight);
  rect(g, 0, 176, W, 1, PAL.studyOak);
  rect(g, 0, 177, W, 1, PAL.studyWalnut);
  rect(g, 0, 178, W, 2, PAL.tr3);
}

/* ---------- 时钟、售货机、尽头门、小物件 ---------- */
function drawTrainClockFace(g) {
  pixCircle(g, 202, 52, 5, PAL.trGlassDark);
  pixCircle(g, 202, 52, 4, PAL.studyPaper);
  px(g, 202, 47, PAL.L);
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * TAU;
    px(g, 202 + Math.round(Math.cos(a) * 3), 52 + Math.round(Math.sin(a) * 3), i % 3 === 0 ? PAL.tr4 : PAL.trCreamShade);
  }
  px(g, 202, 52, PAL.tr4);
}

function drawTrainVending(g) {
  rect(g, 264, 149, 4, 3, PAL.trGlassDark);
  rect(g, 283, 149, 4, 3, PAL.trGlassDark);
  rect(g, 263, 86, 23, 2, PAL.ct1);
  rect(g, 261, 88, 28, 60, PAL.x);
  rect(g, 261, 88, 25, 60, PAL.r);
  rect(g, 261, 89, 2, 57, PAL.ct1);
  rect(g, 263, 87, 23, 1, PAL.P);
  rect(g, 287, 89, 1, 55, PAL.ct2);
  rect(g, 262, 147, 26, 3, PAL.trGlassDark);
  rect(g, 263, 147, 23, 1, PAL.ct2);
  /* 顶部灯箱 */
  rect(g, 264, 90, 22, 8, PAL.trGlassDark);
  rect(g, 265, 91, 20, 6, PAL.studyPaper);
  rect(g, 267, 92, 3, 4, PAL.ct1);
  px(g, 268, 94, PAL.w);
  rect(g, 272, 92, 10, 1, PAL.trSeatLight);
  rect(g, 272, 94, 7, 1, PAL.trSeatDark);
  rect(g, 272, 95, 9, 1, PAL.studyCard);
  /* 陈列窗：三排饮料 */
  rect(g, 264, 99, 17, 34, PAL.N);
  rect(g, 264, 99, 17, 1, PAL.tr3);
  const canC = [PAL.ct1, PAL.y, PAL.b, PAL.trHedgeLight, PAL.P, PAL.L];
  for (let row = 0; row < 3; row++) {
    const y = 103 + row * 10;
    rect(g, 265, y + 5, 15, 1, PAL.tr3);
    for (let i = 0; i < 4; i++) {
      const c = canC[(row * 4 + i) % canC.length];
      const x = 266 + i * 3;
      if ((i + row) % 3 === 1) px(g, x, y - 1, PAL.L);
      rect(g, x, y, 2, 5, c);
      rect(g, x, y + 2, 2, 1, i % 2 ? PAL.trPlaster : PAL.w);
      px(g, x + 1, y + 4, PAL.tr3);
    }
  }
  /* 玻璃上只有两条很淡的反光，不要大块白斑 */
  townPixelLine(g, 266, 100, 270, 106, PAL.tr4);
  townPixelLine(g, 266, 111, 269, 116, PAL.tr4);
  /* 按钮和投币口 */
  rect(g, 282, 99, 5, 30, PAL.n);
  rect(g, 282, 99, 5, 1, PAL.tr3);
  for (let row = 0; row < 3; row++) for (let i = 0; i < 2; i++) {
    const c = (row + i) % 3 === 0 ? PAL.y : (row + i) % 3 === 1 ? PAL.w : PAL.L;
    rect(g, 283 + i * 2, 103 + row * 5, 1, 2, c);
  }
  rect(g, 282, 119, 5, 2, PAL.N);
  px(g, 283, 119, PAL.L);
  rect(g, 282, 124, 5, 3, PAL.tr4);
  rect(g, 283, 125, 3, 1, PAL.N);
  /* 取货口 */
  rect(g, 264, 136, 21, 11, PAL.o);
  rect(g, 265, 137, 19, 9, PAL.N);
  rect(g, 265, 137, 19, 1, PAL.tr3);
  rect(g, 266, 145, 17, 1, PAL.tr4);
  rect(g, 267, 144, 15, 1, PAL.tr3);
  for (let i = 0; i < 5; i++) px(g, 265 + i * 4, 134, PAL.ct1);
}

function drawTrainDrinkCan(g, x, y, tilted = false) {
  x = Math.round(x); y = Math.round(y);
  if (tilted) {
    rect(g, x - 3, y - 4, 5, 2, PAL.trSeatLight);
    rect(g, x - 1, y - 2, 5, 2, PAL.se2);
    rect(g, x - 3, y - 4, 1, 2, PAL.L);
    px(g, x + 1, y - 2, PAL.studyPaper);
    return;
  }
  rect(g, x - 2, y - 5, 5, 5, PAL.trSeatLight);
  rect(g, x - 2, y - 5, 5, 1, PAL.L);
  rect(g, x - 1, y - 3, 3, 1, PAL.studyPaper);
  rect(g, x + 2, y - 4, 1, 3, PAL.se2);
}

function drawTrainVendedCan(g, item, job) {
  if (!item.on && (!job || job.phase !== 'drink')) return;
  let age = 2.2 - item.vendT;
  if (job?.phase === 'drink') {
    if (job.age >= trainDrinkTakeTime) return;
    age = trainDrinkDropTime;
  } else if (job?.phase === 'vend') age = job.age;
  else if (item.vendT <= 0) return;
  const fall = clamp((age - .26) / .68, 0, 1);
  const bounce = Math.max(0, Math.sin(Math.PI * clamp((age - .94) / .24, 0, 1)) * 1.5);
  const y = lerp(134, trainDrinkTray.y, fall * fall) - bounce;
  g.save();
  g.beginPath(); g.rect(265, 137, 19, 7); g.clip();
  drawTrainDrinkCan(g, trainDrinkTray.x, y);
  g.restore();
}

function drawTrainBroadcast(g) {
  const [sx, sy, sw, sh] = TRAIN_SPEAKER, [x, y, w, h] = TRAIN_DISPLAY;
  rect(g, sx + 1, sy, sw - 2, sh, PAL.tr3);
  rect(g, sx, sy + 1, sw, sh - 2, PAL.tr4);
  rect(g, sx + 1, sy + 1, sw - 2, 1, PAL.L);
  rect(g, sx + 4, sy + 3, sw - 8, 5, PAL.trGlassDark);
  for (let r = 0; r < 3; r++) {
    for (let i = 0; i < 6; i++) px(g, sx + 5 + 2 * i + r % 2, sy + 3 + 2 * r, PAL.tr3);
  }
  px(g, sx + 2, sy + 5, PAL.tr2); px(g, sx + sw - 3, sy + 5, PAL.tr2);
  rect(g, x + 1, y, w - 2, h, PAL.tr3);
  rect(g, x, y + 1, w, h - 2, PAL.trGlassDark);
  rect(g, x + 2, y + 2, w - 4, h - 4, PAL.N);
  rect(g, x + 2, y + 1, w - 4, 1, PAL.tr4);
  px(g, x + 1, y + 5, PAL.tr4); px(g, x + w - 2, y + 5, PAL.tr4);
}

function drawTrainBroadcastLights(g, item, t) {
  if (item.vis < .02) return;
  const [x, y, w, h] = TRAIN_DISPLAY;
  const live = item.on && item.annT > 0;
  g.save();
  g.globalAlpha = item.vis * .86;
  rect(g, TRAIN_SPEAKER[0] + 3, TRAIN_SPEAKER[1] + 8, 2, 1, live ? '#ffc477' : '#8ab69c');
  if (live) {
    g.beginPath(); g.rect(x + 3, y + 2, w - 6, h - 4); g.clip();
    const shift = Math.floor((5 - item.annT) * 12) % 30;
    for (const repeat of [0, 30]) {
      const start = x + 4 + repeat - shift;
      const heights = [1, 2, 4, 3, 2, 4, 1, 3];
      for (const [i, height] of heights.entries()) {
        const litHeight = height + (i % 3 === 1 && Math.sin(t * 17 + i) > .4 ? 1 : 0);
        rect(g, start + i * 3, y + 7 - litHeight, 1, litHeight, i % 3 ? '#ff935a' : '#ffe4a0');
      }
    }
  } else {
    rect(g, x + 5, y + 5, 3, 1, '#d78455');
    rect(g, x + 10, y + 5, 3, 1, '#d78455');
  }
  g.restore();
}

function drawTrainDoor(g) {
  /* 门框：凹进墙里 */
  rect(g, 290, 50, 30, 102, PAL.tr3);
  rect(g, 291, 51, 28, 100, PAL.tr2);
  rect(g, 291, 51, 28, 1, PAL.L);
  rect(g, 291, 150, 28, 1, PAL.tr4);
  /* 奶油色门板，带木饰边 */
  rect(g, 293, 55, 24, 94, PAL.trCream);
  rect(g, 293, 55, 24, 1, PAL.studyPaper);
  rect(g, 293, 55, 1, 94, PAL.trCreamShade);
  rect(g, 316, 55, 1, 94, PAL.studyWalnut);
  rect(g, 293, 148, 24, 1, PAL.trCreamShade);
  /* 门上的小窗：暗的过道，右侧一条暖光 */
  rect(g, 295, 61, 20, 26, PAL.tr3);
  rect(g, 296, 62, 18, 24, PAL.N);
  rect(g, 297, 63, 16, 22, PAL.trGlassDark);
  rect(g, 307, 63, 5, 22, PAL.N);
  rect(g, 308, 64, 3, 20, PAL.y);
  rect(g, 309, 65, 1, 18, PAL.w);
  rect(g, 298, 63, 2, 22, PAL.trPole);
  rect(g, 303, 63, 1, 22, PAL.trPole);
  townPixelLine(g, 299, 84, 305, 65, PAL.tr3);
  rect(g, 296, 62, 18, 1, PAL.tr4);
  /* 上、中、下三块凹板 */
  rect(g, 296, 92, 18, 17, PAL.trCreamShade);
  rect(g, 297, 93, 16, 15, PAL.trCream);
  rect(g, 297, 93, 16, 1, PAL.studyPaper);
  rect(g, 296, 114, 18, 26, PAL.trCreamShade);
  rect(g, 297, 115, 16, 24, PAL.trCream);
  rect(g, 297, 115, 16, 1, PAL.studyPaper);
  /* 门把手和锁 */
  rect(g, 293, 104, 2, 11, PAL.y);
  rect(g, 293, 104, 2, 1, PAL.w);
  rect(g, 293, 114, 2, 1, PAL.x);
  px(g, 294, 109, PAL.studyWalnut);
  /* 合页、闭门器和踢脚板 */
  for (const y of [60, 100, 140]) { rect(g, 291, y, 2, 4, PAL.tr4); px(g, 291, y, PAL.L); }
  rect(g, 300, 56, 12, 2, PAL.tr3);
  rect(g, 300, 56, 12, 1, PAL.L);
  rect(g, 293, 143, 24, 5, PAL.tr3);
  for (let i = 0; i < 5; i++) rect(g, 295 + i * 5, 144, 3, 1, PAL.tr4);
  /* 门槛 */
  rect(g, 291, 151, 28, 2, PAL.tr4);
}

function drawTrainPoster(g) {
  /* 售货机上面的线路图：给大片空墙一点信息 */
  rect(g, 262, 54, 26, 30, PAL.tr3);
  rect(g, 263, 55, 24, 28, PAL.studyCard);
  rect(g, 263, 55, 24, 1, PAL.studyPaper);
  rect(g, 265, 59, 20, 1, PAL.trTimber);
  for (const x of [266, 271, 276, 281]) {
    px(g, x, 58, PAL.tr4); px(g, x, 60, PAL.tr4);
    rect(g, x - 1, 59, 3, 1, PAL.trTimber);
  }
  rect(g, 276, 57, 2, 2, PAL.r);
  for (let i = 0; i < 4; i++) rect(g, 266, 64 + i * 3, 18 - i * 2, 1, PAL.tr4);
  rect(g, 266, 77, 6, 1, PAL.trHedgeDark);
  rect(g, 274, 77, 8, 1, PAL.trHedgeDark);
  /* 一枚小小的火车图标 */
  rect(g, 274, 68, 6, 3, PAL.tr3);
  px(g, 275, 68, PAL.y); px(g, 278, 68, PAL.y);
  px(g, 275, 71, PAL.tr4); px(g, 278, 71, PAL.tr4);
}

function drawTrainProps(g) {
  drawTrainPoster(g);
  drawTrainBroadcast(g);
  rect(g, 296, 42, 15, 7, PAL.trHedge);
  rect(g, 296, 42, 15, 1, PAL.trHedgeLight);
  rect(g, 298, 44, 2, 3, PAL.studyPaper);
  rect(g, 301, 45, 6, 1, PAL.studyPaper);
  px(g, 306, 44, PAL.studyPaper); px(g, 306, 46, PAL.studyPaper);
  rect(g, 296, 48, 15, 1, PAL.trHedgeDark);
  /* 售货机旁的小回收桶。 */
  rect(g, 252, 140, 7, 11, PAL.tr4);
  rect(g, 253, 140, 6, 2, PAL.L);
  rect(g, 253, 142, 5, 1, PAL.trGlassDark);
  rect(g, 253, 145, 2, 3, PAL.tr2);
  rect(g, 253, 151, 6, 1, PAL.trGlassDark);
  /* 禁烟牌：窄一点，塞进 12 像素的墙垛 */
  rect(g, 2, 38, 7, 9, PAL.w);
  rect(g, 2, 38, 7, 1, PAL.studyCard);
  rect(g, 3, 40, 5, 1, PAL.r);
  rect(g, 3, 41, 4, 1, PAL.tr4);
  rect(g, 3, 43, 2, 1, PAL.tr4);
  rect(g, 1, 46, 9, 1, PAL.r);
  /* 破窗锤：红盒子里一柄小锤 */
  rect(g, 2, 51, 7, 11, PAL.r);
  rect(g, 2, 51, 7, 1, PAL.P);
  rect(g, 3, 53, 5, 7, PAL.studyCard);
  rect(g, 4, 56, 3, 1, PAL.tr4);
  rect(g, 5, 55, 1, 4, PAL.tr4);
  px(g, 4, 55, PAL.tr3);
  rect(g, 2, 61, 7, 1, PAL.x);
  /* 灭火器 */
  rect(g, 100, 60, 7, 2, PAL.n);
  rect(g, 101, 62, 5, 13, PAL.r);
  rect(g, 101, 62, 2, 13, PAL.P);
  rect(g, 102, 65, 3, 4, PAL.w);
  rect(g, 102, 66, 3, 1, PAL.r);
  rect(g, 100, 64, 1, 7, PAL.x);
  rect(g, 98, 65, 2, 1, PAL.n);
  rect(g, 98, 65, 1, 5, PAL.n);
  rect(g, 101, 75, 5, 2, PAL.tr3);
  rect(g, 101, 74, 5, 1, PAL.x);
  /* 窗间的车厢编号牌。 */
  rect(g, 199, 65, 7, 8, PAL.tr4);
  rect(g, 200, 66, 5, 5, PAL.studyCard);
  rect(g, 201, 67, 2, 1, PAL.tr4);
  px(g, 201, 69, PAL.tr4); px(g, 202, 69, PAL.tr4);
}

/* ---------- 车里的光：窗口透进来的阳光、地板上的光斑、夜里的暖灯 ---------- */
let TRAIN_DUST = null;
function drawTrainSunlight(g, fx, dn, t, rl) {
  const e = fx.environment;
  const strength = dn.day * dn.sun.k * (1 - smooth01(e.cloudCover * .92));
  const sway = Math.sin(t * 1.9) * 1.6 * spd01(rl);
  if (strength > .04) {
    g.save();
    g.globalCompositeOperation = 'screen';
    const rgb = dn.warm > .35 ? '255,204,138' : '255,246,205';
    for (const [x, y, w] of TRAIN_WIN) {
      const slant = clamp((dn.sun.x - (x + w / 2)) / 95, -1.1, 1.1);
      const bx = x + sway, x0 = bx + slant * 38, x1 = bx + w + slant * 38;
      g.globalAlpha = .085 * strength;
      g.fillStyle = `rgb(${rgb})`;
      g.beginPath();
      g.moveTo(bx + 1, 84); g.lineTo(bx + w - 1, 84);
      g.lineTo(x1 + 14, 180); g.lineTo(x0 - 14, 180);
      g.closePath(); g.fill();
      /* 地板上更实的一块：形状跟着窗户走 */
      g.globalAlpha = .13 * strength;
      g.beginPath();
      g.moveTo(x0, 152); g.lineTo(x1, 152);
      g.lineTo(x1 + 7, 178); g.lineTo(x0 - 7, 178);
      g.closePath(); g.fill();
    }
    g.restore();
    if (!TRAIN_DUST) {
      const R = seeded(5511);
      TRAIN_DUST = [];
      for (let i = 0; i < 30; i++) TRAIN_DUST.push({ x: R() * W, y: 92 + R() * 76, p: R() * TAU, s: .5 + R() });
    }
    g.save();
    g.fillStyle = '#fff6d8';
    for (const d of TRAIN_DUST) {
      const x = Math.round((d.x + Math.sin(t * d.s + d.p) * 7 + t * 1.6 * d.s) % W);
      const y = Math.round(d.y + Math.sin(t * d.s * .7 + d.p) * 6);
      g.globalAlpha = .16 * strength * (.45 + .55 * Math.sin(t * 2 + d.p));
      g.fillRect(x, y, 1, 1);
    }
    g.restore();
  }
  /* 夜里：车顶灯在座椅和地板上留下两团暖光 */
  if (dn.lit > .06) {
    g.save();
    g.globalCompositeOperation = 'screen';
    for (const x of [96, 226]) {
      const grad = g.createRadialGradient(x, 150, 4, x, 150, 74);
      grad.addColorStop(0, `rgba(255,224,156,${.16 * dn.lit})`);
      grad.addColorStop(1, 'rgba(255,224,156,0)');
      g.fillStyle = grad;
      g.fillRect(x - 80, 96, 160, 84);
    }
    /* 车顶灯带往上打的一层暖光，让夜里车内比窗外亮 */
    for (const x of [90, 226]) {
      const grad = g.createRadialGradient(x, 30, 2, x, 30, 66);
      grad.addColorStop(0, `rgba(255,226,164,${.12 * dn.lit})`);
      grad.addColorStop(1, 'rgba(255,226,164,0)');
      g.fillStyle = grad;
      g.fillRect(x - 70, 0, 140, 100);
    }
    g.restore();
  }
}
