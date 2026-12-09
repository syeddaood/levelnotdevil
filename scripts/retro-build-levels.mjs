// LDtk -> game data. Run after editing design/retro/impossible-levels.ldtk:
//   npm run retro-levels   (then npm run retro-check)
// Levels whose Id starts with "DEV-" are dev-only stages: they go to js/retro/devLevels.js,
// never into RETRO_LEVELS, so the map, the totals, the daily and saves never see them.
// Open one locally with http://localhost:5055/?stage=DEV-1
import fs from 'fs';
import { convert } from './ldtk-to-retro.mjs';

const all = convert('design/retro/impossible-levels.ldtk');
const isDev = s => /^DEV-/.test(s.id);
const levels = all.filter(s => !isDev(s)), dev = all.filter(isDev);
const out = `// Generated from design/retro/impossible-levels.ldtk by scripts/retro-build-levels.mjs.
// Do not hand-edit: change the LDtk project, then run \`npm run retro-levels\`.
export const RETRO_LEVELS = ${JSON.stringify(levels)};
`;
fs.writeFileSync('js/retro/levels.js', out);
fs.writeFileSync('js/retro/devLevels.js', `// Generated from design/retro/impossible-levels.ldtk by scripts/retro-build-levels.mjs.
// Dev-only stages (Id "DEV-..."): not in any world, never on the map. Open with ?stage=<id> on localhost.
export const RETRO_DEV_LEVELS = ${JSON.stringify(dev)};
`);
console.log('wrote js/retro/levels.js:', levels.length, 'stages; js/retro/devLevels.js:', dev.length, 'dev stages');
