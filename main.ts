// Mosslight Hollow — the hand-in program (Node 22, standard library only).
// The game is this directory's game/ folder: plain static files a desktop
// browser plays offline (game/index.html and its ES modules, no library, no
// network). This program copies game/ and screenshots/ from beside itself
// into /output and writes /output/dossier.json — the summary the judge
// reads — with the vendored make.fun library, so the dossier is byte for
// byte the one the gate rebuilds.
//
// Play it locally:  node serve.ts        then open http://localhost:8080
// Hand it in locally:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// (MAKEFUN_OUTPUT_DIR stands in for /output outside the grader's container.)

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps, handed to the library so this program refuses
// anything the scorer would: at most 4 screenshots of 256 KiB, at most 993
// files and 48 MiB under game/, no game path over 1000 bytes.
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`dossier.json written (${dossier.length} bytes)`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // The grader keeps a run's output from you, so this local run is where you
  // read why the library refused, fix the entry, and run it again.
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
