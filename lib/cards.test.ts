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
  const [{ a, b }] = suggestCuts(s);
  assert.ok(s.gaps.some(g => g[0] === a) && s.gaps.some(g => g[1] === b));
});

test('repeats rows when that evens the two cards', () => {
  const [{ a, b }] = suggestCuts({ left: 0, right: 100, top: 0, bottom: 1000, fill: '#fff', gaps: [[380, 400], [600, 620]] });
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

test('centers content despite a scrollbar, divider lines and uneven space', () => {
  const width = 400, height = 800, data = new Uint8ClampedArray(width * height * 4).fill(255);
  const box = (x0: number, x1: number, y0: number, y1: number, v: number) => {
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) data.fill(v, (y * width + x) * 4, (y * width + x) * 4 + 3);
  };
  for (const y of [100, 300, 500]) box(30, 350, y, y + 60, 80);
  box(0, 400, 230, 231, 200); // divider
  const bounds = () => { const s = analyze({ data, width, height }); return [s.left, s.right, s.top, s.bottom, s.gaps.length]; };
  assert.deepEqual(bounds(), [30, 350, 100, 560, 2]);
  box(386, 400, 0, 800, 240); // scrollbar track
  box(388, 398, 0, 300, 150); // scrollbar handle
  assert.deepEqual(bounds(), [30, 350, 100, 560, 2]);
});

test('splits into the chosen number of even cards without losing rows', () => {
  const gaps: [number, number][] = Array.from({ length: 19 }, (_, i) => [i * 100 + 80 + (i % 3) * 7, i * 100 + 100 + (i % 3) * 7]);
  const s = { left: 0, right: 300, top: 0, bottom: 2000, fill: '#fff', gaps };
  for (const cards of [2, 3, 4]) {
    const cuts = suggestCuts(s, cards);
    assert.equal(cuts.length, cards - 1);
    for (const { a, b } of cuts) assert.ok(gaps.some(g => g[0] === a) && gaps.some(g => g[1] === b), 'cut in blank rows');
    for (const { a, b } of cuts) assert.ok(b <= a || gaps.some(g => g[0] === a && g[1] === b), 'nothing missing');
    const heights = [...cuts, undefined].map((c, i) => (c?.a ?? s.bottom) - (cuts[i - 1]?.b ?? s.top));
    assert.ok(Math.min(...heights) / Math.max(...heights) > 0.8, `${cards}: ${heights}`);
  }
  assert.equal(suggestCuts({ ...s, gaps: [] }, 4).length, 3);
});
