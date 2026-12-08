import { test, expect } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const fixture = (n) => path.join(dir, '..', 'fixtures', n);

let errors;
test.beforeEach(async ({ page }) => {
  errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('./');
});
test.afterEach(() => {
  expect(errors, 'console errors').toEqual([]);
});

async function analyzeExample(page) {
  await page.getByRole('button', { name: 'Try an example' }).click();
  await page.getByRole('button', { name: /Analyze match/ }).click();
  await expect(page.locator('.ring-number')).toBeVisible();
}

test('shows privacy badge, language note and footer', async ({ page }) => {
  await expect(page.getByText('100% private — your CV never leaves your browser.')).toBeVisible();
  await expect(page.getByText(/Analysis works for English CVs/)).toBeVisible();
  await expect(page.getByText('Built by Yusuf Cem Yılmaz')).toBeVisible();
  await expect(page.getByRole('link', { name: 'View on GitHub' })).toHaveAttribute(
    'href',
    /github\.com\/ses5z\/JobMatch/,
  );
});

test('shows a helpful error on empty input', async ({ page }) => {
  await page.getByRole('button', { name: /Analyze match/ }).click();
  await expect(page.locator('#form-error')).toContainText('Your CV is empty');
  await page.locator('#cv-text').fill('Some CV text');
  await page.getByRole('button', { name: /Analyze match/ }).click();
  await expect(page.locator('#form-error')).toContainText('job posting is empty');
});

test('loads an example and analyzes it', async ({ page }) => {
  await analyzeExample(page);
  await expect(page.getByRole('heading', { name: 'Overall match' })).toBeVisible();
  await expect(page.getByRole('progressbar', { name: 'Hard skills' })).toBeVisible();
  await expect(page.getByText('How is this calculated?')).toBeVisible();
  await expect(page.locator('.ring-number')).not.toHaveText('0');
  await expect(page.getByRole('heading', { name: 'Top 5 quick wins' })).toBeVisible();
});

test('counters update while typing', async ({ page }) => {
  await page.locator('#cv-text').fill('hello world');
  await expect(page.locator('#cv-counter')).toContainText('11 characters');
});

test('uploads a PDF CV', async ({ page }) => {
  await page.locator('#cv-file').setInputFiles(fixture('sample-cv.pdf'));
  await expect(page.locator('#cv-text')).toHaveValue(/Jordan Ellis/);
  await expect(page.locator('#cv-text')).toHaveValue(/Tableau/);
  await expect(page.locator('#cv-status')).toContainText('Loaded');
});

test('uploads a DOCX CV', async ({ page }) => {
  await page.locator('#cv-file').setInputFiles(fixture('sample-cv.docx'));
  await expect(page.locator('#cv-text')).toHaveValue(/Jordan Ellis/);
  await expect(page.locator('#cv-text')).toHaveValue(/- Built Tableau dashboards/);
});

test('uploads a TXT CV and rejects unsupported files', async ({ page }) => {
  await page.locator('#cv-file').setInputFiles(fixture('sample-cv.txt'));
  await expect(page.locator('#cv-text')).toHaveValue(/Harbor Retail/);
  await page
    .locator('#cv-file')
    .setInputFiles({ name: 'x.png', mimeType: 'image/png', buffer: Buffer.from('x') });
  await expect(page.locator('#cv-status')).toContainText('not supported');
});

test('PDF CV can be analyzed against an example job', async ({ page }) => {
  await page.locator('#cv-file').setInputFiles(fixture('sample-cv.pdf'));
  await expect(page.locator('#cv-text')).toHaveValue(/Jordan Ellis/);
  await page.locator('#sample-select').selectOption('junior-data-analyst');
  await page.getByRole('button', { name: 'Try an example' }).click();
  // example replaces CV; load PDF again to keep it
  await page.locator('#cv-file').setInputFiles(fixture('sample-cv.pdf'));
  await expect(page.locator('#cv-text')).toHaveValue(/Jordan Ellis/);
  await page.getByRole('button', { name: /Analyze match/ }).click();
  await expect(page.locator('.ring-number')).toBeVisible();
  await page.getByRole('tab', { name: 'Keywords' }).click();
  await expect(page.locator('.chip-good', { hasText: 'SQL' })).toBeVisible();
});

test('switches between all tabs, with keyboard support', async ({ page }) => {
  await analyzeExample(page);
  await page.getByRole('tab', { name: 'Keywords' }).click();
  await expect(page.getByRole('heading', { name: /Matched keywords/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: /Missing keywords/ })).toBeVisible();
  await expect(page.locator('mark.hl-match').first()).toBeVisible();
  await page.getByRole('tab', { name: 'ATS Check' }).click();
  await expect(page.getByRole('heading', { name: 'ATS compatibility checks' })).toBeVisible();
  await expect(page.locator('.check')).toHaveCount(8);
  await page.getByRole('tab', { name: 'Bullet Points' }).click();
  await expect(page.getByRole('table')).toBeVisible();
  await page.getByRole('tab', { name: 'Suggestions' }).click();
  await expect(page.getByRole('heading', { name: 'Tailored summary draft' })).toBeVisible();
  await page.getByRole('tab', { name: 'Suggestions' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Overview' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
});

test('clicking a highlight explains it', async ({ page }) => {
  await analyzeExample(page);
  await page.getByRole('tab', { name: 'Keywords' }).click();
  await page.locator('mark.hl-weak').first().click();
  await expect(page.locator('.explain')).toContainText('Score');
  await page.locator('mark.hl-match').first().click();
  await expect(page.locator('.explain')).toContainText('Found in your CV');
});

test('toggles the theme', async ({ page }) => {
  const html = page.locator('html');
  const before = await html.getAttribute('data-theme');
  await page.locator('#theme-btn').click();
  const after = await html.getAttribute('data-theme');
  expect(after).toBeTruthy();
  expect(after).not.toBe(before);
  await page.locator('#theme-btn').click();
  expect(await html.getAttribute('data-theme')).not.toBe(after);
});

test('switches the interface language to Turkish and back', async ({ page }) => {
  await page.locator('#lang-btn').click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('ATS');
  await expect(page.getByRole('button', { name: /Uyumu analiz et/ })).toBeVisible();
  await page.getByRole('button', { name: 'Örnek dene' }).click();
  await page.getByRole('button', { name: /Uyumu analiz et/ }).click();
  await expect(page.getByRole('tab', { name: 'ATS Kontrolü' })).toBeVisible();
  await expect(page.getByText('Bu nasıl hesaplanıyor?')).toBeVisible();
  await page.locator('#lang-btn').click();
  await expect(page.getByRole('tab', { name: 'ATS Check' })).toBeVisible();
});

test('history: saved analyses can be reopened and deleted', async ({ page }) => {
  await analyzeExample(page);
  await page.getByRole('button', { name: /Edit inputs/ }).click();
  await page.locator('#cv-clear').click();
  await page.getByRole('button', { name: /History/ }).click();
  const item = page.locator('.hist-item').first();
  await expect(item).toContainText('Marketing Analyst');
  await item.getByRole('button', { name: 'Open' }).click();
  await expect(page.locator('.ring-number')).toBeVisible();
  await page.getByRole('button', { name: /History/ }).click();
  await page
    .locator('.hist-item')
    .first()
    .getByRole('button', { name: /Delete/ })
    .click();
  await expect(page.getByText('No saved analyses yet')).toBeVisible();
});

test('compare mode shows scores side by side', async ({ page }) => {
  await page.getByRole('button', { name: /Compare another posting/ }).click();
  await page.getByRole('button', { name: /Compare another posting/ }).click();
  await expect(page.locator('.job-item')).toHaveCount(3);
  await expect(page.getByRole('button', { name: /Compare another posting/ })).toBeHidden();
  await page.getByRole('button', { name: 'Try an example' }).click();
  await page.getByRole('button', { name: /Analyze match/ }).click();
  await expect(page.locator('.compare-card')).toHaveCount(3);
  await expect(page.locator('.best-flag')).toHaveCount(1);
  await page.locator('.compare-card').nth(1).getByRole('button').click();
  await expect(page.locator('.compare-card').nth(1)).toHaveAttribute('data-selected', 'true');
});

test('copy report button gives feedback', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await analyzeExample(page);
  await page.getByRole('button', { name: 'Copy report' }).click();
  await expect(page.locator('#toast')).toContainText('copied');
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toContain('Overall match:');
});

test('download report fills the printable report', async ({ page }) => {
  await analyzeExample(page);
  await page.evaluate(() => (window.print = () => (window.__printed = true)));
  await page.getByRole('button', { name: /Download report/ }).click();
  expect(await page.evaluate(() => window.__printed)).toBe(true);
  await expect(page.locator('#print-root h1')).toHaveText('JobMatch report');
});

test('works with browser storage disabled', async ({ browser }) => {
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(String(e)));
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new Error('blocked');
      },
    });
  });
  await page.goto('./');
  await page.getByRole('button', { name: 'Try an example' }).click();
  await page.getByRole('button', { name: /Analyze match/ }).click();
  await expect(page.locator('.ring-number')).toBeVisible();
  await page.getByRole('button', { name: /History/ }).click();
  await expect(page.getByText(/storage is unavailable/)).toBeVisible();
  expect(errs).toEqual([]);
  await ctx.close();
});

test('the most recently chosen file wins when uploads overlap', async ({ page }) => {
  await page.locator('#cv-file').setInputFiles(fixture('sample-cv.pdf'));
  await page.locator('#cv-file').setInputFiles({
    name: 'other.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('Totally different CV text'),
  });
  await expect(page.locator('#cv-status')).toContainText('Loaded other.txt');
  await page.waitForTimeout(800);
  await expect(page.locator('#cv-text')).toHaveValue('Totally different CV text');
  await page.locator('#cv-file').setInputFiles(fixture('sample-cv.docx'));
  await page
    .locator('#cv-file')
    .setInputFiles({ name: 'x.png', mimeType: 'image/png', buffer: Buffer.from('x') });
  await page.waitForTimeout(800);
  await expect(page.locator('#cv-status')).toContainText('not supported');
});

test('keyboard focus stays inside the history dialog after deleting', async ({ page }) => {
  await analyzeExample(page);
  await page.getByRole('button', { name: /History/ }).click();
  await page
    .locator('.hist-item')
    .first()
    .getByRole('button', { name: /Delete/ })
    .click();
  expect(await page.evaluate(() => !!document.activeElement.closest('dialog'))).toBe(true);
});

test('Turkish UI: copied report and contact message are translated', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.locator('#lang-btn').click();
  await page.getByRole('button', { name: 'Örnek dene' }).click();
  await page
    .locator('#cv-text')
    .fill('Ayşe Demir\nYazılım mühendisi\nExperience\n- Built 3 apps for 200 users');
  await page.getByRole('button', { name: /Uyumu analiz et/ }).click();
  await page.getByRole('tab', { name: 'ATS Kontrolü' }).click();
  await expect(page.locator('.check-fail').first()).toContainText('e-posta');
  await expect(page.locator('.check-fail').first()).not.toContainText('e-mail');
  await page.getByRole('button', { name: 'Raporu kopyala' }).click();
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toContain('Genel uyum:');
  expect(text).not.toContain('Overall match');
  expect(await page.locator('nav').first().getAttribute('aria-label')).toBe('Ana');
});

test('shows a notice when a posting has no recognizable keywords', async ({ page }) => {
  await page.locator('#cv-text').fill('Jane Doe\njane@example.com\nEngineer');
  await page
    .locator('#job-text-0')
    .fill('We are a friendly family. Bring your energy and enthusiasm.');
  await page.getByRole('button', { name: /Analyze match/ }).click();
  await expect(
    page.getByRole('alert').filter({ hasText: 'No recognizable keywords' }),
  ).toBeVisible();
});
