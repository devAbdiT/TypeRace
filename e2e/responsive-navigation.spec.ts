import { test, expect } from '@playwright/test';

test.use({ viewport: { width: 375, height: 812 } });

test('mobile navigation opens, closes and reaches practice', async ({ page }) => {
  await page.goto('/');
  const menu = page.getByRole('button', { name: 'Open menu' });
  await menu.click();
  const dialog = page.getByRole('dialog', { name: 'Navigation menu' });
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await menu.click();
  await dialog.getByRole('link', { name: 'Solo Practice' }).click();
  await expect(page.getByRole('heading', { name: 'Practice Arena' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Mobile quick navigation' })).toBeVisible();
});

test('home actions fit a narrow viewport', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Find Race' }).first()).toBeVisible();
  const dimensions = await page.evaluate(() => ({
    width: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth,
  }));
  expect(dimensions.content).toBeLessThanOrEqual(dimensions.width);
});
