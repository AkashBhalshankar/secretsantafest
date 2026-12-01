import test from 'node:test';
import assert from 'node:assert/strict';
import { MESSAGES, LANGS, t } from '../core/i18n.js';
import { shareText, mailSubject, mailLink, mailMergeCsv } from '../core/messages.js';
import { whiteElephant } from '../core/tools2.js';

// Unicode block each language must actually be written in (catches an accidental English fallback).
const SCRIPT = {
  hi: /[ऀ-ॿ]/, mr: /[ऀ-ॿ]/, bn: /[ঀ-৿]/, gu: /[઀-૿]/,
  ta: /[஀-௿]/, te: /[ఀ-౿]/, kn: /[ಀ-೿]/, ml: /[ഀ-ൿ]/,
};
const ph = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');

test('nine languages are offered, each with a native name', () => {
  assert.deepEqual(Object.keys(LANGS).sort(), ['bn', 'en', 'gu', 'hi', 'kn', 'ml', 'mr', 'ta', 'te']);
  for (const [k, name] of Object.entries(LANGS)) assert.ok(name.length >= 2, k);
});

test('every language has every key, with the same placeholders as English', () => {
  const keys = Object.keys(MESSAGES.en).sort();
  assert.ok(keys.includes('mailSubject') && keys.includes('mailSubjectEvent'));
  for (const lang of Object.keys(LANGS).filter((l) => l !== 'en')) {
    assert.deepEqual(Object.keys(MESSAGES[lang]).sort(), keys, lang);
    for (const k of keys) assert.equal(ph(MESSAGES[lang][k]), ph(MESSAGES.en[k]), `${lang}.${k}`);
  }
});

test('every non-English message is really in that language, not a copy of English', () => {
  for (const [lang, re] of Object.entries(SCRIPT)) {
    for (const k of Object.keys(MESSAGES.en)) {
      assert.notEqual(MESSAGES[lang][k], MESSAGES.en[k], `${lang}.${k} equals English`);
    }
    for (const k of ['greet', 'waMsg', 'tap', 'mailSubject']) assert.match(MESSAGES[lang][k], re, `${lang}.${k} script`);
  }
});

test('the private link and rupee budget survive in every language', () => {
  for (const lang of Object.keys(LANGS)) {
    const txt = shareText(lang, { name: 'Asha', event: 'Q4 Party', budget: '500', link: 'https://x.test/r#abc' });
    assert.ok(txt.includes('https://x.test/r#abc'), lang);
    assert.ok(txt.includes('Asha') && txt.includes('Q4 Party'), lang);
    assert.ok(txt.includes('₹500'), lang);
  }
});

test('share text without an event or budget has no leftover braces or blanks', () => {
  for (const lang of Object.keys(LANGS)) {
    const txt = shareText(lang, { name: 'Ravi', link: 'https://x.test/r#z' });
    assert.ok(!/[{}]/.test(txt) && !txt.includes('  '), `${lang}: ${txt}`);
    assert.ok(!txt.includes('₹'), lang);
  }
});

test('mail subject uses the event when there is one', () => {
  assert.equal(mailSubject('en', ''), 'Your Secret Santa is ready');
  assert.equal(mailSubject('en', 'Diwali Swap'), 'Diwali Swap: your Secret Santa is ready');
  assert.match(mailSubject('ta', 'Diwali Swap'), /Diwali Swap/);
  assert.equal(mailSubject('xx', ''), 'Your Secret Santa is ready'); // unknown language falls back
});

test('mailLink addresses the person and encodes non-Latin text safely', () => {
  const url = mailLink('hi', { name: 'आशा', email: 'asha@co.in' }, 'https://x.test/r#abc', { event: 'दिवाली', budget: '500' });
  assert.ok(url.startsWith('mailto:asha@co.in?subject='));
  const params = new URLSearchParams(url.split('?')[1]);
  assert.match(params.get('subject'), /दिवाली/);
  assert.ok(params.get('body').includes('https://x.test/r#abc'));
  assert.ok(!/[ऀ-ॿ]/.test(url), 'raw script characters must be percent-encoded');
  assert.ok(mailLink('en', { name: 'No Email' }, 'https://x.test/r#q').startsWith('mailto:?subject='));
});

test('mail-merge CSV: header, quoting, one row each, link and message columns', () => {
  const pairs = [
    { giver: { name: 'Kumar, Ravi', email: 'r@x.com', phone: '9800000001' }, giftee: { name: 'Asha "A" Rao' } },
    { giver: { name: 'Asha Rao', email: '', phone: '' }, giftee: { name: 'Meera' } },
  ];
  const links = ['https://x.test/r#1', 'https://x.test/r#2'];
  const csv = mailMergeCsv(pairs, links, { lang: 'en', event: 'Party', budget: '500' });
  const lines = csv.split('\r\n');
  assert.equal(lines.length, 3);
  assert.equal(lines[0], '"Name","Email","WhatsApp","Gifts to","Subject","Message","Link"');
  assert.ok(lines[1].startsWith('"Kumar, Ravi","r@x.com","9800000001","Asha ""A"" Rao",'));
  assert.ok(lines[1].includes('https://x.test/r#1'));
  assert.ok(lines[2].endsWith('"https://x.test/r#2"'));
});

test('mail-merge CSV leaves out who-gets-whom when pairs are hidden', () => {
  const pairs = [{ giver: { name: 'A', email: 'a@x.com', phone: '' }, giftee: { name: 'SecretName' } }];
  const csv = mailMergeCsv(pairs, ['https://x.test/r#1'], { hide: true });
  assert.ok(!csv.includes('SecretName'));
  assert.ok(!csv.includes('Gifts to'));
});

test('t() still falls back to English for an unknown language', () => {
  assert.equal(t('xx', 'tap'), MESSAGES.en.tap);
});

// ---------- White elephant ----------
const mk = (n) => Array.from({ length: n }, (_, i) => ({ id: String(i + 1), name: `P${i + 1}` }));

test('white elephant: turn order is a permutation numbered from 1', () => {
  const people = mk(8);
  for (let k = 0; k < 100; k++) {
    const r = whiteElephant(people);
    assert.deepEqual(r.order.map((o) => o.turn), [1, 2, 3, 4, 5, 6, 7, 8]);
    assert.deepEqual(r.order.map((o) => +o.person.id).sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8]);
  }
});

test('white elephant: rules follow the options', () => {
  const full = whiteElephant(mk(5), { maxSteals: 3, firstSwap: true, noStealBack: true }).rules;
  assert.equal(full.length, 5);
  assert.ok(full.some((x) => x.includes('at most 3 times')));
  const lean = whiteElephant(mk(5), { maxSteals: 1, firstSwap: false, noStealBack: false }).rules;
  assert.equal(lean.length, 3);
  assert.ok(lean.some((x) => x.includes('at most 1 time.')));
  assert.ok(!lean.some((x) => /final swap|steal back/.test(x)));
});

test('white elephant: validation and fairness code input', () => {
  assert.match(whiteElephant(mk(2)).error, /at least 3/);
  assert.match(whiteElephant(mk(4), { maxSteals: 9 }).error, /between 1 and 5/);
  assert.match(whiteElephant(mk(4), { maxSteals: 0 }).error, /between 1 and 5/);
  const r = whiteElephant(mk(4));
  assert.match(r.canonical, /^\d(>\d){3}\|3\|true\|true$/);
});

import { composeUrl } from '../core/messages.js';
test('composeUrl builds mailto, Gmail and Outlook links addressed to the person', () => {
  assert.match(composeUrl('default', 'a@b.com', 'Hi', 'x y'), /^mailto:a@b\.com\?subject=Hi&body=x%20y$/);
  assert.match(composeUrl('gmail', 'a@b.com', 'Hi', 'x'), /^https:\/\/mail\.google\.com\/mail\/\?view=cm&fs=1&to=a%40b\.com&su=Hi&body=x$/);
  assert.match(composeUrl('outlook', 'a@b.com', 'Hi', 'x'), /^https:\/\/outlook\.office\.com\/mail\/deeplink\/compose\?to=a%40b\.com&subject=Hi&body=x$/);
});

import { emailBody } from '../core/messages.js';
test('email body: greeting, link on its own line, details, sign-off with the sender name', () => {
  const b = emailBody('en', { name: 'Asha Rao', event: 'Office Secret Santa 2026', budget: 1000, date: '2026-12-24', giftBy: '2026-12-22', link: 'https://x.test/r#abc', sender: 'Priya Menon' });
  assert.equal(b, [
    'Hi Asha,', '', 'Your Secret Santa for Office Secret Santa 2026 is ready.', '', 'Open your private link to see who you are gifting:', 'https://x.test/r#abc', '',
    'Details', '- Budget: Rs 1000', '- Reveal date: 24 Dec 2026', '- Buy gift by: 22 Dec 2026', '', 'Please keep this link to yourself. It only works for you.', '', 'Thanks,', 'Priya Menon',
  ].join('\n'));
});
test('email body: no sign-off or dates when they are not set, and works in every language', () => {
  const b = emailBody('en', { name: 'Asha', link: 'L', budget: '' });
  assert.ok(!b.includes('Thanks,') && !b.includes('Details') && b.includes('Your Secret Santa is ready.'));
  for (const l of ['hi', 'te', 'ta', 'kn', 'mr', 'bn', 'ml', 'gu']) assert.ok(!/\{|undefined/.test(emailBody(l, { name: 'Asha', event: 'E', budget: 500, date: '2026-12-24', link: 'L', sender: 'P' })), l);
});

import { cleanFeedback, buildResendPayload } from '../core/feedback-mail.js';
test('feedback: validates, cleans and builds a plain-text Resend email', () => {
  assert.ok(cleanFeedback({ message: 'a' }).error);
  assert.ok(cleanFeedback({ message: 'x'.repeat(1600) }).error);
  assert.ok(cleanFeedback({ message: 'Nice work', email: 'not-an-email' }).error);
  const f = cleanFeedback({ message: '  Great <b>tool</b>  ', rating: 4.4, email: 'a@b.com', page: '/privacy/' });
  assert.deepEqual(f, { rating: 4, message: 'Great <b>tool</b>', email: 'a@b.com', page: '/privacy/' });
  assert.equal(cleanFeedback({ message: 'Nice work', rating: 9, page: 'http://evil' }).page, '/');
  const p = buildResendPayload({ from: 'F <f@x.com>', to: 'me@x.com', feedback: f });
  assert.equal(p.reply_to, 'a@b.com');
  assert.equal(p.subject, 'SecretSantaFest feedback (4/5)');
  assert.ok(p.text.includes('Great <b>tool</b>') && !('html' in p));
  assert.equal('reply_to' in buildResendPayload({ from: 'F', to: 'me@x.com', feedback: cleanFeedback({ message: 'Nice work' }) }), false);
});

import { onRequestPost } from '../functions/api/feedback.js';
test('feedback function: sends to CONTACT_TO, refuses without a key, ignores bots', async () => {
  const realFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init) => { calls.push({ url, init }); return new Response('{}', { status: 200 }); };
  const req = (b) => new Request('http://x/api/feedback', { method: 'POST', body: JSON.stringify(b) });
  try {
    assert.equal((await onRequestPost({ request: req({ message: 'Lovely tool' }), env: { RESEND_API_KEY: 'k', CONTACT_TO: 'me@example.com' } })).status, 200);
    assert.deepEqual(JSON.parse(calls[0].init.body).to, ['me@example.com']);
    assert.equal(calls[0].init.headers.authorization, 'Bearer k');
    assert.equal((await onRequestPost({ request: req({ message: 'Lovely tool' }), env: {} })).status, 503);
    assert.equal((await onRequestPost({ request: req({ message: 'Lovely tool', website: 'spam' }), env: { RESEND_API_KEY: 'k' } })).status, 200);
    assert.equal(calls.length, 1); // the bot message was not sent
  } finally { globalThis.fetch = realFetch; }
});
