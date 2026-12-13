// main.ts — hand-in program for EMBER LEDGER (make.fun maze bounty).
//
// The playable game is the static site under game/. This program
// copies game/ and screenshots/ into the output directory and
// writes dossier.json through the vendored make.fun library, in
// exactly the shape the grader re-derives and compares.
//
//   node serve.ts                        play it locally
//   MAKEFUN_OUTPUT_DIR=out node main.ts  hand it in locally
//
// Every path resolves from this file rather than the working
// directory, because the grader mounts the repo read-only and
// runs the program from somewhere else. MAKEFUN_INPUT_DIR and
// MAKEFUN_OUTPUT_DIR stand in for /input and /output locally.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DossierError,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const repoRoot = process.env.MAKEFUN_INPUT_DIR ??
  fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

console.log('[ember-ledger] lighting the lantern, opening the ledger');

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
const shotsHere = join(repoRoot, 'screenshots');
if (existsSync(shotsHere)) {
  cpSync(shotsHere, join(outputDir, 'screenshots'), { recursive: true });
}

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(
    '[ember-ledger] dossier written: ' +
      Buffer.byteLength(dossier) +
      ' bytes, twelve vaults inked',
  );
} catch (err) {
  if (err instanceof DossierError) {
    console.error('[ember-ledger] dossier refused: ' + err.message);
    console.error(
      '[ember-ledger] check screenshots/ (3-4 images, each at most ' +
        '256 KiB, long side at most 1280, short side at least 480) ' +
        'and that game/index.html exists',
    );
    process.exitCode = 1;
  } else {
    throw err;
  }
}
