'use strict';

const hoverShape = makeCanvas(W, H);
const hoverRim = makeCanvas(W, H);
const hoverOffsets = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const casterHoverShapes = new WeakMap();

function casterHoverShape(caster) {
  if (!casterHoverShapes.has(caster)) {
    const layer = makeCanvas(W, H);
    const image = layer.g.createImageData(W, H);
    for (let i = 0; i < caster.own.length; i++) image.data[i * 4 + 3] = caster.own[i] ? 255 : 0;
    layer.g.putImageData(image, 0, 0);
    casterHoverShapes.set(caster, layer.c);
  }
  return casterHoverShapes.get(caster);
}

function paintHoverShape(g, target) {
  if (target.action) {
    target.action.outline(g, fx);
    return true;
  }
  if (target.pet) {
    drawPetSprite(g, target.pet);
    return true;
  }
  const it = target.item, d = it.def;
  const custom = scene.hoverShapes?.[d.id];
  if (custom) {
    custom(g, it, fx, time, target);
    return true;
  }
  const moving = it === itemById.chime ? fx.chimeMask : it === itemById.bird ? fx.farm?.birdMask : null;
  if (moving) {
    g.drawImage(moving.image, moving.x, moving.y);
    return true;
  }
  const casterId = scene.hoverCasters?.[d.id] || d.id;
  const caster = !target.npc && scene.casters?.find(c => c.id === casterId && c.own);
  if (caster) {
    g.drawImage(casterHoverShape(caster), 0, 0);
    return true;
  }
  if (d.fire) {
    drawSpr(g, SPR.logs, d.x, d.y + 3, false);
    if (it.vis > .03) drawFlame(g, d.x, d.y - 1, time, d.fire.big, it.vis);
    return true;
  }
  if (d.chime) {
    drawChime(g, d.x, d.y - 10, time, it.vis * (.25 + it.excite * .5 + it.disp * .4));
    return true;
  }
  if (d.bed.includes('stream')) {
    const [y0, y1] = scene.stream || [112, 118];
    drawStream(g, y0, y1, time, scene.id, Math.max(.25, it.vis));
    return true;
  }
  const npc = target.npc || it.npcs.reduce((closest, n) => {
    const distance = q => Math.hypot(q.x - state.px, q.y - state.py);
    return !closest || distance(n) < distance(closest) ? n : closest;
  }, null);
  if (!npc) return false;
  if (fx.farm && it === itemById.cat) drawFarmCat(npc, it.excite, fx.farm, g, true);
  else if (fx.farm && it === itemById.dog) drawFarmShelteredDog(npc, it.excite, fx.farm.shelter, g, true);
  else drawNpcSprite(g, npc, it.excite);
  return true;
}

function drawHoverOutline(g, target) {
  hoverShape.g.clearRect(0, 0, W, H);
  if (!paintHoverShape(hoverShape.g, target)) return;
  const rim = hoverRim.g;
  rim.clearRect(0, 0, W, H);
  rim.save();
  for (const [dx, dy] of hoverOffsets) rim.drawImage(hoverShape.c, dx, dy);
  rim.globalCompositeOperation = 'source-in';
  rim.fillStyle = '#fff';
  rim.fillRect(0, 0, W, H);
  rim.globalCompositeOperation = 'destination-out';
  rim.drawImage(hoverShape.c, 0, 0);
  rim.restore();
  const p = target.pet;
  const pose = p && petRenderPose(p);
  const masks = p ? petForeground(p, { x: pose.x - 9, y: pose.y - 16, w: 18, h: 19 }) :
    target.npc ? npcForeground(target.item, target.npc) : scene.hoverOcclusion?.[target.item?.def.id]?.() || [];
  drawPetLayer(g, masks, layer => {
    layer.save();
    layer.globalAlpha = .94;
    layer.drawImage(hoverRim.c, 0, 0);
    layer.restore();
  });
}
