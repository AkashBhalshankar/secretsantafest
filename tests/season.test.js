import test from 'node:test';
import assert from 'node:assert/strict';
import { seasonFor, isSeason, SEASONS, DIWALI, contrastOnWhite } from '../core/season.js';
import { STARTERS } from '../core/growth.js';
import { DECORS, festiveHtml } from '../web/src/festive.js';

const at = (y, m, d) => new Date(y, m - 1, d, 12);

test('every month of the year maps to a festival look (no gaps, including leap day)', () => {
  const seen = new Set();
  for (let m = 1; m <= 12; m++) {
    for (let d = 1; d <= 31; d++) {
      const dt = at(2028, m, d);
      if (dt.getMonth() + 1 !== m) continue;
      const s = seasonFor(dt);
      assert.ok(isSeason(s) && s !== 'corporate', `${m}/${d} -> ${s}`);
      seen.add(s);
    }
  }
  for (const k of ['newyear', 'harvest', 'republic', 'valentine', 'holi', 'ugadi', 'summer', 'monsoon', 'independence', 'ganesh', 'navratri', 'yearend', 'christmas']) assert.ok(seen.has(k), `${k} never used`);
});

test('month to festival (a year with no Diwali overlap)', () => {
  assert.equal(seasonFor(at(2026, 1, 3)), 'newyear');
  const expect = { 2: 'valentine', 3: 'holi', 4: 'ugadi', 5: 'summer', 6: 'summer', 7: 'monsoon', 8: 'independence', 9: 'ganesh', 12: 'christmas' };
  for (const [m, s] of Object.entries(expect)) assert.equal(seasonFor(at(2026, +m, 10)), s, `month ${m}`);
  assert.equal(seasonFor(at(2026, 1, 12)), 'harvest');
  assert.equal(seasonFor(at(2026, 1, 26)), 'republic');
  assert.equal(seasonFor(at(2026, 10, 5)), 'navratri');
});

test('year boundary: late December and early January are New Year', () => {
  assert.equal(seasonFor(at(2026, 12, 25)), 'christmas');
  assert.equal(seasonFor(at(2026, 12, 26)), 'newyear');
  assert.equal(seasonFor(at(2027, 1, 6)), 'newyear');
  assert.equal(seasonFor(at(2027, 1, 7)), 'harvest');
  assert.equal(seasonFor(new Date(2026, 11, 25, 23, 59)), 'christmas');
  assert.equal(seasonFor(new Date(2026, 11, 26, 0, 1)), 'newyear');
});

test('diwali overrides the month inside its window, then the month takes over again', () => {
  assert.equal(DIWALI[2026], '2026-11-08');
  assert.equal(seasonFor(at(2026, 10, 24)), 'navratri'); // 15 days before
  assert.equal(seasonFor(at(2026, 10, 25)), 'diwali'); // 14 days before, still October
  assert.equal(seasonFor(at(2026, 11, 8)), 'diwali');
  assert.equal(seasonFor(at(2026, 11, 11)), 'diwali');
  assert.equal(seasonFor(at(2026, 11, 12)), 'yearend');
  assert.equal(seasonFor(at(2027, 10, 20)), 'diwali');
  assert.equal(seasonFor(at(2027, 11, 5)), 'yearend');
  assert.equal(seasonFor(at(2035, 10, 25)), 'navratri'); // beyond the table: falls back to the month
});

test('every festival has a name, a tagline, readable colors and a real template to feature', () => {
  const starterIds = new Set(STARTERS.map((s) => s.id));
  for (const [key, s] of Object.entries(SEASONS)) {
    assert.ok(s.name, key);
    assert.ok(['christmas', 'diwali', 'newyear', 'corporate'].includes(s.reveal), `${key} reveal`);
    if (key === 'corporate') { assert.equal(s.tokens, null); continue; }
    assert.ok(s.tagline.length > 10, key);
    assert.ok(starterIds.has(s.starter), `${key} -> ${s.starter}`);
    for (const k of ['primary', 'accent', 'bg', 'line']) assert.match(s.tokens[k], /^#[0-9a-f]{6}$/i, `${key}.${k}`);
    assert.ok(contrastOnWhite(s.tokens.primary) >= 4.5, `${key} primary contrast ${contrastOnWhite(s.tokens.primary).toFixed(2)}`);
  }
});

test('isSeason rejects junk', () => {
  assert.ok(!isSeason('summer2') && !isSeason('__proto__') && !isSeason(null) && !isSeason(undefined));
});

test('every festival has a greeting and a decoration style that really exists', () => {
  for (const [key, se] of Object.entries(SEASONS)) {
    if (key === 'corporate') { assert.ok(!se.decor && !se.greeting); continue; }
    assert.ok(se.greeting.length >= 8, key);
    assert.ok(typeof DECORS[se.decor] === 'function', `${key} -> ${se.decor}`);
    assert.ok(DECORS[se.decor]().length > 20, `${key} art is empty`);
  }
});

test('banner html escapes text and includes the featured template button', () => {
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const html = festiveHtml({ decor: 'snow', greeting: 'Merry <b>Christmas</b>', tagline: 'Plan "it"', cta: { id: 'office-santa', label: 'Start: Office Secret Santa' } }, esc);
  assert.ok(!html.includes('<b>Christmas'));
  assert.ok(html.includes('data-starter="office-santa"'));
  assert.ok(html.includes('aria-hidden="true"'));
  assert.ok(!festiveHtml({ decor: 'snow', greeting: 'x', tagline: 'y', cta: null }, esc).includes('festive-cta'));
});

test('the calendar covers a full leap year: each festival appears for a sensible stretch of days', () => {
  const days = {};
  for (let d = new Date(2028, 0, 1); d.getFullYear() === 2028; d.setDate(d.getDate() + 1)) {
    const k = seasonFor(new Date(d));
    days[k] = (days[k] || 0) + 1;
  }
  assert.equal(Object.values(days).reduce((a, b) => a + b, 0), 366);
  assert.ok(!('corporate' in days), 'no day should fall back to the plain look');
  assert.ok(days.diwali >= 15 && days.diwali <= 19, 'diwali window is 18 days');
});
