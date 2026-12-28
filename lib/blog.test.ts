import assert from 'node:assert/strict';
import test from 'node:test';
import { BUILDERS, WIDGETS, emptyFields, existingGuide, imagesIn, toHtml, widgetInfo, wordCount, writeBlog, type Panel, type Pic } from './blog.ts';

const pics: Pic[] = [{ id: 'aaaa1111', tab: 'Header', description: 'Show or hide the logo.' }, { id: 'bbbb2222', tab: '', description: '' }];
const sound = (d: { title: string; meta: string; body: string }, at: string) => {
  const all = [d.title, d.meta, d.body].join('\n');
  assert.doesNotMatch(all, /undefined|null|NaN|\u2014|\u2013| {2}|\.\.| ,|\ba a\b|\ban an\b/, at);
  assert.doesNotMatch(all, /\ba (?:Instagram|Indeed|Airbnb|Event|iCloud|eBay|X|RSS|HTML|Embed|Elementor)\b|\ban (?:LinkedIn|Google|YouTube|WordPress|Wix)\b/, at);
  assert.ok(d.meta.length <= 160, `${at} meta ${d.meta.length}`);
};

test('every widget, builder and version reads cleanly', () => {
  for (const widget of WIDGETS) for (const builder of Object.keys(BUILDERS)) for (const audience of ['', 'restaurant', 'an event venue']) for (let v = 0; v < 2; v++) {
    const d = writeBlog('howto', { ...emptyFields, widget, builder, audience }, pics, v), at = `${widget} ${builder} ${audience} ${v}`;
    sound(d, at);
    assert.ok(d.title.length <= 75, `${at}: ${d.title}`);
    assert.deepEqual(imagesIn(d.body).sort(), ['aaaa1111', 'bbbb2222'], at);
    assert.ok(wordCount(d.body) > 600, at);
  }
  for (const widget of WIDGETS) for (let v = 0; v < 6; v++) sound(writeBlog('story', { ...emptyFields, client: 'Barcel', about: 'is a snack company.', widget }, pics, v), `${widget} story ${v}`);
});

test('typed details are cleaned up', () => {
  const { body, title } = writeBlog('story', { ...emptyFields, client: ' Acme ', about: 'is a bakery \u2014 since 1990.', place: 'the homepage', widget: 'Instagram Feed Widget', result: 'more visits to the shop' }, []);
  assert.equal(title, 'Acme + SociableKIT');
  assert.match(body, /Acme is a bakery, since 1990\./);
  assert.match(body, /its homepage/);
  assert.match(body, /More visits to the shop\./);
  assert.match(body, /\/instagram-feed-widget\/\)/);
});

test('widgets are recognized the way people type them', () => {
  assert.equal(widgetInfo('linkedin page jobs widget').name, 'LinkedIn Page Jobs');
  assert.equal(widgetInfo('Something New').page, 'https://www.sociablekit.com/widgets/');
  assert.equal(existingGuide({ ...emptyFields, widget: 'Google Reviews', builder: 'Wix' }), 'https://www.sociablekit.com/tutorials/embed-google-reviews-wix/');
  assert.equal(existingGuide({ ...emptyFields, widget: 'Something New' }), '');
});

test('draft text becomes safe HTML', () => {
  const html = toHtml('## A & B\n\n- **one**\n- [two](https://x.com/a)\n\n1. x\n2. y\n\n<img src=x onerror=1> [bad](javascript:1)\n\n![Alt](image:aaaa1111)', (id, alt) => `[${id} ${alt}]`);
  assert.equal(html, '<h2>A &#38; B</h2>\n<ul><li><strong>one</strong></li><li><a href="https://x.com/a">two</a></li></ul>\n<ol><li>x</li><li>y</li></ol>\n<p>&#60;img src=x onerror=1&#62; [bad](javascript:1)</p>\n[aaaa1111 Alt]');
});

test('only real settings are named, word for word', () => {
  const panels: Panel[] = [
    { tab: 'Layout', pic: 'aaaa1111', settings: [{ label: 'Layout *', toggle: false, options: ['Grid', 'Masonry', 'List'] }, { label: 'Corner radius', toggle: false }, { label: '"Load more" button', toggle: true }] },
    { tab: 'Templates', settings: [{ label: 'Grid Default', toggle: false }, { label: 'Bento PRO', toggle: false }] },
  ];
  const f = { ...emptyFields, widget: 'X Profile' };
  const { body } = writeBlog('howto', f, pics, 0, panels);
  assert.match(body, /\*\*Layout:\*\* Layout \(Grid, Masonry, or List\), Corner radius, and "Load more" button\.\n\n!\[X Profile Layout settings in SociableKIT\]\(image:aaaa1111\)/);
  assert.match(body, /various FREE and PRO templates/);
  assert.match(body, /### Which layouts can I use\?\n\nYou can choose Grid, Masonry, or List\./);
  assert.match(body, /Turn on \*\*"Load more" button\*\* in the \*\*Layout\*\* tab/);
  assert.doesNotMatch(body, /columns|search the|moderate|Bento|fonts/i); // not captured, so not claimed
  assert.equal(imagesIn(body).filter(id => id === 'aaaa1111').length, 1);
  sound({ title: '', meta: '', body }, 'panels');
  const story = { ...f, client: 'Acme', about: 'a bakery' };
  assert.match(writeBlog('story', story, [], 0, panels, ['Corner radius', '"Load more" button']).body, /these widget settings: Corner radius and "Load more" button\./);
  assert.doesNotMatch(writeBlog('story', story, [], 0, panels).body, /widget setting/); // nothing ticked, nothing claimed
});
