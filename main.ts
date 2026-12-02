// Lumen Reef — the hand-in program (Node 22, standard library only).
// It copies this repository's game/ and screenshots/ to /output and writes
// /output/dossier.json with the vendored make.fun library, so the sealed
// scorer can read the game and the judge can read its dossier. Run it as:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output.
// The copy is a plain file copy and buildDossier is deterministic, so two
// runs write the same bytes.
import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: only text_max_bytes shapes the dossier's bytes; the
// others refuse an entry the scorer would refuse (more than 4 screenshots or
// one over 256 KiB; more than 993 files in game/ or 48 MiB of game files in
// all, or a path under game/ over 1000 bytes).
const caps: DossierCaps = {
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
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(refusalReport(out));
  console.error(`(buildDossier stopped at the first it met: ${err.message})`);
  process.exitCode = 1;
}

// ---- refusal report: every reason buildDossier would refuse, in our words ----

/** Walk `root` and collect every file (relative path, bytes) and every problem. */
function walkTree(root: string): { files: { path: string; bytes: number }[]; problems: string[] } {
  const files: { path: string; bytes: number }[] = [];
  const problems: string[] = [];
  const stack: string[] = [''];
  let entries = 0;
  while (stack.length > 0) {
    const rel = stack.pop()!;
    let listing;
    try {
      listing = readdirSync(rel === '' ? root : join(root, rel), { withFileTypes: true });
    } catch {
      problems.push(`game/${rel === '' ? '' : `${rel}/`} cannot be read`);
      continue;
    }
    for (const entry of listing) {
      const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
      entries += 1;
      if (Buffer.byteLength(path) > GAME_PATH_MAX_BYTES) {
        problems.push(`game/${path} is a path of ${Buffer.byteLength(path)} bytes (max ${GAME_PATH_MAX_BYTES})`);
      }
      const full = join(root, path);
      const st = lstatSync(full);
      if (st.isDirectory()) stack.push(path);
      else if (st.isFile()) files.push({ path, bytes: st.size });
      else problems.push(`game/${path} is a symbolic link or special file (game/ holds plain files only)`);
    }
  }
  const totalBytes = files.reduce((sum, f) => sum + f.bytes, 0);
  if (entries > caps.game_max_files!) {
    problems.push(`game/ has ${entries} files and directories (max ${caps.game_max_files})`);
  }
  if (totalBytes > caps.game_max_bytes!) {
    problems.push(`game/'s files come to ${totalBytes.toLocaleString('en-US')} bytes (max ${caps.game_max_bytes!.toLocaleString('en-US')})`);
  }
  const index = files.find((f) => f.path === 'index.html');
  if (!index) problems.push('game/index.html is missing (the page a browser opens, at game/\'s root)');
  else if (index.bytes > INDEX_HTML_MAX_BYTES) {
    problems.push(`game/index.html is ${index.bytes.toLocaleString('en-US')} bytes (max ${INDEX_HTML_MAX_BYTES.toLocaleString('en-US')})`);
  }
  return { files, problems };
}

/** Every refusal buildDossier would make of `dir`, one line each. */
function refusalReport(dir: string): string {
  const found: string[] = [];
  const gameDir = join(dir, 'game');
  if (!existsSync(gameDir) || !lstatSync(gameDir).isDirectory()) {
    found.push('game/ is missing or not a directory (it is a directory of static files, its index.html at its root)');
  } else {
    found.push(...walkTree(gameDir).problems);
  }
  const shotsDir = join(dir, 'screenshots');
  const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
  if (!existsSync(shotsDir) || !lstatSync(shotsDir).isDirectory()) {
    found.push('screenshots/ is missing or not a directory (it holds your PNG or JPEG screenshots, the first by name the cover)');
  } else {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    if (shots.length === 0) found.push('screenshots/ holds no image (the first by name is the cover)');
    if (shots.length > maxShots) found.push(`screenshots/ has ${shots.length} files (max ${maxShots}): ${shots.join(', ')}`);
    for (const name of shots) {
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        found.push(`screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      const path = join(shotsDir, name);
      if (lstatSync(path).size > maxShotBytes) {
        found.push(`screenshots/${name} is ${lstatSync(path).size.toLocaleString('en-US')} bytes (max ${maxShotBytes.toLocaleString('en-US')})`);
      }
      const head = readFileSync(path).subarray(0, 8);
      const isPng = head.equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!isPng && !isJpeg) found.push(`screenshots/${name} is neither a PNG nor a JPEG`);
    }
  }
  if (found.length === 0) return 'main.ts: no dossier.json written (buildDossier refused, reason not reproduced here)';
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${found.length} ${found.length === 1 ? 'reason' : 'reasons'}):`,
    ...found.map((line) => `  ${line}`),
  ].join('\n');
}
