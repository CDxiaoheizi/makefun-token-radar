// Token launch radar: the entrypoint the graders run.
//
// What it does, end to end:
//   1. reads the sealed snapshot (DefiLlama protocols, one JSON file),
//   2. scores every protocol that has no token yet with the radar-2 model
//      (lib/model.ts) and sanity-checks the finished board,
//   3. writes board.json (the ranked rows) and data.js (the same data as a
//      script the dashboard loads) into the output directory,
//   4. copies the static dashboard/ and the screenshots/ folder next to them,
//   5. packs a dossier for the judges with the board module in vendor/.
//
// Run it with:  node main.ts --input <snapshot.json>   (a directory holding
// snapshot.json works too). The output directory is $MAKEFUN_OUTPUT_DIR, or
// /output when unset: the competition mounts the snapshot under /input and
// collects the results in /output.

import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { boardIssue, buildRadar, dataScript, parseSnapshot } from './lib/model.ts';
import { buildDossier } from './vendor/makefun-board.ts';

const IMAGE_FILE = /\.(png|jpe?g|webp)$/i;

// The dossier caps are the competition's own limits: at most 64 KiB of text
// and at most 4 screenshots of at most 512 KiB each.
const DOSSIER_CAPS = {
  text_max_bytes: 65536,
  screenshots: { max: 4, max_bytes: 512 * 1024 },
};

function fail(message: string): never {
  console.error(`token radar: ${message}`);
  process.exit(1);
}

function snapshotPath(argv: string[]): string {
  const at = argv.indexOf('--input');
  const given = at >= 0 && argv[at + 1] ? argv[at + 1] : '/input/snapshot.json';
  return statSync(given, { throwIfNoEntry: false })?.isDirectory() ? join(given, 'snapshot.json') : given;
}

function copyFolder(from: string, to: string): string[] {
  mkdirSync(to, { recursive: true });
  const names = readdirSync(from).sort();
  for (const name of names) copyFileSync(join(from, name), join(to, name));
  return names;
}

function main(): void {
  const here = dirname(fileURLToPath(import.meta.url));
  const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
  const snapshotFile = snapshotPath(process.argv.slice(2));

  if (!existsSync(snapshotFile)) fail(`no snapshot at ${snapshotFile}`);
  const snapshot = parseSnapshot(readFileSync(snapshotFile, 'utf8'));
  const { board, radar } = buildRadar(snapshot);

  const issue = boardIssue(board, snapshot);
  if (issue !== null) fail(issue);

  const earlyCount = radar.rows.filter((row) => !row.watchlist).length;
  console.log(
    `token radar: ${snapshot.protocols.length} protocols, ${snapshot.watchlist.length} on the watchlist, ` +
      `${board.length} rows scored (${earlyCount} early, ${radar.live.length} live set aside)`,
  );

  // The board and its script form come first; if anything later fails, the
  // graders still have the ranking itself.
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'board.json'), `${JSON.stringify({ rows: board })}\n`);
  writeFileSync(join(outDir, 'data.js'), dataScript(radar));

  const dashboardFiles = copyFolder(join(here, 'dashboard'), join(outDir, 'dashboard'));
  const shotFiles = copyFolder(join(here, 'screenshots'), join(outDir, 'screenshots')).filter((name) =>
    IMAGE_FILE.test(name),
  );
  if (shotFiles.length < 3) {
    fail(`screenshots/ holds ${shotFiles.length} images: hand in 3, the board, a detail view and a filtered view`);
  }

  const dossier = buildDossier(outDir, DOSSIER_CAPS);
  writeFileSync(join(outDir, 'dossier.json'), dossier);

  console.log(
    `token radar: wrote ${join(outDir, 'board.json')}, ${join(outDir, 'data.js')}, ` +
      `${join(outDir, 'dashboard')} (${dashboardFiles.length} files), ` +
      `${join(outDir, 'screenshots')} (${shotFiles.length} images) and ${join(outDir, 'dossier.json')}`,
  );
}

main();
