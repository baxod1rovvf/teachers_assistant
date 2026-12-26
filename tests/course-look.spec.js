// The students' course pages (skill.html) in the "classroom" look (teacher, 2026-12-26): a blackboard that names the part, white paper,
// a chalk-yellow Start button, and the student's own desk after an exercise.
const { test, expect } = require('@playwright/test');

test('the course page: the blackboard names the part, white paper and a yellow Start button', async ({ page, context }) => {
  await context.route(/^https?:\/\/(?!localhost)/, r => r.abort());
  await page.goto('/skill.html?s=listening&st=b4&c=ABC123');
  await expect(page.locator('#skIdInput')).toBeVisible();
  await expect(page.locator('#skBoard .chalk')).toHaveText('Listening');
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(191, 224, 220)');
  expect(await page.locator('.ta-login-card').evaluate(el => getComputedStyle(el).backgroundColor)).toBe('rgb(255, 255, 255)');
  expect(await page.locator('.start-btn').evaluate(el => getComputedStyle(el).backgroundColor)).toBe('rgb(241, 184, 45)');
});

test('after an exercise the student sees their desk with a book on it; a preview keeps nothing on the device', async ({ page, context }) => {
  await context.route(/^https?:\/\/(?!localhost)/, r => r.abort());
  await page.goto('/skill.html?s=reading&st=b1&c=ABC123&preview=1');
  await page.locator('#skSubmit').click();
  await expect(page.locator('.sk-desk .book')).toHaveCount(1);
  await expect(page.locator('.sk-desk p')).toHaveText('Your first book on the desk');
  expect(await page.evaluate(() => localStorage.getItem('ta_skill_desk'))).toBeNull();
  // for a real student: a book per exercise, the same one never twice
  const books = await page.evaluate(() => ['AAA111', 'BBB222', 'BBB222'].map(code => { const d = document.createElement('div'); d.innerHTML = taDeskHtml({ id: '10001', name: '<b>Alice</b>', code }); return [d.querySelectorAll('.book').length, d.querySelector('.desk-plate').textContent]; }));
  expect(books).toEqual([[1, '<b>Alice</b>'], [2, '<b>Alice</b>'], [2, '<b>Alice</b>']]);
});
