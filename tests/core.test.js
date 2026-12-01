import test from 'node:test';
import assert from 'node:assert/strict';
import { draw, validatePairs } from '../core/draw.js';
import { encodeLink, decodeLink } from '../core/link.js';
import { commit, verify } from '../core/verify.js';
import { detect, dedupe } from '../core/detect.js';

const mk = (n, f = () => ({})) =>
  Array.from({ length: n }, (_, i) => ({ id: String(i + 1), name: `P${i + 1}`, ...f(i) }));

test('draw: no self-match, one giftee each, many runs', () => {
  const people = mk(7);
  for (let k = 0; k < 300; k++) {
    const r = draw(people);
    assert.ok(r.ok);
    assert.ok(validatePairs(people, r.pairs));
  }
});

test('draw: rejects fewer than 3 people', () => {
  assert.equal(draw(mk(2)).ok, false);
});

test('draw: same-team exclusion respected', () => {
  const people = mk(8, (i) => ({ team: i % 2 ? 'A' : 'B' }));
  for (let k = 0; k < 200; k++) {
    const r = draw(people, { sameTeam: true });
    assert.ok(r.ok);
    for (const p of r.pairs) assert.notEqual(p.giver.team, p.giftee.team);
  }
});

test('draw: manual pairs and manager rule respected', () => {
  const people = mk(6, (i) => ({ manager: i === 1 ? 'P1' : '' }));
  for (let k = 0; k < 200; k++) {
    const r = draw(people, { pairs: [['3', '4']], managerRule: true });
    assert.ok(r.ok);
    for (const { giver, giftee } of r.pairs) {
      const key = `${giver.id}>${giftee.id}`;
      assert.ok(!['3>4', '4>3', '1>2', '2>1'].includes(key));
    }
  }
});

test('draw: impossible rules give a clear error', () => {
  const people = mk(4, () => ({ team: 'same' }));
  const r = draw(people, { sameTeam: true });
  assert.equal(r.ok, false);
  assert.match(r.error, /same team/);
});

test('draw: tight constraints still solved (4 people, one excluded pair)', () => {
  const people = mk(4);
  const opts = { pairs: [['1', '2']] };
  for (let k = 0; k < 200; k++) {
    const r = draw(people, opts);
    assert.ok(r.ok);
    assert.ok(validatePairs(people, r.pairs, opts));
  }
});

test('draw: 3 people with a blocked pair is truly impossible and reported', () => {
  assert.equal(draw(mk(3), { pairs: [['1', '2']] }).ok, false);
});

test('link: roundtrip and tamper detection', async () => {
  const data = { giver: 'Asha', giftee: 'Ravi', budget: 500, notes: 'No chocolates ₹' };
  const url = await encodeLink(data, 'https://santa.example');
  assert.match(url, /^https:\/\/santa\.example\/r#/);
  assert.deepEqual(await decodeLink(url), data);
  const i = url.length - 10; // inside the ciphertext/tag, never padding bits
  const flip = url[i] === 'A' ? 'B' : 'A';
  await assert.rejects(() => decodeLink(url.slice(0, i) + flip + url.slice(i + 1)));
});

test('verify: commit hash verifies and detects changes', async () => {
  const people = mk(5);
  const { pairs } = draw(people);
  const { salt, hash } = await commit(pairs);
  assert.ok(await verify(pairs, salt, hash));
  const t = pairs.map((p) => ({ ...p }));
  [t[0].giftee, t[1].giftee] = [t[1].giftee, t[0].giftee];
  assert.equal(await verify(t, salt, hash), false);
});

test('detect: header row, titles, blanks, headerless', () => {
  const rows = [
    ['Employee Name', 'Email', 'Department', 'City'],
    ['Mr. Ravi Kumar', 'r@x.com', 'Eng', 'Pune'],
    ['', '', '', ''],
    ['Asha', 'a@x.com', 'HR', 'Delhi'],
  ];
  const { people, hasHeader } = detect(rows);
  assert.ok(hasHeader);
  assert.deepEqual(people.map((p) => p.name), ['Ravi Kumar', 'Asha']);
  assert.equal(people[0].team, 'Eng');
  assert.equal(people[1].location, 'Delhi');
  const h = detect([['Ravi', 'r@x.com'], ['Asha', 'a@x.com']]);
  assert.equal(h.hasHeader, false);
  assert.equal(h.people.length, 2);
  assert.equal(h.people[0].email, 'r@x.com');
});

test('dedupe: removes exact duplicates, warns on same name', () => {
  const { people, warnings } = dedupe([
    { id: '1', name: 'A', email: 'a@x.com' },
    { id: '2', name: 'A', email: 'a@x.com' },
    { id: '3', name: 'A', email: 'b@x.com' },
  ]);
  assert.equal(people.length, 2);
  assert.equal(warnings.length, 1);
});

import { detect as detectLoose } from '../core/detect.js';
test('detect: loose headers like "WhatsApp no.", "Mobile Number" and "Official Email ID"', () => {
  const r = detectLoose([['Name', 'Official Email ID', 'Department Name', 'WhatsApp no.', 'Office City'], ['Asha Rao', 'a@x.com', 'Eng', '9800000001', 'Pune']]);
  assert.equal(r.people[0].phone, '9800000001');
  assert.equal(r.people[0].email, 'a@x.com');
  assert.equal(r.people[0].team, 'Eng');
  assert.equal(r.people[0].location, 'Pune');
  const m = detectLoose([['Employee', 'Mobile Number', 'Manager Email'], ['Ravi Kumar', '9800000002', 'boss@x.com']]);
  assert.equal(m.people[0].phone, '9800000002');
  assert.equal(m.people[0].email || '', ''); // a manager's email is not the person's email
});
