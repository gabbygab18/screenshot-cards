// Drives a dedicated Chrome window on the SociableKIT customizer. It only clicks section tabs: nothing is changed or saved.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium, type Browser, type CDPSession, type Page } from 'playwright-core';
import * as cursor from './cursor.js';
import type { Setting } from './writer';

const PORT = Number(process.env.CARDS_CHROME_PORT ?? 9223); // showit-ai uses 9222
const START = process.env.SOCIABLEKIT_URL ?? 'https://v2.sociablekit.com/widgets';
const CHROMES = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  path.join(process.env.LOCALAPPDATA ?? '', 'Google\\Chrome\\Application\\chrome.exe'),
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
];
// The parts of the customizer this relies on. If SociableKIT redesigns it, update these.
const SEL = {
  tab: '.cz-rail .cz-tab:not(.cz-tab-analytics)',
  heading: '.cz-cat-title',
  panel: '.cz-panel-scroll',
  preview: '.cz-canvas .preview-frame',
  widget: '.cz-name',
  loading: '.skeleton, .is-skeleton, [aria-busy="true"]',
  setting: '.toggle-label, .field-label, .template-name',
};
// The same for the My Widgets page. Widgets shared by teammates are left out.
const LIST = {
  card: '.widgets-grid .widget-card:not(.shared-group *)',
  link: 'a.widget-card-title-link',
  name: '.widget-card-name',
  next: 'nav [aria-label="Next page"]:not([disabled]):not(.shared-group *)',
  busy: '.widgets-grid[aria-busy="true"]:not(.shared-group *)',
  empty: '.empty-state',
};
export const PREVIEW = 'Widget preview';

export type Status =
  | { state: 'closed' | 'browsing' }
  | { state: 'ready'; widget: string; tabs: string[] };

export type Widget = { id: string; type: string; name: string };

const store = globalThis as { skBrowser?: Browser; skQueue?: Page }; // survives dev reloads

export async function running() {
  try { return (await fetch(`http://127.0.0.1:${PORT}/json/version`, { signal: AbortSignal.timeout(800) })).ok; } catch { return false; }
}
export async function connect() {
  if (!store.skBrowser?.isConnected()) {
    store.skBrowser = await chromium.connectOverCDP(`http://127.0.0.1:${PORT}`);
    // Without a listener, Playwright cancels every browser question by itself, so "Delete this feature?" was answered No before the user could see it.
    // Questions are left to the user. Messages are closed, because they would hold up the app, and so is everything in the app's own tab.
    for (const c of store.skBrowser.contexts()) c.on('dialog', d => {
      const own = !!store.skQueue && d.page() === store.skQueue;
      if (own && d.type() === 'beforeunload') d.accept().catch(() => {});
      else if (own || d.type() === 'alert') d.dismiss().catch(() => {});
    });
  }
  return store.skBrowser;
}
async function customizer(): Promise<Page | undefined> {
  const browser = await connect();
  if (store.skQueue && !store.skQueue.isClosed()) return store.skQueue;
  const pages = browser.contexts().flatMap(c => c.pages()).filter(p => /\/customizer\/\d+/.test(p.url()));
  for (const p of pages.reverse()) if (await p.locator(SEL.tab).count()) return p;
}

export async function open() {
  if (await running()) {
    const ctx = (await connect()).contexts()[0], page = (await customizer()) ?? ctx.pages()[0] ?? (await ctx.newPage());
    if (page.url() === 'about:blank') await page.goto(START);
    await page.bringToFront();
    return;
  }
  const chrome = CHROMES.find(p => fs.existsSync(p));
  if (!chrome) throw new Error('Google Chrome was not found. Install it, then try again.');
  spawn(chrome, [
    `--remote-debugging-port=${PORT}`, '--no-first-run', '--no-default-browser-check',
    // Keep drawing while this window is behind the app.
    '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling',
    `--user-data-dir=${path.join(process.env.CARDS_DATA ?? process.cwd(), '.profile')}`, START,
  ], { detached: true, stdio: 'ignore' }).unref();
}

/** Several widgets are captured in a tab of their own, so a widget the user is editing is never left or reloaded. */
async function queueTab() {
  if (!(await running())) throw new Error('The Chrome window is closed. Open SociableKIT first.');
  const browser = await connect();
  if (!store.skQueue || store.skQueue.isClosed()) store.skQueue = await browser.contexts()[0].newPage();
  return store.skQueue;
}
export async function closeQueue() {
  await store.skQueue?.close().catch(() => {});
  store.skQueue = undefined;
}
/** Waits until one of the selectors shows up, or says so when SociableKIT asks to sign in. */
async function arrive(page: Page, to: string, sel: string) {
  await page.goto(new URL(to, START).href, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForFunction(s => /^\/login/.test(location.pathname) || !!document.querySelector(s), sel, { timeout: 30000 });
  if (/^\/login/.test(new URL(page.url()).pathname)) throw new Error('Sign in to SociableKIT in the Chrome window, then try again.');
}

export async function widgets(): Promise<Widget[]> {
  try {
    const page = await queueTab(), found = new Map<string, Widget>();
    await arrive(page, '/widgets', `${LIST.card}, ${LIST.empty}`);
    for (let n = 0; n < 100; n++) {
      const rows = await page.locator(LIST.card).evaluateAll((els, l) => els.map(e => ({
        id: e.querySelector(l.link)?.getAttribute('href')?.match(/\/customizer\/(\d+)/)?.[1] ?? '',
        type: e.querySelector(l.link)?.textContent?.trim() ?? '', name: e.querySelector(l.name)?.textContent?.trim() ?? '',
      })), LIST);
      const before = found.size;
      for (const w of rows) if (w.id && w.type) found.set(w.id, w);
      const next = page.locator(LIST.next);
      if (found.size === before || !(await next.count())) break;
      const first = rows[0]?.id;
      await next.first().click();
      await page.waitForFunction(([l, id]) => !document.querySelector(l.busy)
        && !document.querySelector(l.card)?.querySelector(l.link)?.getAttribute('href')?.endsWith(`/${id}`), [LIST, first] as const, { timeout: 20000 });
    }
    return [...found.values()];
  } finally { await closeQueue(); }
}

/** Opens one widget in the capture tab and returns its sections. */
export async function openWidget(id: string): Promise<string[]> {
  if (!/^\d+$/.test(id)) throw new Error('This widget has no valid number.');
  await arrive(await queueTab(), `/customizer/${id}`, SEL.tab);
  const s = await status();
  return s.state === 'ready' ? s.tabs : [];
}

export async function status(): Promise<Status> {
  if (!(await running())) return { state: 'closed' };
  const page = await customizer();
  if (!page) return { state: 'browsing' };
  const tabs = (await page.locator(`${SEL.tab} > span:not(.cz-tab-badge)`).allInnerTexts()).map(t => t.trim()).filter(Boolean);
  const widget = (await page.locator(SEL.widget).first().innerText()).trim();
  return { state: 'ready', widget, tabs: [...tabs, PREVIEW] };
}

export async function capture(tab: string): Promise<{ image: string; settings: Setting[] }> {
  const page = (await running()) ? await customizer() : undefined;
  if (!page) throw new Error('Open a widget in the SociableKIT customizer first.');
  const cdp = await page.context().newCDPSession(page);
  const { windowId } = await cdp.send('Browser.getWindowForTarget');
  // Chrome stops drawing a minimized window or a tab in the background, which stalls the capture. Bring it back, also midway.
  const wake = async () => {
    const { bounds } = await cdp.send('Browser.getWindowBounds', { windowId });
    if (bounds.windowState === 'minimized') await cdp.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'normal' } });
    // document.hidden is not reliable while the page is being driven, so check that it really draws.
    const drawing = await page.evaluate(() => Promise.race([
      new Promise<boolean>(r => requestAnimationFrame(() => r(true))), new Promise<boolean>(r => setTimeout(() => r(false), 700)),
    ]));
    if (!drawing) await page.bringToFront();
  };
  await wake();
  const awake = setInterval(() => wake().catch(() => {}), 1000);
  try {
    return await captureTab(page, cdp, tab);
  } finally {
    clearInterval(awake);
    await cdp.detach().catch(() => {});
  }
}

async function captureTab(page: Page, cdp: CDPSession, tab: string) {
  const isPreview = tab === PREVIEW;
  if (!isPreview) {
    const labels = await page.locator(SEL.tab).evaluateAll(els => els.map(e => e.querySelector('span')?.textContent?.trim()));
    const i = labels.indexOf(tab);
    if (i < 0) throw new Error(`The ${tab} tab is not in this widget.`);
    await cursor.say(page, `Capturing ${tab}`);
    await cursor.click(page, page.locator(SEL.tab).nth(i));
    await page.waitForFunction(([sel, t]) => document.querySelector(sel)?.textContent?.trim() === t, [SEL.heading, tab] as const, { timeout: 8000 })
      .catch(() => { throw new Error(`The ${tab} tab did not open. A pop-up may be in the way.`); });
  }

  // Templates and posts load after the tab opens. Do not photograph their placeholders.
  if (!isPreview) await page.waitForFunction(([p, l]) => !document.querySelector(p)?.querySelector(l), [SEL.panel, SEL.loading] as const, { timeout: 15000 })
    .catch(() => { throw new Error(`The ${tab} tab is still loading. Try it again.`); });

  const target = page.locator(isPreview ? SEL.preview : SEL.panel).first();
  if (!(await target.count())) throw new Error(`Could not find ${isPreview ? 'the widget preview' : 'the settings panel'}.`);
  const hideCursor = (hide: boolean) => page.evaluate(h => {
    for (const id of ['ai-cursor', 'ai-buddy']) { const el = document.getElementById(id); if (el) el.style.visibility = h ? 'hidden' : ''; }
  }, hide);
  try {
    await hideCursor(true);
    const win = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }));
    // The page measures in its own pixels, Chrome cuts the picture in screen pixels. They differ when the user zooms the page.
    const zoom = (await cdp.send('Page.getLayoutMetrics')).cssVisualViewport.zoom ?? 1;
    // Grow the page until the panel no longer scrolls, at up to 3x sharpness. Images can add height, so measure twice.
    let height = win.h, scale = 3;
    for (let pass = 0; pass < 2; pass++) {
      height += await target.evaluate(el => { el.scrollTop = 0; return Math.max(0, el.scrollHeight - el.clientHeight); });
      height = Math.min(height, 12000);
      scale = Math.min(3 / zoom, 16000 / (height * zoom)); // Chrome cannot draw images taller than about 16,000 px
      await cdp.send('Emulation.setDeviceMetricsOverride', { width: Math.ceil(Math.max(win.w, 1280) * zoom), height: Math.ceil(height * zoom), deviceScaleFactor: scale, mobile: false });
      await target.evaluate(el => Promise.race([
        Promise.all([...el.querySelectorAll('img')].map(img => { img.loading = 'eager'; return img.decode().catch(() => {}); })),
        new Promise(r => setTimeout(r, 5000)),
      ]));
      await page.waitForTimeout(300);
    }
    const box = await target.boundingBox();
    if (!box) throw new Error('The panel is hidden. Make the Chrome window wider and try again.');
    const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', clip: { x: box.x * zoom, y: box.y * zoom, width: box.width * zoom, height: box.height * zoom, scale: 1 } });
    const settings = isPreview ? [] : await target.locator(SEL.setting).evaluateAll(els => els.filter(e => e.checkVisibility()).map(e => {
      // Choices of a dropdown or a row of buttons. Long lists, such as fonts, are left out.
      const options = [...(e.closest('[data-field]')?.querySelectorAll('option:not([disabled]), .segment') ?? [])].map(o => (o.textContent ?? '').trim()).filter(Boolean);
      return { label: (e.textContent ?? '').trim(), toggle: e.classList.contains('toggle-label'), ...(options.length > 1 && options.length < 9 && { options }) };
    }));
    return { image: `data:image/png;base64,${data}`, settings };
  } finally {
    await cdp.send('Emulation.clearDeviceMetricsOverride').catch(() => {});
    await hideCursor(false).catch(() => {});
    await cursor.say(page, '').catch(() => {});
  }
}
