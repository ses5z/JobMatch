import { test, expect } from '@playwright/test';

test.use({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });

test('mobile layout is usable without horizontal scroll', async ({ page }) => {
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('./');
  const overflow = () =>
    page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(await overflow()).toBeLessThanOrEqual(1);
  await page.getByRole('button', { name: 'Try an example' }).click();
  await page.getByRole('button', { name: /Analyze match/ }).click();
  await expect(page.locator('.ring-number')).toBeVisible();
  expect(await overflow()).toBeLessThanOrEqual(1);
  for (const name of ['Keywords', 'ATS Check', 'Bullet Points', 'Suggestions']) {
    await page.getByRole('tab', { name }).click();
    expect(await overflow()).toBeLessThanOrEqual(1);
  }
  expect(errors).toEqual([]);
});

test('mobile: header on one row and all tabs visible', async ({ page }) => {
  await page.goto('./');
  const ys = await page
    .locator('.topbar-actions button')
    .evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().top)));
  expect(new Set(ys).size).toBe(1);
  await expect(page.locator('#theme-btn')).toBeVisible();
  await page.getByRole('button', { name: 'Try an example' }).click();
  await page.getByRole('button', { name: /Analyze match/ }).click();
  const boxes = await page
    .getByRole('tab')
    .evaluateAll((els) => els.map((e) => e.getBoundingClientRect()));
  expect(boxes).toHaveLength(5);
  for (const b of boxes) expect(b.right).toBeLessThanOrEqual(376);
});
