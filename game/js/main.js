// main.js — EMBER LEDGER game state and loop.
// You are the night courier of a flooded archive, carrying the
// last lit lantern through 12 numbered vault-mazes. Oil drains
// as you walk, explored corridors ink the parchment ledger map,
// brass keys open barred gates, chalk marks junctions, a compass
// pulse trades oil for an arrow, and red-eyed sentries hunt you.

import { MISSIONS, parFor, starsFor, gradeFor } from './missions.js';
import { generateVault, FLOOD, WALL } from './maze-gen.js';
import { makeCourier, advanceCourier, queuePath, stopCourier, drainOil } from './player.js';
import { makeSentries, updateSentries, resetSentry } from './sentries.js';
import { routeTo, tryGate, compassPulse, toggleChalk, exitIsOpen, gateAt } from './tools.js';
import { draw, boardOrigin, BOARD } from './render.js';
import { loadSave, recordFinish, totalStars } from './save.js';
import { sfx } from './audio.js';
import { mulberry32 } from './rng.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const rand = mulberry32(0xC0FFEE);

const state = {
  level: 0, mission: MISSIONS[0], vault: null, player: null, sentries: [],
  oil: 100, keysHeld: 0, gatesOpened: 0, steps: 0, time: 0, score: 0,
  explored: new Set(), chalk: new Set(), mapPercent: 0, exitOpen: false,
  banner: null, compass: null, pulses: 0, caught: 0, particles: [],
  finished: false, finish: null, paused: false, showBoard: false,
  par: { parSteps: 0, parTime: 0 }, save: loadSave(), totalStars: 0,
};
state.totalStars = totalStars(state.save);

function banner(text, color = '#14703c', seconds = 2.2) {
  state.banner = { text, color, until: state.time + seconds };
}

function inkAround(x, y) {
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      const tx = x + dx, ty = y + dy;
      if (state.vault.grid[ty]?.[tx] !== undefined && state.vault.grid[ty][tx] !== WALL) {
        state.explored.add(tx + ',' + ty);
      }
    }
  }
  state.mapPercent = Math.min(100, Math.round(100 * state.explored.size / state.vault.floorCount));
}

function burst(tx, ty, color, count = 14) {
  const { ts, ox, oy } = boardOrigin(state);
  for (let i = 0; i < count; i++) {
    state.particles.push({
      x: ox + (tx + 0.5) * ts, y: oy + (ty + 0.5) * ts,
      vx: (rand() - 0.5) * 160, vy: -rand() * 150 - 30,
      r: 2 + rand() * 3.5, life: 0.9, color,
    });
  }
}

function startLevel(level) {
  state.level = Math.max(0, Math.min(11, level));
  state.mission = MISSIONS[state.level];
  state.vault = generateVault(state.level, state.mission);
  state.player = makeCourier(state.vault.start);
  state.sentries = makeSentries(state.vault.sentryPosts);
  state.oil = state.mission.oil;
  state.keysHeld = 0;
  state.gatesOpened = 0;
  state.steps = 0;
  state.time = 0;
  state.score = 0;
  state.explored = new Set();
  state.chalk = new Set();
  state.compass = null;
  state.pulses = 0;
  state.caught = 0;
  state.particles = [];
  state.finished = false;
  state.finish = null;
  state.paused = false;
  state.showBoard = false;
  state.par = parFor(state.level, state.vault.solutionLength);
  state.exitOpen = exitIsOpen(state);
  inkAround(state.player.x, state.player.y);
  banner(`VAULT ${state.level + 1} — ${state.mission.name.toUpperCase()}`, '#5b3a1a', 2.4);
}

function computeScore() {
  const keysGot = state.vault.keys.filter((k) => k.taken).length;
  const flasksGot = state.vault.flasks.filter((f) => f.taken).length;
  state.score = Math.max(0, Math.round(
    600 + keysGot * 220 + state.gatesOpened * 260 + flasksGot * 90
    + state.mapPercent * 6 + state.oil * 4
    - state.time * 3 - state.steps - state.caught * 180 - state.pulses * 25,
  ));
  return state.score;
}

function onEnterTile(x, y) {
  state.steps++;
  inkAround(x, y);
  const tile = state.vault.grid[y][x];
  if (tile === FLOOD) sfx.splash(); else sfx.step();
  for (const k of state.vault.keys) {
    if (!k.taken && k.x === x && k.y === y) {
      k.taken = true;
      state.keysHeld++;
      sfx.key();
      burst(x, y, '#f2c14e');
      banner(`BRASS KEY! ${state.keysHeld} in hand — find a barred gate`, '#8a6a10');
    }
  }
  for (const f of state.vault.flasks) {
    if (!f.taken && f.x === x && f.y === y) {
      f.taken = true;
      state.oil = Math.min(100, state.oil + 28);
      sfx.flask();
      burst(x, y, '#ffb84e');
      banner('OIL +28% — the lantern flares', '#8a4a10', 1.6);
    }
  }
  const { exit } = state.vault;
  if (x === exit.x && y === exit.y && state.exitOpen && !state.finished) finishLevel();
  computeScore();
}

function finishLevel() {
  state.finished = true;
  stopCourier(state.player);
  const stars = starsFor(state.time, state.steps, state.par);
  const keysGot = state.vault.keys.filter((k) => k.taken).length;
  state.finish = { stars, grade: gradeFor(stars, state.oil), keysGot };
  computeScore();
  state.score += stars * 400;
  recordFinish(state.save, state.level, stars, state.score);
  state.totalStars = totalStars(state.save);
  sfx.finish();
  burst(state.vault.exit.x, state.vault.exit.y, '#3ecf7a', 30);
}

function onCaught(sentry) {
  state.caught++;
  state.oil = Math.max(0, state.oil - 25);
  sfx.caught();
  burst(state.player.x, state.player.y, '#ff3b30', 20);
  banner('CAUGHT! −25% OIL — knocked back to the door', '#8a1a12', 2.6);
  const start = state.vault.start;
  state.player.x = start.x; state.player.y = start.y;
  state.player.px = start.x; state.player.py = start.y;
  stopCourier(state.player);
  resetSentry(sentry);
  inkAround(start.x, start.y);
}

function tryStep(dx, dy) {
  if (state.finished || state.paused || state.showBoard) return;
  const nx = state.player.x + dx, ny = state.player.y + dy;
  if (state.vault.grid[ny]?.[nx] === undefined || state.vault.grid[ny][nx] === WALL) { sfx.denied(); return; }
  if (gateAt(state, nx, ny)) {
    const result = tryGate(state, nx, ny);
    if (result === 'opened') {
      sfx.gate();
      burst(nx, ny, '#f2c14e', 18);
      state.exitOpen = exitIsOpen(state);
      banner(state.exitOpen ? 'LAST GATE OPEN — EXIT IS OPEN!' : 'GATE OPEN!', '#14703c');
      if (state.exitOpen) sfx.unlock();
    } else {
      sfx.denied();
      banner('BARRED — you need a brass key', '#8a1a12', 1.8);
      return;
    }
  }
  queuePath(state.player, [{ x: state.player.x, y: state.player.y }, { x: nx, y: ny }]);
}

function clickWalk(tx, ty) {
  if (state.finished || state.paused || state.showBoard) return;
  if (state.vault.grid[ty]?.[tx] === undefined || state.vault.grid[ty][tx] === WALL) return;
  if (gateAt(state, tx, ty)) {
    // Walk beside the gate, then step into it with the key.
    const beside = [[1, 0], [-1, 0], [0, 1], [0, -1]]
      .map(([dx, dy]) => ({ x: tx + dx, y: ty + dy }))
      .filter((c) => state.vault.grid[c.y]?.[c.x] !== WALL && !gateAt(state, c.x, c.y));
    for (const c of beside) {
      const path = routeTo(state, c.x, c.y);
      if (path) {
        queuePath(state.player, path);
        state.pendingGate = { x: tx, y: ty };
        return;
      }
    }
    banner('BARRED — you need a brass key', '#8a1a12', 1.8);
    return;
  }
  const path = routeTo(state, tx, ty);
  if (path) queuePath(state.player, path);
  else banner('No way through — a gate bars the route', '#8a1a12', 1.8);
}

window.addEventListener('keydown', (ev) => {
  const k = ev.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) ev.preventDefault();
  if (state.showBoard) {
    if (k === 'escape' || k === 'enter') startLevel(state.level);
    const n = parseInt(k, 10);
    if (n >= 1 && n <= 9) startLevel(n - 1);
    return;
  }
  if (k === 'escape') { state.showBoard = true; return; }
  if (k === 'p') { state.paused = !state.paused; return; }
  if (k === 'r') { startLevel(state.level); return; }
  if (k === 'n' && state.finished) { startLevel(Math.min(11, state.level + 1)); return; }
  if (k === 'arrowup' || k === 'w') tryStep(0, -1);
  else if (k === 'arrowdown' || k === 's') tryStep(0, 1);
  else if (k === 'arrowleft' || k === 'a') tryStep(-1, 0);
  else if (k === 'arrowright' || k === 'd') tryStep(1, 0);
  else if (k === ' ') {
    const pulse = compassPulse(state);
    if (pulse) { sfx.compass(); banner(`COMPASS — EXIT ${pulse.stepsLeft} steps (−4% oil)`, '#5b3a1a', 1.8); }
    else { sfx.denied(); banner('Not enough oil for a compass pulse', '#8a1a12', 1.8); }
  } else if (k === 'c') {
    toggleChalk(state, state.player.x, state.player.y);
    sfx.chalk();
  }
});

canvas.addEventListener('click', (ev) => {
  const rect = canvas.getBoundingClientRect();
  const mx = (ev.clientX - rect.left) * (canvas.width / rect.width);
  const my = (ev.clientY - rect.top) * (canvas.height / rect.height);
  if (state.showBoard) {
    MISSIONS.forEach((m, i) => {
      const col = i % 4, row = Math.floor(i / 4);
      const x = 70 + col * 292, y = 150 + row * 196;
      if (mx >= x && mx <= x + 272 && my >= y && my <= y + 176 && i + 1 <= state.save.unlocked) {
        startLevel(i);
      }
    });
    return;
  }
  const { ts, ox, oy } = boardOrigin(state);
  const tx = Math.floor((mx - ox) / ts);
  const ty = Math.floor((my - oy) / ts);
  if (tx < 0 || ty < 0 || tx >= state.vault.W || ty >= state.vault.H) return;
  if (ev.shiftKey) { toggleChalk(state, tx, ty); sfx.chalk(); return; }
  clickWalk(tx, ty);
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!state.paused && !state.showBoard && !state.finished) {
    state.time += dt;
    const onFlood = state.vault.grid[state.player.y][state.player.x] === FLOOD;
    const entered = advanceCourier(state.player, dt, onFlood ? 4.2 : 7.5);
    for (const tile of entered) onEnterTile(tile.x, tile.y);
    drainOil(state, dt, entered.length);
    if (state.pendingGate && !state.player.moving) {
      const g = state.pendingGate;
      state.pendingGate = null;
      tryStep(g.x - state.player.x, g.y - state.player.y);
    }
    const caught = updateSentries(state, dt, rand);
    if (caught.length) onCaught(caught[0]);
    if (state.oil <= 0 && !state.finished) {
      state.oil = 18;
      banner('The lantern gutters… a spare flask keeps it lit', '#8a4a10', 2.4);
    }
  } else if (!state.paused) {
    state.time += dt * 0; // finish screen holds the clock
  }
  for (const p of state.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; p.life -= dt * 1.1;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  draw(ctx, state);
  requestAnimationFrame(frame);
}

startLevel(0);
requestAnimationFrame(frame);

// Read-only summary for automated playthroughs and debugging.
window.EmberLedger = {
  summary() {
    return {
      level: state.level + 1,
      levelName: state.mission.name,
      W: state.vault.W, H: state.vault.H,
      grid: state.vault.grid.map((row) => row.join('')),
      player: { x: state.player.x, y: state.player.y },
      moving: state.player.moving,
      exit: state.vault.exit,
      exitOpen: state.exitOpen,
      keys: state.vault.keys.map((k) => ({ ...k })),
      keysHeld: state.keysHeld,
      gates: state.vault.gates.map((g) => ({ ...g })),
      flasks: state.vault.flasks.map((f) => ({ ...f })),
      sentries: state.sentries.map((s) => ({ x: s.x, y: s.y, alert: s.alert })),
      oil: Math.round(state.oil),
      steps: state.steps,
      time: Math.round(state.time),
      score: state.score,
      mapPercent: state.mapPercent,
      caught: state.caught,
      finished: state.finished,
      finishStars: state.finish ? state.finish.stars : 0,
      showBoard: state.showBoard,
    };
  },
};
