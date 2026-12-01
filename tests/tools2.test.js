import test from 'node:test';
import assert from 'node:assert/strict';
import { spinWheel, seatingPlan, datesOnWeekdays, dutyRoster, pickCaptains, snakeTurn, interviewSlots, multiRoundPairs, assignTasks, icebreakers } from '../core/tools2.js';

const mk = (n, f = () => ({})) => Array.from({ length: n }, (_, i) => ({ id: String(i + 1), name: `P${i + 1}`, ...f(i) }));
const ids = (l) => l.map((p) => p.id).sort((a, b) => a - b).join(',');

test('wheel: winner is one of the options, needs 2+', () => {
  for (let i = 0; i < 100; i++) {
    const r = spinWheel(['Pizza', 'Biryani', ' Dosa ', 'Pizza']);
    assert.deepEqual(r.options, ['Pizza', 'Biryani', 'Dosa']);
    assert.equal(r.options[r.index], r.winner);
  }
  assert.equal(spinWheel(['only']).ok, false);
});

test('wheel: roughly uniform', () => {
  const c = { a: 0, b: 0, c: 0 };
  for (let i = 0; i < 3000; i++) c[spinWheel(['a', 'b', 'c']).winner]++;
  for (const k of Object.keys(c)) assert.ok(c[k] > 800 && c[k] < 1200, `${k}=${c[k]}`);
});

test('seating: everyone seated once, capacity respected', () => {
  const p = mk(14);
  const r = seatingPlan(p, { tables: 3 });
  assert.equal(ids(r.tables.flat()), ids(p));
  assert.ok(r.tables.every((t) => t.length <= 5));
});

test('seating: keep apart and keep together honoured', () => {
  const p = mk(12);
  for (let k = 0; k < 100; k++) {
    const r = seatingPlan(p, { tables: 3, keepApart: [['1', '2'], ['3', '4']], keepTogether: [['5', '6'], ['6', '7']] });
    assert.ok(r.ok);
    const where = (id) => r.tables.findIndex((t) => t.some((x) => x.id === id));
    assert.notEqual(where('1'), where('2'));
    assert.notEqual(where('3'), where('4'));
    assert.equal(where('5'), where('6'));
    assert.equal(where('6'), where('7'));
  }
});

test('seating: mixes teams when asked', () => {
  const p = mk(12, (i) => ({ team: i < 6 ? 'A' : 'B' }));
  for (let k = 0; k < 50; k++) {
    const r = seatingPlan(p, { tables: 2, mixBy: 'team' });
    for (const t of r.tables) assert.equal(t.filter((x) => x.team === 'A').length, 3);
  }
});

test('seating: contradictory or impossible inputs give clear errors', () => {
  assert.match(seatingPlan(mk(6), { tables: 2, keepTogether: [['1', '2']], keepApart: [['1', '2']] }).error, /both/);
  assert.match(seatingPlan(mk(6), { tables: 3, seats: 2, keepTogether: [['1', '2'], ['2', '3']] }).error, /larger than one table/);
  assert.match(seatingPlan(mk(10), { tables: 2, seats: 4 }).error, /hold only/);
});

test('datesOnWeekdays picks weekends only (UTC safe)', () => {
  // 2026-12-05 is a Saturday
  assert.deepEqual(datesOnWeekdays('2026-12-05', 4, [6, 0]), ['2026-12-05', '2026-12-06', '2026-12-12', '2026-12-13']);
});

test('dutyRoster: fair rotation on weekend dates', () => {
  const p = mk(4);
  const r = dutyRoster(p, { startDate: '2026-12-05', slots: 8, perSlot: 1, weekdays: [6, 0] });
  assert.equal(r.rows.length, 8);
  assert.ok(r.rows.every((x) => [6, 0].includes(new Date(`${x.date}T00:00:00Z`).getUTCDay())));
  for (const c of [0, 4]) assert.equal(ids(r.rows.slice(c, c + 4).flatMap((x) => x.people)), ids(p));
  assert.equal(dutyRoster(p, { slots: 3 }).ok, false);
});

test('captains: distinct captains, pool excludes them, snake order', () => {
  const r = pickCaptains(mk(10), { captains: 3 });
  assert.equal(new Set(r.captains.map((c) => c.id)).size, 3);
  assert.equal(r.pool.length, 7);
  assert.ok(r.pool.every((p) => !r.captains.some((c) => c.id === p.id)));
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7].map((i) => snakeTurn(3, i)), [0, 1, 2, 2, 1, 0, 0, 1]);
  assert.equal(pickCaptains(mk(3), { captains: 2 }).ok, false);
});

test('interview slots: order, times, breaks', () => {
  const r = interviewSlots(mk(5), { start: '09:30', minutes: 30, breakEvery: 2, breakMinutes: 15 });
  assert.deepEqual(r.rows.map((x) => x.start), ['09:30', '10:00', '10:45', '11:15', '12:00']);
  assert.equal(r.rows[0].end, '10:00');
  assert.equal(ids(r.rows.map((x) => x.person)), ids(mk(5)));
  assert.equal(interviewSlots(mk(3), { start: 'abc' }).ok, false);
});

test('multi-round pairs avoid repeats when possible', () => {
  for (let k = 0; k < 50; k++) {
    const r = multiRoundPairs(mk(8), { rounds: 4 });
    const seen = new Set();
    for (const rd of r.rounds) for (const [a, b] of rd.pairs) {
      const key = [a.id, b.id].sort().join('|');
      assert.ok(!seen.has(key));
      seen.add(key);
    }
    assert.equal(r.warning, undefined);
  }
  assert.ok(multiRoundPairs(mk(2), { rounds: 2 }).warning);
  assert.equal(multiRoundPairs(mk(5), { rounds: 1 }).rounds[0].bye !== null, true);
});

test('assignTasks: headcounts met, nobody twice, warns on shortage', () => {
  const r = assignTasks(mk(8), [{ name: 'Registration', count: 3 }, { name: 'Food', count: 2 }]);
  assert.equal(r.rows[0].people.length, 3);
  assert.equal(r.rows[1].people.length, 2);
  assert.equal(new Set(r.rows.flatMap((x) => x.people).map((p) => p.id)).size, 5);
  assert.equal(r.unassigned.length, 3);
  assert.ok(assignTasks(mk(2), [{ name: 'A', count: 3 }]).warning);
});

test('icebreakers: no repeats, honours exclude, errors when exhausted', () => {
  const r = icebreakers({ count: 5, category: 'fun' });
  assert.equal(new Set(r.questions).size, 5);
  const again = icebreakers({ count: 5, category: 'fun', exclude: r.questions });
  assert.ok(again.questions.every((q) => !r.questions.includes(q)));
  assert.equal(icebreakers({ category: 'nope' }).ok, false);
});
