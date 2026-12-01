import test from 'node:test';
import assert from 'node:assert/strict';
import { suggestGifts } from '../core/gifts.js';

test('matches interests and always returns 5 ideas within budget', () => {
  const r = suggestGifts('Loves trekking, filter coffee and sci-fi books.', 500);
  assert.equal(r.length, 5);
  assert.ok(r.every((i) => i.price <= 500 && i.amazon.includes('amazon.in/s?k=') && i.flipkart.includes('flipkart.com/search?q=')));
  assert.ok(r.some((i) => /coffee|mug|tea/i.test(i.title)));
  assert.ok(r.some((i) => /book|light|bookmark|novel/i.test(i.title)));
});
test('unknown interests and tiny budgets still give 5 safe ideas', () => {
  assert.equal(suggestGifts('xyzzy', 500).length, 5);
  const cheap = suggestGifts('books', 100);
  assert.equal(cheap.length, 5);
  assert.ok(cheap.every((i) => i.price <= 100));
});
test('untrusted text cannot change the links', () => {
  const r = suggestGifts('<script>alert(1)</script> coffee http://evil.example', 500);
  assert.ok(r.every((i) => i.amazon.startsWith('https://www.amazon.in/') && i.flipkart.startsWith('https://www.flipkart.com/')));
});
