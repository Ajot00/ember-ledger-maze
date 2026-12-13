// missions.js — the twelve vaults of EMBER LEDGER.
// Each vault adds one named twist; the strip at the bottom of the
// screen lists all twelve so the depth is countable at a glance.

export const MISSIONS = [
  { name: 'First Light', twist: 'Learn the stacks', sentries: 0, keys: 0, flasks: 2, flood: 0, oil: 100 },
  { name: 'Locked Stacks', twist: 'Brass keys, barred gates', sentries: 0, keys: 2, flasks: 2, flood: 0, oil: 100 },
  { name: 'Sentry Row', twist: 'Red eyes patrol', sentries: 2, keys: 1, flasks: 3, flood: 0, oil: 100 },
  { name: 'Low Oil', twist: 'The light is the timer', sentries: 1, keys: 2, flasks: 4, flood: 0, oil: 62 },
  { name: 'Chalk Dust', twist: 'Mark your junctions', sentries: 2, keys: 2, flasks: 3, flood: 0, oil: 90 },
  { name: 'Flooded Floor', twist: 'Slow water underfoot', sentries: 2, keys: 2, flasks: 3, flood: 26, oil: 95 },
  { name: 'Dark Archive', twist: 'A smaller pool of light', sentries: 3, keys: 2, flasks: 4, flood: 0, oil: 85 },
  { name: 'Compass Price', twist: 'Every pulse costs oil', sentries: 3, keys: 3, flasks: 4, flood: 14, oil: 90 },
  { name: 'Sentry Court', twist: 'Four hoods, one courier', sentries: 4, keys: 2, flasks: 5, flood: 0, oil: 100 },
  { name: 'The Long Ledger', twist: 'The biggest vault', sentries: 3, keys: 3, flasks: 5, flood: 20, oil: 100 },
  { name: 'Ember Panic', twist: 'Oil drains twice as fast', sentries: 4, keys: 3, flasks: 6, flood: 16, oil: 80 },
  { name: 'The Last Gate', twist: 'Everything at once', sentries: 5, keys: 3, flasks: 6, flood: 24, oil: 100 },
];

export const TOTAL_STARS = MISSIONS.length * 3;

export function parFor(levelIndex, solutionLength) {
  return {
    parSteps: Math.round(solutionLength * 1.35) + 12,
    parTime: Math.round(solutionLength * 0.55) + 18 + levelIndex * 2,
  };
}

export function starsFor(time, steps, par) {
  let stars = 1;
  if (time <= par.parTime * 1.25) stars++;
  if (steps <= par.parSteps && time <= par.parTime) stars++;
  return Math.min(3, stars);
}

export function gradeFor(stars, oilLeft) {
  if (stars === 3 && oilLeft >= 40) return 'S';
  if (stars === 3) return 'A';
  if (stars === 2) return 'B';
  return 'C';
}
