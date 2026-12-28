// Writes landing page copy on this computer: approved patterns per tab, filled with the settings read from the panel.
export type Setting = { label: string; toggle: boolean; options?: string[] };
export type Copy = { title: string; description: string };

/**
 * {items}/{item} = what the widget shows. {all} = every setting, {on} = things you can show or hide, {rest} = the others,
 * {tier} = FREE and PRO when a widget has both kinds of template.
 * `lead` is used when its placeholders can be filled, otherwise `plain`.
 */
type Pattern = { match: RegExp; titles: string[]; lead?: string[]; plain: string; ends: string[] };

const SHOW = ['Show or hide the {on}, then fine tune the {rest}.', 'Show or hide the {on}.', 'Control the {rest}.'];
const SET = ['Set the {all}.'];

const PATTERNS: Pattern[] = [
  { match: /^widget preview$/, titles: ['Made to belong on your website.', 'Your {items}. Beautifully at home.', 'It looks like you built it.'],
    plain: 'Bring your {items} to your website in a widget designed around your brand.',
    ends: ['Visitors get the content they came for, and your page gets a polished new reason to stay.', 'Everything feels like part of your site, from the first look to the last scroll.'] },
  { match: /^basic$/, titles: ['Up and running, beautifully fast.', 'A simple start to something great.', 'Connect it. Name it. Done.'],
    plain: 'Name your widget and choose the source it shows. The essentials sit together in one clear place.',
    ends: ['Spend less time setting up and more time making it yours.', 'You go from first click to {items} on your website without the guesswork.'] },
  { match: /^templates?$/, titles: ['Looks finished from the start.', 'Pick a look. Make it yours.', 'Great design, already done.', 'Your {items}. Many polished looks.'],
    plain: 'Choose from various {tier}templates designed to turn your {items} into one polished experience.',
    ends: ['Pick the one that fits your brand, then shape every detail until it feels like your own.', 'You skip the blank page and go straight to a widget worth showing off.', 'One click sets the look, with plenty of room to make the design your own.'] },
  { match: /^your /, titles: ['Add what your sources cannot.', 'Your story, in your own words.', 'More to show? Add it.'],
    plain: 'Add {items} by hand and show them alongside the ones from your connected sources.',
    ends: ['When something matters to your audience, it never has to wait for another platform.', 'Your widget stays complete, current, and entirely in your hands.', 'Announcements, highlights, and one of a kind moments finally have a place.'] },
  { match: /^submitted/, titles: ['Nothing goes live without you.', 'You have the final say.', 'New reviews. Your approval.'],
    plain: 'Reviews your customers send wait for you in one place. Approve the ones you want on your widget.',
    ends: ['You keep fresh feedback coming in while staying in full control of what visitors see.', 'Your page grows with real voices, and only the ones you choose.'] },
  { match: /^collect$/, titles: ['Ask once. Collect with ease.', 'Turn happy customers into proof.', 'More reviews start right here.'],
    lead: ['Choose what your review form asks for, including {all}.'], plain: 'Ask customers for reviews and choose exactly what your form asks for.',
    ends: ['Happy customers get an easy way to speak up, and you get proof that works for your business.', 'You make it simple for people to share what they love about you.'] },
  { match: /^moderation$/, titles: ['Only your best makes the cut.', 'Show what deserves the spotlight.', 'You choose what visitors see.', 'Your page. Your rules.'],
    lead: ['Filter your {items} with the {all}.'], plain: 'Decide exactly which {items} appear, and keep the rest out of sight.',
    ends: ['Every item on your page earns its place, so visitors see your brand at its best.', 'Your website stays relevant, on brand, and always under your control.', 'What visitors see first is what you want them to remember.'] },
  { match: /^css$/, titles: ['Control beyond the controls.', 'Go further. Style everything.', 'Your code. Your finish.', 'When every pixel matters.'],
    plain: 'Add custom CSS on top of the widget styles when you want to go deeper than the built in options.',
    ends: ['Fine tune the smallest details until the widget feels completely native to your website.', 'If you can style it, you can make it yours, right down to the last detail.', 'Your designer gets full creative freedom, and your page gets a flawless finish.'] },
  { match: /^colors?$/, titles: ['Every color, on brand.', 'Your brand, in every shade.', 'Made to match. Down to the details.', 'Colors that feel like you.', 'One palette. Unmistakably yours.'],
    lead: ['Customize the colors of the {all}.'], plain: 'Customize the colors of your widget until it matches the rest of your website.',
    ends: ['Your {items} blend into your website so naturally, visitors only notice how good it looks.', 'Every part works together in a design that feels unmistakably yours.', 'The result looks less like an add on and more like something you designed yourself.'] },
  { match: /^fonts?$/, titles: ['Type that speaks your brand.', 'Beautiful to read. Easy to love.', 'Typography that ties it together.', 'Words that look the part.'],
    lead: ['Choose the {all}.'], plain: 'Choose the typeface and text sizes that suit your brand.',
    ends: ['Your {items} read clearly and feel like they were always part of your website.', 'Every line stays easy to read and consistent with the rest of your page.', 'Good typography keeps people reading, and yours will look right at home.'] },
  { match: /^texts?$/, titles: ['Make every label sound like you.', 'Your widget speaks your language.', 'Say it your way.', 'Every word, on brand.'],
    lead: ['Rename or translate {all}.'], plain: 'Rename or translate the words your widget shows.',
    ends: ['Shape the language around your audience so every interaction feels natural and familiar.', 'Visitors feel understood from the first word, wherever they come from.', 'Small words make a big difference when they sound exactly like your brand.'] },
  { match: /^buttons?$/, titles: ['Buttons people want to press.', 'Made to be clicked.', 'The next step, beautifully clear.', 'Small buttons. Big invitations.', 'Actions that stand out.'],
    lead: ['Customize the {all}.'], plain: 'Customize the colors and shape of your buttons.',
    ends: ['You get full control over the exact element your next click depends on.', 'The next step is easy to spot, looks like your brand, and invites visitors to keep going.', 'When a button looks this right, pressing it feels like the natural thing to do.'] },
  { match: /^pop ?up$/, titles: ['More detail. Same page.', 'Open up without leaving.', 'A closer look, right here.', 'More content without leaving the page.'],
    lead: ['Style the {all} inside a focused popup.'], plain: 'Open {items} in a focused popup, styled to match your brand.',
    ends: ['Visitors get the full story without losing their place on your website.', 'Curiosity gets an instant answer, and your page keeps its audience.', 'People explore more while staying exactly where you want them.'] },
  { match: /^(carousel|statuses|stories)$/, titles: ['Set your {items} in motion.', 'A smooth way to see more.', 'One space. So much to see.', 'Keep the good things moving.'],
    lead: ['Control the {all}.'], plain: 'Let visitors move through your {items} in a smooth carousel.',
    ends: ['You show more in less space, and give visitors a reason to keep exploring.', 'Your {items} stay in view without taking over your page.', 'Every slide is another chance to win someone over.'] },
  { match: /^date badge$/, titles: ['The date, at a glance.', 'Never miss the day.', 'Small badge. Clear plan.'],
    lead: ['Set the {all}.'], plain: 'Give every event a clear day and month tag.',
    ends: ['Visitors know when to show up before they read a single line.', 'The most important detail is always the easiest one to find.'] },
  { match: /badge$/, titles: ['Trust, at first glance.', 'Your reputation, front and center.', 'Lead with your best score.', 'Proof before the first scroll.'],
    lead: SHOW, plain: 'Place a summary card with your overall rating right where visitors can see it.',
    ends: ['Visitors see why people trust you before they read a single review.', 'Confidence starts early, and your reputation does the talking.', 'It is the shortest path from curious to convinced.'] },
  { match: /^tabs$/, titles: ['Every source, easy to explore.', 'Right where they expect it.', 'Less searching. More finding.', 'Organized for the way people browse.'],
    lead: SHOW, plain: 'Let visitors browse by source and see the {items} you choose first.',
    ends: ['Visitors find what matters faster, and everything still feels like one experience.', 'More content never has to mean more clutter.'] },
  { match: /^(toolbar|control bar|tab)$/, titles: ['Find it fast. Love it more.', 'The right {item}, in seconds.', 'Search less. Discover more.', 'Everything within easy reach.'],
    lead: SHOW, plain: 'Give visitors a simple bar for searching and exploring your {items}.',
    ends: ['Visitors get straight to what they want, and you get a page that feels effortless to use.', 'Even a long list feels simple when the right controls are close by.'] },
  { match: /^(calendar|month view)$/, titles: ['The whole month, beautifully clear.', 'Plans start with one look.', 'See what is next. Instantly.'],
    lead: SHOW, plain: 'Show everything in a clean month view that is easy to scan.',
    ends: ['Visitors see what is coming, pick a date, and plan around you.', 'A busy schedule becomes something people actually enjoy browsing.'] },
  { match: /^offline$/, titles: ['Still on, even when you are off.', 'Off air. Never empty.'],
    lead: ['Choose the {all} visitors see when you are not live.'], plain: 'Choose the image and note visitors see when you are not live.',
    ends: ['Your page always has something to say, even between streams.', 'Your website looks cared for around the clock.'] },
  { match: /^comments$/, titles: ['The conversation comes with it.', 'Real people. Real replies.'],
    lead: SHOW, plain: 'Show the conversation that happens around your content.',
    ends: ['Visitors see an active community, and a good reason to be part of it.', 'Genuine discussion adds life to your page and trust in your brand.'] },
  { match: /^(about|details)$/, titles: ['Easy to find. Easy to reach.', 'Every answer in one place.', 'The details that bring people in.'],
    lead: SHOW, plain: 'Show the details people look for before they get in touch.',
    ends: ['Visitors spend less time searching and more time getting in touch.', 'When the basics are this clear, choosing you gets easier.'] },
  { match: /^(header|profile|channel|app|source profile|summary)$/, titles: ['A first impression that works.', 'Meet your brand, up top.', 'Your name. Front and center.', 'Introduce yourself beautifully.', 'Start strong. Stay memorable.'],
    lead: SHOW, plain: 'Introduce who you are right above your {items}.',
    ends: ['Visitors know who they are dealing with from the very first look.', 'Your brand gets a proper introduction, and your {items} get instant credibility.', 'The right details up front turn a quick glance into real interest.'] },
  { match: /( view|^open album|showcase page)$/, titles: ['Open it. Stay a while.', 'Every click leads somewhere good.', 'A deeper look, made simple.'],
    lead: SHOW, plain: 'Choose exactly what visitors see after they click through from your widget.',
    ends: ['Visitors go deeper without ever feeling lost.', 'Exploring feels natural, and your content gets the attention it deserves.'] },
  { match: /( card|^card|^(post|event|video|track|listing|item|stream|album|story|short))$/, titles: ['Every {item}, at its best.', 'The details that win people over.', 'Show what matters. Skip the rest.', 'One {item}. Perfectly presented.', 'Say more with every {item}.'],
    lead: SHOW, plain: 'Choose exactly what each {item} shows, and what happens when someone clicks.',
    ends: ['Visitors see the details that help them decide, and nothing that gets in the way.', 'Every {item} stays clear, consistent, and easy to act on.', 'You decide what earns attention, so each one makes its point fast.'] },
  { match: /^(layout|reviews|photos|reels|albums|products|posts|pins|videos|episodes|showcases|listings)$/, titles: ['Arranged around your {items}.', 'A layout that just works.', 'Made to fit your page.', 'Room for everything that matters.', 'Your {items}, perfectly placed.'],
    lead: ['Control the {all}.'], plain: 'Choose how your {items} are arranged and how many show.',
    ends: ['Your {items} fit your page beautifully, and visitors find their way without thinking about it.', 'You get a page that feels organized, balanced, and simple to explore.', 'Whether you show a few or a lot, everything feels in its right place.'] },
];
const OTHER: Pattern = { match: /./, titles: ['Made to work your way.', 'Small settings. Big difference.', 'Yours, down to the details.'],
  lead: SET, plain: 'Adjust this part of your widget to suit your website.',
  ends: ['Every detail works the way you want, so your {items} feel right at home.', 'You stay in control, and visitors enjoy a page that simply feels right.'] };

const NOUNS: [RegExp, string, string][] = [
  [/review|testimonial|rating|recommendation/i, 'reviews', 'review'], [/job|career/i, 'jobs', 'job'], [/concert/i, 'concerts', 'concert'],
  [/event|calendar|meetup/i, 'events', 'event'], [/reel/i, 'reels', 'reel'], [/podcast|episode/i, 'episodes', 'episode'],
  [/stream|video|youtube|vimeo|twitch|shorts/i, 'videos', 'video'], [/album/i, 'albums', 'album'], [/photo|gallery|flickr/i, 'photos', 'photo'],
  [/product|shop|store/i, 'products', 'product'], [/article|blog/i, 'articles', 'article'], [/stor(y|ies)|medium/i, 'stories', 'story'],
  [/pinterest|\bpins?\b/i, 'pins', 'pin'], [/listing/i, 'listings', 'listing'], [/track|playlist/i, 'tracks', 'track'],
];

const PROPER = /^([A-Z]{2,}|Google|LinkedIn|Facebook|Instagram|TikTok|YouTube|Twitter|Spotify|Indeed|Airbnb|Pinterest|Yelp|Amazon|Grid|Masonry|Carousel|List)\b/;
/** Turns a setting label into words that read well in a list. Empty when it is an instruction or too long to list. */
export function phrase(label: string, items = 'posts'): string {
  let s = label.replace(/\*+$/, '').replace(/\s+/g, ' ').trim();
  if (/ to show( at first)?$/i.test(s)) return `number of ${items}`;
  if (/^characters?\b.*\b(before|limit)|\b(character limit|length)$/i.test(s)) return 'text length';
  if (/^(order|sort)\b/i.test(s)) return 'sort order';
  if (/^space (between|inside|around)/i.test(s)) return 'spacing';
  s = s.replace(/^(show|hide) (the )?/i, '');
  if (/^(turn|open|use|only|play|send|respect|straighten|click|clicking|add|say|label|keep|include|start|darken|dim|move|color the|shorten|your|weeks? start|how|count of|respect)\b/i.test(s)) return '';
  // Words in quotes are button or label text: Load more reads better as Load More.
  const quoted = /^["\u201c\u201d]/.test(s);
  s = s.replace(/["\u201c\u201d]([^"\u201c\u201d]+)["\u201c\u201d]/g, (_, t: string) => t.replace(/(^|\s)(?!(?:on|to|a|the|of|for|from)\b)[a-z]/g, c => c.toUpperCase()));
  if (!s || s.split(' ').length > 5 || /[?!:()]/.test(s)) return '';
  return quoted || PROPER.test(s) ? s : s[0].toLowerCase() + s.slice(1);
}
const join = (l: string[]) => (l.length < 3 ? l.join(' and ') : `${l.slice(0, -1).join(', ')}, and ${l[l.length - 1]}`);

export function nounFor(widget: string) {
  const hit = NOUNS.find(([re]) => re.test(widget));
  return { items: hit?.[1] ?? 'posts', item: hit?.[2] ?? 'post' };
}

/** Same input and variant always give the same copy. Raise `variant` for another version. */
export function writeCopy({ widget, tab, settings }: { widget: string; tab: string; settings: Setting[] }, variant = 0): Copy {
  const name = tab.trim().toLowerCase().replace(/[-\s]+/g, ' ');
  const p = PATTERNS.find(x => x.match.test(name)) ?? OTHER;
  const noun = nounFor(widget);
  const pick = (test: (s: Setting) => boolean, max: number) => {
    const words = settings.filter(test).map(s => phrase(s.label, noun.items)).filter(Boolean);
    return [...new Map(words.map(w => [w.toLowerCase(), w])).values()].slice(0, max);
  };
  const both = p.lead === SHOW;
  const lists: Record<string, string[]> = { all: pick(() => true, 7), on: pick(s => s.toggle, both ? 5 : 7), rest: pick(s => !s.toggle, both ? 3 : 7) };
  const lead = p.lead?.find(l => [...l.matchAll(/\{(all|on|rest)\}/g)].every(m => lists[m[1]].length > 1)) ?? p.plain;
  // Start from a different version per widget, so two landing pages do not read the same.
  const seed = [...widget].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) + variant;
  // SociableKIT tags paid templates PRO and leaves free ones untagged. Say so only when this widget has both.
  const pro = settings.filter(s => /\bPRO\b/.test(s.label)).length, tier = pro && pro < settings.length ? 'FREE and PRO ' : '';
  const fill = (t: string) => t
    .replace('{tier}', tier)
    .replace(/\{(all|on|rest)\}/g, (_, k: string) => join(lists[k]))
    .replace(/\{items?\}/g, m => (m === '{items}' ? noun.items : noun.item));
  return { title: fill(p.titles[seed % p.titles.length]), description: `${fill(lead)} ${fill(p.ends[seed % p.ends.length])}` };
}
