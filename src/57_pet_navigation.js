'use strict';

function createPetNavigation(scene) {
  const bounds = scene.walk;
  const obstacles = scene.obstacles.map(o => ({
    left: o.x - 1, right: o.x + o.w + 1,
    top: scene.walkBehind ? o.y - 1 : bounds.y0, bottom: o.y + o.h + 2,
  })).filter(o => o.right >= bounds.x0 && o.left <= bounds.x1 && o.bottom >= bounds.y0 && o.top <= bounds.y1);
  const contains = (x, y) => x >= bounds.x0 && x <= bounds.x1 && y >= bounds.y0 && y <= bounds.y1 &&
    !obstacles.some(o => x >= o.left && x <= o.right && y >= o.top && y <= o.bottom);

  // 路点放在障碍外侧，连线也要和整个障碍矩形保持分离。
  const margin = .65;
  const corners = obstacles.flatMap(o =>
    [o.left - margin, o.right + margin].flatMap(x =>
      [o.top - margin, o.bottom + margin].filter(y => contains(x, y)).map(y => ({ x, y }))));

  function withinAxis(origin, delta, low, high) {
    if (delta === 0) return origin >= low && origin <= high ? [-Infinity, Infinity] : [Infinity, -Infinity];
    const a = (low - origin) / delta, b = (high - origin) / delta;
    return a <= b ? [a, b] : [b, a];
  }
  function visible(a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    return !obstacles.some(o => {
      const [x0, x1] = withinAxis(a.x, dx, o.left, o.right);
      const [y0, y1] = withinAxis(a.y, dy, o.top, o.bottom);
      return Math.max(0, x0, y0) <= Math.min(1, x1, y1);
    });
  }

  function route(from, to) {
    if (!contains(from.x, from.y) || !contains(to.x, to.y)) return [];
    if (visible(from, to)) return [to];
    const points = [from, to, ...corners];
    const distance = points.map(() => Infinity), previous = points.map(() => -1);
    const visited = points.map(() => false);
    distance[0] = 0;
    for (;;) {
      let current = -1, best = Infinity;
      for (let i = 0; i < points.length; i++) {
        if (!visited[i] && distance[i] < best) { current = i; best = distance[i]; }
      }
      if (current < 0) return [];
      if (current === 1) break;
      visited[current] = true;
      const a = points[current];
      for (let i = 1; i < points.length; i++) {
        if (visited[i]) continue;
        const b = points[i], next = best + Math.hypot(b.x - a.x, b.y - a.y);
        if (next < distance[i] && visible(a, b)) { distance[i] = next; previous[i] = current; }
      }
    }
    const path = [];
    for (let i = 1; i !== 0; i = previous[i]) path.push(points[i]);
    return path.reverse();
  }

  return { contains, route };
}
