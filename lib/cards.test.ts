import assert from 'node:assert/strict';
import test from 'node:test';
import { analyze, prefixFor, suggestCuts } from './cards.ts';

test('trims blank edges and cuts only in blank rows', () => {
  const width = 100, height = 400, data = new Uint8ClampedArray(width * height * 4).fill(255);
  for (const [y0, y1] of [[10, 60], [80, 240], [260, 300], [320, 390]])
    for (let y = y0; y < y1; y++) for (let x = 20; x < 80; x += 2) data[(y * width + x) * 4] = 0;
  const s = analyze({ data, width, height });
  assert.deepEqual([s.top, s.bottom, s.left, s.right], [10, 390, 20, 79]);
  assert.deepEqual(s.gaps, [[60, 80], [240, 260], [300, 320]]);
  const { a, b } = suggestCuts(s);
  assert.ok(s.gaps.some(g => g[0] === a) && s.gaps.some(g => g[1] === b));
});

test('repeats rows when that evens the two cards', () => {
  const { a, b } = suggestCuts({ left: 0, right: 100, top: 0, bottom: 1000, fill: '#fff', gaps: [[380, 400], [600, 620]] });
  assert.deepEqual({ a, b }, { a: 600, b: 400 });
});

test('file name start follows the widget name', () => {
  assert.equal(prefixFor('LinkedIn Page Jobs'), 'linked-in-page-jobs-');
  assert.equal(prefixFor('Google Reviews Widget'), 'google-reviews-');
});
