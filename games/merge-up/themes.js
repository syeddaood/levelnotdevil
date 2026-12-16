// Tile colour themes. Each one is earned by making a tile of `req` (any board, any mode).
// ramp[i] is the face colour of the tile 2^(i+1); `deco` is a small pattern drawn on the face.

export const THEMES = [
  { id: 'sunrise', name: 'Sunrise', req: 0, deco: 'shine',
    ramp: ['#F3E9D2', '#F6DFA4', '#FFD84D', '#FFB347', '#FF8C42', '#FF5E5B', '#FF4A86', '#D94BC4', '#9B5DE5', '#6C63FF', '#3EF0C0', '#63DEF7'] },
  { id: 'mint', name: 'Mint', req: 128, deco: 'dots',
    ramp: ['#E0FBF1', '#B8F5DE', '#8CEBC9', '#5FDDB3', '#3EF0C0', '#2BC79B', '#1FA884', '#17806A', '#7BD389', '#B4E33D', '#E8F86A', '#FFFFFF'] },
  { id: 'ember', name: 'Ember', req: 256, deco: 'flame',
    ramp: ['#FFE8D6', '#FFC9A3', '#FFA36C', '#FF7B3D', '#F25C27', '#D9381E', '#B3201B', '#8C1C2B', '#FFD84D', '#FFB000', '#FF6F00', '#FFF1B8'] },
  { id: 'lagoon', name: 'Lagoon', req: 512, deco: 'waves',
    ramp: ['#DDF6FB', '#B3ECF6', '#86DFF0', '#63DEF7', '#3BC3E6', '#2A9FD0', '#2C7BB6', '#3358A8', '#4B3F9E', '#7A3FAE', '#3EF0C0', '#E3F0F2'] },
  { id: 'candy', name: 'Candy', req: 1024, deco: 'stripes',
    ramp: ['#FFE3F1', '#FFC4E1', '#FF9FCB', '#FF7AB5', '#FF4A86', '#E040FB', '#B388FF', '#8C9EFF', '#80D8FF', '#A7FFEB', '#FFFF8D', '#FFD180'] },
  { id: 'starlight', name: 'Starlight', req: 2048, deco: 'stars',
    ramp: ['#2B2F5A', '#33386E', '#3D4385', '#48509C', '#5560B5', '#6370CC', '#7A86E0', '#97A3F0', '#B8C2FA', '#FFD84D', '#FFE88A', '#FFFFFF'] }
];

export const themeById = id => THEMES.find(t => t.id === id) || THEMES[0];

const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const toHex = rgb => '#' + rgb.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
export const mix = (a, b, k) => { const A = hex(a), B = hex(b); return toHex(A.map((v, i) => v + (B[i] - v) * k)); };

function lum(h) {
  const [r, g, b] = hex(h).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

const DARK = '#0D061D', LIGHT = '#FFFFFF';
const cache = new Map();

/** Face, shade (the lip under the tile) and text colours for a number tile. */
export function tileColors(theme, v) {
  const key = theme.id + v;
  if (cache.has(key)) return cache.get(key);
  const i = Math.max(0, Math.round(Math.log2(v)) - 1);
  const n = theme.ramp.length;
  // past the end of the ramp, deepen the last colours so huge tiles still differ
  let face = i < n ? theme.ramp[i] : mix(theme.ramp[n - 1 - ((i - n) % 2)], DARK, Math.min(0.5, 0.15 * (i - n + 1)));
  const text = contrast(face, DARK) >= contrast(face, LIGHT) ? DARK : LIGHT;
  const out = { face, shade: mix(face, DARK, 0.38), text };
  cache.set(key, out);
  return out;
}
