import { shuffle } from './rng.js';

const norm = (s) => String(s ?? '').trim().toLowerCase();

/**
 * people: [{ id, name, team?, location?, manager? }]
 * opts:
 *   sameTeam     forbid giver/giftee in the same team
 *   sameLocation forbid same location
 *   managerRule  forbid manager <-> direct report (manager column matches a name or id)
 *   pairs        [[idA, idB], ...] forbid both directions (couples)
 */
export function buildForbidden(people, opts = {}) {
  const n = people.length;
  const forbid = Array.from({ length: n }, () => new Array(n).fill(null));
  const idx = new Map(people.map((p, i) => [String(p.id), i]));
  const byName = new Map(people.map((p, i) => [norm(p.name), i]));
  const block = (a, b, reason) => {
    if (!forbid[a][b]) forbid[a][b] = reason;
    if (!forbid[b][a]) forbid[b][a] = reason;
  };
  for (let i = 0; i < n; i++) {
    forbid[i][i] = 'self';
    for (let j = i + 1; j < n; j++) {
      const a = people[i];
      const b = people[j];
      if (opts.sameTeam && norm(a.team) && norm(a.team) === norm(b.team)) block(i, j, 'same team');
      if (opts.sameLocation && norm(a.location) && norm(a.location) === norm(b.location)) {
        block(i, j, 'same location');
      }
    }
    if (opts.managerRule && norm(people[i].manager)) {
      const m = byName.get(norm(people[i].manager)) ?? idx.get(String(people[i].manager));
      if (m !== undefined && m !== i) block(i, m, 'manager and direct report');
    }
  }
  for (const [x, y] of opts.pairs || []) {
    const a = idx.get(String(x));
    const b = idx.get(String(y));
    if (a !== undefined && b !== undefined && a !== b) block(a, b, 'manual pair');
  }
  return forbid;
}

// Randomised bipartite perfect matching (giver -> giftee) using augmenting paths
// over shuffled adjacency lists. Any valid assignment is reachable, and impossible
// rule sets are detected exactly (no blind retry loop).
function match(n, allowed) {
  const matchTo = new Array(n).fill(-1); // giftee -> giver
  const order = shuffle([...Array(n).keys()]);
  const adj = allowed.map((row) => shuffle(row));
  const tryAssign = (u, seen) => {
    for (const v of adj[u]) {
      if (seen[v]) continue;
      seen[v] = true;
      if (matchTo[v] === -1 || tryAssign(matchTo[v], seen)) {
        matchTo[v] = u;
        return true;
      }
    }
    return false;
  };
  for (const u of order) {
    if (!tryAssign(u, new Array(n).fill(false))) return { ok: false, failedGiver: u };
  }
  const giftee = new Array(n);
  matchTo.forEach((u, v) => {
    giftee[u] = v;
  });
  return { ok: true, giftee };
}

function diagnose(people, forbid, failedGiver) {
  const n = people.length;
  const reasons = {};
  for (let j = 0; j < n; j++) {
    const r = forbid[failedGiver][j];
    if (r && r !== 'self') reasons[r] = (reasons[r] || 0) + 1;
  }
  const top = Object.entries(reasons).sort((a, b) => b[1] - a[1])[0];
  const who = people[failedGiver].name;
  return top
    ? `No valid draw: the rules leave too few options for ${who}. Biggest blocker: "${top[0]}". Relax that rule or add more people.`
    : `No valid draw: the combined rules cannot all be satisfied (around ${who}).`;
}

export function draw(people, opts = {}) {
  const n = people.length;
  if (n < 3) return { ok: false, error: 'Add at least 3 people for a Secret Santa draw.' };
  const forbid = buildForbidden(people, opts);
  const allowed = people.map((_, i) => [...Array(n).keys()].filter((j) => !forbid[i][j]));
  const r = match(n, allowed);
  if (!r.ok) return { ok: false, error: diagnose(people, forbid, r.failedGiver) };
  const pairs = people.map((p, i) => ({ giver: p, giftee: people[r.giftee[i]] }));
  return { ok: true, pairs };
}

export function validatePairs(people, pairs, opts = {}) {
  const forbid = buildForbidden(people, opts);
  const idx = new Map(people.map((p, i) => [String(p.id), i]));
  const seen = new Set();
  for (const { giver, giftee } of pairs) {
    const a = idx.get(String(giver.id));
    const b = idx.get(String(giftee.id));
    if (a === undefined || b === undefined || forbid[a][b] || seen.has(b)) return false;
    seen.add(b);
  }
  return pairs.length === people.length;
}
