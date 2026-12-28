import type { Setting } from './writer';

export const W = 3750, H = 1963;
const TOO_LONG = 1.8; // height / width above which Auto splits

export type Style = { radius: number; margin: number; gap: number; pad: number };
export const DEFAULTS: Style = { radius: 58, margin: 130, gap: 130, pad: 60 };

type Run = [start: number, end: number];
export type Analysis = { left: number; right: number; top: number; bottom: number; gaps: Run[]; fill: string };
export type Shot = Analysis & { canvas: HTMLCanvasElement; url: string };
export type Cuts = { a: number; b: number };
export type Mode = 'auto' | 'one' | 'two';
export type Item = {
  id: number; shots: Shot[]; mode: Mode; cuts: Cuts;
  prefix: string; tab: string; widget: string;
  settings: Setting[]; // read from the panel, used to write the copy
  variant: number; // which version of the copy comes next
  title: string; description: string;
};
type Details = Partial<Pick<Item, 'prefix' | 'tab' | 'widget' | 'settings' | 'title' | 'description' | 'variant'>>;

/** Finds content bounds and the blank rows where a cut cannot clip anything. */
export function analyze({ data, width: w, height: h }: Pick<ImageData, 'data' | 'width' | 'height'>): Analysis {
  const same = (i: number, j: number) =>
    Math.abs(data[i] - data[j]) < 11 && Math.abs(data[i + 1] - data[j + 1]) < 11 && Math.abs(data[i + 2] - data[j + 2]) < 11;
  const flatCol = (x: number) => {
    for (let y = 1; y < h; y++) if (!same((y * w + x) * 4, x * 4)) return false;
    return true;
  };
  // Outer edge ignored so a panel border or scrollbar does not make every row look busy.
  const edge = Math.min(Math.max(4, Math.round(w * 0.015)), w >> 2);
  const flatRow = (y: number) => {
    const ref = (y * w + edge) * 4;
    for (let x = edge + 1; x < w - edge; x++) if (!same((y * w + x) * 4, ref)) return false;
    return true;
  };

  let left = 0, right = w;
  while (left < w && flatCol(left)) left++;
  if (left === w) left = 0;
  else while (flatCol(right - 1)) right--;

  const runs: Run[] = [];
  for (let y = 0, start = -1; y <= h; y++) {
    const flat = y < h && flatRow(y);
    if (flat && start < 0) start = y;
    if (!flat && start >= 0) { runs.push([start, y]); start = -1; }
  }
  let top = 0, bottom = h;
  if (runs.length && !(runs[0][0] === 0 && runs[0][1] === h)) {
    if (runs[0][0] === 0) top = runs[0][1];
    const last = runs[runs.length - 1];
    if (last[1] === h) bottom = last[0];
  }
  const gaps = runs.filter(r => r[0] > top && r[1] < bottom && r[1] - r[0] > 2);
  const big = runs.reduce<Run>((m, r) => (r[1] - r[0] > m[1] - m[0] ? r : m), [0, 0]);
  const p = (((big[0] + big[1]) >> 1) * w + (w >> 1)) * 4;
  return { left, right, top, bottom, gaps, fill: big[1] ? `rgb(${data[p]},${data[p + 1]},${data[p + 2]})` : '#fff' };
}

/** Left card = top..a, right card = b..bottom. Rows between b and a repeat on both, to even the heights. */
export function suggestCuts({ top, bottom, gaps }: Analysis): Cuts {
  const mid = Math.round((top + bottom) / 2), h = bottom - top;
  let best: Cuts = { a: mid, b: mid }, low = Infinity;
  const max = Math.max(...gaps.map(g => g[1] - g[0]));
  gaps.forEach((ga, i) => gaps.slice(0, i + 1).forEach(gb => {
    const a = ga[0], b = gb[1];
    // Wide gaps sit between settings, narrow ones between a label and its field.
    const narrow = 2 - (ga[1] - ga[0]) / max - (gb[1] - gb[0]) / max;
    const cost = Math.abs(a - top - (bottom - b)) / h + (Math.max(0, a - b) / h) * 0.5 + narrow * 0.1;
    if (cost < low) { low = cost; best = { a, b }; }
  }));
  return best;
}

export const isSplit = ({ shots, mode }: Item) =>
  shots.length === 1 && (mode === 'two' || (mode === 'auto' && (shots[0].bottom - shots[0].top) / (shots[0].right - shots[0].left) > TOO_LONG));

const slug = (t: string) => t.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const hasName = (it: Item) => slug(it.tab) !== '';
export const fileName = (it: Item) => it.prefix.replace(/[\\/:*?"<>|]/g, '') + slug(it.tab) + '.webp';
/** "LinkedIn Page Jobs" gives "linked-in-page-jobs-". */
export const prefixFor = (widget: string) => {
  const s = slug(widget.replace(/linkedin/gi, 'linked in').replace(/\bwidget\b/gi, ''));
  return s && s + '-';
};
export const copyText = (it: Item, n: number) => `${n}. ${it.tab}\n${it.title}\n${it.description}`;

export function draw(it: Item, canvas: HTMLCanvasElement, bg: CanvasImageSource, { radius, margin, gap, pad }: Style) {
  const c = canvas.getContext('2d')!;
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'high';
  c.drawImage(bg, 0, 0, W, H);

  const [first] = it.shots;
  const ranges = isSplit(it)
    ? [{ s: first, y0: first.top, y1: it.cuts.a }, { s: first, y0: it.cuts.b, y1: first.bottom }]
    : it.shots.map(s => ({ s, y0: s.top, y1: s.bottom }));
  const parts = ranges.map(({ s, y0, y1 }) => ({ s, y0, w: s.right - s.left, h: y1 - y0 }));
  const gaps = gap * (parts.length - 1);
  const maxW = (W - 2 * margin - gaps) / parts.length - 2 * pad, maxH = H - 2 * margin - 2 * pad;
  let scales = parts.map(p => Math.min(maxW / p.w, maxH / p.h));
  if (it.shots.length === 1) scales = scales.map(() => Math.min(...scales)); // halves of one screenshot keep one text size

  const cardH = Math.max(...parts.map((p, i) => p.h * scales[i])) + 2 * pad;
  const y = (H - cardH) / 2;
  let x = (W - parts.reduce((n, p, i) => n + p.w * scales[i] + 2 * pad, gaps)) / 2;
  parts.forEach((p, i) => {
    const k = scales[i], cardW = p.w * k + 2 * pad;
    c.save();
    c.beginPath();
    c.roundRect(x, y, cardW, cardH, radius);
    c.clip();
    c.fillStyle = p.s.fill;
    c.fillRect(x, y, cardW, cardH);
    c.drawImage(p.s.canvas, p.s.left, p.y0, p.w, p.h, x + pad, y + pad, p.w * k, p.h * k);
    c.restore();
    x += cardW + gap;
  });
}

let nextId = 1;
export const newItem = (shot: Shot, d: Details = {}): Item => ({
  id: nextId++, shots: [shot], mode: 'auto', cuts: suggestCuts(shot),
  prefix: '', tab: '', widget: '', settings: [], variant: 0, title: '', description: '', ...d,
});

export async function loadItem(file: Blob, details?: Details): Promise<Item> {
  const bmp = await createImageBitmap(file);
  const canvas = Object.assign(document.createElement('canvas'), { width: bmp.width, height: bmp.height });
  const c = canvas.getContext('2d', { willReadFrequently: true })!;
  c.fillStyle = '#fff';
  c.fillRect(0, 0, bmp.width, bmp.height);
  c.drawImage(bmp, 0, 0);
  return newItem({ canvas, url: canvas.toDataURL(), ...analyze(c.getImageData(0, 0, bmp.width, bmp.height)) }, details);
}
/** Tab name from a dropped file, unless it is a generic screenshot name. */
export const tabFromFile = (name: string) => {
  const base = name.replace(/\.\w+$/, '');
  return /^(image|screenshot|screen shot|capture|snip|untitled|\d)/i.test(base) ? '' : base;
};

/** Returns false when the browser cannot encode WebP. */
export async function download(it: Item, bg: CanvasImageSource, style: Style) {
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
  draw(it, canvas, bg, style);
  const blob = await new Promise<Blob | null>(r => canvas.toBlob(r, 'image/webp', 0.95));
  if (blob?.type !== 'image/webp') return false;
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: fileName(it) });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  return true;
}
