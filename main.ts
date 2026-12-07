// VEILWARDEN v6 hand-in: copy game/ and screenshots/ from this
// repository into the output directory and write dossier.json with
// buildDossier from the vendored kit library.
//
// The repository root is the directory holding this file, resolved from
// import.meta.url — never from process.cwd(), because the grader runs
// `node main.ts` from a different working directory. The output directory
// comes from MAKEFUN_OUTPUT_DIR, defaulting to /output. Nothing here
// deletes the output directory itself: the grader's /output is a mount
// point and removing it fails the run.
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

mkdirSync(outDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
  });
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(`VEILWARDEN v6 hand-in complete: dossier.json (${dossier.length} bytes) in ${outDir}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
