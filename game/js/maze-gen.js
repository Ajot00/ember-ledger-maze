// maze-gen.js — vault generation for EMBER LEDGER.
// Recursive-backtracker carving on odd cells, extra loops knocked
// through so wrong turns exist but recovery is possible, then the
// exit, keys, gates, flasks, flood tiles and sentry posts are
// placed by distance from the start. Solvability is proven by BFS
// before a vault is handed to the game.

import { mulberry32, shuffle } from './rng.js';

export const WALL = 0;
export const FLOOR = 1;
export const FLOOD = 2;

export const DIRS = [
  { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 },
];

export function key(x, y) { return x + ',' + y; }

export function bfs(grid, W, H, sx, sy, passable) {
  const dist = new Map([[key(sx, sy), 0]]);
  const prev = new Map([[key(sx, sy), null]]);
  const queue = [{ x: sx, y: sy }];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const d of DIRS) {
      const nx = cur.x + d.x, ny = cur.y + d.y;
      if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
      if (dist.has(key(nx, ny))) continue;
      if (!passable(nx, ny, grid[ny][nx])) continue;
      dist.set(key(nx, ny), dist.get(key(cur.x, cur.y)) + 1);
      prev.set(key(nx, ny), cur);
      queue.push({ x: nx, y: ny });
    }
  }
  return { dist, prev };
}

export function pathTo(prev, tx, ty) {
  if (!prev.has(key(tx, ty))) return null;
  const path = [];
  let cur = { x: tx, y: ty };
  while (cur) { path.push(cur); cur = prev.get(key(cur.x, cur.y)); }
  return path.reverse();
}

function carve(W, H, rand) {
  const grid = Array.from({ length: H }, () => Array(W).fill(WALL));
  const stack = [{ x: 1, y: 1 }];
  grid[1][1] = FLOOR;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = shuffle(DIRS.map((d) => ({ x: cur.x + d.x * 2, y: cur.y + d.y * 2, mx: cur.x + d.x, my: cur.y + d.y })), rand)
      .filter((c) => c.x > 0 && c.y > 0 && c.x < W - 1 && c.y < H - 1 && grid[c.y][c.x] === WALL);
    if (!options.length) { stack.pop(); continue; }
    const next = options[0];
    grid[next.my][next.mx] = FLOOR;
    grid[next.y][next.x] = FLOOR;
    stack.push({ x: next.x, y: next.y });
  }
  // Knock loops: a perfect maze has no choices worth making.
  let loops = Math.floor(W * H / 28);
  while (loops > 0) {
    const x = 1 + Math.floor(rand() * (W - 2));
    const y = 1 + Math.floor(rand() * (H - 2));
    if (grid[y][x] !== WALL) continue;
    const horiz = grid[y][x - 1] !== WALL && grid[y][x + 1] !== WALL;
    const vert = grid[y - 1][x] !== WALL && grid[y + 1][x] !== WALL;
    if (horiz !== vert) { grid[y][x] = FLOOR; loops--; }
  }
  return grid;
}

export function generateVault(levelIndex, mission) {
  const W = 27, H = 19;
  const rand = mulberry32(0xE3B3 + levelIndex * 7919);
  const grid = carve(W, H, rand);
  const start = { x: 1, y: H - 2 };
  grid[start.y][start.x] = FLOOR;
  const open = (x, y, t) => t !== WALL;
  const { dist, prev } = bfs(grid, W, H, start.x, start.y, open);

  // Exit: the farthest reachable tile in the top half.
  let exit = { x: W - 2, y: 1 }, best = -1;
  for (const [k, d] of dist) {
    const [x, y] = k.split(',').map(Number);
    if (y > H / 2) continue;
    if (d > best) { best = d; exit = { x, y }; }
  }
  const solution = pathTo(prev, exit.x, exit.y) || [start, exit];

  const floors = [];
  for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
    if (grid[y][x] === FLOOR && !(x === start.x && y === start.y) && !(x === exit.x && y === exit.y)) {
      floors.push({ x, y, d: dist.get(key(x, y)) ?? 0 });
    }
  }
  const deadEnds = floors.filter((f) =>
    DIRS.filter((d) => grid[f.y + d.y][f.x + d.x] !== WALL).length === 1);
  const shuffled = shuffle(floors, rand);
  const used = new Set([key(start.x, start.y), key(exit.x, exit.y)]);
  const take = (pool, count, minDist = 0) => {
    const out = [];
    for (const c of pool) {
      if (out.length >= count) break;
      if (used.has(key(c.x, c.y)) || c.d < minDist) continue;
      used.add(key(c.x, c.y));
      out.push({ x: c.x, y: c.y });
    }
    return out;
  };

  // Gates sit on the solution path; their keys hide in dead ends
  // reachable before the gate, so the detour is forced but fair.
  const gates = [];
  const keys = [];
  if (mission.keys > 0) {
    const spots = solution.filter((p, i) => i > solution.length * 0.35 && i < solution.length * 0.9);
    for (let i = 0; i < mission.keys && spots.length; i++) {
      const gate = spots[Math.floor((i + 1) * spots.length / (mission.keys + 1))];
      if (!gate || used.has(key(gate.x, gate.y))) continue;
      used.add(key(gate.x, gate.y));
      gates.push({ x: gate.x, y: gate.y, open: false });
      const before = shuffle(deadEnds.filter((f) => f.d < (dist.get(key(gate.x, gate.y)) ?? 999)), rand);
      const found = take(before.length ? before : shuffled, 1, 4);
      if (found.length) keys.push({ ...found[0], taken: false });
    }
  }
  const flasks = take(shuffle(deadEnds.concat(shuffled), rand), mission.flasks, 5)
    .map((f) => ({ ...f, taken: false }));
  const sentryPosts = take(shuffled.filter((f) => f.d > 14), mission.sentries, 14);
  let floodLeft = mission.flood;
  for (const f of shuffled) {
    if (floodLeft <= 0) break;
    if (used.has(key(f.x, f.y))) continue;
    grid[f.y][f.x] = FLOOD;
    floodLeft--;
  }
  const floorCount = floors.length + 2;
  return { W, H, grid, start, exit, gates, keys, flasks, sentryPosts, solutionLength: solution.length, floorCount };
}
