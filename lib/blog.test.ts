import assert from 'node:assert/strict';
import test from 'node:test';
import { BUILDERS, WIDGETS, emptyFields, existingGuide, imagesIn, toHtml, widgetInfo, wordCount, writeBlog, type Pic } from './blog.ts';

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
