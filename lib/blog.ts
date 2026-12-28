// Writes blog drafts on this computer, in the structure and voice of SociableKIT's published posts. No AI.
import type { Topic } from './plan.ts';
import { nounFor, type Setting } from './writer.ts';

export type Kind = 'story' | 'howto' | 'topic';
export type Fields = {
  client: string; about: string; more: string; place: string; shares: string; visitors: string; result: string; // customer story
  builder: string; audience: string; // how-to
  widget: string; // both
};
export type Blog = { id: string; kind: Kind; fields: Fields; shots: string[]; title: string; meta: string; body: string; variant: number;
  topic?: Topic; // the row of the blog plan this draft was started from
  features?: string[]; // customer story: settings the user confirmed the client uses
};
/** A captured customizer tab: the only source for what a widget can do, so nothing is guessed. */
export type Panel = { tab: string; settings: Setting[]; pic?: string };
/** A screenshot from the library: `id` is the short form used inside the draft. */
export type Pic = { id: string; tab: string; description: string };

export const SITE = 'https://www.sociablekit.com';
export const emptyFields: Fields = { client: '', about: '', more: '', place: '', shares: '', visitors: '', result: '', builder: 'WordPress', audience: '', widget: '' };
export const shortId = (id: string) => id.slice(0, 8);
export const slugOf = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/* ---------- widgets ---------- */
// Widgets with their own page on sociablekit.com (address: /<name>-widget/), read from its sitemap in December 2026.
const SLUGS = 'airbnb-calendar airbnb-experience-reviews airbnb-listing airbnb-profile-reviews airbnb-reviews aliexpress-reviews amazon-reviews apple-app-store-reviews apple-music-playlist avvo-reviews bandsintown-events bandsintown-venue-events bbb-reviews bluesky-profile booking-calendar content-aggregator ebay-listing ebay-reviews ebay-store etsy-reviews etsy-shop event-calendar eventbrite-collections eventbrite-events events-calendar facebook-events facebook-feed facebook-hashtag-feed facebook-page-about facebook-page-events facebook-page-live-stream facebook-page-photo-albums facebook-page-posts facebook-page-reviews facebook-page-videos facebook-profile facebook-reels g2-reviews google-business-photos google-business-posts google-business-profile google-calendar google-play-reviews google-reviews homeadvisor-reviews houzz-reviews icloud-calendar indeed-jobs indeed-reviews instagram-feed instagram-hashtag-feed instagram-location instagram-profile instagram-reels instagram-stories instagram-story-highlights job-board linkedin-feed linkedin-hashtag-posts linkedin-newsletter-posts linkedin-page-events linkedin-page-jobs linkedin-page-posts linkedin-profile-posts linkedin-recommendations medium-blog medium-post meetup-group-events microsoft-bookings photo-gallery pinterest-board reddit-threads reviews rss-feed shopify-store sitejabber-reviews snapchat-spotlight social-feed spotify-podcast subreddit substack-posts telegram-channel the-knot-reviews threads-profile thumbtack-reviews tiktok-feed tiktok-hashtag-feed tiktok-profile tripadvisor-profile-reviews tripadvisor-reviews twitch-channel-videos twitch-stream video-gallery vimeo-channel vimeo-profile vimeo-showcase-videos vimeo-user-showcases weddingwire-reviews whatsapp-status wordpress-blog x-feed x-hashtag-feed x-list x-profile yelp-reviews youtube-channel youtube-live-stream youtube-music-playlist youtube-playlist youtube-posts-tab youtube-shorts zillow-reviews'.split(' ');
const CASED: Record<string, string> = {
  linkedin: 'LinkedIn', youtube: 'YouTube', tiktok: 'TikTok', rss: 'RSS', bbb: 'BBB', ebay: 'eBay', icloud: 'iCloud', aliexpress: 'AliExpress',
  homeadvisor: 'HomeAdvisor', weddingwire: 'WeddingWire', whatsapp: 'WhatsApp', wordpress: 'WordPress',
};
const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);
const nameOf = (slug: string) => slug.split('-').map(w => CASED[w] ?? cap(w)).join(' ');
export const WIDGETS = [...SLUGS.map(nameOf), 'Social Wall'].sort((a, b) => a.localeCompare(b));

const BRANDS = /^(Google Business|Google Play|Google Calendar|iCloud Calendar|Apple App Store|Apple Music|YouTube Music|YouTube Shorts|The Knot|Microsoft Bookings|Instagram Reels|Facebook Reels|Instagram Stories|WhatsApp Status)/;
const GENERIC = /^(Social|Content|Reviews|Event|Events|Job|Photo|Video|Booking)\b/;

/** Everything a draft needs to say about a widget. */
export function widgetInfo(typed: string) {
  const slug = slugOf(typed.replace(/\bwidget\b/gi, '')).replace(/^twitter\b/, 'x');
  const known = SLUGS.includes(slug), wall = slug === 'social-wall';
  const name = known || wall ? nameOf(slug) : typed.replace(/\s*\bwidget\b\s*/gi, ' ').trim();
  const brand = name.match(BRANDS)?.[0] ?? (GENERIC.test(name) ? '' : name.split(' ')[0]);
  const thing = brand + name.slice(brand.length).toLowerCase(); // "LinkedIn page posts", for use inside a sentence
  const many = /s$/i.test(name) && !/status$/i.test(name);
  const an = /^([aeiou]|x\b|rss\b)/i.test(name) ? 'an ' : 'a ';
  const { items, item } = nounFor(name);
  return {
    name, thing, many, items, item, slug, known, brand,
    a: many ? '' : an, widgetName: wall ? name : `${name} widget`,
    page: wall ? `${SITE}/social-wall/` : known ? `${SITE}/${slug}-widget/` : `${SITE}/widgets/`,
    from: brand || (items === 'reviews' ? 'review sites' : items === 'jobs' ? 'job boards' : 'social media'),
  };
}

/* ---------- website builders ---------- */
// Steps taken from SociableKIT's own tutorials.
export const BUILDERS: Record<string, { slug: string; block: string; steps: string[] }> = {
  WordPress: { slug: 'wordpress', block: 'Custom HTML block', steps: ['In your WordPress dashboard, open the page or post and click **Edit**.', 'Click the **+** (Add block) button and choose the **Custom HTML** block.', 'Paste the embed code into the block.', 'Click **Update** or **Publish**, then view the page.'] },
  Wix: { slug: 'wix', block: 'Embed HTML element', steps: ['Open your site in the Wix Editor and go to the page.', 'Click **Add Elements (+)**, then **Embed Code**, then **Embed HTML**.', 'Click **Enter Code**, select **Code**, paste the embed code and click **Update**.', 'Resize the element as needed, then click **Publish**.'] },
  Squarespace: { slug: 'squarespace', block: 'Code block', steps: ['Open the page in Squarespace and click **Edit**.', 'Click **Add Block** and choose **Code**.', 'Paste the embed code and keep the mode set to HTML.', 'Click **Save** and view the live page.'] },
  Shopify: { slug: 'shopify', block: 'Custom Liquid section', steps: ['In Shopify admin, go to **Online Store**, then **Themes**, and click **Customize**.', 'Open the template you want, click **Add section** and choose **Custom Liquid**.', 'Paste the embed code into the Liquid code field.', 'Click **Save** and preview your store.'] },
  Webflow: { slug: 'webflow', block: 'Code Embed element', steps: ['Open your site in the Webflow Designer and select the page.', 'Open the Add panel (+) and drag a **Code Embed** element onto the page.', 'Paste the embed code and click **Save & Close**.', 'Click **Publish**. The widget appears on the published site, not in the Designer.'] },
  Elementor: { slug: 'elementor', block: 'HTML widget', steps: ['Open the page with **Edit with Elementor**.', 'Search the widget panel for **HTML** and drag it onto the page.', 'Paste the embed code into the HTML Code field.', 'Click **Publish** or **Update**.'] },
  'Google Sites': { slug: 'google-sites', block: 'Embed code box', steps: ['Open your site in Google Sites and go to the page.', 'In the Insert panel, click **Embed** and open the **Embed code** tab.', 'Paste the embed code, click **Next**, then **Insert**.', 'Resize the box as needed and click **Publish**.'] },
  HTML: { slug: 'html', block: 'body of the page', steps: ['Open your HTML file in a code editor.', 'Paste the embed code inside the body, where you want the widget to appear.', 'Save the file and upload it to your web server.', 'Open the page in a browser to see the widget.'] },
};

/** The guide SociableKIT already has for this widget and builder, if any. */
export function existingGuide({ widget, builder }: Fields) {
  const w = widgetInfo(widget);
  return w.known && BUILDERS[builder] ? `${SITE}/tutorials/embed-${w.slug}-${BUILDERS[builder].slug}/` : '';
}

/* ---------- writing ---------- */
const clean = (t: string) => t.trim().replace(/\s*[\u2014\u2013]\s*/g, ', ').replace(/\s+/g, ' ').replace(/[.,;\s]+$/, '');
const sentence = (t: string) => { const s = clean(t); return s && cap(s) + (/[!?]$/.test(s) ? '' : '.'); };
/** First option that fits, or the last one. */
const fit = (max: number, ...options: string[]) => options.find(o => o.length <= max) ?? options[options.length - 1];
const image = (p: Pic, alt: string) => `![${alt.replace(/[[\]]/g, '')}](image:${p.id})`;
const list = (l: string[]) => l.map(x => `- ${x}`).join('\n');
const steps = (l: string[]) => l.map((x, i) => `${i + 1}. ${x}`).join('\n');

/** Fields that must be filled before a draft can be written. */
export function missing(kind: Kind, f: Fields) {
  const need: [keyof Fields, string][] = kind === 'story' ? [['client', 'Client name'], ['about', 'What the client is'], ['widget', 'Widget']] : [['widget', 'Widget']];
  return need.filter(([k]) => !clean(f[k])).map(([, label]) => label);
}

/** Setting name as SociableKIT writes it. */
export const settingName = (s: Setting) => s.label.replace(/\s*\*+\s*$/, '').replace(/\s+/g, ' ').trim();
const and = (l: string[], word = 'and') => (l.length < 3 ? l.join(` ${word} `) : `${l.slice(0, -1).join(', ')}, ${word} ${l[l.length - 1]}`);
const isTemplates = (tab: string) => /^templates?$/i.test(tab.trim());

/** What a tab offers, using only names and choices read from it. */
function facts({ tab, settings }: Panel) {
  if (isTemplates(tab)) {
    const pro = settings.filter(s => /\bPRO\b/.test(s.label)).length;
    return `Choose from various ${pro && pro < settings.length ? 'FREE and PRO ' : ''}templates as a starting point.`;
  }
  const names = [...new Map(settings.map(s => [settingName(s), s.options ? `${settingName(s)} (${and(s.options, 'or')})` : settingName(s)])).values()].filter(Boolean);
  return `${names.length > 8 ? `${names.slice(0, 8).join(', ')}, and more` : and(names)}.`;
}

/** Questions that a real setting of this widget answers. */
function widgetFaq(panels: Panel[], items: string): [string, string][] {
  const all = panels.filter(p => !isTemplates(p.tab)).flatMap(p => p.settings.map(s => ({ s, name: settingName(s), tab: p.tab })));
  const ask = (test: (x: typeof all[number]) => boolean, q: string, a: (x: typeof all[number]) => string): [string, string][] => {
    const hit = all.find(test);
    return hit ? [[q, a(hit)]] : [];
  };
  const where = (x: { name: string; tab: string }) => `**${x.name}** in the **${x.tab}** tab`;
  return [
    ...ask(x => /^layout$/i.test(x.name) && !!x.s.options, 'Which layouts can I use?', x => `You can choose ${and(x.s.options!, 'or')}. Change it with ${where(x)}.`),
    ...ask(x => /^(number of )?columns$/i.test(x.name), 'Can I change the number of columns?', x => `Yes. Use ${where(x)}.${x.s.options ? ` The choices are ${and(x.s.options)}.` : ''}`),
    ...ask(x => x.s.toggle && /load more/i.test(x.name), `Can visitors load more ${items}?`, x => `Yes. Turn on ${where(x)}.`),
    ...ask(x => x.s.toggle && /\bsearch\b/i.test(x.name), `Can visitors search the ${items}?`, x => `Yes. Turn on ${where(x)}.`),
    ...ask(x => /^(order|sort( by| order)?)$/i.test(x.name), `Can I change the order of the ${items}?`, x => `Yes. Use ${where(x)}.${x.s.options ? ` The choices are ${and(x.s.options)}.` : ''}`),
  ].slice(0, 3) as [string, string][];
}

/** Same input and variant always give the same draft. Raise `variant` for another version. */
export function writeBlog(kind: Kind, f: Fields, pics: Pic[], variant = 0, panels: Panel[] = [], features: string[] = []): Pick<Blog, 'title' | 'meta' | 'body'> {
  const seed = [...(kind + f.client + f.widget + f.audience)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) + variant;
  const pick = (...o: string[]) => o[seed % o.length];
  const { title, meta, parts } = kind === 'story' ? story(f, pics, pick, features) : howto(f, pics, pick, panels);
  return { title, meta, body: parts.filter(Boolean).join('\n\n') };
}
type Pick1 = (...o: string[]) => string;

function story(f: Fields, pics: Pic[], pick: Pick1, features: string[]) {
  const w = widgetInfo(f.widget), client = clean(f.client);
  const s = /s$/i.test(client) ? `${client}\u2019` : `${client}\u2019s`;
  const about = clean(f.about).replace(/^(is|are)\s+/i, '');
  const place = clean(f.place).replace(/^(on )?(the|their|its|our|a)\s+/i, '') || 'website';
  const visitors = clean(f.visitors) || (w.items === 'jobs' ? 'job seekers' : 'visitors');
  const shares = clean(f.shares) || (w.items === 'jobs' ? 'open roles' : w.items === 'reviews' ? 'customer reviews' : w.items === 'events' ? 'upcoming events' : `new ${w.items}`);
  const link = `[${w.widgetName}](${w.page})`;
  const onSite = place === 'website' ? 'its website' : `its ${place}`;
  const problem = w.items === 'reviews'
    ? pick(`People often read reviews before they choose a business. When those reviews stay on ${w.from}, ${visitors} have to leave the website to find them. ${client} needed a simple way to show them where decisions are made.`,
      `Good reviews build trust, but only when people see them. ${cap(visitors)} who browse the website alone could miss what customers say on ${w.from}. Copying each review by hand would also take time.`)
    : w.items === 'jobs'
      ? pick(`Open roles change, and ${visitors} want to see current ones right away. Updating listings by hand takes time, and an outdated listing can send people to a role that is already filled. ${client} needed a simple way to show its openings on its own website.`,
        `Job listings on ${w.from} can be missed by people who go straight to the company website. Adding each opening by hand takes extra work. ${client} needed one simple place to show them.`)
      : pick(`Keeping a website fresh takes time, especially when a team already shares updates on ${w.from}. ${cap(visitors)} who only browse the website may miss ${shares}. ${client} needed a simple way to bring that content to ${onSite}.`,
        `${client} shares ${shares} on ${w.from}, but not every website visitor sees them there. Copying each update to the website by hand would take extra time. The team needed an easier way to keep both places connected.`,
        `People who do not follow ${client} on ${w.from} could easily miss ${shares}. Publishing everything twice is extra work for any team. ${client} needed its website to show that content too.`);
  const parts = [
    '## Client Profile', [`${client} is ${about}.`, sentence(f.more)].filter(Boolean).join(' '),
    '## Problem', problem,
    '## Solution',
    pick(`${client} uses SociableKIT\u2019s ${link} to show ${shares} directly on ${onSite}. The widget brings in content from ${w.from} and displays it in a layout that is easy to browse. The team does not have to add each ${w.item} to the website by hand.`,
      `${client} found a simple answer in SociableKIT\u2019s ${link}. It displays ${shares} on ${onSite}, where ${visitors} can explore them. There is no need to copy each ${w.item} into the website.`)
      + (features.length ? ` The setup uses ${features.length > 1 ? 'these widget settings' : 'this widget setting'}: ${and(features)}.` : ''),
    '## Results',
    pics.map(p => image(p, `${client} ${w.widgetName} on its website`)).join('\n\n'),
    [sentence(f.result),
      pick(`${s} website now gives ${visitors} a place to explore ${shares} without leaving the page. The content adds something new to see and helps people get to know ${client} better.`,
        `${cap(visitors)} can now see ${shares} while they browse the rest of the website. It gives them one more reason to stay, and a clearer picture of what ${client} offers.`)].filter(Boolean).join(' '),
    '## Conclusion',
    pick(`SociableKIT helps ${client} bring its content from ${w.from} to its own website. The ${w.widgetName} keeps it in a clean format that is simple to browse, without extra work for the team.`,
      `${client} needed an easy way to show ${shares} on its website, and the ${w.widgetName} does that. It is a simple step that other teams can take too.`),
    '## Take the Next Step with SociableKIT',
    `Want the same results for your website? [Create your free widget today](https://v2.sociablekit.com/create/) with SociableKIT and start embedding your ${w.thing} in minutes.`,
  ];
  return {
    title: `${client} + SociableKIT`, parts,
    meta: fit(160, `See how ${client} uses SociableKIT\u2019s ${w.widgetName} to show ${shares} on ${onSite}, so ${visitors} can explore them without leaving the page.`,
      `See how ${client} uses SociableKIT\u2019s ${w.widgetName} to show ${shares} on ${onSite}.`, `See how ${client} uses SociableKIT\u2019s ${w.widgetName} on its website.`),
  };
}

function howto(f: Fields, pics: Pic[], pick: Pick1, panels: Panel[]) {
  const w = widgetInfo(f.widget), b = BUILDERS[f.builder] ? f.builder : 'WordPress', { block, slug, steps: builderSteps } = BUILDERS[b];
  const who = clean(f.audience).replace(/^(a|an|the)\s+/i, '').replace(/\s*website$/i, '');
  const an = (t: string) => (/^(html\b|hour|(?!uni|us|eu|one)[aeiou])/i.test(t) ? 'an ' : 'a ') + t;
  const site = b === 'HTML' ? 'an HTML website' : `${an(b)} website`, whoSite = who ? `${an(who)} website` : site;
  const it = w.many ? 'them' : 'it', T = `${w.a}${w.name}`, thing = `${w.a}${w.thing}`;
  const Who = who.replace(/(^|\s)[a-z]/g, c => c.toUpperCase()), year = new Date().getFullYear();
  const guide = existingGuide(f), reviews = w.items === 'reviews', jobs = w.items === 'jobs';
  const title = who
    ? fit(60, `How to Add ${T} to ${an(Who)} Website (${year})`, `How to Add ${T} to ${an(Who)} Website`)
    : fit(60, `How to Add ${T} to ${an(b)} Website (Free, No Code)`, `How to Add ${T} to ${an(b)} Website`, `How to Add ${T} to ${b}`);
  const meta = fit(160,
    `Learn how to add ${thing} to ${whoSite} without code. Create a free widget, match it to your brand, and paste one embed code. Step-by-step guide.`,
    `Learn how to add ${thing} to ${whoSite} without code. Create a free widget, style it, and paste one embed code.`,
    `Add ${thing} to ${whoSite} without code. Follow this step-by-step guide.`);
  const why = reviews
    ? pick('Reviews answer the question most visitors have before they get in touch: can I trust this business?', 'Visitors look for proof from other customers before they decide, and reviews give it in their own words.')
    : jobs ? pick('People who visit your website already know your name, so it is a good place to show them your open roles.', 'Candidates often check a company website before they apply, so your openings should be easy to find there.')
      : pick(`Your ${w.items} already show what your brand is about. On your website, they reach people who have not found you on ${w.from} yet.`, `A page with recent ${w.items} shows visitors that your brand is active and gives them more to explore.`);
  const places = reviews ? ['**Homepage:** near the top, so new visitors see proof early.', '**Service or product pages:** close to the button people use to buy, book or call.', '**Contact page:** next to the form, where people often hesitate.']
    : jobs ? ['**Careers page:** as the main list of open roles.', '**About page:** below your team or culture section.', '**Homepage:** as a short section when you are hiring for several roles.']
      : ['**Homepage:** below the banner, so first-time visitors see that your brand is active.', `**About page:** ${w.items} help people get to know you.`, '**Footer or sidebar:** visible while visitors read other pages.'];
  const faq: [string, string][] = [
    [`Can I add ${thing} to ${b === 'HTML' ? 'an HTML website' : b} for free?`, 'Yes. The SociableKIT Free plan includes 1 widget, 1 source and 2,000 monthly views, with manual sync.'],
    [`Do I need to code to add ${w.many ? w.thing : `the ${w.thing}`}?`, `No. You copy one embed code and paste it into your ${b === 'HTML' ? 'page' : `${b} ${block}`}.`],
    [`Will new ${w.items} appear automatically?`, 'Yes, on paid plans. They sync on a schedule, so new content does not appear instantly. On the Free plan, you sync the widget yourself.'],
    // Without captured tabs, only say what SociableKIT offers for widgets in general.
    ...(!panels.length || panels.some(p => /^moderation$/i.test(p.tab)) ? [[`Can I choose which ${w.items} to show?`, `Yes. You can [moderate, filter and pin](${SITE}/manage/) ${w.items} before visitors see them.`] as [string, string]] : []),
    ['Can I change how the widget looks?', panels.length ? `Yes. The customizer has ${panels.length > 1 ? 'tabs' : 'a tab'} for ${and(panels.map(p => p.tab))}, so you can match the widget to your website.` : 'Yes. You can change the layout, colors, fonts and more, so the widget matches your website.'],
    ...widgetFaq(panels, w.items),
  ];
  const inPanels = new Set(panels.map(p => p.pic));
  const rest = pics.filter(p => !inPanels.has(p.id)), styled = rest.filter(p => p.description), plain = rest.filter(p => !p.description);
  const parts = [
    `To add ${thing} to ${whoSite}, create a free [${w.widgetName}](${w.page}) with SociableKIT, copy the embed code and paste it into ${b === 'HTML' ? 'your page' : `${an(block)} in ${b}`}. You do not need to write code. New ${w.items} sync on a schedule on paid plans, and manually on the Free plan.`,
    `${why} This guide shows how to create the widget, make it match your brand, and place it where ${who ? `people who visit ${whoSite}` : 'visitors'} will see it.`,
    `## What is ${w.many ? `a ${w.widgetName}`.replace(/^a (?=[aeiou]|X\b|RSS)/i, 'an ') : `${w.a}${w.widgetName}`}?`,
    `It is a small piece of code that shows your ${w.thing} inside your own web page. You create it once and paste it into your website. After that, you manage the content and design from your SociableKIT dashboard, not from ${b === 'HTML' ? 'your HTML file' : b}.`,
    '## What you need',
    list([`A free [SociableKIT account](https://v2.sociablekit.com/create/).`, `The link, username or ID of the ${w.brand ? `${w.brand} source` : 'source'} you want to show. The content must be public.`, `Access to edit your ${b === 'HTML' ? 'HTML file' : `${b} website`}.`]),
    `## How to add ${thing} to ${site}`,
    '### Step 1: Create your widget',
    steps([`Open the [SociableKIT widget page](https://v2.sociablekit.com/create/) and choose **${w.name}**.`, 'Enter the link, username or ID of your source.', `Wait for your ${w.items} to load in the preview.`]),
    plain.map(p => image(p, `${w.name}${p.tab ? ` ${p.tab}` : ''} in SociableKIT`)).join('\n\n'),
    '### Step 2: Match it to your brand',
    panels.length ? 'Open the tabs in the customizer and adjust the settings you need. They are listed below. Save your changes when the preview looks right.'
      : `Choose a layout, then change the colors and fonts to fit your website.${styled.length ? ' These are the settings worth checking first.' : ''} Save your changes when the preview looks right.`,
    ...styled.map(p => `**${p.tab}.** ${clean(p.description)}.\n\n${image(p, `${w.name} ${p.tab} settings in SociableKIT`)}`),
    `### Step 3: Paste the embed code into ${b === 'HTML' ? 'your page' : b}`,
    steps(['Click **Embed on website** in SociableKIT and copy the code.', ...builderSteps]),
    guide && who ? `For more detail, follow the [full guide for ${b}](${guide}).` : '',
    ...(panels.length ? [`## What you can customize in the ${w.widgetName}`, 'These are the settings in the SociableKIT customizer, listed by tab.',
      ...panels.map(p => `**${p.tab}:** ${facts(p)}${p.pic ? `\n\n${image({ id: p.pic, tab: p.tab, description: '' }, `${w.name} ${p.tab} settings in SociableKIT`)}` : ''}`)] : []),
    `## Where to place ${it} on ${whoSite}`,
    list(places),
    `Start with one page, check how it looks on a phone, then add ${it} to other pages if it helps.`,
    '## Why is the widget not showing?',
    list([`**The space is blank:** check that the source is public and the link or ID is correct.`, `**The code shows as text:** paste it into ${b === 'HTML' ? 'the body of the page' : `${an(block)}`}, not a normal text area.`, `**New ${w.items} are missing:** sync the widget in SociableKIT, then clear your website cache.`]),
    '## Frequently asked questions',
    ...faq.flatMap(([q, a]) => [`### ${q}`, a]),
    '## Conclusion',
    pick(`Adding ${thing} to ${whoSite} takes three steps: create the widget, match it to your brand, and paste the code. Choose one important page first, and check the result on a phone before you add more.`,
      `You do not need a developer to show your ${w.thing} on ${whoSite}. Create the widget, paste one code, and place it where visitors make a decision.`),
    `## Add ${w.many ? 'your ' : w.a}${w.name} to your website`,
    `Start with the [${w.widgetName}](${w.page}) on the free plan, or compare [pricing](${SITE}/pricing/) when you are ready to grow. See more [widgets](${SITE}/widgets/) and [examples](${SITE}/examples/) of what you can build.`,
    '## Want more?',
    `Subscribe to our [weekly newsletter](${SITE}/newsletter/) for insightful tips and strategies to elevate your project. Keep up with the latest trends and advice by signing up here.`,
    '## This Should Help!',
    `We hope this guide helped you add ${thing} to your website. Feel free to share it with someone who might need it!`,
  ];
  return { title, meta, parts };
}

/* ---------- draft text to a web page ---------- */
const esc = (t: string) => t.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const inline = (t: string) => esc(t)
  .replace(/\[([^\]]+)\]\(((?:https?:\/\/|\/)[^\s)]+)\)/g, '<a href="$2">$1</a>')
  .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
  .replace(/\[(Write: [^\]]+)\]/g, '<mark>[$1]</mark>');
/** Headings, lists, tables, bold, links and images. `picture` gives the HTML for a screenshot. */
export function toHtml(body: string, picture: (id: string, alt: string) => string) {
  return body.split(/\n\s*\n/).map(b => b.trim()).filter(Boolean).map(b => {
    const img = b.match(/^!\[(.*)\]\(image:([\w-]+)\)$/);
    if (img) return picture(img[2], esc(img[1]));
    const h = b.match(/^(#{2,4}) (.+)$/);
    if (h) return `<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`;
    const lines = b.split('\n');
    if (lines.length > 2 && lines.every(x => /^\|.*\|$/.test(x)) && /^\|[\s|:-]+\|$/.test(lines[1])) {
      const cells = (x: string, tag: string) => `<tr>${x.slice(1, -1).split('|').map(c => `<${tag}>${inline(c.trim())}</${tag}>`).join('')}</tr>`;
      return `<table><thead>${cells(lines[0], 'th')}</thead><tbody>${lines.slice(2).map(x => cells(x, 'td')).join('')}</tbody></table>`;
    }
    for (const [tag, re] of [['ul', /^[-*] /], ['ol', /^\d+\. /]] as const)
      if (lines.every(l => re.test(l))) return `<${tag}>${lines.map(l => `<li>${inline(l.replace(re, ''))}</li>`).join('')}</${tag}>`;
    return `<p>${lines.map(inline).join('<br>')}</p>`;
  }).join('\n');
}
export const imagesIn = (body: string) => [...body.matchAll(/!\[[^\]]*\]\(image:([\w-]+)\)/g)].map(m => m[1]);
export const wordCount = (body: string) => body.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\]\([^)]*\)/g, ']').split(/\s+/).filter(w => /[a-z0-9]/i.test(w)).length;
