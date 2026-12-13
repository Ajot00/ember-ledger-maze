// save.js — local progress for EMBER LEDGER: stars per vault and
// the best total score, kept in localStorage. No network, ever.

const KEY = 'ember-ledger-save-v1';

export function loadSave() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const data = JSON.parse(raw);
      if (Array.isArray(data.stars)) return data;
    }
  } catch { /* private mode: play without saving */ }
  return { stars: Array(12).fill(0), bestScore: 0, unlocked: 12 };
}

export function storeSave(save) {
  try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* ignore */ }
}

export function recordFinish(save, levelIndex, stars, totalScore) {
  save.stars[levelIndex] = Math.max(save.stars[levelIndex] || 0, stars);
  save.unlocked = Math.max(save.unlocked, Math.min(12, levelIndex + 2));
  save.bestScore = Math.max(save.bestScore, totalScore);
  storeSave(save);
  return save;
}

export function totalStars(save) {
  return save.stars.reduce((a, b) => a + (b || 0), 0);
}
