import assert from 'node:assert/strict';
import test from 'node:test';
import { deflateRawSync } from 'node:zlib';
import { isUpdate, keywordsOf, linksOf, outline, readCsv, readXlsx, toTopics, unwritten } from './plan.ts';

/** A small .xlsx, to test the reader without a real file. */
function xlsx(files: Record<string, string>) {
  const local: Buffer[] = [], central: Buffer[] = [];
  let at = 0;
  for (const [name, text] of Object.entries(files)) {
    const data = deflateRawSync(text), n = Buffer.from(name), l = Buffer.alloc(30), c = Buffer.alloc(46);
    l.writeUInt32LE(0x04034b50, 0); l.writeUInt16LE(8, 8); l.writeUInt32LE(data.length, 18); l.writeUInt16LE(n.length, 26);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(8, 10); c.writeUInt32LE(data.length, 20); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(at, 42);
    local.push(l, n, data); central.push(c, n); at += 30 + n.length + data.length;
  }
  const dir = Buffer.concat(central), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(Object.keys(files).length, 10); end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(at, 16);
  const all = Buffer.concat([...local, dir, end]);
  return all.buffer.slice(all.byteOffset, all.byteOffset + all.byteLength) as ArrayBuffer;
}

test('reads an Excel file: shared, rich, inline and missing cells', async () => {
  const sheets = await readXlsx(xlsx({
    'xl/sharedStrings.xml': '<sst><si><t>proposed_title</t></si><si><t>brief_angle</t></si><si><r><t>Tips &amp; </t></r><r><t xml:space="preserve">Tricks</t></r></si></sst>',
    'xl/worksheets/sheet1.xml': '<worksheet><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>priority</t></is></c><c r="B1" t="s"><v>0</v></c><c r="D1" t="s"><v>1</v></c></row><row r="2"><c r="A2"><v>1.0</v></c><c r="B2" t="s"><v>2</v></c><c r="C2" s="3"/><c r="D2" t="str"><v>Do it.</v></c></row></sheetData></worksheet>',
  }));
  const [t] = toTopics(sheets);
  assert.deepEqual([t.priority, t.title, t.brief], ['1', 'Tips & Tricks', 'Do it.']);
});

test('reads CSV with quotes, commas and line breaks', () => {
  assert.deepEqual(readCsv('\ufefftitle,brief\r\n"A, ""B""","x\ny"'), [['title', 'brief'], ['A, "B"', 'x\ny']]);
  assert.deepEqual(toTopics([[['nothing', 'here'], ['a', 'b']]]), []);
});

const base = { id: 'x', priority: '1', funnel: 'BOFU', url: '', keyword: 'social wall', secondary: 'what is a social wall (70/70, KD 2); best social wall (150/150)', note: 'Page exists.', cta: '/social-wall/ (then /pricing/)', brief: 'Compare tools. Link to /compare/sociablekit-vs-*/ and reviews/events/jobs.' };
test('outlines use only what the sheet says', () => {
  const fresh = { ...base, action: 'New blog', title: 'Best Social Walls (Compared)' };
  assert.deepEqual(keywordsOf(fresh), ['social wall', 'what is a social wall', 'best social wall']);
  assert.deepEqual(linksOf(fresh).map(l => l.path), ['/social-wall/', '/pricing/']);
  assert.deepEqual(linksOf({ ...fresh, note: 'The /not-built-yet/ page is on hold.' }).map(l => l.path), ['/social-wall/', '/pricing/']);
  assert.deepEqual(keywordsOf({ ...fresh, secondary: 'a (1; news); b' }), ['social wall', 'a', 'b']);
  const o = outline({ ...fresh, note: 'Search Console shows 892 impressions.' });
  assert.doesNotMatch(o.body, /892|Compare tools/); // planning notes stay out of a draft that gets published
  assert.equal(o.title, 'Best Social Walls (Compared)');
  assert.match(o.body, /## What is a social wall\?/);
  assert.ok(unwritten(o.body) > 5);
  const old = { ...base, action: 'Update existing', title: 'Update: Best X Alternatives (title/meta + intro)', url: 'https://www.sociablekit.com/a/' };
  assert.ok(isUpdate(old));
  assert.equal(outline(old).title, 'Best X Alternatives');
  assert.match(outline(old).body, /## Page to update\n\n\[https:\/\/www\.sociablekit\.com\/a\/\]/);
});
