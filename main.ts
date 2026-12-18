// Hand-in program for Starfall Caravan (make.fun card game bounty).
// Copies the static game and its screenshots into the output directory and
// writes dossier.json with the kit's buildDossier, so the dossier the judge
// reads is byte for byte the one the gate rebuilds.

import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

// The caps this bounty grades with (see the kit's RULES.txt): 160 KiB of
// source text, up to 4 screenshots of 256 KiB each, at most 993 game
// entries totalling 48 MiB, paths within 1000 bytes.
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

mkdirSync(outputDir, { recursive: true });
cpSync(join(here, 'game'), join(outputDir, 'game'), { recursive: true });
cpSync(join(here, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
writeFileSync(join(outputDir, 'dossier.json'), buildDossier(outputDir, caps));
console.log(`Starfall Caravan handed in: game, screenshots and dossier written to ${outputDir}`);
