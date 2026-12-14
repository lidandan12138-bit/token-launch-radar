// Token launch radar entrypoint: snapshot in, board + dashboard out.
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildBoard, tradedReference, type Snapshot } from './lib/model.ts';
import { buildDossier } from './vendor/makefun-board.ts';

const here = dirname(fileURLToPath(import.meta.url));
const argInput = process.argv.indexOf('--input');
const inputPath = argInput >= 0
  ? process.argv[argInput + 1]
  : join(process.env.MAKEFUN_INPUT_DIR ?? '/input', 'snapshot.json');
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const snap = JSON.parse(readFileSync(inputPath, 'utf8')) as Snapshot;
const rows = buildBoard(snap, 220);

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'board.json'), JSON.stringify({ rows }, null, 1));

const dashOut = join(outDir, 'dashboard');
cpSync(join(here, 'dashboard'), dashOut, { recursive: true });
cpSync(join(here, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });

const payload = {
  as_of: snap.as_of,
  floor_usd: snap.floor_usd,
  watchlist_count: snap.watchlist.length,
  protocol_count: snap.protocols.length,
  rows,
  traded: tradedReference(snap),
};
writeFileSync(join(dashOut, 'data.js'), `window.RADAR = ${JSON.stringify(payload)};\n`);

const dossier = buildDossier(outDir, { text_max_bytes: 65536 });
writeFileSync(join(outDir, 'dossier.json'), dossier);

const covered = rows.filter((r) => r.watchlist).length;
console.log(`board rows ${rows.length}, watchlist covered ${covered}/${snap.watchlist.length}`);
console.log(`top: ${rows[0].name} $${rows[0].implied_value_usd.toLocaleString('en-US')}`);
if (!existsSync(join(dashOut, 'index.html'))) throw new Error('dashboard missing');
