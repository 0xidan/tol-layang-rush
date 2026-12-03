// TOL LAYANG RUSH — hand-in program for the make.fun racing-game bounty.
//
// Running this file is what hands the entry in. It copies game/ and
// screenshots/ from beside itself into the output directory and writes
// dossier.json there with buildDossier from the vendored kit library
// (vendor/makefun-game.ts, unchanged). Before it writes anything it walks
// the entry itself and reports every problem it can find — an unreadable
// file, a screenshot over the size cap, too many files under game/ — so a
// broken entry fails here, in the open, instead of inside the grader.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Outside the grader's container MAKEFUN_OUTPUT_DIR stands in for /output.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps, mirrored so this program refuses what the scorer
// would refuse: at most 4 screenshots of at most 256 KiB each, at most
// 993 files and 48 MiB under game/, no path under game/ over 1000 bytes,
// and the dossier's source text capped at 160 KiB.
const ENTRY_CAPS: DossierCaps = {
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 262_144 },
  game_max_files: 993,
  game_max_bytes: 50_331_648,
  game_path_max_bytes: 1_000,
};

interface EntryProblem {
  where: string;
  what: string;
}

// Walk one directory tree and collect its files with their byte sizes.
function listFiles(root: string): { path: string; bytes: number }[] {
  const found: { path: string; bytes: number }[] = [];
  const walk = (dir: string): void => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      const info = statSync(full);
      if (info.isDirectory()) walk(full);
      else found.push({ path: relative(root, full), bytes: info.size });
    }
  };
  walk(root);
  return found;
}

// Every problem with the entry that this program can see on its own,
// before buildDossier is asked to judge the same ground.
function inspectEntry(): EntryProblem[] {
  const problems: EntryProblem[] = [];
  const gameDir = join(repoDir, 'game');
  const shotsDir = join(repoDir, 'screenshots');

  if (!existsSync(join(gameDir, 'index.html'))) {
    problems.push({ where: 'game/', what: 'index.html is missing — the game cannot be handed in without it' });
    return problems;
  }

  const gameFiles = listFiles(gameDir);
  if (gameFiles.length > ENTRY_CAPS.game_max_files) {
    problems.push({ where: 'game/', what: `${gameFiles.length} files is over the ${ENTRY_CAPS.game_max_files} file cap` });
  }
  const gameBytes = gameFiles.reduce((sum, f) => sum + f.bytes, 0);
  if (gameBytes > ENTRY_CAPS.game_max_bytes) {
    problems.push({ where: 'game/', what: `${gameBytes} bytes is over the ${ENTRY_CAPS.game_max_bytes} byte cap` });
  }
  for (const file of gameFiles) {
    if (Buffer.byteLength(file.path) > ENTRY_CAPS.game_path_max_bytes) {
      problems.push({ where: `game/${file.path}`, what: 'path is over the 1000-byte path cap' });
    }
  }

  if (!existsSync(shotsDir)) {
    problems.push({ where: 'screenshots/', what: 'directory is missing — an entry needs 3 or 4 screenshots' });
    return problems;
  }
  const shots = listFiles(shotsDir).filter((f) => /\.(png|jpe?g)$/i.test(f.path));
  if (shots.length < 3 || shots.length > ENTRY_CAPS.screenshots.max) {
    problems.push({ where: 'screenshots/', what: `${shots.length} screenshots — the bounty wants 3 or 4` });
  }
  for (const shot of shots) {
    if (shot.bytes > ENTRY_CAPS.screenshots.max_bytes) {
      problems.push({ where: `screenshots/${shot.path}`, what: `${shot.bytes} bytes is over the 256 KiB screenshot cap` });
    }
  }
  return problems;
}

function main(): void {
  const problems = inspectEntry();
  if (problems.length > 0) {
    for (const problem of problems) console.error(`entry problem: ${problem.where}: ${problem.what}`);
    process.exitCode = 1;
    return;
  }

  mkdirSync(outputDir, { recursive: true });
  cpSync(join(repoDir, 'game'), join(outputDir, 'game'), { recursive: true });
  cpSync(join(repoDir, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });

  try {
    const dossier = buildDossier(outputDir, ENTRY_CAPS);
    writeFileSync(join(outputDir, 'dossier.json'), dossier);
    const gameFiles = listFiles(join(repoDir, 'game'));
    const shotNames = listFiles(join(repoDir, 'screenshots'))
      .filter((f) => /\.(png|jpe?g)$/i.test(f.path))
      .map((f) => f.path)
      .sort();
    console.log(`handed in: ${gameFiles.length} game files, screenshots: ${shotNames.join(', ')}`);
    console.log(`dossier.json written to ${outputDir} (${dossier.byteLength} bytes)`);
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(`dossier refused: ${err.message}`);
    process.exitCode = 1;
  }
}

main();
