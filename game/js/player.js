// player.js — the night courier: smooth tile movement, click-to-
// walk paths, and the lantern oil that drains as you walk.

export function makeCourier(start) {
  return {
    x: start.x, y: start.y,
    px: start.x, py: start.y,
    path: [], face: 1, moving: false, bob: 0,
  };
}

// Advance along the queued path. Returns tiles entered this frame
// so the caller can count steps, ink the map and trigger pickups.
export function advanceCourier(courier, dt, speed) {
  const entered = [];
  let budget = speed * dt;
  while (budget > 0 && courier.path.length) {
    const target = courier.path[0];
    const dx = target.x - courier.px;
    const dy = target.y - courier.py;
    const dist = Math.hypot(dx, dy);
    if (dist <= budget) {
      courier.px = target.x; courier.py = target.y;
      courier.x = target.x; courier.y = target.y;
      courier.path.shift();
      entered.push({ x: target.x, y: target.y });
      budget -= dist;
    } else {
      courier.px += (dx / dist) * budget;
      courier.py += (dy / dist) * budget;
      if (Math.abs(dx) > 0.01) courier.face = dx > 0 ? 1 : -1;
      budget = 0;
    }
  }
  courier.moving = courier.path.length > 0;
  if (courier.moving) courier.bob += dt * 14;
  return entered;
}

export function queuePath(courier, path) {
  courier.path = path ? path.slice(1) : [];
  courier.moving = courier.path.length > 0;
}

export function stopCourier(courier) {
  courier.path = [];
  courier.moving = false;
  courier.px = courier.x;
  courier.py = courier.y;
}

// Oil is the visible timer: it drains with time and steps, and
// the lantern pool shrinks with it. Flasks refill it.
export function drainOil(state, dt, tilesEntered) {
  const rate = state.level === 10 ? 0.85 : 0.42; // Ember Panic drains double
  state.oil = Math.max(0, state.oil - rate * dt - tilesEntered * 0.06);
  return state.oil;
}

export function lanternRadius(state) {
  return 1.6 + (state.oil / 100) * 3.4;
}
