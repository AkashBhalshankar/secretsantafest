import test from 'node:test';
import assert from 'node:assert/strict';
import { guideKey, padRect, placeTip } from '../web/src/guide-math.js';

test('guideKey follows the screen the user is on', () => {
  assert.equal(guideKey(1, 'santa'), 'import');
  assert.equal(guideKey(1, 'tools'), 'import');
  assert.equal(guideKey(2, 'santa'), 'people');
  assert.equal(guideKey(3, 'santa'), 'rules');
  assert.equal(guideKey(3, 'tools'), 'tools');
  assert.equal(guideKey(4, 'santa'), 'share');
});

test('padRect grows the highlight evenly', () => {
  assert.deepEqual(padRect({ left: 10, top: 20, width: 100, height: 40 }, 6), { left: 4, top: 14, width: 112, height: 52 });
});

const vp = { w: 1000, h: 700 };
const tip = { width: 320, height: 160 };

test('tooltip goes below the target when there is room, centred on it', () => {
  const p = placeTip({ left: 400, top: 100, width: 200, height: 50 }, tip, vp);
  assert.equal(p.side, 'below');
  assert.equal(p.top, 162); // 100 + 50 + 12 gap
  assert.equal(p.left, 340); // 500 centre - 160
});

test('tooltip flips above when the target is near the bottom', () => {
  const p = placeTip({ left: 400, top: 600, width: 200, height: 50 }, tip, vp);
  assert.equal(p.side, 'above');
  assert.equal(p.top, 600 - 12 - 160);
});

test('tooltip stays inside the viewport at the edges and on a phone', () => {
  for (const [rect, v] of [
    [{ left: 0, top: 0, width: 40, height: 40 }, vp],
    [{ left: 960, top: 10, width: 40, height: 40 }, vp],
    [{ left: 10, top: 640, width: 80, height: 50 }, vp],
    [{ left: 20, top: 300, width: 300, height: 200 }, { w: 360, h: 640 }],
  ]) {
    const p = placeTip(rect, { width: 320, height: 170 }, v);
    assert.ok(p.left >= 12 && p.left + 320 <= v.w - 12, `left ${p.left} in ${v.w}`);
    assert.ok(p.top >= 12 && p.top + 170 <= v.h - 12, `top ${p.top} in ${v.h}`);
  }
});

test('arrow points at the target centre but never leaves the card', () => {
  const p = placeTip({ left: 0, top: 100, width: 20, height: 20 }, tip, vp);
  assert.ok(p.arrowLeft >= 18 && p.arrowLeft <= 302);
  const q = placeTip({ left: 400, top: 100, width: 200, height: 50 }, tip, vp);
  assert.equal(q.arrowLeft, 160);
});

test('no target centres the tooltip', () => {
  assert.deepEqual(placeTip(null, tip, vp), { left: 340, top: 270, side: 'center', arrowLeft: 0 });
});
