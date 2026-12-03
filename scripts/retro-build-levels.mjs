// LDtk -> game data. Run after editing design/retro/impossible-levels.ldtk:
//   npm run retro-levels   (then npm run retro-check)
import fs from 'fs';
import { convert } from './ldtk-to-retro.mjs';

const levels = convert('design/retro/impossible-levels.ldtk');
const out = `// Generated from design/retro/impossible-levels.ldtk by scripts/retro-build-levels.mjs.
// Do not hand-edit: change the LDtk project, then run \`npm run retro-levels\`.
export const RETRO_LEVELS = ${JSON.stringify(levels)};
`;
fs.writeFileSync('js/retro/levels.js', out);
console.log('wrote js/retro/levels.js:', levels.length, 'stages');
