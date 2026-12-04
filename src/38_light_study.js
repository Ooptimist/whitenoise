'use strict';

const studySunFloorY = 130;
const studySunDeskHeight = 32;
const studySunWash = makeCanvas(W, H);
const studyDeskItemMask = makeCanvas(W, H);
const studyDrinkMask = makeCanvas(W, H);
let studyChairMask;
const studySunDeskClip = new Path2D();
for (const { x, w } of studyDesks) {
  for (let row = 0; row < 10; row++) {
    const inset = studyDeskTopInset(row);
    studySunDeskClip.rect(x + inset, 112 + row, w - 2 * inset, 1);
  }
}
let studyDeskItemMaskReady = false;

function studySunRay(sun) {
  return { x: clamp(lightVector(sun).kx * .72 - .28, -.92, .44), y: lerp(.64, .29, clamp(sun.alt, 0, 1)) };
}

function paintStudySunPanes(g, ray, height, blind, strength, warmth) {
  const base = studySunFloorY - height;
  const position = (x, y) => [x + (base - y) * ray.x, base + (base - y) * ray.y];
  const head = height ? 109 : 139, tail = height ? 123 : H;
  const color = `255,${Math.round(lerp(227, 198, warmth))},${Math.round(lerp(170, 124, warmth))}`;
  const light = g.createLinearGradient(0, head, 0, tail);
  light.addColorStop(0, `rgba(${color},${strength * .63})`);
  light.addColorStop(.62, `rgba(${color},${strength * .49})`);
  light.addColorStop(1, `rgba(${color},${strength * .37})`);
  g.fillStyle = g.strokeStyle = light;
  g.lineWidth = 1.5;
  g.lineJoin = 'round';
  const blockedTo = studyBlindBottom(blind) + 1;
  for (const [x, y, w, h] of studyPanes) {
    const top = Math.max(y, blockedTo), bottom = y + h;
    if (top >= bottom) continue;
    g.beginPath();
    g.moveTo(...position(x, top));
    g.lineTo(...position(x + w, top));
    g.lineTo(...position(x + w, bottom));
    g.lineTo(...position(x, bottom));
    g.closePath();
    g.globalAlpha = .28;
    g.stroke();
    g.globalAlpha = 1;
    g.fill();
  }
}

function pushStudyShadow(g, ray, baseY) {
  // Taller points in a silhouette land farther along the same ray as the projected window.
  g.transform(1, 0, -ray.x, -ray.y, baseY * ray.x, baseY * (1 + ray.y));
}

function eraseStudySunShadow(g, ray, baseY, image) {
  g.save();
  g.globalAlpha = .24;
  g.translate(-.55, .65);
  pushStudyShadow(g, ray, baseY);
  g.drawImage(image, 0, 0);
  g.restore();
  g.save();
  g.globalAlpha = .92;
  pushStudyShadow(g, ray, baseY);
  g.drawImage(image, 0, 0);
  g.restore();
}

function eraseStudyDeskFloorShadow(g, desk, ray) {
  const feet = studyDeskFeet(desk);
  const dx = studySunDeskHeight * ray.x, dy = studySunDeskHeight * ray.y;
  const back = feet[0].y - 1 + dy, front = feet[2].y + 1 + dy;
  const { x, w } = desk;
  g.save();
  g.fillStyle = g.strokeStyle = '#000';
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(x + 6 + dx, back); g.lineTo(x + w - 6 + dx, back);
  g.lineTo(x + w + dx, front); g.lineTo(x + dx, front); g.closePath();
  g.lineWidth = 1.8;
  g.globalAlpha = .23;
  g.stroke();
  g.globalAlpha = .88;
  g.fill();
  g.lineWidth = 2.5;
  g.beginPath();
  for (const foot of feet) {
    g.moveTo(foot.x, foot.y);
    g.lineTo(foot.x + dx, foot.y + dy);
  }
  g.stroke();
  g.restore();
}

function maskStudyFloorSun(g, ray, pets) {
  if (!studyChairMask) {
    studyChairMask = makeCanvas(W, H);
    for (const desk of studyDesks) drawStudyChair(studyChairMask.g, desk);
    drawStudyBag(studyChairMask.g);
  }
  eraseStudySunShadow(g, ray, studyDesks[0].y - 6, studyChairMask.c);
  for (const desk of studyDesks) eraseStudyDeskFloorShadow(g, desk, ray);
  for (const caster of STUDY.casters) {
    const shape = casterHoverShape(caster);
    if (!studyDesks.some(desk => desk.id === caster.id)) eraseStudySunShadow(g, ray, caster.y, shape);
    g.drawImage(shape, 0, 0);
  }
  g.save();
  g.globalAlpha = .88;
  for (const pet of pets) {
    if (!pet.on || pet.vis < .1 || pet.state === 'drag') continue;
    g.save();
    pushStudyShadow(g, ray, pet.y);
    drawPetSprite(g, pet);
    g.restore();
  }
  g.restore();
}

function maskStudyDeskSun(g, ray, e) {
  if (!studyDeskItemMaskReady) {
    const mask = studyDeskItemMask.g;
    drawStudyOpenBook(mask);
    drawStudyLamp(mask);
    drawStudyBookStack(mask);
    drawStudyNotebook(mask);
    studyDeskItemMaskReady = true;
  }
  const drink = studyDrinkMask.g;
  drink.clearRect(0, 0, W, H);
  drawStudyMug(drink, 0, 0);
  drawStudyThermos(drink, studyThermosPose(e.pourAge));
  for (const mask of [studyDeskItemMask.c, studyDrinkMask.c]) {
    eraseStudySunShadow(g, ray, studyDrink.y, mask);
    g.drawImage(mask, 0, 0);
  }
}

function drawStudySunlight(g, fx, dn, pets) {
  const e = fx.environment;
  const strength = dn.day * dn.sun.k * (1 - smooth01(e.cloudCover));
  if (strength < .04) return;
  const ray = studySunRay(dn.sun), wash = studySunWash.g;
  g.save();
  g.globalCompositeOperation = 'screen';
  for (const height of [0, studySunDeskHeight]) {
    wash.clearRect(0, 0, W, H);
    wash.save();
    if (height) wash.clip(studySunDeskClip);
    else {
      wash.beginPath();
      wash.rect(0, studySunFloorY, W, H - studySunFloorY);
      wash.clip();
    }
    paintStudySunPanes(wash, ray, height, e.blind, strength, dn.warm);
    wash.globalCompositeOperation = 'destination-out';
    if (height) maskStudyDeskSun(wash, ray, e);
    else maskStudyFloorSun(wash, ray, pets);
    wash.restore();
    g.drawImage(studySunWash.c, 0, 0);
  }
  g.restore();
}
