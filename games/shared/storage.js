// Namespaced, versioned localStorage for the games. Every key starts with "gm_".
// Nothing here ever throws: if storage is blocked or full, data lives in memory
// for the rest of the visit and the game carries on.

const PREFIX = 'gm_';
const VERSION = 1;
const mem = new Map();

let ls = null;
try {
  ls = window.localStorage;
  const probe = PREFIX + '__probe';
  ls.setItem(probe, '1');
  ls.removeItem(probe);
} catch {
  ls = null;
}

const fullKey = ns => PREFIX + ns;
const clone = v => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));

function rawGet(k) {
  try { return ls ? ls.getItem(k) : (mem.has(k) ? mem.get(k) : null); } catch { return mem.has(k) ? mem.get(k) : null; }
}

function rawSet(k, v) {
  try {
    if (ls) { ls.setItem(k, v); return true; }
  } catch { /* quota or blocked: fall back to memory */ }
  mem.set(k, v);
  return false;
}

/**
 * Read a record. `fallback` is returned (as a copy) when nothing is stored, the data
 * is unreadable, or it was written by a newer version. `migrate(oldData, oldVersion)`
 * can upgrade older records.
 */
export function read(ns, fallback, { migrate } = {}) {
  const raw = rawGet(fullKey(ns));
  if (raw == null) return clone(fallback);
  try {
    const rec = JSON.parse(raw);
    if (!rec || typeof rec !== 'object' || !('d' in rec)) return clone(fallback);
    if (rec.v === VERSION) return rec.d;
    if (rec.v < VERSION && migrate) return migrate(rec.d, rec.v);
    return clone(fallback);
  } catch {
    return clone(fallback);
  }
}

export function write(ns, data) {
  let raw;
  try { raw = JSON.stringify({ v: VERSION, d: data }); } catch { return false; }
  const ok = rawSet(fullKey(ns), raw);
  emit(ns);
  return ok;
}

/** Read, change with `fn` (return the new value or mutate in place), write back. */
export function update(ns, fallback, fn) {
  const cur = read(ns, fallback);
  let next;
  try { next = fn(cur); } catch { return cur; }
  const value = next === undefined ? cur : next;
  write(ns, value);
  return value;
}

export function remove(ns) {
  try { if (ls) ls.removeItem(fullKey(ns)); } catch { /* ignore */ }
  mem.delete(fullKey(ns));
  emit(ns);
}

// Same-page listeners (the "storage" event only fires in other documents)
const local = new Map();
function emit(ns) {
  const set = local.get(ns);
  if (set) for (const cb of [...set]) { try { cb(); } catch { /* a listener must not break a write */ } }
}

/** Call `cb` when `ns` changes, here or in another tab or frame. Returns an unsubscribe function. */
export function onChange(ns, cb) {
  if (!local.has(ns)) local.set(ns, new Set());
  local.get(ns).add(cb);
  const h = e => { if (e.key === fullKey(ns)) { try { cb(); } catch { /* ignore */ } } };
  addEventListener('storage', h);
  return () => { local.get(ns)?.delete(cb); removeEventListener('storage', h); };
}

/** Storage scoped to one game: keys become "gm_g.<slug>.<name>". */
export function forGame(slug) {
  const k = name => `g.${slug}.${name}`;
  return {
    read: (name, fallback, opts) => read(k(name), fallback, opts),
    write: (name, data) => write(k(name), data),
    update: (name, fallback, fn) => update(k(name), fallback, fn),
    remove: name => remove(k(name)),
    onChange: (name, cb) => onChange(k(name), cb)
  };
}

export const persistent = () => ls !== null;
