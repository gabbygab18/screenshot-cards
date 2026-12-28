import assert from 'node:assert/strict';
import test from 'node:test';
import { phrase, writeCopy } from './writer.ts';

const TABS = ['Basic', 'Templates', 'Colors', 'Fonts', 'CSS', 'Texts', 'Buttons', 'Carousel', 'Moderation', 'Popup', 'Header', 'Layout', 'Reviews', 'Post Card', 'Badge', 'Date Badge', 'Event Card',
  'Video Card', 'Toolbar', 'Profile', 'Tabs', 'Review Card', 'Post', 'Calendar', 'Job Card', 'Offline', 'Control Bar', 'Photos', 'Month View', 'Stories', 'Your content', 'Collect',
  'Submitted reviews', 'Summary', 'Details', 'Playlist View', 'Open Album', 'Showcase Page', 'About', 'Comments', 'Widget preview', 'job-card', 'Something New'];
const SETTINGS = ['Description', 'Location', 'Show "Load more" button', 'Card shadow', 'Google logo'].map(label => ({ label, toggle: true }))
  .concat(['Corner radius', 'Date format', 'Posts to show at first', 'Characters before "Read more"', 'Turn off the popup'].map(label => ({ label, toggle: false })));

test('every tab and version follows the house format', () => {
  for (const widget of ['LinkedIn Page Jobs', 'Google Reviews', 'Content Aggregator', '']) for (const tab of TABS) for (const settings of [SETTINGS, []]) for (let v = 0; v < 12; v++) {
    const { title, description } = writeCopy({ widget, tab, settings }, v), at = `${widget} / ${tab} / ${v}: ${title} ${description}`;
    assert.doesNotMatch(title + description, /[\u2014{}]|undefined| {2}|\.\./, at);
    assert.match(title, /^[A-Z].*\.$/, at);
    assert.ok(title.split(' ').length <= 7, at);
    const sentences = description.match(/[.!?](\s|$)/g)!.length, words = description.split(' ').length;
    assert.ok(sentences >= 2 && sentences <= 3, at);
    assert.ok(words >= 18 && words <= 55, `${words} words, ${at}`);
  }
});

test('labels become natural words', () => {
  assert.equal(phrase('Show "Load more" button'), 'Load More button');
  assert.equal(phrase('Google logo'), 'Google logo');
  assert.equal(phrase('Jobs to show at first', 'jobs'), 'number of jobs');
  assert.equal(phrase('Turn off the popup'), '');
});

test('rewriting gives a different version', () => {
  const input = { widget: 'LinkedIn Page Jobs', tab: 'Buttons', settings: [] };
  assert.notEqual(writeCopy(input, 0).title, writeCopy(input, 1).title);
});

test('templates mention FREE and PRO only when the widget has both', () => {
  const copy = (...labels: string[]) => writeCopy({ widget: 'LinkedIn Page Jobs', tab: 'Templates', settings: labels.map(label => ({ label, toggle: false })) }).description;
  assert.match(copy('Grid Default', 'Masonry PRO'), /^Choose from various FREE and PRO templates/);
  assert.doesNotMatch(copy('Grid Default', 'Masonry PRO'), /Grid|Masonry/);
  assert.match(copy('Grid', 'Masonry'), /^Choose from various templates/);
});
