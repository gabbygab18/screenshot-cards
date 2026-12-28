// Reads a blog plan (.xlsx or .csv) on this computer and turns its rows into topics and outlines. No AI, no upload.
import { SITE } from './blog.ts';

export type Topic = {
  id: string; title: string; done?: boolean;
  priority: string; funnel: string; action: string; keyword: string; secondary: string; url: string; note: string; cta: string; brief: string;
};

/* ---------- spreadsheet ---------- */
const xml = (t: string) => t.replace(/&(?:#x([\da-f]+)|#(\d+)|(lt|gt|quot|apos|amp));/gi, (_, h, d, n) =>
  (h ? String.fromCodePoint(parseInt(h, 16)) : d ? String.fromCodePoint(+d) : ({ lt: '<', gt: '>', quot: '"', apos: "'", amp: '&' } as Record<string, string>)[n.toLowerCase()]));
const texts = (t: string) => [...t.replace(/<(?:\w+:)?rPh\b[\s\S]*?<\/(?:\w+:)?rPh>/g, '').matchAll(/<(?:\w+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?t>/g)].map(m => xml(m[1])).join('');

/** Files inside a zip, read through its central directory. */
async function unzip(buf: ArrayBuffer, want: (name: string) => boolean) {
  const v = new DataView(buf), files = new Map<string, string>();
  let end = buf.byteLength - 22;
  while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error('not a zip');
  for (let i = 0, p = v.getUint32(end + 16, true); i < v.getUint16(end + 10, true); i++) {
    const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), n = v.getUint16(p + 28, true), at = v.getUint32(p + 42, true);
    const name = new TextDecoder().decode(new Uint8Array(buf, p + 46, n));
    p += 46 + n + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
    if (!want(name)) continue;
    const start = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true);
    const body = new Blob([new Uint8Array(buf, start, size)]);
    files.set(name, await new Response(method ? body.stream().pipeThrough(new DecompressionStream('deflate-raw')) : body).text());
  }
  return files;
}

/** Every sheet as rows of text. */
export async function readXlsx(buf: ArrayBuffer): Promise<string[][][]> {
  const files = await unzip(buf, n => /^xl\/(sharedStrings|worksheets\/[^/]+)\.xml$/i.test(n));
  const shared = [...(files.get('xl/sharedStrings.xml') ?? '').matchAll(/<(?:\w+:)?si\b[^>]*>([\s\S]*?)<\/(?:\w+:)?si>/g)].map(m => texts(m[1]));
  const sheets = [...files].filter(([n]) => n.includes('worksheets/')).sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true }));
  return sheets.map(([, s]) => [...s.matchAll(/<(?:\w+:)?row\b[^>]*?(?:\/>|>([\s\S]*?)<\/(?:\w+:)?row>)/g)].map(r => {
    const row: string[] = [];
    for (const [, attrs, inner = ''] of (r[1] ?? '').matchAll(/<(?:\w+:)?c\b((?:[^>"]|"[^"]*")*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g)) {
      const ref = attrs.match(/\br="([A-Z]+)/)?.[1], type = attrs.match(/\bt="(\w+)"/)?.[1];
      const col = ref ? [...ref].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1 : row.length;
      const value = xml(inner.match(/<(?:\w+:)?v(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?v>/)?.[1] ?? '');
      row[col] = (type === 's' ? shared[+value] ?? '' : type === 'inlineStr' ? texts(inner) : value).trim();
    }
    return Array.from(row, c => c ?? '');
  }));
}

export function readCsv(text: string): string[][] {
  const rows: string[][] = [[]];
  const src = text.replace(/^\ufeff/, ''), sep = (src.split('\n')[0].match(/[,;\t]/) ?? [','])[0];
  let cell = '', quoted = false;
  const push = () => { rows[rows.length - 1].push(cell.trim()); cell = ''; };
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) { if (c !== '"') cell += c; else if (src[i + 1] === '"') { cell += c; i++; } else quoted = false; }
    else if (c === '"') quoted = true;
    else if (c === sep) push();
    else if (c === '\n') { push(); rows.push([]); }
    else if (c !== '\r') cell += c;
  }
  push();
  return rows;
}

/* ---------- topics ---------- */
const COLUMNS: Record<Exclude<keyof Topic, 'id' | 'done'>, string[]> = {
  title: ['proposed title', 'blog title', 'title', 'topic'], priority: ['priority', 'no', '#'], funnel: ['funnel stage', 'funnel', 'stage'],
  action: ['action', 'type', 'status'], keyword: ['target keyword', 'primary keyword', 'main keyword', 'keyword'], secondary: ['secondary keywords', 'secondary keyword', 'related keywords'],
  url: ['existing url', 'url', 'page url'], note: ['cannibalization note', 'notes', 'note'], cta: ['primary cta target', 'cta target', 'cta', 'internal links'], brief: ['brief angle', 'brief', 'angle', 'description'],
};
const norm = (t: string) => t.toLowerCase().replace(/[_\s]+/g, ' ').trim();

/** Finds the first table with a title column. Empty when there is none. */
export function toTopics(sheets: string[][][]): Topic[] {
  for (const rows of sheets) for (let h = 0; h < Math.min(rows.length, 15); h++) {
    const head = rows[h].map(norm);
    const col = Object.fromEntries(Object.entries(COLUMNS).map(([k, names]) => [k, names.map(n => head.indexOf(n)).find(i => i >= 0) ?? -1])) as Record<keyof typeof COLUMNS, number>;
    if (col.title < 0 || head.filter(Boolean).length < 2) continue;
    const list = rows.slice(h + 1).map(r => {
      const get = (k: keyof typeof COLUMNS) => (r[col[k]] ?? '').trim();
      const url = get('url');
      return { id: norm(get('title')), title: get('title'), priority: get('priority').replace(/\.0$/, ''), funnel: get('funnel'), action: get('action'), keyword: get('keyword'),
        secondary: get('secondary'), url: /^https?:\/\//.test(url) ? url : '', note: get('note'), cta: get('cta'), brief: get('brief') };
    }).filter(t => t.title);
    if (list.length) return [...new Map(list.map(t => [t.id, t])).values()];
  }
  return [];
}
export async function readPlan(file: File): Promise<Topic[]> {
  if (/\.csv$/i.test(file.name)) return toTopics([readCsv(await file.text())]);
  return toTopics(await readXlsx(await file.arrayBuffer()));
}

export const isUpdate = (t: Topic) => /update/i.test(t.action) || /^update\b/i.test(t.title);
/** Keywords without the search numbers in brackets. */
export const keywordsOf = (t: Topic) => [t.keyword, ...t.secondary.split('\n')].flatMap(k => k.replace(/\s*\([^)]*\)\s*/g, ' ').split(';')).map(k => k.trim()).filter(Boolean);
/** Pages of sociablekit.com named in the sheet. Patterns with * are not real pages. */
export function linksOf(t: Topic) {
  const text = [t.cta, t.brief, t.note].flatMap(sentences).filter(s => !/\b(on hold|idea|later)\b/i.test(s)); // pages that may not exist yet
  const found = text.flatMap(s => s.match(/(?<![\w*/.-])\/[a-z0-9-]+(?:\/[a-z0-9-]+)*\/(?![\w*-])/gi) ?? []);
  return [...new Set(found)].map(path => ({ path, url: SITE + path, name: path.split('/').filter(Boolean).pop()!.split('-').map(w => w[0].toUpperCase() + w.slice(1)).join(' ') }));
}

/* ---------- outline ---------- */
const todo = (t: string) => `[Write: ${t.replace(/[[\]]/g, '')}]`;
const bullets = (l: string[]) => l.map(x => `- ${x}`).join('\n');
const isQuestion = (k: string) => /^(what|how|why|which|who|when|where|is|are|can|do|does|should)\b/i.test(k);
const question = (k: string) => `${k[0].toUpperCase()}${k.slice(1).replace(/\?$/, '')}?`;
const sentences = (t: string) => t.split(/(?<=[.!?])\s+(?=[A-Z'"])/).map(s => s.trim().replace(/\s*[\u2014\u2013]\s*/g, ', ')).filter(Boolean);

/** The structure of SociableKIT's posts, filled only with what the sheet says. Everything else is marked [Write: ...]. */
export function outline(t: Topic): { title: string; meta: string; body: string } {
  const links = linksOf(t), brief = sentences(t.brief), words = keywordsOf(t);
  const linkList = links.length ? bullets(links.map(l => `[${l.name}](${l.url})`)) : '';
  if (isUpdate(t)) {
    const title = t.title.replace(/^update\s*:?\s*/i, '').replace(/\s*\([^()]*\)\s*$/, (m: string) => (/\b(add|title|retitle|refresh|intro)\b/i.test(m) ? '' : m));
    return { title, meta: '', body: [
      '## Page to update', t.url ? `[${t.url}](${t.url})` : todo('address of the page'),
      ...(brief.length ? ['## What to change', bullets(brief)] : []),
      ...(words.length ? ['## Keywords to cover', bullets(words)] : []),
      ...(linkList ? ['## Pages to link to', linkList] : []),
      '## New introduction', todo(`answer "${words[0] ?? title}" in the first two sentences`),
      '## New or updated sections', todo('the sections listed under What to change'),
    ].join('\n\n') };
  }
  const main = words[0] ?? t.title, ofType = (re: RegExp) => re.test(t.title);
  const middle = ofType(/\b(vs|versus|difference)\b/i)
    ? ['## Quick comparison', todo('one row or bullet for each option: what it is, best use, where it shows'), '## When to choose each one', todo('one short section for each option')]
    : ofType(/\b(best|alternatives|tools|compared)\b/i)
      ? ['## Compared at a glance', todo('free plan, starting price and best use of each tool, with the date you checked the prices'), '## The options', todo('one section for each tool: what it does, "Best for" and "Watch out for"'), '## How to choose', todo('which option fits which need')]
      : ofType(/\bhow to\b/i)
        ? ['## What you need', todo('accounts, plan and equipment'), '## Step by step', '1. [Write: first step]\n2. [Write: next step]\n3. [Write: last step]', '## Tips', todo('what to check before going live')]
        : ['## Types and examples', todo('one short section for each type, with a real example'), '## How to choose', todo('which option fits which need')];
  const asked = [...new Set(words.filter(isQuestion).map(question))], define = asked.find(q => /^what (is|are)\b/i.test(q));
  return { title: t.title, meta: '', body: [
    todo(`answer "${main}" in the first two sentences, then name SociableKIT`),
    todo('what this guide covers and who it is for'),
    `## ${define ?? 'What is it?'}`, todo('a plain definition in one or two short paragraphs'),
    ...middle,
    '## Frequently asked questions',
    ...asked.filter(q => q !== define).flatMap(q => [`### ${q}`, todo('answer in one to three sentences')]),
    todo('add questions until there are 5 to 7, each with a short answer'),
    '## Conclusion', todo('the main advice in two or three sentences'),
    ...(linkList ? ['## Pages to link to (move these into the text)', linkList] : []),
    '## Want more?', `Subscribe to our [weekly newsletter](${SITE}/newsletter/) for insightful tips and strategies to elevate your project. Keep up with the latest trends and advice by signing up here.`,
    '## This Should Help!', 'We hope this guide was helpful. Feel free to share it with someone who might need it!',
  ].join('\n\n') };
}
export const unwritten = (body: string) => (body.match(/\[Write: /g) ?? []).length;
