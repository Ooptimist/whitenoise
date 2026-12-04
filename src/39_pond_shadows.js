'use strict';

const pondBridgeShadowLayer = makeCanvas(W, H);
const pondBridgeShadowClip = new Path2D();
for (let y = pondBridge.far; y < pondBridge.near; y++) {
  const [left, right] = pondBridgeEdge(y);
  pondBridgeShadowClip.rect(left, y, right - left + 1, 1);
}
pondBridgeShadowClip.rect(0, pondPierY, W, H - pondPierY);

function drawPondBridgeShadows(g, shadow, vector) {
  const { c, g: marks } = pondBridgeShadowLayer;
  const { kx, ky } = vector;
  const color = shadow.src === 'moon' ? PAL.townShade : PAL.studyFar;
  marks.clearRect(0, 0, W, H);
  const point = ({ x, y }, height) => [x + kx * height, y + ky * height];
  for (const side of [0, 1]) {
    const posts = pondBridgeStops.map(y => pondBridgePost(y, side));
    for (const [i, post] of posts.entries()) {
      const [x, y] = point(post, post.height - 1);
      townPixelLine(marks, post.x, post.y, x, y, color);
      townPixelLine(marks, post.x + 1, post.y, x + 1, y, color);
      if (!i) continue;
      const start = posts[i - 1];
      townPixelLine(marks, ...point(start, start.height - 2), ...point(post, post.height - 2), color);
      townPixelLine(marks, ...point(start, 3), ...point(post, 3), color);
    }
  }
  for (const [surface, strength] of [[pondBridgeShadowClip, .76], [pondWaterClip, .34]]) {
    g.save(); g.clip(surface);
    g.globalCompositeOperation = 'multiply'; g.globalAlpha = shadow.alpha * strength;
    g.drawImage(c, 0, 0);
    g.restore();
  }
}

function drawPondLotusShadows(g, e, t, shadow, { kx, ky }, season) {
  const color = shadow.src === 'moon' ? PAL.townShade : PAL.pondDeep;
  g.save(); g.clip(pondWaterClip);
  g.globalCompositeOperation = 'multiply';
  g.globalAlpha = shadow.alpha * .18;
  for (const pad of pondPads) {
    const r = Math.max(2,Math.round(pad[2]*(1-season.winter*.22-season.autumn*.17))), bend = pondFrogPadDip(e.frogLandings.get(pad));
    const [x, y] = pondPadPose(pad, t, e.barkSway, bend);
    farmOval(g, x + Math.round(kx * 2), y + Math.round(ky * 2) + 1, r + 1, Math.max(1, Math.round(r * .35)), color);
  }
  g.globalAlpha = shadow.alpha * .47;
  const bloom=season.summer+season.spring*.48+season.autumn*.36;
  for (const [i,[x, y, originalHeight, open]] of pondFlowers.entries()) {
    if(bloom<(i%7+1)*.1)continue;
    const height=Math.max(3,Math.round(originalHeight*(.55+.45*bloom)));
    const base = y + originalHeight;
    const offset = pondFlowerBend(x, y, height, t, e.barkSway);
    const headX = Math.round(x + offset + kx * height), headY = Math.round(base + ky * height);
    townPixelLine(g, x, base, headX, headY, color);
    farmOval(g, headX, headY, open ? 4 : 2, open ? 2 : 1, color);
    if (open) {
      rect(g, headX - 2, headY - 2, 2, 1, color);
      px(g, headX + 2, headY - 2, color);
    }
  }
  g.restore();
}

function drawPondGroundEffects(g, fx, byId, t, dn) {
  drawPondWaterLight(g, fx, byId, t, dn);
  const shadow = dn.shadow;
  if (shadow.alpha < .035) return;
  const vector = lightVector(shadow);
  drawPondBridgeShadows(g, shadow, vector);
  drawPondLotusShadows(g, fx.environment, t, shadow, vector, dn.season);
}
