import test from 'node:test';
import assert from 'node:assert/strict';
import { buildIcs, foldLine, firstWeekday, recurringPlan, listGroups, getGroup, saveGroup, deleteGroup, wipeGroups, STARTERS, quickLink, embedCode, parseStart } from '../core/growth.js';
import { MESSAGES, t, isLang } from '../core/i18n.js';
import { TOOLS } from '../web/src/tools.js';

const mk = (n) => Array.from({ length: n }, (_, i) => ({ id: String(i + 1), name: `P${i + 1}`, team: i % 2 ? 'A' : 'B' }));
const memStore = () => {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) };
};
const NOW = new Date('2026-12-01T00:00:00Z');

test('ics: all-day events with reminder, CRLF endings, escaping', () => {
  const r = buildIcs([{ title: 'Secret Santa; reveal, party', date: '2026-12-25', description: 'Line1\nLine2', remindDaysBefore: 1 }], { now: NOW });
  assert.ok(r.ok);
  assert.ok(r.text.startsWith('BEGIN:VCALENDAR\r\n') && r.text.endsWith('END:VCALENDAR\r\n'));
  assert.match(r.text, /DTSTART;VALUE=DATE:20261225\r\n/);
  assert.match(r.text, /DTEND;VALUE=DATE:20261226\r\n/);
  assert.match(r.text, /SUMMARY:Secret Santa\\; reveal\\, party/);
  assert.match(r.text, /DESCRIPTION:Line1\\nLine2/);
  assert.match(r.text, /TRIGGER:-P1D/);
  assert.match(r.text, /DTSTAMP:20261201T000000Z/);
  assert.ok(!/[^\r]\n/.test(r.text.replace(/\r\n/g, '')));
});

test('ics: timed event and weekly rule', () => {
  const r = buildIcs([{ title: 'Standup', date: '2026-12-07', time: '9:30', minutes: 15, weekly: { weekday: 1, count: 4 } }], { now: NOW });
  assert.match(r.text, /DTSTART:20261207T093000\r\n/);
  assert.match(r.text, /DURATION:PT15M/);
  assert.match(r.text, /RRULE:FREQ=WEEKLY;BYDAY=MO;COUNT=4/);
});

test('ics: rejects empty or undated input', () => {
  assert.equal(buildIcs([]).ok, false);
  assert.equal(buildIcs([{ title: 'x', date: '25/12/2026' }]).ok, false);
});

test('foldLine keeps every line within 75 octets, even for multibyte text', () => {
  const long = `SUMMARY:${'रावी '.repeat(40)}`;
  const folded = foldLine(long);
  const enc = new TextEncoder();
  assert.ok(folded.split('\r\n').every((l) => enc.encode(l).length <= 75));
  assert.equal(folded.replace(/\r\n /g, ''), long);
  assert.equal(foldLine('short'), 'short');
});

test('firstWeekday and recurringPlan: every Monday, fair facilitators', () => {
  assert.equal(firstWeekday('2026-12-01', 1), '2026-12-07'); // 1 Dec 2026 is a Tuesday
  const p = mk(4);
  const r = recurringPlan(p, { title: 'Facilitator', weekday: 1, startDate: '2026-12-01', count: 8 });
  assert.ok(r.ok);
  assert.equal(r.rows[0].date, '2026-12-07');
  assert.ok(r.rows.every((x) => new Date(`${x.date}T00:00:00Z`).getUTCDay() === 1));
  for (const c of [0, 4]) assert.equal(new Set(r.rows.slice(c, c + 4).map((x) => x.people[0].id)).size, 4);
  assert.equal((r.ics.match(/BEGIN:VEVENT/g) || []).length, 8);
  assert.match(r.ics, /SUMMARY:Facilitator: P\d/);
  assert.equal(recurringPlan(p, {}).ok, false);
});

test('saved groups: save, list, get, overwrite, delete, wipe', () => {
  const s = memStore();
  assert.deepEqual(listGroups(s), []);
  assert.equal(saveGroup(s, '  Platform team ', [{ name: 'Asha', team: 'Eng', extra: 'x' }, { name: '  ' }]).count, 1);
  saveGroup(s, 'Design', [{ name: 'Ravi' }, { name: 'Meera' }]);
  assert.deepEqual(listGroups(s).map((g) => [g.name, g.count]), [['Design', 2], ['Platform team', 1]]);
  const g = getGroup(s, 'Design');
  assert.deepEqual(g.map((p) => [p.id, p.name]), [['1', 'Ravi'], ['2', 'Meera']]);
  assert.equal(g[0].extra, undefined);
  saveGroup(s, 'Design', [{ name: 'Only' }]);
  assert.equal(getGroup(s, 'Design').length, 1);
  deleteGroup(s, 'Design');
  assert.equal(getGroup(s, 'Design'), null);
  wipeGroups(s);
  assert.deepEqual(listGroups(s), []);
});

test('saved groups: validation, corrupt data, blocked storage, 50-group cap', () => {
  const s = memStore();
  assert.equal(saveGroup(s, '', [{ name: 'A' }]).ok, false);
  assert.equal(saveGroup(s, 'X', []).ok, false);
  s.setItem('ssf-groups', '{not json');
  assert.deepEqual(listGroups(s), []);
  assert.ok(saveGroup(s, 'Fresh', [{ name: 'A' }]).ok);
  const full = memStore();
  for (let i = 0; i < 50; i++) saveGroup(full, `G${i}`, [{ name: 'A' }]);
  assert.match(saveGroup(full, 'One more', [{ name: 'A' }]).error, /up to 50/);
  assert.ok(saveGroup(full, 'G3', [{ name: 'B' }]).ok);
  const blocked = { getItem: () => null, setItem: () => { throw new Error('quota'); }, removeItem() {} };
  assert.match(saveGroup(blocked, 'Z', [{ name: 'A' }]).error, /would not save/);
});

test('starter templates point at real tools and modes', () => {
  const toolIds = new Set(TOOLS.map((x) => x.id));
  assert.ok(STARTERS.length >= 5);
  assert.equal(new Set(STARTERS.map((s) => s.id)).size, STARTERS.length);
  for (const s of STARTERS) {
    assert.ok(['santa', 'tools'].includes(s.mode), s.id);
    if (s.mode === 'tools') assert.ok(toolIds.has(s.tool), `${s.id} -> ${s.tool}`);
  }
});

test('quick link, embed code and start parsing', () => {
  assert.equal(quickLink('https://x.test/', 'raffle'), 'https://x.test/#start=raffle');
  const code = embedCode('https://x.test', 'wheel', { height: 99999 });
  assert.match(code, /src="https:\/\/x\.test\/\?embed=1#start=wheel"/);
  assert.match(code, /height="1600"/);
  assert.equal(parseStart('#start=order'), 'order');
  assert.equal(parseStart('#list=abc&start=groups'), 'groups');
  assert.equal(parseStart('#nothing'), null);
});

test('i18n: every language has every key and the same placeholders', () => {
  const keys = Object.keys(MESSAGES.en);
  const ph = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
  for (const lang of ['hi', 'te']) {
    assert.deepEqual(Object.keys(MESSAGES[lang]).sort(), [...keys].sort(), lang);
    for (const k of keys) assert.equal(ph(MESSAGES[lang][k]), ph(MESSAGES.en[k]), `${lang}.${k}`);
  }
});

test('i18n: t() fills placeholders and falls back to English', () => {
  assert.equal(t('en', 'greet', { name: 'Asha' }), 'Ho ho ho, Asha! Someone special is waiting for you.');
  assert.match(t('hi', 'greetEvent', { name: 'Asha', event: 'Diwali' }), /Asha.*Diwali/);
  assert.equal(t('xx', 'tap'), MESSAGES.en.tap);
  assert.equal(t('en', 'doesNotExist'), 'doesNotExist');
  assert.ok(isLang('te') && !isLang('fr') && !isLang('__proto__'));
});
