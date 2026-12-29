import type { Setting } from './writer';

export const W = 3750, H = 1963;
const TOO_LONG = 1.8; // height / width above which Auto splits

export type Style = { radius: number; margin: number; gap: number; pad: number };
export const DEFAULTS: Style = { radius: 58, margin: 130, gap: 130, pad: 60 };

type Run = [start: number, end: number];
export type Analysis = { left: number; right: number; top: number; bottom: number; gaps: Run[]; fill: string };
// `original` is the screenshot before any editing. The two addresses are made again each time the app opens.
export type Shot = Analysis & { blob: Blob; thumb: Blob; original?: Blob; measure?: number; width: number; height: number; url: string; thumbUrl: string };
export type Cut = { a: number; b: number }; // one card ends at a, the next starts at b
export type Mode = 'auto' | 'one' | 'two';
export type Item = {
  id: string; shots: Shot[]; mode: Mode; cuts: Cut[]; // one fewer than the number of cards
  prefix: string; tab: string; widget: string;
  settings: Setting[]; // read from the panel, used to write the copy
  variant: number; // which version of the copy comes next
  title: string; description: string;
  added?: string; // the title it was added to the SociableKIT admin with
};
type Details = Partial<Pick<Item, 'prefix' | 'tab' | 'widget' | 'settings' | 'title' | 'description' | 'variant'>>;

/** Raise this when `analyze` changes, so saved screenshots are measured again. */
export const MEASURE = 2;

/** Finds content bounds and the blank rows where a cut cannot clip anything. */
export function analyze({ data, width: w, height: h }: Pick<ImageData, 'data' | 'width' | 'height'>): Analysis {
  const same = (i: number, j: number) =>
    Math.abs(data[i] - data[j]) < 11 && Math.abs(data[i + 1] - data[j + 1]) < 11 && Math.abs(data[i + 2] - data[j + 2]) < 11;
  // Outer edge ignored so a panel border does not make every row look busy.
  const edge = Math.min(Math.max(4, Math.round(w * 0.015)), w >> 2);

  /** Where the most common color of a column first appears. */
  const common = (x: number) => {
    const seen = new Map<number, { n: number; at: number }>();
    let best = { n: 0, at: x * 4 };
    for (let y = 0; y < h; y++) {
      const at = (y * w + x) * 4, key = (data[at] << 16) | (data[at + 1] << 8) | data[at + 2];
      const c = seen.get(key) ?? { n: 0, at };
      c.n++;
      seen.set(key, c);
      if (c.n > best.n) best = c;
    }
    return best.at;
  };
  /** Width of a scrollbar or border line along one side, 0 when there is none. */
  const strip = (right: boolean) => {
    if (h < w / 2) return 0;
    const bg = common(right ? edge : w - 1 - edge), limit = Math.max(3, Math.round(w * 0.05));
    let start = -1, tall = 0;
    for (let d = 0; d <= limit; d++) {
      const x = right ? w - 1 - d : d;
      let busy = 0, run = 0, longest = 0;
      for (let y = 0; y < h; y++) {
        if (same((y * w + x) * 4, bg)) run = 0;
        else { busy++; longest = Math.max(longest, ++run); }
      }
      if (busy > h * 0.05) { // more than a few divider lines crossing it
        if (start < 0) { if (d > edge) return 0; start = d; }
        tall = Math.max(tall, longest);
      } else if (start >= 0) return tall > h * 0.15 && tall > (d - start) * 3 ? d : 0;
    }
    return 0;
  };
  const sl = strip(false), sr = strip(true);
  // Lines on both sides are a frame around the content, already even.
  const x0 = sl && !sr ? sl : 0, x1 = sr && !sl ? w - sr : w;

  const flatRow = (y: number) => {
    const ref = (y * w + x0 + edge) * 4;
    for (let x = x0 + edge + 1; x < x1 - edge; x++) if (!same((y * w + x) * 4, ref)) return false;
    return true;
  };
  const runs: Run[] = [], busyRows: number[] = [];
  for (let y = 0, start = -1; y <= h; y++) {
    const flat = y < h && flatRow(y);
    if (y < h && !flat) busyRows.push(y);
    if (flat && start < 0) start = y;
    if (!flat && start >= 0) { runs.push([start, y]); start = -1; }
  }
  let top = 0, bottom = h;
  if (busyRows.length) { top = busyRows[0]; bottom = busyRows[busyRows.length - 1] + 1; }
  const gaps = runs.filter(r => r[0] > top && r[1] < bottom && r[1] - r[0] > 2);
  const big = runs.reduce<Run>((m, r) => (r[1] - r[0] > m[1] - m[0] ? r : m), [0, 0]);
  const p = big[1] ? (((big[0] + big[1]) >> 1) * w + ((x0 + x1) >> 1)) * 4 : common(edge);

  // Full-width divider lines are flat rows, so they do not hide uneven space at the sides.
  const blankCol = (x: number) => busyRows.every(y => {
    const at = (y * w + x) * 4, l = (y * w + x0 + edge) * 4;
    return same(at, p) || (same(at, l) && same(l, (y * w + x1 - 1 - edge) * 4)); // second part: a colored band
  });
  let left = x0, right = x1;
  while (left < x1 && blankCol(left)) left++;
  if (left === x1) left = x0;
  else while (blankCol(right - 1)) right--;
  return { left, right, top, bottom, gaps, fill: `rgb(${data[p]},${data[p + 1]},${data[p + 2]})` };
}

/** Where to cut for this many cards. Some rows repeat on two cards, to even the heights. */
export function suggestCuts(s: Analysis, cards = 2): Cut[] {
  if (cards === 2) return [cutInTwo(s)];
  const { top, bottom, gaps } = s, each = (bottom - top) / cards;
  if (gaps.length < cards - 1) return Array.from({ length: cards - 1 }, (_, i) => { const y = Math.round(top + each * (i + 1)); return { a: y, b: y }; });
  // Choose the blank gaps that give the most even cards. best[g] = cheapest way for the current card to end at gap g.
  const widest = Math.max(...gaps.map(g => g[1] - g[0]));
  const cost = (from: number, to: number) => ((to - from) / each - 1) ** 2;
  let best = gaps.map((g, i) => ({ cost: cost(top, g[0]), path: [i] }));
  for (let n = 2; n < cards; n++) best = gaps.map((g, i) => {
    let low = { cost: Infinity, path: [] as number[] };
    for (let j = 0; j < i; j++) { const c = best[j].cost + cost(gaps[j][1], g[0]); if (c < low.cost) low = { cost: c, path: [...best[j].path, i] }; }
    return low;
  });
  // Wide gaps sit between settings, narrow ones between a label and its field.
  const total = best.map((x, i) => x.cost + cost(gaps[i][1], bottom) + x.path.reduce((n, g) => n + 0.1 * (1 - (gaps[g][1] - gaps[g][0]) / widest), 0));
  const cuts = best[total.indexOf(Math.min(...total))].path.map(i => ({ a: gaps[i][0], b: gaps[i][1] }));
  // Fill shorter cards with rows from the card before, or after for the first one.
  const start = (i: number) => (i ? cuts[i - 1].b : top), end = (i: number) => cuts[i]?.a ?? bottom;
  const tallest = Math.max(...Array.from({ length: cards }, (_, i) => end(i) - start(i)));
  for (let i = cards - 1; i > 0; i--) cuts[i - 1].b = gaps.map(g => g[1]).find(b => b > start(i - 1) && b <= cuts[i - 1].b && end(i) - b <= tallest) ?? cuts[i - 1].b;
  cuts[0].a = gaps.map(g => g[0]).filter(a => a >= cuts[0].a && a < end(1) && a - top <= tallest).pop() ?? cuts[0].a;
  return cuts;
}
function cutInTwo({ top, bottom, gaps }: Analysis): Cut {
  const mid = Math.round((top + bottom) / 2), h = bottom - top;
  let best: Cut = { a: mid, b: mid }, low = Infinity;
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
/** File names for a set of images, numbered when two would be the same. */
export function uniqueNames(items: Item[]) {
  const used = new Set<string>();
  return items.map(it => {
    const full = fileName(it);
    let name = full;
    for (let n = 2; used.has(name); n++) name = full.replace(/\.webp$/, `-${n}.webp`);
    used.add(name);
    return name;
  });
}
export const folderOf = (it: Item) => it.widget || 'My screenshots';
export const copyText = (it: Item, n: number) => `${n}. ${it.tab}\n${it.title}\n${it.description}`;

/** `images` are the decoded shots of this item, in the same order. */
export function draw(it: Item, images: ImageBitmap[], canvas: HTMLCanvasElement, bg: CanvasImageSource, { radius, margin, gap, pad }: Style) {
  const c = canvas.getContext('2d')!;
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'high';
  c.drawImage(bg, 0, 0, W, H);

  const [first] = it.shots;
  const inGap = (y: number) => first.gaps.find(g => y >= g[0] && y <= g[1]); // blank rows beside a cut are left out
  const ranges = isSplit(it)
    ? [...it.cuts, undefined].map((cut, i) => {
      const from = it.cuts[i - 1]?.b ?? first.top, to = cut?.a ?? first.bottom;
      return { s: first, y0: inGap(from)?.[1] ?? from, y1: inGap(to)?.[0] ?? to };
    })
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
    c.drawImage(images[it.shots.indexOf(p.s)], p.s.left, p.y0, p.w, p.h, x + pad, y + (cardH - p.h * k) / 2, p.w * k, p.h * k);
    c.restore();
    x += cardW + gap;
  });
}

export const newItem = (shot: Shot, d: Details = {}): Item => ({
  id: crypto.randomUUID(), shots: [shot], mode: 'auto', cuts: suggestCuts(shot),
  prefix: '', tab: '', widget: '', settings: [], variant: 0, title: '', description: '', ...d,
});

/* ---------- images ---------- */
const blank = (width: number, height: number) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(width)), height: Math.max(1, Math.round(height)) });
const png = (c: HTMLCanvasElement) => new Promise<Blob>((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('Could not save the image.'))), 'image/png'));

export async function toCanvas(file: Blob) {
  const bmp = await createImageBitmap(file), canvas = blank(bmp.width, bmp.height);
  const c = canvas.getContext('2d', { willReadFrequently: true })!;
  c.fillStyle = '#fff';
  c.fillRect(0, 0, bmp.width, bmp.height);
  c.drawImage(bmp, 0, 0);
  bmp.close();
  return canvas;
}
export const analyzeCanvas = (c: HTMLCanvasElement) => analyze(c.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, c.width, c.height));

export async function makeShot(canvas: HTMLCanvasElement, original?: Blob): Promise<Shot> {
  const k = Math.min(1, 300 / canvas.width), small = blank(canvas.width * k, canvas.height * k);
  const c = small.getContext('2d')!;
  c.imageSmoothingQuality = 'high';
  c.drawImage(canvas, 0, 0, small.width, small.height);
  const [blob, thumb] = await Promise.all([png(canvas), png(small)]);
  // ponytail: these addresses live until the app closes, revoke them if long sessions use too much memory
  return { ...analyzeCanvas(canvas), measure: MEASURE, blob, thumb, original, width: canvas.width, height: canvas.height, url: URL.createObjectURL(blob), thumbUrl: URL.createObjectURL(thumb) };
}
export const loadItem = async (file: Blob, details?: Details) => newItem(await makeShot(await toCanvas(file)), details);
/** Measures screenshots saved by an older version again. Cuts the user moved stay. */
export async function remeasure(saved: Item): Promise<Item> {
  const it = Array.isArray(saved.cuts) ? saved : { ...saved, cuts: [saved.cuts as Cut] }; // before 1.4 there was always one cut
  if (it.shots.every(s => s.measure === MEASURE)) return it;
  const shots = await Promise.all(it.shots.map(async s => ({ ...s, ...analyzeCanvas(await toCanvas(s.blob)), measure: MEASURE })));
  const cards = it.cuts.length + 1, moved = JSON.stringify(suggestCuts(it.shots[0], cards)) !== JSON.stringify(it.cuts);
  return { ...it, shots, cuts: moved ? it.cuts : suggestCuts(shots[0], cards) };
}
export const loadImages = (shots: Shot[]) => Promise.all(shots.map(s => createImageBitmap(s.blob)));

/* ---------- editing ---------- */
export type Rect = { x: number; y: number; w: number; h: number };

/** Grows a selection to whole rows, cutting only in blank gaps, so no text or box is left in half. Rows barely touched stay. */
export function snapRows(y0: number, y1: number, gaps: Run[], height: number): [number, number] {
  const stops = [0, ...gaps.map(g => Math.round((g[0] + g[1]) / 2)), height];
  const row = (y: number) => {
    const i = Math.max(1, stops.findIndex(s => s > y)), k = y >= height ? stops.length - 1 : i;
    return { top: stops[k - 1], bottom: stops[k], part: (y - stops[k - 1]) / (stops[k] - stops[k - 1]) };
  };
  const first = row(y0), last = row(y1);
  const a = first.part > 0.75 ? first.bottom : first.top, b = last.part < 0.25 ? last.top : last.bottom;
  if (b > a) return [a, b];
  const only = row((y0 + y1) / 2); // a small selection inside one row takes that row
  return [only.top, only.bottom];
}
const paint = (w: number, h: number, fn: (c: CanvasRenderingContext2D) => void) => {
  const out = blank(w, h);
  fn(out.getContext('2d', { willReadFrequently: true })!);
  return out;
};
export const cropTo = (src: HTMLCanvasElement, r: Rect) => paint(r.w, r.h, c => c.drawImage(src, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h));
export const removeRows = (src: HTMLCanvasElement, y0: number, y1: number) => paint(src.width, src.height - (y1 - y0), c => {
  if (y0 > 0) c.drawImage(src, 0, 0, src.width, y0, 0, 0, src.width, y0);
  if (y1 < src.height) c.drawImage(src, 0, y1, src.width, src.height - y1, 0, y0, src.width, src.height - y1);
});
/** Hides an area with the color found at its corner, so it blends into the background. */
export const coverArea = (src: HTMLCanvasElement, r: Rect) => paint(src.width, src.height, c => {
  c.drawImage(src, 0, 0);
  const [red, green, blue] = c.getImageData(Math.min(r.x, src.width - 1), Math.min(r.y, src.height - 1), 1, 1).data;
  c.fillStyle = `rgb(${red},${green},${blue})`;
  c.fillRect(r.x, r.y, r.w, r.h);
});

/** Tab name from a dropped file, unless it is a generic screenshot name. */
export const tabFromFile = (name: string) => {
  const base = name.replace(/\.\w+$/, '');
  return /^(image|screenshot|screen shot|capture|snip|untitled|\d)/i.test(base) ? '' : base;
};

/** Returns nothing when the browser cannot encode WebP. */
export async function toWebp(it: Item, bg: CanvasImageSource, style: Style) {
  const canvas = Object.assign(document.createElement('canvas'), { width: W, height: H });
  const images = await loadImages(it.shots);
  draw(it, images, canvas, bg, style);
  images.forEach(i => i.close());
  const blob = await new Promise<Blob | null>(r => canvas.toBlob(r, 'image/webp', 0.95));
  return blob?.type === 'image/webp' ? blob : undefined;
}
export async function download(it: Item, bg: CanvasImageSource, style: Style, name = fileName(it)) {
  const blob = await toWebp(it, bg, style);
  if (!blob) return false;
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  return true;
}
