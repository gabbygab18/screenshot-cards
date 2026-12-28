import assert from 'node:assert/strict';
import test from 'node:test';
import { analyze, prefixFor, snapRows, suggestCuts, uniqueNames, type Item } from './cards.ts';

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

test('removing rows takes whole rows', () => {
  const gaps: [number, number][] = [[60, 80], [240, 260]];
  assert.deepEqual(snapRows(85, 200, gaps, 400), [70, 250]);
  assert.deepEqual(snapRows(90, 110, gaps, 400), [70, 250]); // inside one row
  assert.deepEqual(snapRows(5, 75, gaps, 400), [0, 70]);
  assert.deepEqual(snapRows(230, 390, gaps, 400), [250, 400]);
  assert.deepEqual(snapRows(75, 310, gaps, 400), [70, 400]); // last row 40% selected
  assert.deepEqual(snapRows(0, 400, [], 400), [0, 400]);
});

test('images with the same name are numbered', () => {
  const it = { prefix: 'a-', tab: 'Colors' } as Item;
  assert.deepEqual(uniqueNames([it, it, it]), ['a-colors.webp', 'a-colors-2.webp', 'a-colors-3.webp']);
});
