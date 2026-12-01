// Automatic clean-up of what the app saves in the browser (saved groups, "already went" history).
// Works on any localStorage-like store (length, key, getItem, setItem, removeItem) so it is testable.
//   - A saved group made while an event date was set is deleted the day after that date.
//   - "Already went" history is forgotten 90 days after it was last updated.
export const HISTORY_DAYS = 90;
const GROUPS_KEY = 'ssf-groups';
export const HISTORY_PREFIX = 'ssf-history:';
const DAY = 86400000;

const localDate = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const keysOf = (store) => Array.from({ length: store.length }, (_, i) => store.key(i)).filter((k) => typeof k === 'string');

export function readHistory(store, key) {
  try {
    const v = JSON.parse(store.getItem(key) || 'null');
    if (Array.isArray(v)) return v.map(String);
    return Array.isArray(v?.names) ? v.names.map(String) : [];
  } catch {
    return [];
  }
}

export function writeHistory(store, key, names, now = new Date()) {
  store.setItem(key, JSON.stringify({ names: [...new Set(names.map(String))], updated: now.toISOString() }));
}

/** Delete expired saved data. Returns how many saved groups and history lists were removed. */
export function purgeExpired(store, now = new Date()) {
  const out = { groups: 0, history: 0 };
  const today = localDate(now);

  try {
    const groups = JSON.parse(store.getItem(GROUPS_KEY) || '{}');
    if (groups && typeof groups === 'object' && !Array.isArray(groups)) {
      let changed = false;
      for (const [name, g] of Object.entries(groups)) {
        if (typeof g?.clearAfter === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(g.clearAfter) && today > g.clearAfter) {
          delete groups[name];
          out.groups++;
          changed = true;
        }
      }
      if (changed) store.setItem(GROUPS_KEY, JSON.stringify(groups));
    }
  } catch {
    store.removeItem(GROUPS_KEY); // unreadable data is dropped rather than kept forever
  }

  for (const key of keysOf(store).filter((k) => k.startsWith(HISTORY_PREFIX))) {
    let v = null;
    try { v = JSON.parse(store.getItem(key)); } catch { /* handled below */ }
    if (v === null) { store.removeItem(key); out.history++; continue; }
    if (Array.isArray(v)) { // older format: start the 90-day clock now
      store.setItem(key, JSON.stringify({ names: v.map(String), updated: now.toISOString() }));
      continue;
    }
    const t = Date.parse(v?.updated);
    if (!Number.isFinite(t) || now.getTime() - t > HISTORY_DAYS * DAY) { store.removeItem(key); out.history++; }
  }
  return out;
}

/** "Clear saved data": removes everything this app stored (every key starting with ssf-). */
export function clearAll(store) {
  const keys = keysOf(store).filter((k) => k.startsWith('ssf-'));
  keys.forEach((k) => store.removeItem(k));
  return keys.length;
}
