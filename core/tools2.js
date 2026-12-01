// Phase 2 tools (section 7d). Pure functions, same secure shuffle, same { ok, canonical } shape.
import { shuffle, randInt } from './rng.js';
import { rotation } from './tools.js';
import { ICEBREAKERS } from './data/icebreakers.js';

const norm = (s) => String(s ?? '').trim().toLowerCase();
const fail = (error) => ({ ok: false, error });

/** Decision wheel: the winner is chosen first with secure randomness; the UI animates to it. */
export function spinWheel(options) {
  const opts = [...new Set(options.map((o) => String(o).trim()).filter(Boolean))];
  if (opts.length < 2) return fail('Add at least 2 different options.');
  const index = randInt(opts.length);
  return { ok: true, options: opts, index, winner: opts[index], canonical: `${opts.join('|')}=>${index}` };
}

/**
 * Seating planner. keepTogether groups are seated at the same table, keepApart pairs never share one.
 * tables: number of tables. seats: optional max people per table (default: balanced).
 * mixBy: 'team' | 'location' tries to spread people with the same value.
 */
export function seatingPlan(people, { tables = 2, seats = 0, keepApart = [], keepTogether = [], mixBy = null } = {}) {
  const n = people.length;
  const g = Math.trunc(+tables);
  if (n < 2) return fail('Add at least 2 people.');
  if (!(g >= 1) || g > n) return fail(`Choose between 1 and ${n} tables.`);
  const cap = Math.trunc(+seats) > 0 ? Math.trunc(+seats) : Math.ceil(n / g);
  if (cap * g < n) return fail(`${g} tables of ${cap} seats hold only ${cap * g} people, but you have ${n}.`);

  const idx = new Map(people.map((p, i) => [String(p.id), i]));
  const parent = people.map((_, i) => i);
  const find = (x) => (parent[x] === x ? x : (parent[x] = find(parent[x])));
  for (const [a, b] of keepTogether) {
    const x = idx.get(String(a));
    const y = idx.get(String(b));
    if (x !== undefined && y !== undefined) parent[find(x)] = find(y);
  }
  const unitsMap = new Map();
  people.forEach((p, i) => {
    const r = find(i);
    if (!unitsMap.has(r)) unitsMap.set(r, []);
    unitsMap.get(r).push(i);
  });
  const units = [...unitsMap.values()];
  if (units.some((u) => u.length > cap)) return fail(`A "keep together" group is larger than one table (${cap} seats).`);

  const apart = people.map(() => new Set());
  for (const [a, b] of keepApart) {
    const x = idx.get(String(a));
    const y = idx.get(String(b));
    if (x === undefined || y === undefined) continue;
    if (find(x) === find(y)) return fail('Two people are set to both "keep together" and "keep apart".');
    apart[x].add(y);
    apart[y].add(x);
  }

  for (let attempt = 0; attempt < 600; attempt++) {
    const order = shuffle(units).sort((a, b) => b.length - a.length);
    const tbl = Array.from({ length: g }, () => []);
    let ok = true;
    for (const u of order) {
      const cands = [];
      for (let t = 0; t < g; t++) {
        if (tbl[t].length + u.length > cap) continue;
        if (u.some((m) => apart[m].size && tbl[t].some((o) => apart[m].has(o)))) continue;
        const same = mixBy ? u.reduce((c, m) => c + tbl[t].filter((o) => norm(people[o][mixBy]) && norm(people[o][mixBy]) === norm(people[m][mixBy])).length, 0) : 0;
        cands.push({ t, same, size: tbl[t].length });
      }
      if (!cands.length) { ok = false; break; }
      cands.sort((a, b) => a.same - b.same || a.size - b.size);
      const best = cands.filter((c) => c.same === cands[0].same && c.size === cands[0].size);
      tbl[best[randInt(best.length)].t].push(...u);
    }
    if (ok) {
      const tables_ = tbl.map((t) => shuffle(t).map((i) => people[i]));
      return { ok: true, tables: tables_, canonical: tables_.map((t) => t.map((p) => p.id).sort().join(',')).join('|') };
    }
  }
  return fail('Could not seat everyone with those rules. Try fewer "keep apart" pairs or more tables.');
}

/** Dates (YYYY-MM-DD) from startDate, only on the given weekdays (0=Sun..6=Sat), UTC math. */
export function datesOnWeekdays(startDate, count, weekdays = [0, 1, 2, 3, 4, 5, 6]) {
  const d = new Date(`${startDate}T00:00:00Z`);
  if (isNaN(d) || !weekdays.length) return [];
  const out = [];
  for (let guard = 0; out.length < count && guard < 4000; guard++) {
    if (weekdays.includes(d.getUTCDay())) out.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}

/** Duty roster: fair rotation on chosen weekdays (e.g. weekends). No repeat until everyone has gone. */
export function dutyRoster(people, { startDate, slots = 8, perSlot = 1, weekdays = [6, 0] } = {}) {
  if (!startDate) return fail('Choose a start date.');
  const dates = datesOnWeekdays(startDate, Math.trunc(+slots), weekdays);
  if (!dates.length) return fail('Choose at least one weekday.');
  const r = rotation(people, { slots: dates.length, perSlot });
  if (!r.ok) return r;
  r.rows.forEach((row, i) => { row.date = dates[i]; });
  return r;
}

/** Captain picker: choose captains and a random pick order; drafting uses snake order. */
export function pickCaptains(people, { captains = 2 } = {}) {
  const c = Math.trunc(+captains);
  if (!(c >= 2)) return fail('Choose at least 2 captains.');
  if (people.length < c * 2) return fail(`Need at least ${c * 2} people for ${c} captains.`);
  const s = shuffle(people);
  const caps = s.slice(0, c);
  return { ok: true, captains: caps, pool: s.slice(c), canonical: caps.map((p) => p.id).join('>') };
}

/** Which captain picks at pick number i (0-based) in a snake draft: 1,2,3,3,2,1,1,2,3... */
export function snakeTurn(captainCount, i) {
  const round = Math.floor(i / captainCount);
  const pos = i % captainCount;
  return round % 2 === 0 ? pos : captainCount - 1 - pos;
}

const hm = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const toMin = (t) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(t));
  return m ? +m[1] * 60 + +m[2] : null;
};

/** Interview / viva / demo slots: random order, fixed length, optional break every N slots. */
export function interviewSlots(people, { date = '', start = '10:00', minutes = 20, breakEvery = 0, breakMinutes = 15 } = {}) {
  const s0 = toMin(start);
  const len = Math.trunc(+minutes);
  if (s0 === null) return fail('Enter a start time like 10:00.');
  if (!(len >= 1)) return fail('Slot length must be at least 1 minute.');
  if (people.length < 1) return fail('Add at least 1 person.');
  const be = Math.trunc(+breakEvery) || 0;
  const bm = Math.trunc(+breakMinutes) || 0;
  let t = s0;
  const rows = [];
  shuffle(people).forEach((p, i) => {
    if (be > 0 && i > 0 && i % be === 0) t += bm;
    rows.push({ order: i + 1, person: p, date, start: hm(t), end: hm(t + len) });
    t += len;
  });
  return { ok: true, rows, canonical: rows.map((r) => `${r.person.id}@${r.start}`).join('|') };
}

/** Multi-round pairing where nobody meets the same partner twice when possible (mock interviews, kudos rounds). */
export function multiRoundPairs(people, { rounds = 2 } = {}) {
  const n = people.length;
  const r = Math.trunc(+rounds);
  if (n < 2) return fail('Add at least 2 people.');
  if (!(r >= 1) || r > 20) return fail('Choose between 1 and 20 rounds.');
  const met = new Set();
  const key = (a, b) => (a.id < b.id ? `${a.id}|${b.id}` : `${b.id}|${a.id}`);
  const out = [];
  let repeats = 0;
  for (let round = 1; round <= r; round++) {
    let best = null;
    for (let attempt = 0; attempt < 300; attempt++) {
      const s = shuffle(people);
      const groups = [];
      for (let i = 0; i + 1 < n; i += 2) groups.push([s[i], s[i + 1]]);
      const bye = n % 2 ? s[n - 1] : null;
      const bad = groups.filter(([a, b]) => met.has(key(a, b))).length;
      if (!best || bad < best.bad) best = { groups, bye, bad };
      if (bad === 0) break;
    }
    best.groups.forEach(([a, b]) => met.add(key(a, b)));
    repeats += best.bad;
    out.push({ round, pairs: best.groups, bye: best.bye });
  }
  const res = { ok: true, rounds: out, canonical: out.map((o) => o.pairs.map(([a, b]) => `${a.id}-${b.id}`).join(',')).join('|') };
  if (repeats) res.warning = `${repeats} repeat pairing${repeats > 1 ? 's' : ''} were unavoidable with this group size.`;
  return res;
}

/** Tasks with headcounts: [{ name: 'Registration', count: 3 }]. Everyone gets at most one task. */
export function assignTasks(people, tasks) {
  const t = tasks.map((x) => ({ name: String(x.name).trim(), count: Math.trunc(+x.count) || 1 })).filter((x) => x.name);
  if (!t.length) return fail('Add at least one task.');
  const need = t.reduce((a, x) => a + x.count, 0);
  const s = shuffle(people);
  let i = 0;
  const rows = t.map((x) => ({ task: x.name, count: x.count, people: s.slice(i, (i += x.count)) }));
  const out = { ok: true, rows, unassigned: s.slice(Math.min(i, s.length)), canonical: rows.map((r) => `${r.task}=${r.people.map((p) => p.id).join(',')}`).join('|') };
  if (need > people.length) out.warning = `Tasks need ${need} people but you have ${people.length}. Some spots are empty.`;
  return out;
}

/** Icebreaker questions, no repeats. category: 'fun' | 'work' | 'twoTruths' | 'all'. */
export function icebreakers({ count = 5, category = 'all', exclude = [] } = {}) {
  const pool = (category === 'all' ? Object.values(ICEBREAKERS).flat() : ICEBREAKERS[category] || []).filter((q) => !exclude.includes(q));
  if (!pool.length) return fail('No more questions in this category. Reset to start again.');
  const picked = shuffle(pool).slice(0, Math.max(1, Math.trunc(+count)));
  return { ok: true, questions: picked, canonical: picked.join('|') };
}

/**
 * White elephant (Yankee swap): random turn order plus the steal rules in plain words.
 * maxSteals: how many times one gift may be stolen before it locks (1-5).
 */
export function whiteElephant(people, { maxSteals = 3, firstSwap = true, noStealBack = true } = {}) {
  if (people.length < 3) return fail('White elephant needs at least 3 people.');
  const steals = Math.trunc(+maxSteals);
  if (!(steals >= 1 && steals <= 5)) return fail('A gift can be stolen between 1 and 5 times.');
  const order = shuffle(people).map((person, i) => ({ turn: i + 1, person }));
  const rules = [
    'Everyone brings one wrapped gift. Play in the turn order shown.',
    'Turn 1 opens a wrapped gift. After that, on your turn you either open a new gift or steal one that is already open.',
    `A gift can be stolen at most ${steals} time${steals > 1 ? 's' : ''}. After that it stays with its owner.`,
    ...(noStealBack ? ['You cannot steal back a gift that was just stolen from you. Wait at least one turn.'] : []),
    ...(firstSwap ? ['After the last turn, Turn 1 may swap their gift with anyone (one final swap).'] : []),
  ];
  return { ok: true, order, rules, canonical: `${order.map((o) => o.person.id).join('>')}|${steals}|${firstSwap}|${noStealBack}` };
}
