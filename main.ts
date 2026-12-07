// Harbor Cup — hand-in program (Node 22, standard library only).
// Copies game/ and screenshots/ from beside this file into the output dir
// (MAKEFUN_OUTPUT_DIR outside the grader, /output inside it) and writes
// /output/dossier.json with the vendored make.fun library.
//
// The grader runs as uid 65534 with /output a root-owned mount, so this
// program NEVER removes the output dir itself: it clears only the entries
// inside it, chmod-ing read-only copies writable first, and it never chmods
// or removes /output. After writing, every file is 0644 and every directory
// is 0755 so a different user can read the output.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { chmodSync, lstatSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Make a copied tree writable (copies from the read-only repo keep 0444/0555).
function makeWritable(path: string): void {
  const st = lstatSync(path);
  if (st.isDirectory()) {
    chmodSync(path, 0o755);
    for (const entry of readdirSync(path)) makeWritable(join(path, entry));
  } else {
    chmodSync(path, 0o644);
  }
}

// Clear only the entries INSIDE dir — never dir itself.
function clearInside(dir: string): void {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    makeWritable(path);
    rmSync(path, { recursive: true, force: true });
  }
}

// Normalize the finished tree so any user can read it.
function normalizeModes(path: string): void {
  const st = lstatSync(path);
  if (st.isDirectory()) {
    chmodSync(path, 0o755);
    for (const entry of readdirSync(path)) normalizeModes(join(path, entry));
  } else {
    chmodSync(path, 0o644);
  }
}

mkdirSync(out, { recursive: true });
clearInside(out);
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: only text_max_bytes shapes the bytes; the others
// refuse an entry the scorer would refuse (more than 4 screenshots or one
// over 256 KiB; more than 993 files in game/ or 48 MiB of game files, or a
// path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}

// Modes last, so the dossier and every copied file read as 0644 / 0755.
for (const entry of readdirSync(out)) normalizeModes(join(out, entry));
