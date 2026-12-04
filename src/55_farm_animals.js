'use strict';

const farmCatWindows = [{ x: 30, y: 75 }, { x: 74, y: 75 }];
const farmCatFeet = [{ x: 31, y: 102 }, { x: 75, y: 102 }];
const farmCatLegTimes = [.58, 1.45, .72];
const farmCatWait = () => rand(180, 300);
const farmWormWait = () => rand(60, 120);
const farmCatLeap = sprite([
  '............',
  '......o.o...',
  '.....oyoyo..',
  '.oo..oyyyo..',
  'ooyoooyyyo..',
  '.oyyyyyyyyo.',
  '..oyyyyyyo..',
  '...oyyoyo...',
  '...oo...oo..',
]);

function updateFarmCat(dt, it, ground) {
  const cat = it.npcs[0], move = ground.cat;
  if (!move.route && it.on && !ground.underCover && ground.shelter < .15) {
    move.wait -= dt;
    if (move.wait <= 0) {
      const from = move.window, to = 1 - from;
      move.route = [farmCatWindows[from], farmCatFeet[from], farmCatFeet[to], farmCatWindows[to]];
      move.leg = 0;
      move.age = 0;
      cat.flip = to === 1;
    }
  }
  if (move.route) {
    move.age += dt;
    const a = move.route[move.leg], b = move.route[move.leg + 1];
    const progress = Math.min(1, move.age / farmCatLegTimes[move.leg]);
    const arc = move.leg === 1 ? 0 : Math.sin(progress * Math.PI) * (move.leg === 0 ? 6 : 13);
    cat.x = lerp(a.x, b.x, progress);
    cat.y = lerp(a.y, b.y, progress) - arc;
    cat.perch = move.leg !== 1;
    if (progress === 1) {
      move.leg++;
      move.age = 0;
      if (move.leg === farmCatLegTimes.length) {
        move.leg = 0;
        move.route = null;
        move.window = 1 - move.window;
        move.wait = farmCatWait();
        cat.perch = true;
      }
    }
  } else {
    const perch = farmCatWindows[move.window], cover = smooth01(ground.shelter);
    cat.x = perch.x + (move.window ? -2 : 3) * cover;
    cat.y = perch.y - 2 * cover;
    cat.perch = true;
  }
  it.def.x = cat.x;
  it.def.y = cat.y - 2;
  it.def.reach = cat.y < scene.walk.y0 ? move.windowReach : 0;
}

function drawFarmCat(n, excite, ground, g = ctx, shapeOnly = false) {
  const paint = (pose, energy) => shapeOnly ? drawNpcSprite(g, pose, energy) : drawNpc(pose, energy, g);
  const move = ground.cat;
  if (move.route) {
    if (move.leg !== 1) {
      drawSpr(g, farmCatLeap, n.x, n.y, !n.flip);
    } else {
      paint({ ...n, state: 'walk', area: true, anim: move.age * 11 }, 0);
    }
    return;
  }
  if (ground.shelter <= .62) { paint(n, excite); return; }
  const win = scene.windows[move.window];
  g.save();
  g.beginPath();
  g.rect(win.x, win.y, win.w, win.h);
  g.clip();
  g.translate(n.x, n.y);
  g.scale(.82, .82);
  g.translate(-n.x, -n.y);
  paint(n, excite);
  g.restore();
  if (shapeOnly) return;
  g.globalAlpha = .65;
  rect(g, win.x + (win.w >> 1), win.y, 1, win.h, PAL.w);
  rect(g, win.x, win.y + (win.h >> 1), win.w, 1, PAL.w);
  g.globalAlpha = 1;
}

function updateFarmWorm(dt, hen, worm) {
  if (!hen.on) {
    if (worm.hunter) {
      worm.hunter.state = 'sleep';
      worm.hunter = null;
      if (!worm.visible) worm.wait = farmWormWait();
    }
    return;
  }
  if (worm.visible || worm.hunter) return;
  worm.wait -= dt;
  if (worm.wait > 0) return;
  worm.x = rand(250, 299);
  worm.y = rand(119, 136);
  worm.visible = true;
}

function claimFarmWorm(chicken, worm) {
  if (!worm.visible || worm.hunter) return false;
  worm.hunter = chicken;
  const facing = worm.x >= chicken.x ? 1 : -1;
  chicken.tx = { x: worm.x - facing * 6, y: worm.y };
  chicken.flip = facing < 0;
  chicken.state = 'walk';
  return true;
}

function peckFarmWorm(chicken, worm, dt) {
  chicken.peckTime += dt;
  if (chicken.peckTime >= .77) worm.visible = false;
  if (chicken.peckTime < 1.32) return;
  worm.hunter = null;
  worm.wait = farmWormWait();
  chicken.timer = rand(.7, 2);
  chicken.state = 'idle';
}

function drawFarmWorm(g, worm, t) {
  if (!worm.visible) return;
  const lifted = worm.hunter?.state === 'peck' && worm.hunter.peckTime >= .54;
  const x = lifted ? worm.hunter.x + (worm.hunter.flip ? -6 : 6) : worm.x;
  const y = lifted ? worm.hunter.y - 4 : worm.y;
  const tip = Math.sin(t * 9) > 0 ? 1 : 0;
  rect(g, x - 2, y, 4, 1, PAL.x);
  px(g, x - 2, y - 1, PAL.P);
  px(g, x + 2, y + tip, PAL.e);
}
