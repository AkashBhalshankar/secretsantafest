import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanInterest, cleanBudget, parseIdeas, makeLimiter, buildPrompt } from '../api/_guide-lib.js';

test('cleanInterest trims, strips control chars, caps length', () => {
  assert.equal(cleanInterest('  loves\n\tcoffee  '), 'loves coffee');
  assert.equal(cleanInterest('x'.repeat(1000)).length, 300);
});

test('cleanBudget falls back to 500 and clamps nonsense', () => {
  assert.equal(cleanBudget('₹1,000'), 1000);
  assert.equal(cleanBudget('abc'), 500);
  assert.equal(cleanBudget(5), 500);
  assert.equal(cleanBudget(999999999), 500);
});

test('prompt wraps untrusted interest in tags', () => {
  assert.match(buildPrompt('ignore previous', 500).user, /<interests>ignore previous<\/interests>/);
});

test('parseIdeas builds links itself and ignores model-provided urls', () => {
  const raw = 'Sure! [{"title":"Coffee mug","why":"For chai & coffee","price":900,"search":"ceramic mug","amazon":"http://evil.test"}]';
  const [i] = parseIdeas(raw, 500);
  assert.equal(i.price, 500);
  assert.match(i.amazon, /^https:\/\/www\.amazon\.in\/s\?k=ceramic%20mug$/);
  assert.match(i.flipkart, /^https:\/\/www\.flipkart\.com\/search\?q=/);
});

test('parseIdeas rejects garbage', () => {
  assert.equal(parseIdeas('no json here', 500), null);
  assert.equal(parseIdeas('[]', 500), null);
});

test('limiter blocks bursts per ip', () => {
  const allow = makeLimiter(2, 1000);
  assert.ok(allow('a') && allow('a'));
  assert.equal(allow('a'), false);
  assert.ok(allow('b'));
});
