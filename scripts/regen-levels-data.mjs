// js/data/levelsData.js says "Do not hand-edit — regenerate from
// js/data/levels.source.json", but no such generator existed in the repo.
// This is that generator — reverse-engineered to byte-for-byte match the
// existing levelsData.js (verified against git history before this script
// was added), so running it after a source.json edit never produces an
// unrelated diff.
//
// Run: npm run regen-levels

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const SRC = join(__dirname, '..', 'js', 'data', 'levels.source.json');
const OUT = join(__dirname, '..', 'js', 'data', 'levelsData.js');

function escapeNonAscii(str) {
  return str.replace(/[\u007f-￿]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));
}

const src = JSON.parse(readFileSync(SRC, 'utf8'));

const header =
  '// Generated from design/levels.json (Door A / Door B / Hell Gate redesign).\n' +
  '// Do not hand-edit — regenerate from js/data/levels.source.json.\n\n';
const worlds = 'export const WORLDS = ' + escapeNonAscii(JSON.stringify(src.structure.worlds, null, 1)) + ';\n\n';
const levels = 'export const LEVELS_DATA = ' + escapeNonAscii(JSON.stringify(src.levels, null, 1)) + ';\n\n';

writeFileSync(OUT, header + worlds + levels);
console.log(`Regenerated ${OUT} from ${SRC} (${src.levels.length} levels).`);
