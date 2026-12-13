// sentries.js — the red-eyed hoods that patrol the stacks.
// A sentry wanders its corridors until the courier comes within
// sight, then it hunts along the shortest path. A catch snuffs
// a quarter of your oil and knocks you back to the vault door.

import { bfs, pathTo, DIRS, WALL } from './maze-gen.js';

export function makeSentries(posts) {
  return posts.map((p, i) => ({
    x: p.x, y: p.y, px: p.x, py: p.y,
    home: { x: p.x, y: p.y },
    path: [], wait: i * 0.4, alert: 0, phase: i * 1.7,
  }));
}

function nextStepToward(state, sentry, tx, ty) {
  const { W, H, grid } = state.vault;
  const gateSet = new Set(state.vault.gates.filter((g) => !g.open).map((g) => g.x + ',' + g.y));
  const { prev } = bfs(grid, W, H, sentry.x, sentry.y,
    (x, y, t) => t !== WALL && !gateSet.has(x + ',' + y));
  const path = pathTo(prev, tx, ty);
  return path && path.length > 1 ? path[1] : null;
}

export function updateSentries(state, dt, rand) {
  const caught = [];
  for (const s of state.sentries) {
    s.phase += dt * 3;
    const dx = state.player.x - s.x;
    const dy = state.player.y - s.y;
    const near = Math.abs(dx) + Math.abs(dy) <= 6;
    s.alert = near ? Math.min(1, s.alert + dt * 2.5) : Math.max(0, s.alert - dt);

    if (!s.path.length) {
      s.wait -= dt;
      if (s.wait <= 0) {
        let step = null;
        if (near) step = nextStepToward(state, s, state.player.x, state.player.y);
        if (!step) {
          const options = DIRS
            .map((d) => ({ x: s.x + d.x, y: s.y + d.y }))
            .filter((c) => state.vault.grid[c.y]?.[c.x] !== WALL
              && !state.vault.gates.some((g) => !g.open && g.x === c.x && g.y === c.y));
          if (options.length) step = options[Math.floor(rand() * options.length)];
        }
        if (step) s.path = [step];
        s.wait = near ? 0.08 : 0.35 + rand() * 0.5;
      }
    }
    if (s.path.length) {
      const target = s.path[0];
      const speed = near ? 3.4 : 1.7;
      const ddx = target.x - s.px, ddy = target.y - s.py;
      const dist = Math.hypot(ddx, ddy);
      const move = speed * dt;
      if (dist <= move) {
        s.px = target.x; s.py = target.y;
        s.x = target.x; s.y = target.y;
        s.path.shift();
      } else {
        s.px += (ddx / dist) * move;
        s.py += (ddy / dist) * move;
      }
    }
    if (s.x === state.player.x && s.y === state.player.y && !state.finished) {
      caught.push(s);
    }
  }
  return caught;
}

export function resetSentry(sentry) {
  sentry.x = sentry.home.x; sentry.y = sentry.home.y;
  sentry.px = sentry.home.x; sentry.py = sentry.home.y;
  sentry.path = []; sentry.alert = 0; sentry.wait = 1.2;
}
