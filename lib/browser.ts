// Drives a dedicated Chrome window on the SociableKIT customizer. It only clicks section tabs: nothing is changed or saved.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium, type Browser, type CDPSession, type Page } from 'playwright-core';
import * as cursor from './cursor.js';
import type { Setting } from './writer';

const PORT = 9223; // showit-ai uses 9222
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
  setting: '.toggle-label, .field-label, .template-name',
};
export const PREVIEW = 'Widget preview';

export type Status =
  | { state: 'closed' | 'browsing' }
  | { state: 'ready'; widget: string; tabs: string[] };

const store = globalThis as { skBrowser?: Browser }; // survives dev reloads

async function running() {
  try { return (await fetch(`http://127.0.0.1:${PORT}/json/version`, { signal: AbortSignal.timeout(800) })).ok; } catch { return false; }
}
async function customizer(): Promise<Page | undefined> {
  if (!store.skBrowser?.isConnected()) store.skBrowser = await chromium.connectOverCDP(`http://127.0.0.1:${PORT}`);
  const pages = store.skBrowser.contexts().flatMap(c => c.pages()).filter(p => /\/customizer\/\d+/.test(p.url()));
  for (const p of pages.reverse()) if (await p.locator(SEL.tab).count()) return p;
}

export async function open() {
  if (await running()) {
    if (!store.skBrowser?.isConnected()) store.skBrowser = await chromium.connectOverCDP(`http://127.0.0.1:${PORT}`);
    const ctx = store.skBrowser.contexts()[0], page = (await customizer()) ?? ctx.pages()[0] ?? (await ctx.newPage());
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
