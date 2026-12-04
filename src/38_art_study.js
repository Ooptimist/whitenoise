'use strict';

const studyWindow = { x: 187, y: 17, w: 123, h: 74 };
const studyPanes = [[192, 23, 53, 27], [249, 23, 55, 27], [192, 54, 53, 30], [249, 54, 55, 30]];
const studyWindowClip = new Path2D();
for (const pane of studyPanes) studyWindowClip.rect(...pane);

const studyShelf = { id: 'studyShelf', x: 7, top: 39, w: 48, y: 134 };
const studyDesks = [{ id: 'studyDeskLeft', x: 63, w: 112, chair: 117, y: 152 },
  { id: 'studyDeskRight', x: 181, w: 108, chair: 232, y: 152 }];
const studyLamp = { x: 148, y: 120, shade: 92 };
const studyClock = { x: 166, y: 40 };
const studyFan = { x: 300, y: 101, foot: 153 };
const studyVent = { across: -160, y: 151, halfWidth: 18, halfDepth: 5 };
const studyVentSoundX = studyFloorX(studyVent.across, studyVent.y);
const studyVentBack = studyVent.y - studyVent.halfDepth, studyVentFront = studyVent.y + studyVent.halfDepth;
const studyVentLeft = studyVentEdges(studyVentFront)[0];
const studyVentBounds = { x: studyVentLeft, y: studyVentBack,
  w: studyVentEdges(studyVentBack)[1] - studyVentLeft + 1, h: studyVentFront - studyVentBack + 1 };
const studyBook = { x: 93, y: 119 };
const studyNotebook = { x: 263, y: 116 };
const studyBin = { id: 'studyBin', x: 158, y: 152 };

function studyFloorX(x, y) {
  return Math.round(161 + x * (.62 + (y - 130) * .009));
}

function drawStudyRoom(g, R) {
  rect(g, 0, 0, W, 108, PAL.studyWall);
  rect(g, 0, 0, W, 2, PAL.studyWallShade);
  rect(g, 0, 2, W, 2, PAL.studyWallLight);
  rect(g, 0, 4, W, 1, PAL.studyWallShade);
  rect(g, 0, 102, W, 2, PAL.studyWallShade);
  rect(g, 0, 104, W, 23, PAL.studyPanel);
  rect(g, 0, 104, W, 1, PAL.studyTrim);
  rect(g, 0, 105, W, 2, PAL.sr1);
  for (let x = -9; x < W; x += 32) {
    rect(g, x + 2, 110, 27, 14, PAL.studyPanelShade);
    rect(g, x + 3, 111, 26, 12, PAL.studyPanel);
    rect(g, x + 3, 122, 25, 1, PAL.studyWallShade);
    rect(g, x + 28, 112, 1, 10, PAL.studyWallShade);
  }
  rect(g, 0, 125, W, 2, PAL.studyTrim);
  rect(g, 0, 127, W, 2, PAL.studyPanelShade);
  rect(g, 0, 129, W, 1, PAL.studySeam);
  rect(g, 0, 130, W, H - 130, PAL.studyFloor);

  const tones = [PAL.studyFloor, PAL.studyFloorLight, PAL.studyFloor, PAL.studyFloorShade, PAL.studyFloorLight];
  for (let board = -15; board < 15; board++) {
    const across = 20 * board;
    const tone = tones[(board + 15) % tones.length];
    for (let y = 130; y < H; y++) {
      const left = studyFloorX(across, y), right = studyFloorX(across + 20, y);
      rect(g, left, y, right - left, 1, tone);
      px(g, left, y, PAL.studySeam);
    }
    for (let y = 135 + (board + 15) * 9 % 14; y < H; y += 22 + board % 3) {
      const left = studyFloorX(across, y);
      rect(g, left, y, studyFloorX(across + 20, y) - left, 1, PAL.studySeam);
    }
    for (let i = 0; i < 4; i++) {
      const y = 133 + R() * 42, x = across + 4 + R() * 11;
      townPixelLine(g, studyFloorX(x, y), Math.round(y), studyFloorX(x, y + 2 + i), Math.round(y + 2 + i),
        i % 2 ? PAL.studyFloorShade : PAL.studyFloorLight);
    }
  }
}

function drawStudyBookshelf(g, contact = false) {
  const { x, top, w, y } = studyShelf;
  if (contact) mapContact(g, x + w / 2 + 1, y + 1, 27, 2, PAL.studyFloorShade, PAL.studySeam);
  rect(g, x + 5, top - 1, w - 3, y - top, PAL.studySeam);
  rect(g, x, top, w, y - top - 5, PAL.wd3);
  rect(g, x + 3, top + 4, w - 8, y - top - 9, PAL.studyWalnut);
  rect(g, x + 5, top + 6, w - 11, y - top - 12, PAL.studyWalnut);
  rect(g, x + 3, top + 4, 2, y - top - 9, PAL.wd2);
  rect(g, x + w - 5, top + 4, 2, y - top - 9, PAL.wd2);
  rect(g, x - 1, top, w + 2, 3, PAL.studyWalnut);
  rect(g, x, top, w, 1, PAL.studyEdge);
  rect(g, x, y - 7, w - 1, 5, PAL.wd3);
  rect(g, x + 1, y - 7, w - 3, 1, PAL.studyEdge);
  for (const foot of [x + 1, x + w - 8]) rect(g, foot, y - 3, 6, 3, PAL.wd3);

  const spines = [PAL.sp1, PAL.studyCard, PAL.se1, PAL.dk3, PAL.studyRose, PAL.studyFarShade, PAL.rg8, PAL.ck1, PAL.studyBrick, PAL.fb2];
  const collections = [
    [[7, 4, 13, 2], [11, 3, 14, 2], [14, 4, 12, 2], [20, 3, 11, 4], [23, 4, 14, 6], [27, 3, 11, 7]],
    [[7, 5, 11, 5], [12, 4, 13, 5], [16, 4, 14, 3], [21, 3, 13, 6]],
    [[7, 4, 14, 6], [11, 3, 14, 6], [14, 4, 13, 4], [19, 3, 10, 2], [23, 3, 13, 7], [26, 4, 11, 1]],
    [[9, 5, 13, 9], [14, 4, 13, 9], [20, 4, 15, 8], [24, 4, 14, 8], [28, 5, 15, 5], [33, 5, 14, 1], [38, 3, 11, 3]],
  ];
  for (const [i, [opening, bottom]] of [[45, 63], [66, 83], [86, 104], [107, 125]].entries()) {
    rect(g, x + 5, opening, w - 10, bottom - opening, i % 2 ? PAL.wd2 : PAL.studyWalnut);
    rect(g, x + 5, opening, w - 10, 3, PAL.wd3);
    rect(g, x + 6, bottom - 1, w - 12, 1, PAL.studySeam);
    for (const [j, [dx, width, height, ink]] of collections[i].entries()) {
      const bx = x + dx, by = bottom - height;
      rect(g, bx, by, width, height, spines[ink]);
      rect(g, bx + width - 1, by + 1, 1, height - 1, PAL.studySeam);
      px(g, bx, by, j % 2 ? PAL.studyPaper : PAL.studyEdge);
      if (j % 3 !== 0) rect(g, bx, by + 3 + j % 2, width - 1, 1, j % 2 ? PAL.studyPaper : PAL.ck2);
      if (width > 3 && (i + j) % 3 === 0) {
        rect(g, bx + 1, bottom - 5, 2, 3, PAL.studyPaper);
        px(g, bx + 1, bottom - 4, PAL.studySeam);
      }
    }
    for (const [dx, width, dy, ink] of i === 0 ? [[31, 10, 0, 5], [33, 8, 3, 8]] :
      i === 2 ? [[31, 10, 0, 3], [33, 8, 3, 2]] : []) {
      rect(g, x + dx, bottom - 3 - dy, width, 3, spines[ink]);
      rect(g, x + dx + 2, bottom - 2 - dy, width - 2, 1, PAL.studyPaper);
    }
    if (i === 0 || i === 2) {
      townPixelLine(g, x + 31, bottom - 6, x + 35, bottom - 14, PAL.studyRose);
      townPixelLine(g, x + 32, bottom - 6, x + 36, bottom - 14, PAL.studyEdge);
    }
    rect(g, x + 4, bottom, w - 9, 2, PAL.wd2);
    rect(g, x + 5, bottom, w - 11, 1, PAL.studyEdge);
    rect(g, x + 6, bottom + 2, w - 12, 1, PAL.wd3);
  }
}

const studyGlyphs = {
  自: ['...#...', '.#####.', '.#...#.', '.#####.', '.#...#.', '.#...#.', '.#####.'],
  习: ['######.', '.....#.', '.#...#.', '..#..#.', '...#.#.', '.#...#.', '...###.'],
  借: ['.#.#.#.', '.######', '#..#.#.', '.#.####', '.#.#..#', '.#.####', '.#.####'],
  阅: ['.#.####', '#.....#', '#.###.#', '#.#.#.#', '#.###.#', '#..##.#', '#.#.###'],
  安: ['...#...', '.#####.', '.#...#.', '..#....', '#######', '..##...', '.##.##.'],
  静: ['.#..##.', '###...#', '.#..###', '######.', '.#.#.##', '.###.##', '.#..##.'],
};

function studyNoticeTitle(g, heading, x, y, ink) {
  for (const [i, char] of Array.from(heading).entries()) {
    for (const [row, bits] of studyGlyphs[char].entries()) {
      for (let col = 0; col < bits.length; col++) if (bits[col] === '#') px(g, x + i * 8 + col, y + row, ink);
    }
  }
}

function studyPinnedPaper(g, x, y, w, h, tone, heading, pin) {
  rect(g, x + 1, y + 2, w, h, PAL.ck2);
  rect(g, x, y, w, h, tone);
  rect(g, x + 1, y + h - 1, w - 2, 1, PAL.studyWallShade);
  if (heading) studyNoticeTitle(g, heading, x + 3, y + 4, PAL.studyInk);
  px(g, x + (w >> 1), y, pin);
  px(g, x + (w >> 1) + 1, y + 1, PAL.ck2);
  rect(g, x + w - 3, y + h - 2, 3, 1, PAL.studyWallLight);
  px(g, x + w - 1, y + h - 3, PAL.studyWallShade);
}

function drawStudyBoard(g) {
  rect(g, 62, 31, 87, 51, PAL.studyWallShade);
  rect(g, 59, 28, 89, 52, PAL.wd3);
  rect(g, 60, 29, 87, 49, PAL.studyEdge);
  rect(g, 62, 31, 83, 46, PAL.studyWalnut);
  rect(g, 63, 32, 81, 44, PAL.studyCork);
  rect(g, 63, 32, 81, 1, PAL.ck1);
  const R = seeded(506);
  for (let i = 0; i < 95; i++) px(g, 64 + R() * 79, 34 + R() * 40, i % 3 ? PAL.ck1 : PAL.ck2);
  for (const x of [61, 145]) for (const y of [30, 77]) px(g, x, y, PAL.dk3);

  studyPinnedPaper(g, 68, 36, 27, 32, PAL.studyPaper, '自习', PAL.rg1);
  rect(g, 71, 47, 21, 1, PAL.studyEdge);
  for (const y of [51, 55, 59, 63]) {
    rect(g, 71, y, 4, 1, PAL.studyInk);
    rect(g, 78, y, y === 59 ? 12 : 14, 1, PAL.sr3);
    px(g, 76, y, PAL.studyWallShade);
  }

  studyPinnedPaper(g, 100, 35, 22, 25, PAL.studyCard, '借阅', PAL.se1);
  for (const [y, w] of [[47, 15], [50, 13], [54, 10]]) {
    px(g, 103, y, PAL.se1); rect(g, 105, y, w - 3, 1, PAL.studyTrim);
  }
  studyPinnedPaper(g, 126, 36, 14, 16, PAL.studyRose, null, PAL.wd2);
  for (const y of [41, 44, 47]) rect(g, 128, y, y === 44 ? 9 : 7, 1, PAL.rg8);
  studyPinnedPaper(g, 118, 55, 23, 17, PAL.studyPaper, '安静', PAL.rg1);
  rect(g, 121, 66, 16, 1, PAL.studyEdge);
  rect(g, 123, 68, 13, 1, PAL.studyWallShade);
  studyPinnedPaper(g, 99, 63, 15, 10, PAL.dk3, null, PAL.se1);
  rect(g, 102, 67, 9, 1, PAL.studyInk); rect(g, 102, 69, 6, 1, PAL.sr3);
  rect(g, 72, 71, 13, 1, PAL.studyCard);
}

function drawStudyClock(g, contact = false) {
  const { x, y } = studyClock;
  if (contact) rect(g, x - 10, 25, 24, 57, PAL.studyWallShade);
  rect(g, x - 6, 20, 12, 2, PAL.wd3);
  rect(g, x - 9, 22, 18, 3, PAL.studyWalnut);
  rect(g, x - 11, 24, 22, 52, PAL.wd3);
  rect(g, x - 10, 25, 20, 51, PAL.studyWalnut);
  rect(g, x - 9, 27, 2, 47, PAL.studyEdge);
  rect(g, x + 8, 29, 1, 44, PAL.wd2);
  rect(g, x - 7, 50, 14, 24, PAL.wd3);
  rect(g, x - 6, 52, 12, 20, PAL.dk2);
  rect(g, x - 5, 53, 1, 17, PAL.studySeam);
  townPixelLine(g, x - 3, 56, x + 4, 53, PAL.studyInk);
  townPixelLine(g, x - 3, 58, x, 57, PAL.studySeam);
  rect(g, x - 7, 73, 14, 1, PAL.studyEdge);
  rect(g, x - 12, 76, 24, 3, PAL.wd3);
  rect(g, x - 11, 76, 22, 1, PAL.studyEdge);
  rect(g, x - 9, 79, 18, 2, PAL.studyWalnut);
  pixCircle(g, x, y, 10, PAL.wd3);
  pixCircle(g, x, y, 9, PAL.br1);
  pixCircle(g, x, y, 8, PAL.studyPaper);
  townPixelLine(g, x - 6, y - 5, x - 3, y - 7, PAL.frm);
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * TAU;
    px(g, x + Math.round(Math.cos(a) * 6), y + Math.round(Math.sin(a) * 6), i % 3 ? PAL.studyInk : PAL.dk2);
  }
  px(g, x, y - 4, PAL.studyEdge);
}

function studyDeskTopInset(row) { return Math.round((9 - row) * .65); }

function drawStudyDeskTop(g, { x, w }) {
  for (let row = 0; row < 10; row++) {
    const inset = studyDeskTopInset(row);
    rect(g, x + inset, 112 + row, w - 2 * inset, 1, row < 2 ? PAL.studyEdge : PAL.studyOak);
  }
}

function studyDeskFeet({ x, w, y }) {
  return [{ x: x + 15, y: y - 9 }, { x: x + w - 16, y: y - 9 }, { x: x + 6, y }, { x: x + w - 6, y }];
}

function drawStudyChair(g, { chair }) {
  for (const foot of [chair - 8, chair + 8]) {
    rect(g, foot, 114, 2, 32, PAL.wd3);
    rect(g, foot, 126, 1, 20, PAL.studyWalnut);
  }
  rect(g, chair - 10, 98, 20, 15, PAL.wd3);
  rect(g, chair - 9, 99, 18, 13, PAL.studyWalnut);
  rect(g, chair - 8, 100, 16, 5, PAL.studyEdge);
  rect(g, chair - 7, 101, 14, 1, PAL.T);
  rect(g, chair - 7, 107, 14, 3, PAL.studyEdge);
  rect(g, chair - 11, 114, 22, 2, PAL.wd2);
}

function drawStudyDesk(g, desk, contact = false) {
  const { x, w, chair, y } = desk;
  const [rearLeft, rearRight, frontLeft, frontRight] = studyDeskFeet(desk);
  if (contact) {
    for (const foot of [rearLeft, rearRight, frontLeft, frontRight]) {
      mapContact(g, foot.x, foot.y, 5, 2, PAL.studyFloorShade, PAL.studySeam);
    }
    for (const dx of [-8, 8]) mapContact(g, chair + dx, y - 6, 4, 1, PAL.studyFloorShade, PAL.studySeam);
  }
  for (const foot of [rearLeft, rearRight]) {
    rect(g, foot.x - 2, 116, 4, foot.y - 116, PAL.wd3);
    rect(g, foot.x - 2, 125, 1, foot.y - 126, PAL.studyEdge);
    rect(g, foot.x - 1, 125, 2, foot.y - 126, PAL.studyWalnut);
    rect(g, foot.x - 2, foot.y - 1, 4, 1, PAL.studySeam);
  }
  rect(g, rearLeft.x + 1, 130, rearRight.x - rearLeft.x - 2, 2, PAL.wd3);
  drawStudyChair(g, desk);
  for (const [rear, front] of [[rearLeft, frontLeft], [rearRight, frontRight]]) {
    townPixelLine(g, rear.x, 130, front.x, 138, PAL.wd3);
    townPixelLine(g, rear.x, 129, front.x, 137, PAL.studyEdge);
    rect(g, front.x - 2, 123, 4, y - 123, PAL.studyWalnut);
    rect(g, front.x - 2, 127, 1, y - 128, PAL.studyEdge);
    rect(g, front.x + 1, 126, 1, y - 126, PAL.wd3);
    rect(g, front.x - 2, y - 1, 5, 1, PAL.wd3);
  }
  if (desk === studyDesks[1]) drawStudyBag(g);
  drawStudyDeskTop(g, desk);
  rect(g, x, 121, w, 2, PAL.studyEdge);
  rect(g, x + 1, 123, w - 2, 4, PAL.studyWalnut);
  rect(g, x + 2, 123, w - 4, 1, PAL.T);
  rect(g, x + 3, 126, w - 6, 1, PAL.wd3);
  for (const [dx, row, n] of [[13, 117, 18], [26, 120, 11], [57, 114, 17], [73, 118, 19], [88, 120, 10]]) {
    rect(g, x + dx, row, n, 1, row > 116 ? PAL.dk3 : PAL.studyEdge);
  }
}

function drawStudyOpenBook(g) {
  const { x, y } = studyBook;
  rect(g, x - 16, y - 5, 33, 7, PAL.studyWalnut);
  rect(g, x - 15, y, 30, 1, PAL.studyEdge);
  for (const side of [-1, 1]) {
    const left = side < 0 ? x - 15 : x + 1;
    for (let row = 0; row < 7; row++) {
      rect(g, left + (row === 0 && side < 0 ? 2 : 0), y - 7 + row, row === 0 ? 12 : 14, 1,
        row === 6 ? PAL.studyWallShade : PAL.studyPaper);
    }
    for (const [i, width] of [9, 10, 7].entries()) rect(g, left + 2, y - 5 + i * 2, width - (side > 0 ? i % 2 : 0), 1, PAL.studyInk);
  }
  rect(g, x - 1, y - 6, 2, 7, PAL.studyWallShade);
  rect(g, x - 1, y - 6, 1, 5, PAL.studyEdge);
  rect(g, x + 9, y - 7, 1, 8, PAL.studyRose);
  px(g, x + 10, y + 1, PAL.rg1);
}

function drawStudyLamp(g) {
  const { x, y, shade } = studyLamp;
  rect(g, x - 12, y - 1, 24, 2, PAL.studyEdge);
  rect(g, x - 9, y - 3, 18, 3, PAL.wd2);
  rect(g, x - 8, y - 3, 16, 1, PAL.br1);
  rect(g, x - 5, y - 5, 10, 2, PAL.ck2);
  rect(g, x - 3, shade + 5, 6, y - shade - 9, PAL.ck2);
  rect(g, x - 2, shade + 6, 2, y - shade - 11, PAL.br1);
  rect(g, x + 2, shade + 6, 1, y - shade - 11, PAL.wd2);
  rect(g, x - 5, shade - 2, 10, 2, PAL.ck2);
  px(g, x - 4, shade - 2, PAL.br1);
  for (const [row, half] of [7, 10, 12, 13, 14, 14, 15, 15, 15, 14].entries()) {
    rect(g, x - half, shade + row, half * 2 + 1, 1, row > 7 ? PAL.gl2 : PAL.se1);
    if (row > 0 && row < 8) {
      rect(g, x - half + 2, shade + row, half + 6, 1, PAL.gl1);
      if (row < 5) rect(g, x - half + 4, shade + row, 9 - row, 1, PAL.fb1);
    }
    if (row === 8) rect(g, x - half + 1, shade + row, half * 2 - 2, 1, PAL.fn2);
  }
  rect(g, x - 14, shade + 9, 29, 1, PAL.gl2);
  rect(g, x + 10, shade + 10, 1, 8, PAL.ck2);
  for (let i = 0; i < 4; i++) px(g, x + 10, shade + 10 + 2 * i, PAL.br1);
  rect(g, x + 9, shade + 18, 2, 2, PAL.wd2);
}

function drawStudyNotebook(g) {
  const { x, y } = studyNotebook;
  rect(g, x - 13, y - 9, 28, 14, PAL.studyWalnut);
  rect(g, x - 12, y - 9, 26, 12, PAL.studyPaper);
  rect(g, x - 11, y - 1, 25, 1, PAL.studyInk);
  for (let row = 0; row < 4; row++) {
    rect(g, x - 9, y - 7 + row * 3, 21, 1, PAL.studyFar);
    rect(g, x - 12, y - 8 + row * 3, 2, 1, PAL.studyInk);
    px(g, x - 8, y - 8 + row * 3, PAL.studyRose);
  }
  rect(g, x - 10, y + 3, 24, 1, PAL.studyWallShade);
}

function drawStudyBookStack(g) {
  for (const [x, y, w, tone, trim] of [[191, 115, 23, PAL.se1, PAL.fn2], [194, 110, 22, PAL.rg8, PAL.studyRose], [190, 106, 19, PAL.studyTrim, PAL.studyCard]]) {
    rect(g, x, y, w, 5, tone);
    rect(g, x, y, w, 1, trim);
    rect(g, x + 4, y + 2, w - 5, 2, PAL.studyPaper);
    rect(g, x + 5, y + 3, w - 5, 1, PAL.studyWallShade);
    px(g, x + 2, y + 2, trim);
  }
}

function studyVentEdges(y) {
  const { across, halfWidth } = studyVent;
  return [studyFloorX(across - halfWidth, y), studyFloorX(across + halfWidth, y)];
}

function studyVentHit(x, y) {
  if (y < studyVentBack || y > studyVentFront) return false;
  const [left, right] = studyVentEdges(y);
  return x >= left && x <= right;
}

function drawStudyVent(g) {
  const { across } = studyVent, back = studyVentBack, front = studyVentFront;
  for (let y = back; y <= front; y++) {
    const [left, right] = studyVentEdges(y);
    const rail = y === back || y === front;
    rect(g, left, y, right - left + 1, 1, PAL.studySeam);
    rect(g, left + 1, y, right - left - 1, 1, rail ? PAL.st2 : y === back + 1 ? PAL.n : PAL.dk2);
    if (rail) continue;
    px(g, left + 1, y, PAL.st1);
    px(g, right - 1, y, PAL.st2);
    for (let dx = -12; dx <= 12; dx += 4) {
      const rib = studyFloorX(across + dx, y);
      rect(g, rib, y, 2, 1, y === front - 1 ? PAL.st2 : PAL.st1);
      if (y === back + 1) px(g, rib, y, PAL.studyFar);
    }
  }
  const [left, right] = studyVentEdges(front);
  px(g, left + 2, front, PAL.studyInk);
  px(g, right - 2, front, PAL.studyInk);
}

function drawStudyBin(g, contact = false) {
  const { x, y } = studyBin;
  if (contact) mapContact(g, x, y + 1, 9, 2, PAL.studyFloorShade, PAL.studySeam);
  for (let row = 0; row < 13; row++) {
    const taper = Math.floor(row / 6);
    rect(g, x - 7 + taper, y - 13 + row, 15 - 2 * taper, 1, PAL.studyTrim);
    px(g, x - 5 + taper, y - 13 + row, row % 2 ? PAL.studyPanelShade : PAL.studyFarShade);
    px(g, x + 5 - taper, y - 13 + row, PAL.se2);
  }
  rect(g, x - 7, y - 14, 15, 2, PAL.studyFarShade);
  rect(g, x - 5, y - 14, 11, 1, PAL.dk2);
  rect(g, x - 4, y - 16, 3, 2, PAL.studyPaper);
  rect(g, x + 2, y - 17, 4, 3, PAL.studyWallShade);
}

function drawStudyFanStand(g, contact = false) {
  const { x, y, foot } = studyFan;
  if (contact) mapContact(g, x, foot + 1, 14, 3, PAL.studyFloorShade, PAL.studySeam);
  rect(g, x - 9, foot - 3, 19, 2, PAL.se2);
  rect(g, x - 11, foot - 5, 23, 2, PAL.studyFarShade);
  rect(g, x - 8, foot - 6, 17, 1, PAL.fn2);
  rect(g, x - 3, y + 9, 6, 39, PAL.studyRoof);
  rect(g, x - 2, y + 11, 2, 37, PAL.studyFar);
  rect(g, x, y + 12, 1, 35, PAL.studyFarShade);
  rect(g, x - 3, y + 24, 6, 4, PAL.se2);
  rect(g, x - 2, y + 24, 4, 1, PAL.fn2);
  px(g, x + 1, y + 26, PAL.studyRose);
  rect(g, x - 2, foot - 2, 6, 1, PAL.studySeam);
  townPixelLine(g, x + 5, foot - 2, x + 15, foot + 3, PAL.studySeam);
  townPixelLine(g, x + 15, foot + 3, W - 1, foot + 2, PAL.studySeam);
}
