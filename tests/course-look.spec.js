// The students' course pages (skill.html) in the "Dark studio" look (teacher, 2026-12-26): the board on top names the part,
// a dark card, a lime Start button.
const { test, expect } = require('@playwright/test');

test('the course page: the board spells the part, a dark card and a lime Start button', async ({ page, context }) => {
  await context.route(/^https?:\/\/(?!localhost)/, r => r.abort());
  await page.goto('/skill.html?s=listening&st=b4&c=ABC123');
  await expect(page.locator('#skIdInput')).toBeVisible();
  await expect(page.locator('#skBoard')).toHaveAttribute('data-board', 'listening');
  expect(await page.locator('#skBoard rect.on').count()).toBe(await page.evaluate(() => taBoardCells('listening').length));
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(14, 20, 18)');
  expect(await page.locator('.ta-login-card').evaluate(el => getComputedStyle(el).backgroundColor)).toBe('rgb(21, 29, 26)');
  expect(await page.locator('.start-btn').evaluate(el => getComputedStyle(el).backgroundColor)).toBe('rgb(198, 243, 107)');
});
