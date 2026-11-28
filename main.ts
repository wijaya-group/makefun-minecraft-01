// The hand-in (Node 22, the standard library only, nothing installed): the game is the game/
// folder beside this file, plain static files a desktop browser opens offline, and screenshots/
// holds the four renders of it. This copies both into the output directory and writes
// dossier.json — the summary the judge reads, which lists the game's files and quotes its source
// — with make.fun's own library, so the scorer can rebuild the dossier from what was handed in and
// find it byte for byte the same.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// To play the game locally: node serve.ts, then open http://localhost:8080.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const entryRoot = fileURLToPath(new URL('.', import.meta.url));
const outputRoot = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(outputRoot, { recursive: true });
cpSync(join(entryRoot, 'game'), join(outputRoot, 'game'), { recursive: true });
if (existsSync(join(entryRoot, 'screenshots'))) {
  mkdirSync(join(outputRoot, 'screenshots'), { recursive: true });
  cpSync(join(entryRoot, 'screenshots'), join(outputRoot, 'screenshots'), { recursive: true });
}

// The scorer's caps, passed so this program refuses an entry the scorer would refuse: three or four
// screenshots of at most 256 KiB each, at most 993 entries and 48 MiB under game/, and paths of at
// most 1,000 bytes. Only text_max_bytes shapes the dossier's bytes (160 KiB of source text).
writeFileSync(
  join(outputRoot, 'dossier.json'),
  buildDossier(outputRoot, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);

console.log(`upside isles: handed in ${outputRoot} (game/ + screenshots/ + dossier.json)`);
