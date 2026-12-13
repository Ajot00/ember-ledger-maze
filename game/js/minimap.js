// minimap.js — the parchment ledger map. Explored corridors ink
// themselves in brown on cream; the courier, exit, keys and
// sentries are marked so the map is worth looking at.

import { WALL } from './maze-gen.js';

export function drawMinimap(ctx, state, x, y, w, h) {
  const { W, H, grid, exit } = state.vault;
  ctx.save();
  ctx.fillStyle = '#e9d9ae';
  roundRect(ctx, x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = '#8a6a35';
  ctx.lineWidth = 2;
  ctx.stroke();
  const ts = Math.min((w - 16) / W, (h - 16) / H);
  const ox = x + (w - ts * W) / 2;
  const oy = y + (h - ts * H) / 2;
  for (let ty = 0; ty < H; ty++) {
    for (let tx = 0; tx < W; tx++) {
      if (grid[ty][tx] === WALL) continue;
      const seen = state.explored.has(tx + ',' + ty);
      ctx.fillStyle = seen ? '#7a5326' : 'rgba(122,83,38,0.28)';
      ctx.fillRect(ox + tx * ts, oy + ty * ts, Math.ceil(ts), Math.ceil(ts));
    }
  }
  const dot = (tx, ty, color, r = 3.2) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ox + (tx + 0.5) * ts, oy + (ty + 0.5) * ts, r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const k of state.vault.keys) if (!k.taken) dot(k.x, k.y, '#d4a017', 3);
  for (const g of state.vault.gates) if (!g.open) dot(g.x, g.y, '#5b3a1a', 3.4);
  for (const s of state.sentries) dot(s.x, s.y, '#c0392b', 3);
  dot(exit.x, exit.y, '#1e9e57', 4.2);
  dot(state.player.x, state.player.y, '#e67e22', 4.2);
  ctx.strokeStyle = '#fff7e0';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(ox + (state.player.x + 0.5) * ts, oy + (state.player.y + 0.5) * ts, 5.4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
