import assert from 'node:assert/strict';
import test from 'node:test';
import { toHtml, wordCount } from './blog.ts';
import type { Topic } from './plan.ts';
import { writeTopic } from './topics.ts';

const topic = (title: string, keyword = '', action = 'New blog'): Topic => ({ id: title, title, keyword, action, priority: '', funnel: '', secondary: '', url: '', note: '', cta: '', brief: '' });
const TITLES = ['Best Social Media Aggregators and Social Wall Tools in 2026 (Compared)', ...['Elfsight', 'Tagembed', 'Taggbox', 'Flockler', 'Curator.io', 'Juicer', 'EmbedSocial', 'Walls.io', 'Smash Balloon', 'Everwall'].map(n => `Update: Best ${n} Alternatives (title/meta + intro)`),
  'Update: Elfsight: Is It the Best Widget Tool?', 'Flockler pricing', 'Walls.io review', 'Social Media Wall for Events: How to Run a Live Hashtag Wall (Free Options)', 'How to Show a Social Media Wall on a TV or Digital Signage Screen', 'Social Proof Widgets for Your Website: Types, Examples and How to Choose',
  'Update: Social media feeds on websites: 20 examples', "Social Media Aggregator vs Social Wall vs Social Feed Widget: What's the Difference?", 'Update: How to Add a Social Media Wall to Your Website (2026 Guide)', 'Update: Add Social Media Feed to WordPress tutorial'];

test('known topics get a full draft in the house format', () => {
  const seen = new Set<string>();
  for (const t of TITLES) {
    const d = writeTopic(topic(t)), all = `${d.title}\n${d.meta}\n${d.body}`;
    assert.doesNotMatch(all, /\[Write: |undefined|null|\u2014|\u2013|[^|] {2}|start(?:s)? (?:at|from) varies|\.\.|, \.|,,/, t);
    assert.ok(d.title.length <= 65, `${d.title} ${d.title.length}`);
    assert.ok(d.meta.length >= 95 && d.meta.length <= 160, `${t}: meta ${d.meta.length}`);
    assert.ok(wordCount(d.body) > 350, `${t}: ${wordCount(d.body)} words`);
    for (const h of ['## Frequently asked questions', '## Conclusion', '## Want more?', '## This Should Help!']) assert.ok(d.body.includes(h), `${t} ${h}`);
    const html = toHtml(d.body, () => '');
    assert.doesNotMatch(html, /\*\*|\]\(|<p>\|/, t); // every table, link and bold part is understood
    seen.add(d.title);
  }
  assert.equal(seen.size, TITLES.length);
});

test('a tool is never listed as its own alternative', () => {
  const { body } = writeTopic(topic('Best Elfsight Alternatives'));
  assert.doesNotMatch(body, /### \d+\. Elfsight/);
  assert.match(body, /Curator, EmbedSocial and Juicer also have free plans/);
});

test('unknown topics keep the outline instead of guessing', () => {
  assert.match(writeTopic(topic('How to bake bread')).body, /\[Write: /);
});
