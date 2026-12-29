import assert from 'node:assert/strict';
import test from 'node:test';
import { hasTitle, readHeading, sameWidget } from './feature.ts';

test('reads which window of the Features page is open', () => {
  assert.deepEqual(readHeading(' Add Feature \u2014 Instagram Profile '), { kind: 'add', widget: 'Instagram Profile' });
  assert.deepEqual(readHeading('Features \u2014 YouTube Playlist (Single Playlist)'), { kind: 'list', widget: 'YouTube Playlist (Single Playlist)' });
  assert.equal(readHeading('Edit Feature \u2014 Instagram Profile').kind, 'other'); // never fill in an existing feature
  assert.equal(readHeading('Delete feature?').kind, 'other');
});

test('finds a title that is already in the list', () => {
  const lines = ['1', 'Your posts, ready to impress on any page.', 'your-posts-ready-to-impress-on-any-page-2', 'Colors that fit. colors-that-fit'];
  assert.ok(hasTitle(lines, 'Your posts, ready to impress on any page'));
  assert.ok(hasTitle(lines, 'Colors that fit.'));
  assert.ok(!hasTitle(lines, 'Your posts'));
  assert.ok(!hasTitle(lines, ''));
});

test('a widget must match by its full name', () => {
  assert.ok(sameWidget('LinkedIn Page Jobs', 'Linkedin page jobs '));
  assert.ok(!sameWidget('LinkedIn Page Jobs', 'LinkedIn Page Posts'));
  assert.ok(!sameWidget('', ''));
});
