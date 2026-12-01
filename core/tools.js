// Event tools: pure functions over a people list, reusing the same secure shuffle and
// draw core. Every tool returns { ..., canonical } so the same fairness hash applies.
import { shuffle } from './rng.js';
import { draw } from './draw.js';

const norm = (s) => String(s ?? '').trim().toLowerCase();
const fail = (error) => ({ ok: false, error });

/** Remove people who already went. doneNames: iterable of names (case-insensitive). */
export function remaining(people, doneNames = []) {
  const done = new Set([...doneNames].map(norm));
  const eligible = people.filter((p) => !done.has(norm(p.name)));
  return { eligible, skipped: people.filter((p) => done.has(norm(p.name))) };
}

export function randomOrder(people) {
  if (people.length < 2) return fail('Add at least 2 people.');
  const order = shuffle(people);
  return { ok: true, order, canonical: order.map((p) => p.id).join('>') };
}

export function randomNumbers(people, { start = 1 } = {}) {
  if (people.length < 1) return fail('Add at least 1 person.');
  const start0 = Number.isFinite(+start) ? Math.trunc(+start) : 1;
  const nums = shuffle(people.map((_, i) => start0 + i));
  const rows = people.map((p, i) => ({ person: p, number: nums[i] })).sort((a, b) => a.number - b.number);
  return { ok: true, rows, canonical: rows.map((r) => `${r.person.id}=${r.number}`).join('|') };
}

/**
 * mode 'size': groups of about N people. mode 'count': exactly N groups.
 * balanceBy: 'team' | 'location' | null -> people sharing a value are spread across groups.
 */
export function splitGroups(people, { mode = 'count', value = 2, balanceBy = null } = {}) {
  const n = people.length;
  const v = Math.trunc(+value);
  if (!(v >= 1)) return fail('Enter a number of 1 or more.');
  const g = mode === 'size' ? Math.ceil(n / v) : v;
  if (n < 2) return fail('Add at least 2 people.');
  if (g > n) return fail(`You asked for ${g} groups but only have ${n} people.`);
  let ordered;
  if (balanceBy) {
    const buckets = new Map();
    for (const p of shuffle(people)) {
      const k = norm(p[balanceBy]) || '(none)';
      if (!buckets.has(k)) buckets.set(k, []);
      buckets.get(k).push(p);
    }
    // Largest buckets first so they are spread most evenly; ties in random order.
    ordered = shuffle([...buckets.values()]).sort((a, b) => b.length - a.length).flat();
  } else {
    ordered = shuffle(people);
  }
  const groups = Array.from({ length: g }, () => []);
  ordered.forEach((p, i) => groups[i % g].push(p));
  return { ok: true, groups, canonical: groups.map((x) => x.map((p) => p.id).join(',')).join('|') };
}

/** kind 'buddy': undirected pairs (odd one out joins a trio). mixBy tries to avoid same team/location. */
export function pairUp(people, { kind = 'buddy', mixBy = null, exclusions = {} } = {}) {
  const n = people.length;
  if (n < 2) return fail('Add at least 2 people.');
  if (kind === 'directed') {
    // reviewer -> author, mentor -> mentee: everyone gives to one and receives from one.
    if (n < 3) return fail('Add at least 3 people for directed pairs.');
    const r = draw(people, { sameTeam: mixBy === 'team', sameLocation: mixBy === 'location', ...exclusions });
    if (!r.ok) return r;
    return { ok: true, kind, pairs: r.pairs.map((p) => [p.giver, p.giftee]), canonical: r.pairs.map((p) => `${p.giver.id}>${p.giftee.id}`).sort().join('|') };
  }
  let best = null;
  for (let attempt = 0; attempt < 300; attempt++) {
    const s = shuffle(people);
    const groups = [];
    for (let i = 0; i + 1 < n; i += 2) groups.push([s[i], s[i + 1]]);
    if (n % 2) groups[groups.length - 1].push(s[n - 1]);
    const bad = mixBy
      ? groups.reduce((c, g) => c + g.filter((a, i) => g.some((b, j) => j !== i && norm(a[mixBy]) && norm(a[mixBy]) === norm(b[mixBy]))).length, 0)
      : 0;
    if (!best || bad < best.bad) best = { groups, bad };
    if (bad === 0) break;
  }
  const out = { ok: true, kind, pairs: best.groups, canonical: best.groups.map((g) => g.map((p) => p.id).sort().join(',')).sort().join('|') };
  if (best.bad > 0) out.warning = `Could not fully avoid matching people with the same ${mixBy}. ${best.bad} people are paired inside their ${mixBy}.`;
  return out;
}

/** Assign each role to a different person. Extra people stay unassigned; extra roles stay vacant. */
export function assignRoles(people, roles) {
  const rs = roles.map((r) => String(r).trim()).filter(Boolean);
  if (!rs.length) return fail('Add at least one role.');
  if (!people.length) return fail('Add at least 1 person.');
  const s = shuffle(people);
  const rows = rs.map((role, i) => ({ role, person: s[i] ?? null }));
  const out = { ok: true, rows, unassigned: s.slice(rs.length), canonical: rows.map((r) => `${r.role}=${r.person ? r.person.id : '-'}`).join('|') };
  if (rs.length > people.length) out.warning = `There are more roles (${rs.length}) than people (${people.length}). Some roles are vacant.`;
  return out;
}

/** Pick winners with no repeats. exclude: names of earlier winners. */
export function raffle(people, { winners = 1, exclude = [] } = {}) {
  const w = Math.trunc(+winners);
  if (!(w >= 1)) return fail('Choose at least 1 winner.');
  const { eligible, skipped } = remaining(people, exclude);
  if (eligible.length < w) return fail(`Only ${eligible.length} people are eligible${skipped.length ? ` (${skipped.length} already won)` : ''}, but you asked for ${w} winners.`);
  const picked = shuffle(eligible).slice(0, w);
  return { ok: true, winners: picked, canonical: picked.map((p) => p.id).join('>') };
}

/**
 * Fair rotation: everyone goes once before anyone repeats. perSlot people per slot.
 * Consecutive cycles are reshuffled so the same person is not picked back to back when possible.
 */
export function rotation(people, { slots = 8, perSlot = 1, startDate = '', stepDays = 7 } = {}) {
  const n = people.length;
  const k = Math.trunc(+perSlot);
  const total = Math.trunc(+slots);
  if (n < 1) return fail('Add at least 1 person.');
  if (!(k >= 1) || k > n) return fail(`People per slot must be between 1 and ${n}.`);
  if (!(total >= 1) || total > 260) return fail('Choose between 1 and 260 slots.');
  const stream = [];
  let prevTail = [];
  while (stream.length < total * k) {
    let cycle = shuffle(people);
    if (prevTail.length && n > k * 2) {
      for (let t = 0; t < 50 && cycle.slice(0, k).some((p) => prevTail.includes(p.id)); t++) cycle = shuffle(people);
    }
    stream.push(...cycle);
    prevTail = cycle.slice(-k).map((p) => p.id);
  }
  const base = startDate ? new Date(`${startDate}T00:00:00Z`) : null;
  const rows = Array.from({ length: total }, (_, i) => {
    const date = base && !isNaN(base) ? new Date(base.getTime() + i * Math.trunc(+stepDays) * 86400000) : null;
    return { slot: i + 1, date: date ? date.toISOString().slice(0, 10) : '', people: stream.slice(i * k, (i + 1) * k) };
  });
  return { ok: true, rows, canonical: rows.map((r) => r.people.map((p) => p.id).join(',')).join('|') };
}

