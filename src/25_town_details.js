'use strict';

const townMenu = { x: 39, y: 107 };
const townBike = { x: 221, y: 107 };
const townPostbox = { x: 181, y: 124 };
const townPostSlot = { x: townPostbox.x - 2, y: townPostbox.y - 11, w: 5 };
const townClock = { x: 106, y: 43 };
const townManhole = { x: 141, y: 150 };
const townRailFixtureBase = 83;
const townBenchShelter = { x: 135, y: 83, w: 40, rim: 90, base: 121 };
const townShelterBirds = [
  [townBenchShelter.x + 11, townBenchShelter.y, false, 'townBlueBird'],
  [townBenchShelter.x + 29, townBenchShelter.y, true, 'townPeachBird'],
];
const townSeats = [
  { caster: 'chairLeft', x: 51, y: 108, facing: 1, approach: { x: 51, y: 116 }, hit: [45, 100, 56, 112] },
  { caster: 'chairRight', x: 75, y: 108, facing: -1, approach: { x: 75, y: 116 }, hit: [70, 100, 81, 112] },
  { caster: 'bench', x: 147, y: 117, facing: 1, approach: { x: 147, y: 128 }, hit: [139, 109, 169, 122] },
  { caster: 'bench', x: 161, y: 117, facing: -1, approach: { x: 161, y: 128 }, hit: [139, 109, 169, 122] },
];

function drawTownBenchShelter(g, dry) {
  const { x, y, w, rim, base } = townBenchShelter;
  for (const px of [x + 3, x + w - 4]) {
    rect(g, px, rim - 1, 2, base - rim, PAL.n);
    rect(g, px, rim, 1, base - rim - 2, PAL.k);
    rect(g, px - 1, base - 3, 4, 2, PAL.townShade);
    rect(g, px - 1, base - 1, 4, 1, PAL.n);
  }
  rect(g, x + 3, y, w - 6, 1, dry ? PAL.L : PAL.m);
  rect(g, x + 2, y + 1, w - 4, 2, dry ? PAL.m : PAL.townShade);
  rect(g, x + 1, y + 3, w - 2, 2, dry ? PAL.townNear : PAL.k);
  for (let rib = x + 5; rib < x + w - 3; rib += 7) rect(g, rib, y + 1, 1, 4, PAL.k);
  rect(g, x, rim - 2, w, 1, PAL.fb2);
  rect(g, x, rim - 1, w, 1, PAL.n);
}

function drawTownCafeChair(g, seat) {
  const { x, y, facing } = seat;
  const back = x - facing * 3;
  rect(g, back, y - 6, 1, 9, PAL.wd2);
  rect(g, x - 2, y - 5, 5, 2, PAL.wd1);
  rect(g, x - 3, y - 2, 7, 2, PAL.wd2);
  rect(g, x - 3, y - 2, 6, 1, PAL.ck1);
  rect(g, x - 2, y, 1, 4, PAL.n);
  rect(g, x + 2, y, 1, 4, PAL.n);
}

function townPixelLine(g, x0, y0, x1, y1, color) {
  const steps = Math.max(1, Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 0; i <= steps; i++) {
    px(g, Math.round(lerp(x0, x1, i / steps)), Math.round(lerp(y0, y1, i / steps)), color);
  }
}

function drawTownMenu(g, { x, y }, dry) {
  const wood = dry ? PAL.wd1 : PAL.wd2;
  townPixelLine(g, x + 4, y - 12, x + 8, y - 1, PAL.wd3);
  rect(g, x - 5, y - 15, 11, 13, PAL.wd3);
  rect(g, x - 4, y - 15, 9, 1, dry ? PAL.T : PAL.wd1);
  rect(g, x - 4, y - 14, 9, 11, wood);
  rect(g, x - 3, y - 13, 7, 9, PAL.dk2);
  rect(g, x - 2, y - 10, 4, 2, PAL.frm);
  px(g, x + 2, y - 10, PAL.st3);
  rect(g, x - 2, y - 7, 5, 1, PAL.st3);
  rect(g, x - 1, y - 5, 3, 1, PAL.sr3);
  rect(g, x - 5, y - 3, 2, 3, wood);
  rect(g, x + 3, y - 3, 2, 3, wood);
  rect(g, x - 4, y - 3, 9, 1, PAL.wd2);
}

function drawTownBike(g, { x, y }) {
  const rear = x - 7, front = x + 9, hub = y - 6;
  for (const cx of [rear, front]) {
    townPixelLine(g, cx - 3, hub - 2, cx + 3, hub + 2, PAL.st2);
    townPixelLine(g, cx + 2, hub - 3, cx - 2, hub + 3, PAL.st2);
    for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) {
      const r2 = dx * dx + dy * dy;
      if (r2 >= 17 && r2 <= 29) {
        px(g, cx + dx, hub + dy, dy < -2 ? PAL.seasonBikeTire : dx < 0 && dy < 1 ? PAL.townShade : PAL.dk2);
      }
    }
  }
  const saddleX = x - 2, forkX = x + 6, crankX = x + 1, top = y - 12;
  for (const [x0, y0, x1, y1] of [
    [rear, hub, saddleX, top], [rear, hub, crankX, hub], [saddleX, top, crankX, hub],
    [saddleX, top, forkX, top - 1], [crankX, hub, forkX, top - 1], [forkX, top - 1, front, hub],
  ]) townPixelLine(g, x0, y0, x1, y1, PAL.fb2);
  rect(g, saddleX - 3, top - 2, 6, 1, PAL.seasonBikeSaddle);
  townPixelLine(g,saddleX,top,forkX,top-1,PAL.seasonBikeMetal);
  townPixelLine(g, forkX, top - 1, forkX - 1, top - 4, PAL.n);
  rect(g, forkX - 2, top - 4, 5, 1, PAL.seasonBikeMetal);
  rect(g, forkX + 2, top - 3, 6, 4, PAL.wd1);
  rect(g, forkX + 1, top - 3, 7, 1, PAL.seasonBikeSaddle);
  for (const dx of [3, 5, 7]) px(g, forkX + dx, top - 1, PAL.sn2);
  for (const cx of [rear, front, crankX]) px(g, cx, hub, PAL.st3);
  townPixelLine(g, crankX, hub + 1, crankX - 2, y - 1, PAL.st2);
}

function drawTownPostbox(g, { x, y }) {
  rect(g, x - 3, y - 17, 7, 1, PAL.rg8);
  rect(g, x - 5, y - 16, 11, 3, PAL.rg8);
  rect(g, x - 4, y - 15, 9, 1, PAL.ct2);
  rect(g, x - 4, y - 13, 9, 11, PAL.rg8);
  rect(g, x - 3, y - 13, 6, 10, PAL.rg1);
  rect(g, x - 2, y - 11, townPostSlot.w, 1, PAL.dk2);
  rect(g, x - 2, y - 8, 4, 2, PAL.rg7);
  px(g, x, y - 7, PAL.ct2);
  rect(g, x - 5, y - 3, 11, 2, PAL.rg8);
  rect(g, x - 5, y - 1, 11, 1, PAL.dk2);
}

const townPostage = { lift: .52, lineUp: 1.03, insert: 1.17, release: 1.67, done: 2.15 };

function townPostPetOffset(age) {
  const reach = Math.min(
    smooth01((age - townPostage.lift) / (townPostage.lineUp - townPostage.lift)),
    smooth01((townPostage.done - age) / (townPostage.done - townPostage.release)));
  return { dx: Math.round(reach), dy: -Math.round(reach * 2) };
}

function drawTownPostedLetter(g, { age }, pet) {
  const { lift, lineUp, insert, release } = townPostage;
  if (age < .17 || age >= release) return;
  const slot = townPostSlot;
  const startX = pet.x + pet.facing * 2, startY = pet.y - 5;
  const align = smooth01((age - lift) / (lineUp - lift));
  const slide = smooth01((age - insert) / (release - insert));
  const letterX = Math.round(lerp(startX, slot.x, align));
  const letterY = Math.round(lerp(startY - smooth01(age / .28) * 4, slot.y - 4, align) + slide * 5);
  g.save();
  if (age >= insert) {
    // The outer edge of the slot stays in front of the part of the letter already inside.
    g.beginPath();
    g.rect(slot.x, 0, slot.w, slot.y);
    g.clip();
  }
  rect(g, letterX, letterY, 5, 4, PAL.studyPaper);
  rect(g, letterX, letterY + 3, 5, 1, PAL.studyCard);
  px(g, letterX + 1, letterY + 1, PAL.studyCard);
  px(g, letterX + 3, letterY + 1, PAL.studyCard);
  px(g, letterX + 2, letterY + 2, PAL.studyCard);
  g.restore();
}

function drawTownClockFace(g) {
  const { x, y } = townClock;
  rect(g, x - 8, y - 4, 3, 9, PAL.fb2);
  rect(g, x - 8, y - 3, 8, 2, PAL.wd3);
  townPixelLine(g, x - 7, y + 3, x - 4, y, PAL.wd2);
  pixCircle(g, x, y, 6, PAL.dk2);
  pixCircle(g, x, y, 5, PAL.br1);
  pixCircle(g, x, y, 4, PAL.frm);
  for (const [dx, dy] of [[-3, 0], [3, 0], [0, -3], [0, 3]]) px(g, x + dx, y + dy, PAL.st2);
}

function drawTownClockHands(g, hours) {
  const { x, y } = townClock;
  for (const [turns, length, color] of [[hours, 3, PAL.fb2], [hours / 12, 2, PAL.dk2]]) {
    const angle = (turns - .25) * TAU;
    townPixelLine(g, x, y, Math.round(x + Math.cos(angle) * length), Math.round(y + Math.sin(angle) * length), color);
  }
  px(g, x, y, PAL.wd2);
}

function drawTownRailFixtures(g) {
  const y = townRailFixtureBase;
  rect(g, 111, y - 6, 2, 6, PAL.st2);
  rect(g, 109, y - 9, 7, 5, PAL.st2);
  rect(g, 109, y - 9, 6, 4, PAL.frm);
  rect(g, 110, y - 8, 1, 2, PAL.k);
  rect(g, 112, y - 8, 2, 1, PAL.k);
  rect(g, 113, y - 7, 1, 1, PAL.k);
  rect(g, 119, y - 7, 8, 7, PAL.n);
  rect(g, 119, y - 8, 8, 1, PAL.k);
  rect(g, 120, y - 7, 5, 5, PAL.st2);
  rect(g, 121, y - 6, 3, 1, PAL.st1);
  px(g, 124, y - 4, PAL.br1);
}

function drawTownRoadDetails(g, dry) {
  const paint = dry ? PAL.townRoadMark : PAL.townRoadMarkWet;
  for (const x of [19, 87, 155, 223, 291]) {
    rect(g, x, 137, 8, 1, paint);
    rect(g, x + 9, 137, 10, 1, paint);
    rect(g, x + 1, 138, 12, 1, paint);
    rect(g, x + 15, 138, 2, 1, paint);
  }
  const { x, y } = townManhole;
  farmOval(g, x, y, 13, 4, dry ? PAL.townShade : PAL.n);
  farmOval(g, x, y, 11, 4, PAL.dk2);
  farmOval(g, x, y - 1, 10, 3, PAL.townShade);
  farmOval(g, x, y, 8, 2, PAL.townManholeTop);
  rect(g, x - 7, y - 2, 10, 1, PAL.townDrainCap);
  for (const dx of [-6, -3, 0, 3, 6]) rect(g, x + dx, y - 1, 1, 3, PAL.n);
  rect(g, x - 7, y, 15, 1, PAL.townShade);
  px(g, x + 8, y, PAL.st2);
}

function drawTownManholeWater(g, wet) {
  if (wet < .05) return;
  const { x, y } = townManhole;
  g.save();
  g.globalAlpha = wet * .56;
  rect(g, x - 12, y - 2, 3, 1, PAL.X);
  rect(g, x - 14, y, 3, 1, PAL.m);
  rect(g, x + 10, y - 1, 4, 1, PAL.X);
  rect(g, x - 8, y + 3, 5, 1, PAL.X);
  rect(g, x - 4, y + 4, 11, 1, PAL.m);
  rect(g, x + 8, y + 3, 3, 1, PAL.m);
  g.restore();
}
