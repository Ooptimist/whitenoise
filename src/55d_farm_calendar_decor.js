'use strict';

/* ---------- 元旦、清明、劳动节、国庆与重阳的庭院摆设 ---------- */
const farmCalendarFestivalProps = {
  newyear:    { x: 135, y: 133, w: 24, h: 24, name: '新年钟', tip: '敲响一声新年钟', draw: drawNewYearBell },
  qingming:   { x: 191, y: 113, w: 16, h: 11, name: '纸鸢线轴', tip: '牵一牵风筝线', draw: drawQingmingReel },
  laborday:   { x: 111, y: 151, w: 46, h: 20, name: '小院苗圃', tip: '给菜苗浇水', draw: drawLaborDayBed },
  nationalday:{ x: 232, y: 117, w: 30, h: 17, name: '国庆纪念牌', tip: '放一束节日烟花', draw: drawNationalDaySign },
  chongyang:  { x: 34, y: 116, w: 32, h: 18, name: '重阳糕与秋菊', tip: '点一份重阳糕', draw: drawChongyangTable },
};

function hitFarmCalendarFestival(fest, x, y) {
  const prop = farmCalendarFestivalProps[fest];
  if (!prop || Math.abs(x - prop.x) > prop.w / 2 || y < prop.y - prop.h || y > prop.y) return null;
  return {
    id: 'fest-' + fest, name: prop.name, tip: () => prop.tip,
    outline: g => prop.draw(g, time),
    activate: () => {
      festivalState.burstT = 2.4;
      playFestivalSfx(fest === 'chongyang' ? 'guzheng' : 'bell', prop.x);
      if (fest === 'nationalday' && festivalState.fireworks.length < 4) {
        spawnFestivalFirework(148, 22, true);
        spawnFestivalFirework(219, 30, true);
      }
      const water = fest === 'laborday';
      const color = water || fest === 'newyear' ? festInk.U : fest === 'qingming' ? festInk.V : festInk.y;
      for (let i = 0; i < 9; i++) {
        festivalState.particles.push({
          kind: water ? 'spark' : 'float', x: water ? prop.x + 12 : prop.x + rand(-5, 5), y: prop.y - (fest === 'newyear' ? 16 : 10),
          vx: water ? rand(-21, -9) : rand(-8, 8), vy: rand(-13, -4), age: 0,
          life: water ? rand(.4, .65) : rand(.7, 1.25), color,
        });
      }
      showToast({
        newyear: '🔔 新年钟响了。新的一年，平安顺意。',
        qingming: '🪁 春风把纸鸢托高了一点。',
        laborday: '🌱 浇好水了，等小苗慢慢长大。',
        nationalday: '🎉 院子上空亮起了节日烟花。',
        chongyang: '🌼 菊花正好，尝一块重阳糕。',
      }[fest]);
    },
  };
}

function drawNewYearBell(g, t) {
  const { x, y } = farmCalendarFestivalProps.newyear;
  farmOval(g, x, y, 13, 2, PAL.u);
  for (const dx of [-9, 9]) {
    rect(g, x + dx - 1, y - 20, 3, 20, festInk.o);
    px(g, x + dx, y - 5, festInk.U);
    rect(g, x + dx - 2, y - 2, 5, 2, festInk.u);
  }
  rect(g, x - 12, y - 23, 25, 4, festInk.o);
  rect(g, x - 11, y - 23, 23, 2, festInk.u);
  rect(g, x - 10, y - 23, 21, 1, festInk.U);
  const dx = Math.round(Math.sin(t * 15) * festivalState.burstT);
  townPixelLine(g, x, y - 20, x + dx, y - 16, festInk.g);
  pixCircle(g, x + dx, y - 13, 4, festInk.g);
  pixCircle(g, x + dx - 1, y - 14, 3, festInk.G);
  rect(g, x + dx - 5, y - 11, 11, 3, festInk.g);
  rect(g, x + dx - 4, y - 11, 9, 1, festInk.y);
  px(g, x + dx, y - 7, festInk.G);
}

function drawQingmingReel(g) {
  const { x, y } = farmCalendarFestivalProps.qingming;
  farmOval(g, x, y, 8, 2, PAL.u);
  rect(g, x - 7, y - 4, 15, 4, festInk.k);
  rect(g, x - 6, y - 4, 13, 1, festInk.p);
  pixCircle(g, x, y - 7, 4, festInk.g);
  pixCircle(g, x, y - 7, 3, festInk.W);
  px(g, x, y - 7, festInk.k);
  rect(g, x - 5, y - 8, 3, 2, festInk.e);
}

function drawLaborDayBed(g) {
  const { x, y } = farmCalendarFestivalProps.laborday;
  farmOval(g, x, y, 23, 3, PAL.u);
  rect(g, x - 19, y - 10, 38, 10, festInk.k);
  rect(g, x - 17, y - 9, 34, 5, festInk.p);
  rect(g, x - 18, y - 4, 36, 2, festInk.G);
  rect(g, x - 18, y - 2, 36, 1, festInk.p);
  for (const [dx, dy] of [[-13,-7],[-5,-8],[3,-7],[11,-8],[-9,-4],[-1,-5],[7,-4]]) {
    const sx = x + dx, sy = y + dy;
    rect(g, sx, sy - 4, 1, 4, festInk.e);
    rect(g, sx - 2, sy - 3, 5, 1, festInk.v);
    px(g, sx + 2, sy - 4, festInk.V);
  }
  const bx = x + 18, by = y - 12;
  rect(g, bx - 3, by + 1, 7, 5, festInk.o);
  rect(g, bx - 2, by + 1, 5, 4, festInk.u);
  rect(g, bx - 1, by, 3, 1, festInk.U);
  townPixelLine(g, bx - 3, by + 4, bx - 6, by + 1, festInk.U);
  rect(g, bx + 3, by + 1, 2, 3, festInk.o);
  townPixelLine(g, x - 15, y - 10, x - 20, y - 19, festInk.p);
  rect(g, x - 17, y - 11, 4, 4, festInk.s);
}

function drawCalendarFlowerPot(g, x, y, colors) {
  rect(g, x - 4, y - 6, 9, 3, festInk.o);
  rect(g, x - 3, y - 4, 7, 4, festInk.k);
  rect(g, x - 2, y - 4, 5, 3, festInk.p);
  for (const [i, dx] of [-3, 0, 3].entries()) {
    const yy = y - (i === 1 ? 12 : 9);
    townPixelLine(g, x, y - 5, x + dx, yy, festInk.e);
    pixCircle(g, x + dx, yy, 2, colors[i]);
    px(g, x + dx, yy, festInk.G);
  }
}

function drawNationalDaySign(g) {
  const { x, y } = farmCalendarFestivalProps.nationalday;
  const red = [festInk.r, festInk.y, festInk.P];
  drawCalendarFlowerPot(g, x - 12, y, red);
  drawCalendarFlowerPot(g, x + 12, y, red);
  rect(g, x - 6, y - 6, 2, 6, festInk.k);
  rect(g, x + 5, y - 6, 2, 6, festInk.k);
  rect(g, x - 10, y - 15, 21, 11, festInk.o);
  rect(g, x - 9, y - 14, 19, 9, festInk.R);
  rect(g, x - 8, y - 13, 17, 7, festInk.r);
  for (const dx of [-6, 6]) rect(g, x + dx, y - 12, 1, 5, festInk.y);
  outlineRect(g, x - 3, y - 12, 5, 5, festInk.y);
  px(g, x + 3, y - 8, festInk.y);
}

function drawChongyangTable(g) {
  const { x, y } = farmCalendarFestivalProps.chongyang;
  drawCalendarFlowerPot(g, x - 12, y, [festInk.F, festInk.y, festInk.W]);
  drawCalendarFlowerPot(g, x + 12, y, [festInk.y, festInk.W, festInk.F]);
  rect(g, x - 5, y - 5, 2, 5, festInk.k);
  rect(g, x + 4, y - 5, 2, 5, festInk.k);
  rect(g, x - 7, y - 7, 15, 2, festInk.p);
  rect(g, x - 6, y - 8, 13, 2, festInk.u);
  rect(g, x - 4, y - 11, 9, 3, festInk.F);
  rect(g, x - 3, y - 13, 7, 2, festInk.W);
  rect(g, x - 2, y - 14, 5, 1, festInk.D);
  for (const dx of [-2, 0, 2]) px(g, x + dx, y - 12, festInk.r);
  rect(g, x + 1, y - 18, 1, 5, festInk.g);
  rect(g, x + 2, y - 18, 4, 2, festInk.r);
}

function drawFarmCalendarTrim(g, fest, t, lit) {
  if (fest === 'qingming') {
    const { x, y } = farmCalendarFestivalProps.qingming;
    const kx = 216 + Math.round(Math.sin(t * 1.4) * 5), ky = 40 + Math.round(Math.sin(t * 2) * 2 - festivalState.burstT * 5);
    townPixelLine(g, x, y - 7, kx - 10, ky + 13, festInk.s);
    townPixelLine(g, kx - 10, ky + 13, kx, ky, festInk.s);
    for (let row = 0; row < 15; row++) {
      const half = row < 6 ? row : Math.floor((14 - row) * .7);
      rect(g, kx - half, ky - 6 + row, half * 2 + 1, 1, festInk.o);
      if (half > 0) rect(g, kx - half + 1, ky - 6 + row, half * 2 - 1, 1, row < 6 ? festInk.U : festInk.d);
    }
    rect(g, kx, ky - 4, 1, 11, festInk.W);
    townPixelLine(g, kx - 1, ky + 9, kx + 3, ky + 12, festInk.d);
    townPixelLine(g, kx + 3, ky + 12, kx + 1, ky + 16, festInk.D);
    for (const bx of [17, 80]) {
      townPixelLine(g, bx, 54, bx - 3, 67, festInk.e);
      for (let i = 0; i < 4; i++) rect(g, bx - i - 1, 56 + i * 3, 3, 1, i % 2 ? festInk.v : festInk.V);
    }
    farmOval(g, 72, 96, 8, 2, festInk.u);
    for (const [dx, dy] of [[-4, 0], [4, 0], [0, -2]]) {
      pixCircle(g, 72 + dx, 94 + dy, 2, festInk.e);
      px(g, 71 + dx, 93 + dy, festInk.V);
    }
  } else if (fest === 'newyear') {
    for (let x = 13; x <= 86; x++) px(g, x, 54 + Math.round(Math.sin((x - 13) / 12) + 1), festInk.u);
    for (let i = 0; i < 9; i++) {
      const x = 16 + i * 8, y = 57 + (i % 3);
      const color = lit > .15 && Math.sin(t * 4 + i) > -.4 ? festInk.H : festInk.U;
      rect(g, x - 1, y, 3, 1, color); rect(g, x, y - 1, 1, 3, color);
    }
  } else if (fest === 'nationalday') {
    for (const [left, right, y] of [[14, 85, 54], [234, 314, 98]]) {
      townPixelLine(g, left, y, right, y, festInk.G);
      for (let x = left + 3, i = 0; x < right - 5; x += 8, i++) {
        const c = i % 2 ? festInk.y : festInk.r;
        rect(g, x, y + 1, 5, 2, c);
        rect(g, x + 1, y + 3, 3, 1, c);
        px(g, x + 2, y + 4, c);
      }
    }
  }
}
