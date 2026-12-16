// Tiny Space Colony: zones, buildings, upgrades and number formatting.

export const ZONES = [
  { id: 'rock', name: 'Red rock', res: 'ore', unlock: 0, kind: 'rock',
    pal: { light: '#f6a46e', base: '#cf5f36', dark: '#6e2618', glow: '#ff8a3d', crater: '#9c3e22' } },
  { id: 'moon', name: 'Pale moon', res: 'helium', unlock: 3e4, kind: 'moon',
    pal: { light: '#f1f3fa', base: '#b5b9c9', dark: '#4f5368', glow: '#c9d2ff', crater: '#8c90a6' } },
  { id: 'ice', name: 'Ice ring', res: 'ice', unlock: 3e7, kind: 'ice',
    pal: { light: '#ecfdff', base: '#7cd3ef', dark: '#22608c', glow: '#8fe9ff', crater: '#5aaed4' } },
  { id: 'gas', name: 'Gas giant', res: 'gas', unlock: 6e10, kind: 'gas',
    pal: { light: '#f3d2b4', base: '#b986d0', dark: '#4b2a6e', glow: '#d79cff', crater: '#8b5ab3' } },
  { id: 'star', name: 'Ember star', res: 'plasma', unlock: 1.5e14, kind: 'star',
    pal: { light: '#fff6c4', base: '#ffb43d', dark: '#e0452a', glow: '#ff9d3b', crater: '#ff7a2b' } }
];

export const BUILDINGS = [
  { id: 'drill', z: 0, name: 'Drill bot', cost: 15, rate: 0.1, shape: 'drill', desc: 'A small robot that digs.' },
  { id: 'mine', z: 0, name: 'Mine shaft', cost: 100, rate: 1, shape: 'mine', desc: 'Goes deep for richer rock.' },
  { id: 'dome', z: 0, name: 'Dome', cost: 1100, rate: 8, shape: 'dome', desc: 'Homes for more miners.' },
  { id: 'refinery', z: 0, name: 'Refinery', cost: 12000, rate: 47, shape: 'refinery', desc: 'Turns rock into pure ore.' },
  { id: 'scoop', z: 1, name: 'Dust scoop', cost: 1.3e5, rate: 260, shape: 'rover', desc: 'Scoops helium out of moon dust.' },
  { id: 'plant', z: 1, name: 'Helium plant', cost: 1.4e6, rate: 1400, shape: 'tanks', desc: 'Packs helium into tanks.' },
  { id: 'lab', z: 1, name: 'Moon lab', cost: 2e7, rate: 7800, shape: 'lab', desc: 'Finds better ways to mine.' },
  { id: 'cutter', z: 2, name: 'Ice cutter', cost: 3.3e8, rate: 44000, shape: 'crane', desc: 'Slices blocks off the ring.' },
  { id: 'melt', z: 2, name: 'Melt works', cost: 5.1e9, rate: 2.6e5, shape: 'tanks', desc: 'Melts ice into water and fuel.' },
  { id: 'cryo', z: 2, name: 'Cryo lab', cost: 7.5e10, rate: 1.6e6, shape: 'capsule', desc: 'Keeps the cold stuff cold.' },
  { id: 'skimmer', z: 3, name: 'Gas skimmer', cost: 1e12, rate: 1e7, shape: 'balloon', desc: 'Dips into the clouds for gas.' },
  { id: 'cloud', z: 3, name: 'Cloud city', cost: 1.4e13, rate: 6.5e7, shape: 'city', desc: 'A whole town that floats.' },
  { id: 'fusion', z: 3, name: 'Fusion works', cost: 1.7e14, rate: 4.3e8, shape: 'ring', desc: 'Burns gas for huge power.' },
  { id: 'sail', z: 4, name: 'Sun sail', cost: 2.1e15, rate: 2.9e9, shape: 'sail', desc: 'Catches plasma from the star.' },
  { id: 'forge', z: 4, name: 'Star forge', cost: 2.6e16, rate: 2.1e10, shape: 'forge', desc: 'Forges ore in starlight.' },
  { id: 'gate', z: 4, name: 'Warp gate', cost: 3.1e17, rate: 1.5e11, shape: 'gate', desc: 'Ships ore home in a blink.' }
];

// Building upgrades: each tier doubles that building, once you own enough of it.
export const TIERS = [1, 10, 25, 50, 100];
export const TIER_NAMES = ['Mk II', 'Mk III', 'Mk IV', 'Mk V', 'Mk VI'];
export const ORE_MULT = [10, 50, 500, 5e4, 5e6];
export const MAT_MULT = [2, 10, 100, 1e4, 1e6];

// Colony upgrades, bought with ore. `tap` doubles taps, `pct` adds a share of ore/s to each tap,
// `all` raises every building.
export const COLONY_UPS = [
  { id: 'tap1', name: 'Sharp pick', cost: 100, tap: 2, desc: 'Taps mine twice as much.' },
  { id: 'all1', name: 'Solar panels', cost: 2e4, all: 0.1, desc: 'All buildings +10%.' },
  { id: 'tap2', name: 'Power drill', cost: 5000, tap: 2, desc: 'Taps mine twice as much.' },
  { id: 'tap3', name: 'Plasma pick', cost: 5e4, pct: 0.01, desc: 'Each tap also gives 1% of your ore per second.' },
  { id: 'all2', name: 'Robot crew', cost: 2e6, all: 0.2, desc: 'All buildings +20%.' },
  { id: 'tap4', name: 'Gravity hammer', cost: 5e6, pct: 0.02, desc: 'Each tap gives 2% more of your ore per second.' },
  { id: 'tap5', name: 'Core tap', cost: 5e8, pct: 0.03, desc: 'Each tap gives 3% more of your ore per second.' },
  { id: 'all3', name: 'Fusion grid', cost: 2e9, all: 0.3, desc: 'All buildings +30%.' },
  { id: 'all4', name: 'Quantum crew', cost: 2e12, all: 0.5, desc: 'All buildings +50%.' },
  { id: 'tap6', name: 'Star hammer', cost: 5e13, pct: 0.04, desc: 'Each tap gives 4% more of your ore per second.' },
  { id: 'all5', name: 'Star web', cost: 5e15, all: 1, desc: 'All buildings +100%.' },
  { id: 'all6', name: 'Time engine', cost: 5e18, all: 2, desc: 'All buildings +200%.' }
];

export const STAR_BONUS = 0.1; // +10% production per star
export const RATE_BOOST = 3; // every building makes this many times its listed base rate
export const STAR_UNIT = 1e9; // stars = floor(cbrt(all-time ore / STAR_UNIT))
export const OFFLINE_CAP = 8 * 3600; // seconds
export const COST_GROWTH = 1.15;

const SUF = ['', 'K', 'M', 'B', 'T'];
// cut (never round up) to d decimals and drop trailing zeros: 1.10 -> 1.1, 12.0 -> 12
const trunc = (m, d) => { const p = 10 ** d; return String(Math.floor(m * p + 1e-9) / p); };

/** 999, 12.4K, 3.05M, 1.20T, then aa, ab, ... az, ba ... */
export function fmt(n) {
  if (!Number.isFinite(n)) return n > 0 ? 'lots' : '0';
  if (n < 0) return '-' + fmt(-n);
  if (n < 1000) {
    if (n < 100 && n % 1 > 0.05) return trunc(n, 1);
    return String(Math.floor(n + 1e-9));
  }
  let e = Math.floor(Math.log10(n) / 3);
  let m = n / 10 ** (e * 3);
  if (m >= 1000) { m /= 1000; e++; }
  if (m < 1) { m *= 1000; e--; }
  let s;
  if (e < SUF.length) s = SUF[e];
  else { const i = e - SUF.length; s = String.fromCharCode(97 + Math.floor(i / 26) % 26) + String.fromCharCode(97 + i % 26); }
  return (m < 10 ? trunc(m, 2) : m < 100 ? trunc(m, 1) : trunc(m, 0)) + s;
}

/** "2h 13m", "5m 02s", "40s" */
export function fmtTime(sec) {
  sec = Math.max(0, Math.floor(sec));
  const h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60, s = sec % 60;
  if (h) return `${h}h ${m}m`;
  if (m) return `${m}m ${String(s).padStart(2, '0')}s`;
  return `${s}s`;
}
