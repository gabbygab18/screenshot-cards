// Fills in the "Add feature" form of the SociableKIT admin. It adds new features only: it never clicks Edit or Delete, and it clicks Create once per feature.
import type { Page } from 'playwright-core';
import { connect, open, running } from './browser';
import { hasTitle, readHeading, sameWidget } from './feature';

const URL_ = process.env.SOCIABLEKIT_ADMIN_URL ?? 'https://admin.sociablekit.com/admin/resources/features.php';
// The parts of the admin page this relies on. If SociableKIT redesigns it, update these.
const SEL = { dialog: '.modal', heading: '.modal-title, .modal-header', title: '#feature_title', row: 'tbody tr' };
const onPage = (p: Page) => p.url().split(/[?#]/)[0] === URL_;

async function adminPage(): Promise<Page | undefined> {
  if (!(await running())) return;
  const pages = (await connect()).contexts().flatMap(c => c.pages()).reverse();
  return pages.find(onPage) ?? pages.find(p => p.url().startsWith(new URL(URL_).origin));
}
/** The open windows on the page, with every line of text in their tables. */
async function look(page: Page) {
  const found = await page.locator(SEL.dialog).evaluateAll((els, s) => els.map(e => ({
    shown: e.checkVisibility(),
    heading: (e.querySelector(s.heading) as HTMLElement | null)?.innerText ?? '',
    title: e.querySelector<HTMLInputElement>(s.title)?.value ?? null,
    lines: [...e.querySelectorAll<HTMLElement>(`${s.row} td`)].flatMap(td => td.innerText.split('\n')).map(t => t.trim()).filter(Boolean),
  })), SEL);
  const every = found.map(d => ({ ...d, ...readHeading(d.heading) })), all = every.filter(d => d.shown);
  return { any: all.length > 0, add: all.find(d => d.kind === 'add' && d.title !== null), list: all.find(d => d.kind === 'list'), behind: every.find(d => d.kind === 'list') };
}
const wait = (page: Page, ms: number) => page.waitForTimeout(ms);

async function ready(): Promise<Page> {
  if (!(await running())) {
    await open();
    for (let i = 0; i < 40 && !(await running()); i++) await new Promise(r => setTimeout(r, 250));
  }
  let page = await adminPage();
  const signIn = () => /login/i.test(new URL(page!.url()).pathname);
  if (!page) page = await (await connect()).contexts()[0].newPage();
  if (!onPage(page) && !(page.url().startsWith('http') && signIn())) await page.goto(URL_, { waitUntil: 'domcontentloaded', timeout: 30000 });
  const cdp = await page.context().newCDPSession(page);
  const { windowId, bounds } = await cdp.send('Browser.getWindowForTarget');
  if (bounds.windowState === 'minimized') await cdp.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'normal' } });
  await cdp.detach();
  await page.bringToFront();
  if (signIn()) throw new Error('Sign in to the SociableKIT admin in the Chrome window, then try again.');
  if (!onPage(page)) throw new Error('The Features page did not open. Check that your account can open it.');
  return page;
}

/** Opens the features list of the widget, unless it is open already. */
async function openList(page: Page, widget: string) {
  let now = await look(page);
  const other = [now.add, now.list].find(d => d && !sameWidget(d.widget, widget));
  if (other) throw new Error(`The admin page shows ${other.widget}, but these screenshots are in the ${widget} folder. Close that window, or rename the library folder if it is the same widget.`);
  if (now.add || now.list) return;
  if (now.any) throw new Error('Another window is open on the Features page. Close it, then try again.');
  const rows = page.locator(SEL.row).filter({ has: page.locator('button, a', { hasText: /edit features/i }) });
  await rows.first().waitFor({ timeout: 15000 }).catch(() => { throw new Error(`Click Edit Features for ${widget} on the admin page, then try again.`); });
  const names = await rows.evaluateAll(els => els.map(e => [...e.querySelectorAll<HTMLElement>('td')].flatMap(td => td.innerText.split('\n'))));
  const i = names.findIndex(lines => lines.some(l => sameWidget(l, widget)));
  if (i < 0) throw new Error(`${widget} was not found on the Features page. Rename the library folder to the exact name shown there, or click Edit Features for it yourself.`);
  await rows.nth(i).locator('button, a').filter({ hasText: /edit features/i }).first().click();
  for (let n = 0; n < 40 && !now.list; n++) { await wait(page, 250); now = await look(page); }
  if (!now.list || !sameWidget(now.list.widget, widget)) throw new Error(`The features of ${widget} did not open. Click Edit Features yourself, then try again.`);
}
/** The list loads after its window opens. Reading it too early would miss titles that are already there. */
async function readList(page: Page) {
  let before = '', steady = 0;
  for (let n = 0; n < 40; n++) {
    const text = (await look(page)).list?.lines.join('\n') ?? '';
    steady = text === before ? steady + 1 : 0;
    before = text;
    if (steady >= (text && !/loading/i.test(text) ? 3 : 14)) break;
    await wait(page, 250);
  }
  return before.split('\n');
}

export type Feature = { widget: string; title: string; description: string; image: string; name: string; last: string };
/** Fills in the form and clicks Create once. Returns 'exists' when the widget already has a feature with this title. `last` is the title this app filled in before, which may be replaced. */
export async function addFeature(f: Feature): Promise<'sent' | 'exists'> {
  if (!f.title || !f.description || !f.image.startsWith('data:image/webp;base64,')) throw new Error('This screenshot has no title, description or image yet.');
  const page = await ready();
  await openList(page, f.widget);
  let now = await look(page);
  if (now.add?.title && now.add.title !== f.last && now.add.title !== f.title) throw new Error('The Add feature form already has text in it. Finish or cancel it first.');
  // The list can be hidden while the form is open. It is still in the page then.
  const known = now.list ? await readList(page) : now.behind && sameWidget(now.behind.widget, f.widget) ? now.behind.lines : [];
  if (hasTitle(known, f.title)) return 'exists';
  if (!now.add) {
    await page.locator(SEL.dialog).filter({ visible: true }).locator('button, a').filter({ hasText: /^\W*add feature\W*$/i }).first().click({ timeout: 8000 });
    for (let n = 0; n < 40 && !now.add; n++) { await wait(page, 200); now = await look(page); }
    await wait(page, 400); // let the form finish opening, it clears its fields
  }
  now = await look(page);
  if (!now.add || !sameWidget(now.add.widget, f.widget)) throw new Error('The Add feature form did not open. Click Add feature yourself, then try again.');
  const form = page.locator('form').filter({ has: page.locator(SEL.title) }).filter({ visible: true }).first();
  await form.locator(SEL.title).fill(f.title);
  await form.locator('textarea').first().fill(f.description);
  await form.locator('input[type="file"]').first().setInputFiles({ name: f.name, mimeType: 'image/webp', buffer: Buffer.from(f.image.slice(f.image.indexOf(',') + 1), 'base64') });
  if ((await form.locator(SEL.title).inputValue()) !== f.title || (await form.locator('textarea').first().inputValue()) !== f.description)
    throw new Error('The form did not keep the text, so nothing was saved. Try again.');
  if (!(await form.locator('input[type="file"]').first().evaluate(e => (e as HTMLInputElement).files?.length))) throw new Error('The form did not keep the image, so nothing was saved. Try again.');
  // Look once more: this saves to the live product page.
  now = await look(page);
  if (!now.add || !sameWidget(now.add.widget, f.widget) || now.add.title !== f.title) throw new Error('The form changed before it was saved, so nothing was saved. Try again.');
  await page.locator(SEL.dialog).filter({ has: page.locator(SEL.title) }).filter({ visible: true }).locator('button').filter({ hasText: /^\s*create\s*$/i }).click({ timeout: 8000, noWaitAfter: true });
  return 'sent';
}

/** After Create: is the form still open, is the feature in the list, or did the form close without it? */
export async function featureState(widget: string, title: string): Promise<'open' | 'added' | 'missing' | 'away'> {
  const page = await adminPage();
  if (!page || !onPage(page)) return 'away';
  const now = await look(page).catch(() => undefined); // the page may be reloading
  if (!now) return 'away';
  if (now.add) return 'open';
  if (!now.list || !sameWidget(now.list.widget, widget)) return 'away';
  return hasTitle(now.list.lines, title) ? 'added' : 'missing';
}
/** Opens the list again when saving closed it, to check that the feature is there. */
export async function reopenList(widget: string) {
  const page = await ready();
  await openList(page, widget);
  await readList(page);
}
