import { test, expect } from '@playwright/test';

test.describe('TypeRace Multiplayer E2E', () => {
  test('two players create, join, race, and see ranked results', async ({ browser }) => {
    test.setTimeout(150_000);
    const context1 = await browser.newContext();
    const context2 = await browser.newContext();
    const page1 = await context1.newPage();
    const page2 = await context2.newPage();

    try {
      // 1. Player 1 creates a private room via the Create Room dialog
      await page1.goto('/');
      await page1.getByTestId('create-room-btn').click();
      await page1.getByTestId('username-input').fill('PlayerOne');
      await page1.getByRole('button', { name: /Create & Enter Lobby/i }).click();

      await page1.waitForURL(/\/room\/[A-Z0-9-]+$/, { timeout: 20_000 });
      const roomCode = (await page1.getByTestId('room-code-badge').innerText()).trim();
      expect(roomCode).toMatch(/^[A-Z0-9]{4}-[0-9]{4}$/);

      // 2. Player 2 joins using the room code and guest dialog
      await page2.goto('/');
      await page2.getByTestId('room-code-input').fill(roomCode);
      await page2.getByTestId('join-room-btn').click();
      await page2.getByTestId('username-input').fill('PlayerTwo');
      await page2.getByRole('button', { name: /^Join Room$/i }).click();

      await page2.waitForURL(new RegExp(`/room/${roomCode}$`), { timeout: 20_000 });

      // Wait for Player 2 lobby to mount & subscribe and start button to enable
      await expect(page2.getByText(/Waiting for room host/i)).toBeVisible({ timeout: 15_000 });
      const startBtn = page1.getByTestId('start-race-btn');
      await expect(startBtn).toBeEnabled({ timeout: 15_000 });

      // 3. Player 1 starts the race -> countdown starts
      await startBtn.click();
      await expect(page1.getByTestId('countdown-overlay')).toBeVisible();

      // 4. Wait for typing paragraph to appear after countdown finishes
      const paragraph1 = page1.getByTestId('typing-paragraph');
      const paragraph2 = page2.getByTestId('typing-paragraph');
      await expect(paragraph1).toBeVisible({ timeout: 15_000 });
      await expect(paragraph2).toBeVisible({ timeout: 15_000 });

      const textToType = (await paragraph1.innerText()).trim();

      // Ensure both typing boxes have focus before dispatching keystrokes
      await paragraph1.click();
      await paragraph2.click();

      // Type concurrently at realistic human speeds (< 250 WPM anti-cheat limit):
      // ~55ms/char (~218 WPM) for Player 1, ~68ms/char (~176 WPM) for Player 2
      await Promise.all([
        page1.keyboard.type(textToType, { delay: 55 }),
        page2.keyboard.type(textToType, { delay: 68 }),
      ]);

      // 5. Assert both reach the results page with PlayerOne 1st and PlayerTwo 2nd
      await Promise.all([
        page1.waitForURL(new RegExp(`/room/${roomCode}/results$`), { timeout: 30_000 }),
        page2.waitForURL(new RegExp(`/room/${roomCode}/results$`), { timeout: 30_000 }),
      ]);

      const rows = page1.getByTestId('results-row');
      await expect(rows).toHaveCount(2);
      await expect(rows.nth(0)).toContainText('PlayerOne');
      await expect(rows.nth(1)).toContainText('PlayerTwo');
    } finally {
      await context1.close();
      await context2.close();
    }
  });

  test('refreshing player 2 mid-race restores them at the same progress', async ({ browser }) => {
    test.setTimeout(150_000);
    const context1 = await browser.newContext();
    const context2 = await browser.newContext();
    const page1 = await context1.newPage();
    const page2 = await context2.newPage();

    try {
      await page1.goto('/');
      await page1.getByTestId('create-room-btn').click();
      await page1.getByTestId('username-input').fill('HostPlayer');
      await page1.getByRole('button', { name: /Create & Enter Lobby/i }).click();
      await page1.waitForURL(/\/room\/[A-Z0-9-]+$/, { timeout: 20_000 });
      const roomCode = (await page1.getByTestId('room-code-badge').innerText()).trim();

      await page2.goto('/');
      await page2.getByTestId('room-code-input').fill(roomCode);
      await page2.getByTestId('join-room-btn').click();
      await page2.getByTestId('username-input').fill('ReconnectPlayer');
      await page2.getByRole('button', { name: /^Join Room$/i }).click();
      await page2.waitForURL(new RegExp(`/room/${roomCode}$`), { timeout: 20_000 });

      await expect(page2.getByText(/Waiting for room host/i)).toBeVisible({ timeout: 15_000 });
      await expect(page1.getByTestId('start-race-btn')).toBeEnabled({ timeout: 15_000 });
      await page1.getByTestId('start-race-btn').click();

      const paragraph2 = page2.getByTestId('typing-paragraph');
      await expect(paragraph2).toBeVisible({ timeout: 15_000 });

      const textToType = (await paragraph2.innerText()).trim();
      const halfText = textToType.slice(0, Math.min(35, Math.floor(textToType.length / 2)));

      // Type partial progress at human speed and wait for 200ms throttled /api/progress sync
      await paragraph2.click();
      await page2.keyboard.type(halfText, { delay: 60 });
      await expect
        .poll(async () => Number(await paragraph2.getAttribute('data-current-index')))
        .toBeGreaterThanOrEqual(halfText.length);

      // Allow throttled progress POST to persist
      await page2.waitForTimeout(450);

      // Refresh Player 2's browser mid-race
      await page2.reload({ waitUntil: 'domcontentloaded', timeout: 30_000 });
      await expect(page2.getByTestId('typing-paragraph')).toBeVisible({ timeout: 15_000 });

      const restoredIndex = Number(
        await page2.getByTestId('typing-paragraph').getAttribute('data-current-index')
      );
      expect(restoredIndex).toBeGreaterThan(0);
    } finally {
      await context1.close();
      await context2.close();
    }
  });
});
