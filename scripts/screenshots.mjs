// Produces docs/*.png screenshots, public/og-image.png and docs/demo.webm (Playwright video).
// Usage: npm run build && npm run preview (in another shell), then: node scripts/screenshots.mjs [url]
import { chromium } from '@playwright/test';
import { mkdirSync, renameSync, readdirSync, rmSync } from 'node:fs';

const url = process.argv[2] ?? 'http://localhost:4173/JobMatch/';
mkdirSync('docs', { recursive: true });
const browser = await chromium.launch({ channel: 'chromium' });

async function analyze(page, { compare = false } = {}) {
  await page.goto(url);
  if (compare) {
    await page.getByRole('button', { name: /Compare another posting/ }).click();
    await page.getByRole('button', { name: /Compare another posting/ }).click();
  }
  await page.getByRole('button', { name: 'Try an example' }).click();
  await page.getByRole('button', { name: /Analyze match/ }).click();
  await page.waitForSelector('.ring-number');
  await page.waitForTimeout(1500);
}

async function shot(
  name,
  {
    theme = 'light',
    size = { width: 1280, height: 900 },
    mobile = false,
    tab,
    compare,
    full = false,
    input = false,
  } = {},
) {
  const ctx = await browser.newContext({
    viewport: size,
    colorScheme: theme,
    deviceScaleFactor: mobile ? 2 : 1,
    isMobile: mobile,
    hasTouch: mobile,
  });
  const page = await ctx.newPage();
  await page.addInitScript((th) => localStorage.setItem('jm-theme', th), theme);
  if (input) {
    await page.goto(url);
    await page.getByRole('button', { name: 'Try an example' }).click();
    await page.waitForTimeout(300);
  } else await analyze(page, { compare });
  if (tab) {
    await page.getByRole('tab', { name: tab }).click();
    await page.waitForTimeout(700);
  }
  await page.screenshot({ path: `docs/${name}.png`, fullPage: full });
  await ctx.close();
}

await shot('desktop-light', { input: true });
await shot('desktop-dark', { theme: 'dark', input: true });
await shot('results-light', {});
await shot('results-dark', { theme: 'dark' });
await shot('mobile', { size: { width: 390, height: 844 }, mobile: true, full: false });
await shot('mobile-results', { size: { width: 390, height: 844 }, mobile: true });
await shot('ats-check', { tab: 'ATS Check', full: true });
await shot('keywords', { tab: 'Keywords' });
await shot('compare', { compare: true, size: { width: 1280, height: 1000 } });

// og-image 1200x630 from the app itself
{
  const ctx = await browser.newContext({
    viewport: { width: 1200, height: 630 },
    colorScheme: 'light',
  });
  const page = await ctx.newPage();
  await page.addInitScript(() => localStorage.setItem('jm-theme', 'light'));
  await analyze(page);
  await page.screenshot({ path: 'public/og-image.png' });
  await ctx.close();
}

// demo video
{
  const ctx = await browser.newContext({
    viewport: { width: 1100, height: 700 },
    colorScheme: 'light',
    recordVideo: { dir: 'docs/_video', size: { width: 1100, height: 700 } },
  });
  const page = await ctx.newPage();
  await page.addInitScript(() => localStorage.setItem('jm-theme', 'light'));
  await page.goto(url);
  await page.waitForTimeout(1200);
  await page.getByRole('button', { name: 'Try an example' }).click();
  await page.waitForTimeout(1600);
  await page.getByRole('button', { name: /Analyze match/ }).click();
  await page.waitForTimeout(3200);
  for (const tab of ['Keywords', 'ATS Check', 'Bullet Points', 'Suggestions']) {
    await page.getByRole('tab', { name: tab }).click();
    await page.waitForTimeout(2200);
  }
  await page.locator('#theme-btn').click();
  await page.waitForTimeout(1800);
  await page.getByRole('tab', { name: 'Overview' }).click();
  await page.waitForTimeout(1800);
  await page.close();
  await ctx.close();
}
const vid = readdirSync('docs/_video')[0];
renameSync(`docs/_video/${vid}`, 'docs/demo.webm');
rmSync('docs/_video', { recursive: true });
await browser.close();
console.log('done');
