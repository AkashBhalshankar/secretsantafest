import test from 'node:test';
import assert from 'node:assert/strict';
import { parseNames, mergeNames, daysLeft, badgeText, reminderFor } from '../extension/lib.js';
import { encodeList, decodeList } from '../core/handoff.js';

test('parseNames: separators, bullets, titles, dupes, junk', () => {
  const r = parseNames('1. Mr. Ravi Kumar\n- Asha Rao, Meera Nair; ravi kumar\n• Dev\nasha@x.com\nhttps://x.test');
  assert.deepEqual(r, ['Ravi Kumar', 'Asha Rao', 'Meera Nair', 'Dev']);
});

test('parseNames: a comma inside a name list item is treated as a separator only before another word', () => {
  assert.deepEqual(parseNames('A, B,C'), ['A', 'B', 'C']);
  assert.deepEqual(parseNames(''), []);
});

test('mergeNames keeps order and removes duplicates', () => {
  assert.deepEqual(mergeNames(['Asha', 'Ravi'], ['ravi', 'Meera']), ['Asha', 'Ravi', 'Meera']);
});

test('daysLeft: today, tomorrow, past, invalid (uses local date)', () => {
  const now = new Date(2026, 11, 24, 23, 30); // 24 Dec 2026, late evening local time
  assert.equal(daysLeft('2026-12-24', now), 0);
  assert.equal(daysLeft('2026-12-25', now), 1);
  assert.equal(daysLeft('2026-12-20', now), -4);
  assert.equal(daysLeft('', now), null);
  assert.equal(daysLeft('24/12/2026', now), null);
});

test('badgeText: countdown wins, falls back to list count', () => {
  assert.equal(badgeText(5, 10), '5d');
  assert.equal(badgeText(0, 10), 'NOW');
  assert.equal(badgeText(400, 0), '99d');
  assert.equal(badgeText(-1, 7), '7');
  assert.equal(badgeText(null, 0), '');
});

test('reminderFor: gift deadline, reveal day, once-per-day ids, opt-in only', () => {
  const ev = { remind: true, name: 'Office Santa', date: '2026-12-25', giftBy: '2026-12-22' };
  const at = (y, m, d) => new Date(y, m - 1, d, 9);
  const r1 = reminderFor(ev, at(2026, 12, 20));
  assert.match(r1.message, /by Tuesday/); // 22 Dec 2026 is a Tuesday
  assert.equal(r1.id, 'gift2-2026-12-22');
  assert.match(reminderFor(ev, at(2026, 12, 22)).title, /deadline/);
  assert.match(reminderFor(ev, at(2026, 12, 24)).message, /tomorrow/);
  assert.match(reminderFor(ev, at(2026, 12, 25)).message, /today/);
  assert.equal(reminderFor(ev, at(2026, 12, 10)), null);
  assert.equal(reminderFor({ ...ev, remind: false }, at(2026, 12, 24)), null);
});

test('handoff: names round-trip through the URL fragment, including Indian scripts', () => {
  const names = ['Asha Rao', 'रावी कुमार', 'అమ్మ'];
  const hash = `#list=${encodeList(names)}`;
  assert.deepEqual(decodeList(hash), names);
  assert.equal(decodeList('#r=abc'), null);
  assert.equal(decodeList('#list=!!!'), null);
  assert.equal(decodeList(`#list=${encodeList(['', ' '])}`), null);
});
