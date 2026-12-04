'use strict';

const petLayer = makeCanvas(W, H);

function buildPetMasks(scene) {
  return scene.casters.filter(caster => caster.petOcclusion !== false).map(caster => {
    const paint = scene.petOcclusion[caster.id];
    const offsets = paint ? [-2, -1, 0, 1, 2] : [0];
    const masks = offsets.map(offset => {
      const layer = makeCanvas(W, H);
      const alpha = new Uint8Array(W * H);
      if (paint) {
        paint(layer.g, offset);
        const pixels = layer.g.getImageData(0, 0, W, H).data;
        for (let i = 0; i < alpha.length; i++) alpha[i] = pixels[i * 4 + 3];
      } else {
        const img = layer.g.createImageData(W, H);
        for (let i = 0; i < alpha.length; i++) {
          if (caster.own[i]) img.data[i * 4 + 3] = alpha[i] = 255;
        }
        layer.g.putImageData(img, 0, 0);
      }
      const bounds = { left: W, right: 0, top: H, bottom: 0 };
      for (let i = 0; i < alpha.length; i++) {
        if (!alpha[i]) continue;
        const x = i % W, y = Math.floor(i / W);
        bounds.left = Math.min(bounds.left, x);
        bounds.right = Math.max(bounds.right, x);
        bounds.top = Math.min(bounds.top, y);
        bounds.bottom = Math.max(bounds.bottom, y);
      }
      return { image: layer.c, alpha, bounds };
    });
    return { id: caster.id, y: caster.y, masks };
  });
}

function petMasksInFront(scene, pet, sway, box) {
  if (!scene.petMasks || (pet.state === 'drag' && !scene.projectPetDrag)) return [];
  const masks = [];
  for (const object of scene.petMasks) {
    if (pet.y >= object.y || pet.seat?.caster === object.id) continue;
    const mask = object.masks.length === 1 ? object.masks[0] : object.masks[sway + 2];
    if (petMaskIntersects(mask, box)) masks.push(mask);
  }
  return masks;
}

function petMaskIntersects(mask, box) {
  const b = mask.bounds;
  return box.x <= b.right && box.x + box.w >= b.left && box.y <= b.bottom && box.y + box.h >= b.top;
}

function petMaskContains(mask, x, y) {
  const b = mask.bounds;
  if (x < b.left || x > b.right || y < b.top || y > b.bottom) return false;
  return mask.alphaAt ? mask.alphaAt(x, y) > 0 : mask.alpha[y * W + x] > 0;
}

function drawPetOccluder(g, layer, left, top, depth, paint) {
  const { c, g: maskContext } = layer;
  maskContext.clearRect(0, 0, c.width, c.height);
  paint(maskContext);
  g.drawImage(c, left, top);
  return {
    image: c, x: left, y: top, depth,
    bounds: { left, top, right: left + c.width - 1, bottom: top + c.height - 1 },
    alphaAt: (x, y) => maskContext.getImageData(x - left, y - top, 1, 1).data[3],
  };
}

function drawPetLayer(g, masks, paint, composite = 'source-over') {
  if (!masks.length) { paint(g); return; }
  const layer = petLayer.g;
  layer.clearRect(0, 0, W, H);
  paint(layer);
  layer.save();
  layer.globalCompositeOperation = 'destination-out';
  for (const mask of masks) layer.drawImage(mask.image, mask.x ?? 0, mask.y ?? 0);
  layer.restore();
  g.save();
  g.globalCompositeOperation = composite;
  g.drawImage(petLayer.c, 0, 0);
  g.restore();
}
