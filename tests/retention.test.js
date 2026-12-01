import test from 'node:test';
import assert from 'node:assert/strict';
import { purgeExpired, clearAll, readHistory, writeHistory, HISTORY_DAYS } from '../core/retention.js';
import { saveGroup, listGroups, getGroup } from '../core/growth.js';
import { feedbackHref } from '../core/feedback.js';

// Minimal localStorage clone (has length/key like the real thing).
const memStore = () => {
  const m = new Map();
  return {
    get length() { return m.size; },
    key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  };
};
const at = (y, mo, d, h = 12) => new Date(y, mo - 1, d, h);

test('a group saved with an event date is deleted the day after that date', () => {
  const s = memStore();
  saveGroup(s, 'Santa 2026', [{ name: 'Asha' }], at(2026, 12, 1), '2026-12-25');
  saveGroup(s, 'Standup', [{ name: 'Ravi' }], at(2026, 12, 1)); // no date: reusable, kept
  assert.deepEqual(purgeExpired(s, at(2026, 12, 25, 23)), { groups: 0, history: 0 }); // event day itself
  assert.equal(listGroups(s).length, 2);
  assert.deepEqual(purgeExpired(s, at(2026, 12, 26, 0)), { groups: 1, history: 0 });
  assert.deepEqual(listGroups(s).map((g) => g.name), ['Standup']);
  assert.equal(getGroup(s, 'Santa 2026'), null);
});

test('invalid clearAfter values are ignored, not trusted', () => {
  const s = memStore();
  saveGroup(s, 'A', [{ name: 'x' }], at(2026, 1, 1), 'not-a-date');
  assert.equal(purgeExpired(s, at(2030, 1, 1)).groups, 0);
});

test('history is forgotten 90 days after its last update', () => {
  const s = memStore();
  writeHistory(s, 'ssf-history:raffle:lucky', ['Asha', 'Ravi', 'Asha'], at(2026, 1, 1));
  assert.deepEqual(readHistory(s, 'ssf-history:raffle:lucky'), ['Asha', 'Ravi']);
  const day91 = new Date(at(2026, 1, 1).getTime() + (HISTORY_DAYS + 1) * 86400000);
  const day89 = new Date(at(2026, 1, 1).getTime() + (HISTORY_DAYS - 1) * 86400000);
  assert.equal(purgeExpired(s, day89).history, 0);
  assert.equal(purgeExpired(s, day91).history, 1);
  assert.deepEqual(readHistory(s, 'ssf-history:raffle:lucky'), []);
});

test('older array-format history is migrated, not lost, and its clock starts now', () => {
  const s = memStore();
  s.setItem('ssf-history:order:x', JSON.stringify(['A', 'B']));
  assert.equal(purgeExpired(s, at(2026, 6, 1)).history, 0);
  assert.deepEqual(readHistory(s, 'ssf-history:order:x'), ['A', 'B']);
  assert.ok(JSON.parse(s.getItem('ssf-history:order:x')).updated);
});

test('corrupt saved data is dropped instead of kept forever', () => {
  const s = memStore();
  s.setItem('ssf-history:bad:x', '{oops');
  s.setItem('ssf-groups', '{oops');
  const r = purgeExpired(s, at(2026, 6, 1));
  assert.equal(r.history, 1);
  assert.equal(s.getItem('ssf-history:bad:x'), null);
  assert.equal(s.getItem('ssf-groups'), null);
});

test('purge never touches keys that are not ours', () => {
  const s = memStore();
  s.setItem('other-app', 'keep');
  s.setItem('ssf-season', 'off');
  purgeExpired(s, at(2030, 1, 1));
  assert.equal(s.getItem('other-app'), 'keep');
  assert.equal(s.getItem('ssf-season'), 'off');
});

test('clearAll removes only ssf- keys and reports how many', () => {
  const s = memStore();
  s.setItem('ssf-groups', '{}');
  s.setItem('ssf-history:a:b', '[]');
  s.setItem('ssf-guide', '1');
  s.setItem('keep-me', 'x');
  assert.equal(clearAll(s), 3);
  assert.equal(s.getItem('keep-me'), 'x');
  assert.equal(s.length, 1);
});

test('feedback link: https form wins, email fallback, junk rejected', () => {
  assert.equal(feedbackHref({ url: 'https://forms.example/abc', email: 'a@b.com' }), 'https://forms.example/abc');
  assert.match(feedbackHref({ email: 'team@example.com' }), /^mailto:team@example\.com\?subject=SecretSantaFest%20feedback&body=What%20worked/);
  assert.equal(feedbackHref({ url: 'javascript:alert(1)' }), null);
  assert.equal(feedbackHref({ url: 'http://insecure.example' }), null);
  assert.equal(feedbackHref({ email: 'not an email' }), null);
  assert.equal(feedbackHref({}), null);
  assert.equal(feedbackHref(), null);
});
