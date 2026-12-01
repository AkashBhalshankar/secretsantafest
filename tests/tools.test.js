import test from 'node:test';
import assert from 'node:assert/strict';
import { randomOrder, randomNumbers, splitGroups, pairUp, assignRoles, raffle, rotation, remaining } from '../core/tools.js';
import { commitString, verifyString } from '../core/verify.js';

const mk = (n, f = () => ({})) => Array.from({ length: n }, (_, i) => ({ id: String(i + 1), name: `P${i + 1}`, ...f(i) }));
const ids = (l) => l.map((p) => p.id).sort((a, b) => a - b).join(',');

test('randomOrder is a permutation', () => {
  const p = mk(10);
  for (let i = 0; i < 100; i++) assert.equal(ids(randomOrder(p).order), ids(p));
  assert.equal(randomOrder(mk(1)).ok, false);
});

test('randomNumbers: unique, contiguous from start', () => {
  const r = randomNumbers(mk(6), { start: 101 });
  assert.deepEqual(r.rows.map((x) => x.number), [101, 102, 103, 104, 105, 106]);
  assert.equal(new Set(r.rows.map((x) => x.person.id)).size, 6);
});

test('splitGroups by count: sizes differ by at most 1, nobody lost', () => {
  for (const n of [7, 10, 13]) {
    const r = splitGroups(mk(n), { mode: 'count', value: 3 });
    const sizes = r.groups.map((g) => g.length);
    assert.equal(r.groups.length, 3);
    assert.ok(Math.max(...sizes) - Math.min(...sizes) <= 1);
    assert.equal(ids(r.groups.flat()), ids(mk(n)));
  }
});

test('splitGroups by size: groups of at most N', () => {
  const r = splitGroups(mk(11), { mode: 'size', value: 4 });
  assert.equal(r.groups.length, 3);
  assert.ok(r.groups.every((g) => g.length <= 4));
});

test('splitGroups balances teams across groups', () => {
  const p = mk(12, (i) => ({ team: i < 6 ? 'Eng' : 'HR' }));
  for (let k = 0; k < 100; k++) {
    const r = splitGroups(p, { mode: 'count', value: 3, balanceBy: 'team' });
    for (const g of r.groups) {
      assert.equal(g.filter((x) => x.team === 'Eng').length, 2);
      assert.equal(g.filter((x) => x.team === 'HR').length, 2);
    }
  }
});

test('splitGroups rejects too many groups', () => {
  assert.equal(splitGroups(mk(3), { mode: 'count', value: 5 }).ok, false);
});

test('pairUp buddy: everyone once; odd count makes one trio', () => {
  const even = pairUp(mk(8));
  assert.ok(even.pairs.every((g) => g.length === 2));
  assert.equal(ids(even.pairs.flat()), ids(mk(8)));
  const odd = pairUp(mk(7));
  assert.deepEqual(odd.pairs.map((g) => g.length).sort(), [2, 2, 3]);
});

test('pairUp buddy mixes teams when possible', () => {
  const p = mk(8, (i) => ({ team: i % 2 ? 'A' : 'B' }));
  for (let k = 0; k < 50; k++) {
    const r = pairUp(p, { mixBy: 'team' });
    assert.ok(r.pairs.every(([a, b]) => a.team !== b.team));
    assert.equal(r.warning, undefined);
  }
});

test('pairUp warns when mixing is impossible', () => {
  const r = pairUp(mk(4, () => ({ team: 'x' })), { mixBy: 'team' });
  assert.match(r.warning, /same team/);
});

test('pairUp directed: no self, one in and one out each', () => {
  const r = pairUp(mk(6), { kind: 'directed' });
  assert.ok(r.pairs.every(([a, b]) => a.id !== b.id));
  assert.equal(ids(r.pairs.map((x) => x[1])), ids(mk(6)));
});

test('assignRoles: distinct people; warns when roles exceed people', () => {
  const r = assignRoles(mk(5), ['Host', 'Timekeeper', 'Notes']);
  assert.equal(new Set(r.rows.map((x) => x.person.id)).size, 3);
  assert.equal(r.unassigned.length, 2);
  const w = assignRoles(mk(2), ['A', 'B', 'C']);
  assert.ok(w.warning);
  assert.equal(w.rows[2].person, null);
});

test('raffle: distinct winners, honours exclusions, errors when too few', () => {
  const p = mk(6);
  for (let k = 0; k < 100; k++) {
    const r = raffle(p, { winners: 3, exclude: ['p1', 'P2'] });
    assert.equal(new Set(r.winners.map((x) => x.id)).size, 3);
    assert.ok(r.winners.every((x) => !['1', '2'].includes(x.id)));
  }
  assert.equal(raffle(p, { winners: 5, exclude: ['P1', 'P2'] }).ok, false);
});

test('rotation: nobody repeats until everyone has gone', () => {
  const p = mk(5);
  const r = rotation(p, { slots: 10, perSlot: 1 });
  for (const c of [0, 5]) assert.equal(ids(r.rows.slice(c, c + 5).flatMap((x) => x.people)), ids(p));
});

test('rotation: no back-to-back repeat across cycles when group is big enough', () => {
  const p = mk(6);
  for (let k = 0; k < 100; k++) {
    const r = rotation(p, { slots: 12, perSlot: 1 });
    for (let i = 1; i < 12; i++) assert.notEqual(r.rows[i].people[0].id, r.rows[i - 1].people[0].id);
  }
});

test('rotation: multiple per slot are distinct, dates step weekly', () => {
  const r = rotation(mk(6), { slots: 3, perSlot: 2, startDate: '2026-12-07' });
  assert.ok(r.rows.every((x) => new Set(x.people.map((q) => q.id)).size === 2));
  assert.deepEqual(r.rows.map((x) => x.date), ['2026-12-07', '2026-12-14', '2026-12-21']);
});

test('remaining skips people who already went (case-insensitive)', () => {
  const { eligible, skipped } = remaining(mk(4), ['p2', ' P3 ']);
  assert.deepEqual(eligible.map((p) => p.name), ['P1', 'P4']);
  assert.equal(skipped.length, 2);
});

test('fairness hash works for tool results', async () => {
  const r = randomOrder(mk(5));
  const { salt, hash } = await commitString(r.canonical);
  assert.ok(await verifyString(r.canonical, salt, hash));
  assert.equal(await verifyString(r.canonical + 'x', salt, hash), false);
});
