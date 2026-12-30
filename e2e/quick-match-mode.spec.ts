import { test, expect } from '@playwright/test';

test('Quick Match sends the selected mode', async ({ page }) => {
  await page.route('**/api/matchmaking/join', (route) =>
    route.fulfill({ status: 503, json: { error: 'Test response' } })
  );
  await page.goto('/play');
  await page.getByLabel(/guest display name/i).fill('TestRacer');
  await page.getByRole('button', { name: /Hard.*Capitals/i }).click();
  const request = page.waitForRequest('**/api/matchmaking/join');
  await page.getByRole('button', { name: 'Find Race' }).click();
  expect((await request).postDataJSON()).toMatchObject({ mode: 'hard', username: 'TestRacer' });
});
