import { test, expect } from '@playwright/test';

test('practice loads without hydration errors and Tab does not type', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/practice?mode=classic');
  const paragraph = page.getByTestId('typing-paragraph');
  await expect(paragraph).toBeVisible();
  await paragraph.click();
  await page.keyboard.press('Tab');
  await expect(paragraph).toHaveAttribute('data-current-index', '0');
  expect(errors.filter((error) => /hydration/i.test(error))).toEqual([]);
});

test('completed classic practice reports correct accuracy', async ({ page }) => {
  await page.goto('/practice?mode=classic');
  const paragraph = page.getByTestId('typing-paragraph');
  await expect(paragraph).toBeVisible();
  const text = await paragraph.textContent();
  expect(text).toBeTruthy();
  await paragraph.click();
  await page.keyboard.type(text!);
  await expect(page.getByText('Practice Complete')).toBeVisible();
  await expect(page.getByText('100%', { exact: true }).last()).toBeVisible();
});
