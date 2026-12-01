import test from 'node:test';
import assert from 'node:assert/strict';
import { parseAgenda, qrPayload, parseQrPayload, renderTemplate, whatsappUrl, mailtoUrl, summarize, fillCertificate } from '../core/organizer.js';

test('agenda: parses formats and builds a timeline', () => {
  const r = parseAgenda('Welcome 10\nKeynote - 30 min\nTea break, 15\nPanel: 45m', '09:30');
  assert.deepEqual(r.rows.map((x) => [x.title, x.minutes, x.start, x.end]), [
    ['Welcome', 10, '09:30', '09:40'],
    ['Keynote', 30, '09:40', '10:10'],
    ['Tea break', 15, '10:10', '10:25'],
    ['Panel', 45, '10:25', '11:10'],
  ]);
  assert.equal(r.totalMinutes, 100);
  assert.equal(r.endTime, '11:10');
});

test('agenda: clear errors', () => {
  assert.match(parseAgenda('Welcome', '10:00').error, /Welcome/);
  assert.equal(parseAgenda('', '10:00').ok, false);
  assert.equal(parseAgenda('A 5', '25:00').ok, false);
});

test('qr payload roundtrip and rejects foreign codes', () => {
  const p = qrPayload('12', 'Asha | Rao');
  assert.deepEqual(parseQrPayload(p), { id: '12', name: 'Asha   Rao' });
  assert.equal(parseQrPayload('https://example.com'), null);
  assert.equal(parseQrPayload('SSF1'), null);
});

test('templates fill variables and tidy empties', () => {
  const r = renderTemplate('invite', { name: 'Asha', event: 'Diwali Mela', date: '5 Nov', time: '4 PM', venue: 'Cafeteria', rsvp: 'https://x.test' });
  assert.equal(r.text, 'Hi Asha! You are invited to Diwali Mela on 5 Nov at 4 PM, Cafeteria. Please confirm here: https://x.test');
  const noVenue = renderTemplate('reminder', { event: 'Standup', when: 'tomorrow', time: '10:00' });
  assert.ok(!noVenue.text.includes('{'));
  assert.ok(!/\s,|,\s*,|\s\./.test(noVenue.text), noVenue.text);
  assert.equal(renderTemplate('nope').ok, false);
});

test('share urls', () => {
  assert.match(whatsappUrl('hi there', '98000 00001'), /^https:\/\/wa\.me\/919800000001\?text=hi%20there$/);
  assert.match(mailtoUrl('a@x.com', 'Sub ject', 'Body & more'), /^mailto:a@x\.com\?subject=Sub%20ject&body=Body%20%26%20more$/);
});

test('summary: attendance, rate, teams, absentees, unique winners', () => {
  const people = [
    { id: '1', name: 'A', team: 'Eng' }, { id: '2', name: 'B', team: 'Eng' },
    { id: '3', name: 'C', team: 'HR' }, { id: '4', name: 'D' },
  ];
  const s = summarize({ people, checked: { 1: 1, 3: 1 }, winners: ['A', 'A', 'C'] });
  assert.equal(s.attended, 2);
  assert.equal(s.rate, 50);
  assert.deepEqual(s.absentNames, ['B', 'D']);
  assert.deepEqual(s.winners, ['A', 'C']);
  assert.deepEqual(s.byTeam.find((t) => t.team === 'Eng'), { team: 'Eng', total: 2, attended: 1 });
  assert.equal(summarize({}).rate, 0);
});

test('certificate text fills name and team', () => {
  assert.equal(fillCertificate('Awarded to {name} of {team}', { name: 'Asha', team: 'HR' }), 'Awarded to Asha of HR');
  assert.equal(fillCertificate('For {NAME}', { name: 'Ravi' }), 'For Ravi');
});
