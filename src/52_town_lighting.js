'use strict';

const townLampFields = new WeakMap();
const townMoonLayer = makeCanvas(W, H);
let townOccluders, townMoonKey = '';

function townObjectSilhouettes(scene) {
  if (!townOccluders) {
    const layer = makeCanvas(W, H);
    for (const { masks } of scene.petMasks) layer.g.drawImage(masks[0].image, 0, 0);
    townOccluders = layer.c;
  }
  return townOccluders;
}

function projectTownLampShadows(g, scene, lamp) {
  const origin = scene.casters.find(c => c.id === lamp.groundCaster);
  const floor = origin.y, height = floor - townLampHeadY;
  g.fillStyle = '#000';
  g.beginPath();
  for (const caster of scene.casters) {
    if (caster === origin || caster.y <= scene.groundY) continue;
    const { left, right, top } = scene.petMasks.find(m => m.id === caster.id).masks[0].bounds;
    if (Math.abs(caster.y - lamp.y) > lamp.ry || left > lamp.x + lamp.rx || right < lamp.x - lamp.rx) continue;
    const direction = Math.sign(caster.y - floor) || 1;
    for (let y = Math.max(top, caster.y - height + 1); y < caster.y; y++) {
      const z = caster.y - y;
      const near = height / (height - z + 1), far = height / (height - z);
      const y0 = floor + (caster.y - floor) * near - direction * .4;
      const y1 = floor + (caster.y - floor) * far + direction * .4;
      if (Math.max(y0, y1) < scene.groundY || Math.min(y0, y1) >= H) continue;
      let x = left;
      while (x <= right) {
        if (!caster.own[y * W + x]) { x++; continue; }
        const start = x;
        while (x <= right && caster.own[y * W + x]) x++;
        const a = start - lamp.x, b = x - lamp.x;
        g.moveTo(lamp.x + a * near, y0);
        g.lineTo(lamp.x + b * near, y0);
        g.lineTo(lamp.x + b * far, y1);
        g.lineTo(lamp.x + a * far, y1);
        g.closePath();
      }
    }
  }
  g.fill();
}

function townGroundLamp(scene, lamp) {
  if (townLampFields.has(lamp)) return townLampFields.get(lamp);
  const field = makeCanvas(W, H), blocked = makeCanvas(W, H), warm = makeCanvas(W, H);
  const { x, y, rx, ry } = lamp;
  const g = field.g;
  g.save();
  g.translate(x, y);
  g.scale(1, ry / rx);
  const glow = g.createRadialGradient(0, 0, rx * .08, 0, 0, rx);
  glow.addColorStop(0, '#fff');
  glow.addColorStop(.43, 'rgba(255,255,255,.67)');
  glow.addColorStop(.73, 'rgba(255,255,255,.25)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = glow;
  g.fillRect(-rx, -rx, rx * 2, rx * 2);
  g.restore();

  projectTownLampShadows(blocked.g, scene, lamp);
  blocked.g.clearRect(0, 0, W, scene.groundY);
  blocked.g.globalCompositeOperation = 'destination-out';
  blocked.g.drawImage(townObjectSilhouettes(scene), 0, 0);
  g.save();
  g.globalCompositeOperation = 'destination-out';
  g.globalAlpha = .88;
  g.filter = 'blur(1px)';
  g.drawImage(blocked.c, 0, 0);
  g.restore();

  warm.g.drawImage(field.c, 0, 0);
  warm.g.globalCompositeOperation = 'source-in';
  rect(warm.g, 0, 0, W, H, '#ffaa5a');
  const result = { field: field.c, warm: warm.c };
  townLampFields.set(lamp, result);
  return result;
}

function townMoonShadow(scene, silhouette, lampLevel, projectionKey) {
  const level = Math.round(lampLevel * 64) / 64;
  const key = projectionKey + '|' + level;
  if (key === townMoonKey) return townMoonLayer.c;
  townMoonKey = key;
  const g = townMoonLayer.g;
  g.clearRect(0, 0, W, H);
  g.save();
  g.globalAlpha = .68;
  g.filter = 'blur(1.2px)';
  g.drawImage(silhouette, 0, 0);
  g.filter = 'none';
  g.globalAlpha = .26;
  g.drawImage(silhouette, 0, 0);
  g.globalCompositeOperation = 'destination-out';
  g.globalAlpha = 1;
  g.drawImage(townObjectSilhouettes(scene), 0, 0);
  if (level > 0) {
    for (const lamp of scene.lights) if (lamp.groundCaster) {
      g.globalAlpha = .96 * level;
      g.drawImage(townGroundLamp(scene, lamp).field, 0, 0);
    }
  }
  g.restore();
  g.clearRect(0, 0, W, scene.groundY);
  return townMoonLayer.c;
}
