// tools.js — the courier's route-changing tools: brass keys and
// barred gates, oil flasks, chalk marks, and the compass pulse
// that trades oil for an arrow to the gate. Also builds the live
// objective checklist shown beside the maze.

import { bfs, pathTo, WALL } from './maze-gen.js';

export function gateAt(state, x, y) {
  return state.vault.gates.find((g) => g.x === x && g.y === y && !g.open) || null;
}

export function passableFor(state) {
  return (x, y, t) => t !== WALL && !gateAt(state, x, y);
}

export function routeTo(state, tx, ty) {
  const { W, H, grid } = state.vault;
  const { prev } = bfs(grid, W, H, state.player.x, state.player.y, passableFor(state));
  return pathTo(prev, tx, ty);
}

// Walking into a barred gate with a key spends the key and opens
// the way; without one the gate rattles and refuses.
export function tryGate(state, x, y) {
  const gate = gateAt(state, x, y);
  if (!gate) return 'none';
  if (state.keysHeld > 0) {
    gate.open = true;
    state.keysHeld--;
    state.gatesOpened++;
    return 'opened';
  }
  return 'locked';
}

export function compassPulse(state) {
  if (state.oil < 4) return null;
  state.oil -= 4;
  state.pulses++;
  const path = routeTo(state, state.vault.exit.x, state.vault.exit.y);
  const ahead = path && path[Math.min(6, path.length - 1)];
  state.compass = {
    until: state.time + 2.4,
    tx: ahead ? ahead.x : state.vault.exit.x,
    ty: ahead ? ahead.y : state.vault.exit.y,
    stepsLeft: path ? path.length - 1 : 0,
  };
  return state.compass;
}

export function toggleChalk(state, x, y) {
  const k = x + ',' + y;
  if (state.chalk.has(k)) state.chalk.delete(k);
  else state.chalk.add(k);
  return state.chalk.has(k);
}

export function objectives(state) {
  const v = state.vault;
  const keysTotal = v.keys.length;
  const keysGot = v.keys.filter((k) => k.taken).length;
  const flasksGot = v.flasks.filter((f) => f.taken).length;
  const list = [];
  if (keysTotal) list.push({ label: `Brass keys ${keysGot}/${keysTotal}`, done: keysGot === keysTotal, note: state.keysHeld ? `${state.keysHeld} in hand` : '' });
  if (v.gates.length) list.push({ label: `Gates opened ${state.gatesOpened}/${v.gates.length}`, done: state.gatesOpened === v.gates.length, note: '' });
  list.push({ label: `Oil flasks ${flasksGot}/${v.flasks.length}`, done: flasksGot === v.flasks.length, note: `oil ${Math.round(state.oil)}%` });
  if (state.sentries.length) list.push({ label: `Dodge ${state.sentries.length} sentries`, done: state.caught === 0, note: state.caught ? `caught x${state.caught}` : 'uncaught' });
  list.push({ label: `Ink the ledger map`, done: state.mapPercent >= 70, note: `${state.mapPercent}%` });
  list.push({ label: 'Reach the golden EXIT', done: state.finished, note: state.exitOpen ? 'OPEN' : 'barred' });
  return list;
}

export function exitIsOpen(state) {
  return state.vault.gates.every((g) => g.open);
}
