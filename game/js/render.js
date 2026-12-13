// render.js — every pixel of EMBER LEDGER, drawn on one canvas.
// The cover rule: light parchment corridors against dark book-
// stack walls, so the maze reads instantly at thumbnail size.
// No fog darkens the board; the lantern is a warm glow around a
// big courier, and the golden exit beacon is always findable.

import { WALL, FLOOD } from './maze-gen.js';
import { hash2 } from './rng.js';
import { drawMinimap, roundRect } from './minimap.js';
import { objectives } from './tools.js';
import { lanternRadius } from './player.js';
import { MISSIONS, TOTAL_STARS } from './missions.js';

export const VIEW = { w: 1280, h: 800 };
export const BOARD = { x: 14, y: 92, w: 900, h: 612 };

export function tileSize(state) {
  return Math.min(BOARD.w / state.vault.W, BOARD.h / state.vault.H);
}
export function boardOrigin(state) {
  const ts = tileSize(state);
  return {
    ts,
    ox: BOARD.x + (BOARD.w - ts * state.vault.W) / 2,
    oy: BOARD.y + (BOARD.h - ts * state.vault.H) / 2,
  };
}

const BOOK_COLORS = ['#7a3b2e', '#2e5a6b', '#6b5a2e', '#4a2e6b', '#2e6b4a', '#8a5a2b', '#5a2e3b'];
const fmtTime = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

function chip(ctx, x, y, w, label, value, accent) {
  ctx.fillStyle = '#1d150c';
  roundRect(ctx, x, y, w, 66, 10); ctx.fill();
  ctx.strokeStyle = accent; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = accent;
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + w / 2, y + 22);
  ctx.fillStyle = '#fff6e3';
  ctx.font = '800 30px system-ui, sans-serif';
  ctx.fillText(value, x + w / 2, y + 54);
}

function drawHud(ctx, state) {
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f2c14e';
  ctx.font = '900 40px Georgia, serif';
  ctx.fillText('EMBER LEDGER', 16, 44);
  ctx.fillStyle = '#e8d5a8';
  ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText('12 vaults · keys · sentries · one lantern', 18, 70);
  const keysGot = state.vault.keys.filter((k) => k.taken).length;
  chip(ctx, 430, 12, 118, 'TIME', fmtTime(state.time), '#4ea8d8');
  chip(ctx, 556, 12, 118, 'STEPS', String(state.steps), '#d8b44e');
  chip(ctx, 682, 12, 118, 'OIL', Math.round(state.oil) + '%', '#e67e22');
  chip(ctx, 808, 12, 118, 'KEYS', `${keysGot}/${state.vault.keys.length}`, '#f2c14e');
  chip(ctx, 934, 12, 118, 'MAP', state.mapPercent + '%', '#3ecf7a');
  chip(ctx, 1060, 12, 204, 'SCORE', String(state.score), '#e8d5a8');
}

function drawWalls(ctx, state, ox, oy, ts) {
  const { W, H, grid } = state.vault;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const px = ox + x * ts, py = oy + y * ts;
      if (grid[y][x] === WALL) {
        ctx.fillStyle = '#241708';
        ctx.fillRect(px, py, ts + 1, ts + 1);
        // Book spines: deterministic per tile, bright enough to read.
        const spines = 3;
        for (let i = 0; i < spines; i++) {
          const h = hash2(x * 3 + i, y, 7);
          ctx.fillStyle = BOOK_COLORS[Math.floor(h * BOOK_COLORS.length)];
          const bw = ts / spines - 2;
          ctx.fillRect(px + 1 + i * (ts / spines), py + 3 + h * 3, bw, ts - 7 - h * 3);
          ctx.fillStyle = 'rgba(242,193,78,0.75)';
          ctx.fillRect(px + 1 + i * (ts / spines), py + 6 + h * 3, bw, 2);
        }
        ctx.fillStyle = 'rgba(242,193,78,0.5)';
        ctx.fillRect(px, py, ts + 1, 2);
      } else {
        const seen = state.explored.has(x + ',' + y);
        ctx.fillStyle = grid[y][x] === FLOOD ? '#2e6b8a' : (seen ? '#efdcb2' : '#e2cd9c');
        ctx.fillRect(px, py, ts + 1, ts + 1);
        if (grid[y][x] === FLOOD) {
          ctx.strokeStyle = 'rgba(190,235,255,0.8)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          const wy = py + ts * (0.35 + 0.3 * hash2(x, y, 3));
          ctx.moveTo(px + 3, wy);
          ctx.quadraticCurveTo(px + ts / 2, wy - 4, px + ts - 3, wy);
          ctx.stroke();
        } else {
          ctx.fillStyle = 'rgba(138,106,53,0.35)';
          ctx.beginPath();
          ctx.arc(px + ts / 2, py + ts / 2, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
        if (state.chalk.has(x + ',' + y)) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(px + 7, py + 7); ctx.lineTo(px + ts - 7, py + ts - 7);
          ctx.moveTo(px + ts - 7, py + 7); ctx.lineTo(px + 7, py + ts - 7);
          ctx.stroke();
        }
      }
    }
  }
}

function drawExit(ctx, state, ox, oy, ts) {
  const { exit } = state.vault;
  const px = ox + exit.x * ts, py = oy + exit.y * ts;
  const open = state.exitOpen;
  ctx.fillStyle = open ? '#1e9e57' : '#8a6a35';
  roundRect(ctx, px + 1, py + 1, ts - 2, ts - 2, 5); ctx.fill();
  ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#fff6e3';
  ctx.font = `900 ${Math.round(ts * 0.62)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText(open ? '➜' : '🔒', px + ts / 2, py + ts * 0.72);
  // Beacon label above the gate, always findable.
  const label = open ? 'EXIT OPEN' : 'EXIT · BARRED';
  ctx.font = '800 17px system-ui, sans-serif';
  const tw = ctx.measureText(label).width + 22;
  const lx = Math.min(Math.max(px + ts / 2 - tw / 2, BOARD.x + 4), BOARD.x + BOARD.w - tw - 4);
  const ly = Math.max(py - 34, BOARD.y + 4);
  ctx.fillStyle = open ? '#14703c' : '#5b3a1a';
  roundRect(ctx, lx, ly, tw, 27, 8); ctx.fill();
  ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = '#fff6e3';
  ctx.fillText(label, lx + tw / 2, ly + 19);
}

function drawPickups(ctx, state, ox, oy, ts) {
  ctx.textAlign = 'center';
  for (const g of state.vault.gates) {
    if (g.open) continue;
    const px = ox + g.x * ts, py = oy + g.y * ts;
    ctx.fillStyle = '#3a2a16';
    ctx.fillRect(px + 2, py + 2, ts - 4, ts - 4);
    ctx.fillStyle = '#c89b5a';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 5 + i * (ts - 10) / 3, py + 3, 3.5, ts - 6);
    ctx.fillStyle = '#f2c14e';
    ctx.font = `900 ${Math.round(ts * 0.5)}px system-ui, sans-serif`;
    ctx.fillText('🔒', px + ts / 2, py + ts * 0.7);
  }
  for (const k of state.vault.keys) {
    if (k.taken) continue;
    const px = ox + (k.x + 0.5) * ts, py = oy + (k.y + 0.5) * ts;
    ctx.fillStyle = 'rgba(242,193,78,0.35)';
    ctx.beginPath(); ctx.arc(px, py, ts * 0.46, 0, Math.PI * 2); ctx.fill();
    ctx.font = `${Math.round(ts * 0.78)}px system-ui, sans-serif`;
    ctx.fillText('🗝', px, py + ts * 0.28);
  }
  for (const f of state.vault.flasks) {
    if (f.taken) continue;
    const px = ox + (f.x + 0.5) * ts, py = oy + (f.y + 0.5) * ts;
    ctx.font = `${Math.round(ts * 0.72)}px system-ui, sans-serif`;
    ctx.fillText('🪔', px, py + ts * 0.26);
  }
}

function drawSentries(ctx, state, ox, oy, ts) {
  for (const s of state.sentries) {
    const px = ox + (s.px + 0.5) * ts;
    const py = oy + (s.py + 0.5) * ts + Math.sin(s.phase) * 1.6;
    ts = ts * 1.0; // position uses the true tile size
    if (s.alert > 0.15) {
      ctx.strokeStyle = `rgba(231,76,60,${0.35 + s.alert * 0.5})`;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 5]);
      ctx.beginPath(); ctx.arc(px, py, ts * 0.72, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.fillStyle = '#17121f';
    ctx.beginPath();
    ctx.moveTo(px - ts * 0.34, py + ts * 0.4);
    ctx.quadraticCurveTo(px - ts * 0.4, py - ts * 0.42, px, py - ts * 0.46);
    ctx.quadraticCurveTo(px + ts * 0.4, py - ts * 0.42, px + ts * 0.34, py + ts * 0.4);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#7a5aa0'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ff3b30';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(px + side * ts * 0.14, py - ts * 0.08, ts * 0.075, 0, Math.PI * 2);
      ctx.fill();
    }
    if (s.alert > 0.6) {
      ctx.fillStyle = '#ff3b30';
      ctx.font = '900 20px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', px, py - ts * 0.62);
    }
  }
}

function drawCourier(ctx, state, ox, oy, ts) {
  const p = state.player;
  const px = ox + (p.px + 0.5) * ts;
  const py = oy + (p.py + 0.5) * ts + Math.abs(Math.sin(p.bob)) * -2;
  ts = ts * 1.22; // courier reads big at thumbnail size
  // Lantern glow: warm light added, board never darkened.
  const radius = lanternRadius(state) * ts;
  const glow = ctx.createRadialGradient(px, py, 4, px, py, radius);
  glow.addColorStop(0, 'rgba(255,196,64,0.42)');
  glow.addColorStop(0.55, 'rgba(255,150,40,0.16)');
  glow.addColorStop(1, 'rgba(255,150,40,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(px, py, radius, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = '#e67e22';
  ctx.beginPath();
  ctx.moveTo(px - ts * 0.36, py + ts * 0.42);
  ctx.quadraticCurveTo(px - ts * 0.42, py - ts * 0.3, px, py - ts * 0.44);
  ctx.quadraticCurveTo(px + ts * 0.42, py - ts * 0.3, px + ts * 0.36, py + ts * 0.42);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#7a3b12'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = '#ffe0b8';
  ctx.beginPath(); ctx.arc(px, py - ts * 0.14, ts * 0.21, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3a2410';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(px + side * ts * 0.08 + p.face * 2, py - ts * 0.14, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  // The lantern itself, held out front.
  const lx = px + p.face * ts * 0.44, ly = py + ts * 0.08;
  ctx.fillStyle = '#5b3a1a';
  roundRect(ctx, lx - 7, ly - 10, 14, 20, 3); ctx.fill();
  ctx.fillStyle = '#ffd94e';
  ctx.beginPath(); ctx.arc(lx, ly, 5.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff6e3';
  ctx.font = '800 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('▼ YOU', px, py - ts * 0.62);
}

function drawCompass(ctx, state, ox, oy, ts) {
  if (!state.compass || state.time > state.compass.until) return;
  const px = ox + (state.player.px + 0.5) * ts;
  const py = oy + (state.player.py + 0.5) * ts;
  const tx = ox + (state.compass.tx + 0.5) * ts;
  const ty = oy + (state.compass.ty + 0.5) * ts;
  ctx.strokeStyle = 'rgba(242,193,78,0.95)';
  ctx.lineWidth = 4;
  ctx.setLineDash([10, 7]);
  ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(tx, ty); ctx.stroke();
  ctx.setLineDash([]);
  const ang = Math.atan2(ty - py, tx - px);
  ctx.fillStyle = '#f2c14e';
  ctx.beginPath();
  ctx.moveTo(tx + Math.cos(ang) * 14, ty + Math.sin(ang) * 14);
  ctx.lineTo(tx + Math.cos(ang + 2.5) * 12, ty + Math.sin(ang + 2.5) * 12);
  ctx.lineTo(tx + Math.cos(ang - 2.5) * 12, ty + Math.sin(ang - 2.5) * 12);
  ctx.closePath(); ctx.fill();
  ctx.font = '800 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`EXIT ${state.compass.stepsLeft}`, px, py + ts * 1.25);
}

function drawPanel(ctx, state) {
  const x = 928, w = 338;
  ctx.fillStyle = '#1d150c';
  roundRect(ctx, x, 92, w, 612, 14); ctx.fill();
  ctx.strokeStyle = '#8a6a35'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2c14e';
  ctx.font = '900 27px Georgia, serif';
  ctx.fillText(`VAULT ${state.level + 1} / 12`, x + w / 2, 128);
  ctx.fillStyle = '#fff6e3';
  ctx.font = '800 24px system-ui, sans-serif';
  ctx.fillText(state.mission.name.toUpperCase(), x + w / 2, 158);
  ctx.fillStyle = '#e8d5a8';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText(state.mission.twist, x + w / 2, 180);

  ctx.fillStyle = '#f2c14e';
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText(`LEDGER MAP — ${state.mapPercent}% INKED`, x + w / 2, 208);
  drawMinimap(ctx, state, x + 24, 218, w - 48, 196);

  let y = 446;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#e8d5a8';
  ctx.font = '800 14px system-ui, sans-serif';
  ctx.fillText('TONIGHT’S ERRAND', x + 24, y);
  y += 10;
  for (const obj of objectives(state)) {
    y += 30;
    ctx.fillStyle = obj.done ? '#14532d' : '#2a1d12';
    roundRect(ctx, x + 20, y - 21, w - 40, 27, 7); ctx.fill();
    ctx.fillStyle = obj.done ? '#3ecf7a' : '#c8a86a';
    ctx.font = '800 16px system-ui, sans-serif';
    ctx.fillText(obj.done ? '✓' : '○', x + 30, y - 2);
    ctx.fillStyle = '#fff6e3';
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.fillText(obj.label, x + 54, y - 2);
    if (obj.note) {
      ctx.fillStyle = '#f2c14e';
      ctx.textAlign = 'right';
      ctx.fillText(obj.note, x + w - 30, y - 2);
      ctx.textAlign = 'left';
    }
  }
  y += 34;
  ctx.fillStyle = '#e8d5a8';
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`★ ${state.totalStars} / ${TOTAL_STARS} stars · par ${state.par.parSteps} steps`, x + w / 2, y);
  ctx.fillStyle = '#c8a86a';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText('WASD/click walk · Space compass −4% oil · C chalk', x + w / 2, y + 24);
  ctx.fillText('Esc = 12 vaults · R restart · P pause', x + w / 2, y + 44);
}

function drawStrip(ctx, state) {
  const y = 714, h = 62, gap = 6;
  const w = (VIEW.w - 28 - gap * 11) / 12;
  MISSIONS.forEach((m, i) => {
    const x = 14 + i * (w + gap);
    const current = i === state.level;
    const stars = state.save.stars[i] || 0;
    ctx.fillStyle = current ? '#4a3410' : '#1d150c';
    roundRect(ctx, x, y, w, h, 8); ctx.fill();
    ctx.strokeStyle = current ? '#f2c14e' : '#5b4632';
    ctx.lineWidth = current ? 2.5 : 1.2;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#c8a86a';
    ctx.font = '700 10px system-ui, sans-serif';
    ctx.fillText(`VAULT ${i + 1}/12`, x + w / 2, y + 16);
    ctx.fillStyle = '#fff6e3';
    ctx.font = '700 11.5px system-ui, sans-serif';
    const words = m.name.split(' ');
    ctx.fillText(words.slice(0, Math.ceil(words.length / 2)).join(' '), x + w / 2, y + 32);
    if (words.length > 1) ctx.fillText(words.slice(Math.ceil(words.length / 2)).join(' '), x + w / 2, y + 46);
    ctx.fillStyle = '#f2c14e';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText('★'.repeat(stars) + '☆'.repeat(3 - stars), x + w / 2, y + 59);
  });
}

function drawBanner(ctx, state) {
  if (!state.banner || state.time > state.banner.until) return;
  ctx.font = '900 34px system-ui, sans-serif';
  const tw = ctx.measureText(state.banner.text).width + 56;
  const x = BOARD.x + (BOARD.w - tw) / 2;
  const y = BOARD.y + BOARD.h - 64;
  ctx.fillStyle = state.banner.color || '#14703c';
  roundRect(ctx, x, y, tw, 52, 14); ctx.fill();
  ctx.strokeStyle = '#fff6e3'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = '#fff6e3';
  ctx.textAlign = 'center';
  ctx.fillText(state.banner.text, x + tw / 2, y + 37);
}

function drawFinish(ctx, state) {
  if (!state.finished || !state.finish) return;
  const f = state.finish;
  ctx.fillStyle = 'rgba(16,10,4,0.78)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const x = 340, y = 130, w = 600, h = 500;
  ctx.fillStyle = '#241708';
  roundRect(ctx, x, y, w, h, 20); ctx.fill();
  ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 3; ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2c14e';
  ctx.font = '900 44px Georgia, serif';
  ctx.fillText(`VAULT ${state.level + 1} CLEAR!`, x + w / 2, y + 70);
  ctx.font = '64px system-ui, sans-serif';
  ctx.fillText('★'.repeat(f.stars) + '☆'.repeat(3 - f.stars), x + w / 2, y + 142);
  ctx.fillStyle = '#fff6e3';
  ctx.font = '800 26px system-ui, sans-serif';
  ctx.fillText(`${state.mission.name} · grade ${f.grade}`, x + w / 2, y + 186);
  const rows = [
    ['TIME', `${fmtTime(state.time)} / par ${fmtTime(state.par.parTime)}`],
    ['STEPS', `${state.steps} / par ${state.par.parSteps}`],
    ['OIL LEFT', `${Math.round(state.oil)}%`],
    ['KEYS + GATES', `${f.keysGot} keys · ${state.gatesOpened} gates`],
    ['MAP INKED', `${state.mapPercent}%`],
    ['CAUGHT', `${state.caught}×`],
  ];
  ctx.font = '700 22px system-ui, sans-serif';
  rows.forEach(([label, value], i) => {
    const ry = y + 228 + i * 34;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#c8a86a';
    ctx.fillText(label, x + 90, ry);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fff6e3';
    ctx.fillText(value, x + w - 90, ry);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2c14e';
  ctx.font = '900 40px system-ui, sans-serif';
  ctx.fillText(`SCORE ${state.score}`, x + w / 2, y + h - 52);
  ctx.fillStyle = '#e8d5a8';
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.fillText(state.level < 11 ? 'Press N for the next vault' : 'All 12 vaults clear — the ledger is complete!', x + w / 2, y + h - 24);
}

function drawBoardSelect(ctx, state) {
  ctx.fillStyle = '#171008';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2c14e';
  ctx.font = '900 54px Georgia, serif';
  ctx.fillText('EMBER LEDGER', VIEW.w / 2, 84);
  ctx.fillStyle = '#e8d5a8';
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillText(`12 vaults · 36 stars · keys, gates, sentries, chalk, compass — ★ ${state.totalStars}/${TOTAL_STARS} earned`, VIEW.w / 2, 118);
  MISSIONS.forEach((m, i) => {
    const col = i % 4, row = Math.floor(i / 4);
    const x = 70 + col * 292, y = 150 + row * 196, w = 272, h = 176;
    const locked = i + 1 > state.save.unlocked;
    ctx.fillStyle = locked ? '#1a130b' : '#2a1d12';
    roundRect(ctx, x, y, w, h, 14); ctx.fill();
    ctx.strokeStyle = i === state.level ? '#f2c14e' : '#5b4632';
    ctx.lineWidth = i === state.level ? 3 : 1.5;
    ctx.stroke();
    ctx.fillStyle = '#c8a86a';
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.fillText(`VAULT ${i + 1} / 12`, x + w / 2, y + 34);
    ctx.fillStyle = locked ? '#8a7a5a' : '#fff6e3';
    ctx.font = '900 26px Georgia, serif';
    ctx.fillText(m.name, x + w / 2, y + 72);
    ctx.fillStyle = '#e8d5a8';
    ctx.font = '600 16px system-ui, sans-serif';
    ctx.fillText(locked ? '🔒 clear the vault before' : m.twist, x + w / 2, y + 102);
    ctx.fillStyle = '#f2c14e';
    ctx.font = '26px system-ui, sans-serif';
    const stars = state.save.stars[i] || 0;
    ctx.fillText('★'.repeat(stars) + '☆'.repeat(3 - stars), x + w / 2, y + 142);
  });
}

export function draw(ctx, state) {
  ctx.fillStyle = '#171008';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  if (state.showBoard) { drawBoardSelect(ctx, state); return; }
  drawHud(ctx, state);
  const { ts, ox, oy } = boardOrigin(state);
  ctx.fillStyle = '#100a04';
  roundRect(ctx, BOARD.x - 4, BOARD.y - 4, BOARD.w + 8, BOARD.h + 8, 12); ctx.fill();
  ctx.save();
  roundRect(ctx, BOARD.x, BOARD.y, BOARD.w, BOARD.h, 10);
  ctx.clip();
  drawWalls(ctx, state, ox, oy, ts);
  drawPickups(ctx, state, ox, oy, ts);
  drawExit(ctx, state, ox, oy, ts);
  drawSentries(ctx, state, ox, oy, ts);
  drawCourier(ctx, state, ox, oy, ts);
  drawCompass(ctx, state, ox, oy, ts);
  for (const p of state.particles) {
    ctx.fillStyle = p.color;
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
  drawPanel(ctx, state);
  drawStrip(ctx, state);
  drawBanner(ctx, state);
  if (state.paused && !state.finished) {
    ctx.fillStyle = 'rgba(16,10,4,0.6)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    ctx.fillStyle = '#fff6e3';
    ctx.font = '900 54px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW.w / 2, VIEW.h / 2);
  }
  drawFinish(ctx, state);
}
