// The "Dark studio" look (teacher, 2026-12-26): the board that spells words, a colour per group, "Who has done what".
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const crypto = require('crypto');
const { prepare, watchErrors, hideNotices } = require('./support/app');

const hashFor = (code, id) => crypto.createHash('sha256').update(code + '|' + id).digest('hex').slice(0, 24);

test('sign in: the board spells the login as it is typed, LOOM when nothing is typed', async ({ page, context }) => {
  await prepare(context, { signedIn: false });
  await page.goto('/index.html');
  const board = page.locator('#loginBoard'), lit = board.locator('rect.on');
  await expect(page.locator('#taLoginUser')).toBeVisible();
  await expect(board).toHaveAttribute('data-board', 'LOOM');
  await page.locator('#taLoginUser').fill('Anna7');
  await expect(board).toHaveAttribute('data-board', 'Anna7');
  await expect(lit).toHaveCount(await page.evaluate(() => taBoardCells('ANNA7').length));
  await page.locator('#taLoginUser').fill('');
  await expect(board).toHaveAttribute('data-board', 'LOOM');
});

test('every group has its own colour, the same everywhere; letters exist for Latin and Cyrillic', async ({ page, context }) => {
  await prepare(context);
  await page.goto('/students.html');
  await hideNotices(page);
  const shown = await page.locator('.group-tint').evaluateAll(l => l.map(e => [e.dataset.tint, e.style.getPropertyValue('--g')]));
  expect(shown.map(x => x[0]).sort()).toEqual(['Apex', 'Target']);
  const want = await page.evaluate(() => ({ Apex: taGroupColour('Apex'), Target: taGroupColour(' target ') }));
  expect(Object.fromEntries(shown)).toEqual(want);
  // eight groups: eight different colours
  expect(await page.evaluate(() => { window.getStudentGroups = () => 'ABCDEFGH'.split('').map(n => ({ id: n, name: n })); return new Set(getStudentGroups().map(g => taGroupColour(g.name))).size; })).toBe(8);
  expect(await page.evaluate(() => ['Гуруҳ 7', 'Oʻquv', 'A1+'].map(w => taBoardCells(w).length > 20))).toEqual([true, true, true]);
});

test('Dashboard: "Who has done what" — a mark per student and exercise, pointing says whose, the next lesson beside the greeting', async ({ page, context }) => {
  await prepare(context);
  const errors = watchErrors(page);
  await page.goto('/index.html');
  await hideNotices(page);
  const apex = page.locator('.wv', { has: page.locator('.wv-name', { hasText: 'Apex' }) });
  await expect(apex.locator('.wv-sum')).toHaveText(/^\d+ of \d+ done$/);
  const cells = apex.locator('.wv-cell');
  const [done, all] = (await apex.locator('.wv-sum').textContent()).match(/\d+/g).map(Number);
  await expect(cells).toHaveCount(all);
  await expect(apex.locator('.wv-cell:not(.no)')).toHaveCount(done);
  expect(done).toBeGreaterThan(0);
  const colour = await page.evaluate(() => { const d = document.createElement('i'); d.style.color = taGroupColour('Apex'); return d.style.color; });
  expect(await apex.locator('.wv-cell:not(.no)').first().evaluate(e => getComputedStyle(e).backgroundColor)).toBe(colour);
  await cells.first().hover();
  await expect(apex.locator('.wv-cap b')).toHaveText((await cells.first().getAttribute('aria-label')).split(',')[0]);
  await page.mouse.move(5, 5);
  // the block beside the greeting is there exactly when a lesson is coming
  const next = await page.evaluate(() => getNextLessonOccurrences(1).length);
  await expect(page.locator('.hero-block')).toBeVisible({ visible: !!next });
  expect(errors).toEqual([]);
});

test('the student\'s page: the board turns into their own group once the ID is recognised, and back with "Yo\'q"', async ({ page, context }) => {
  await prepare(context, { docs: [{ __id: 'class-LSN777', v: 1, code: 'TAUSER', type: 'TA_SYNC:CLASS', title: 'LSN777', name: '', data: JSON.stringify([{ h: hashFor('LSN777', '10001'), n: 'Alice Test' }]), date: new Date().toISOString(), group: 'Apex' }] });
  await page.goto('/skill.html?s=listening&st=b5&c=LSN777');
  const board = page.locator('#skBoard');
  await expect(board).toHaveAttribute('data-board', 'listening');
  await page.locator('#skIdInput').fill('10001');
  await page.getByRole('button', { name: /Start/ }).click();
  await expect(board).toHaveAttribute('data-board', 'Apex');
  expect(await board.evaluate(e => e.style.getPropertyValue('--g'))).toBe(await page.evaluate(() => taGroupColour('Apex')));
  await page.locator('#skNo').click();
  await expect(board).toHaveAttribute('data-board', 'listening');
});

test('the icon font covers the top bar\'s emojis, and no page is wider than a phone', async ({ page, context }) => {
  await prepare(context);
  await page.setViewportSize({ width: 360, height: 760 });
  for (const url of ['index', 'create', 'course', 'my-exercises', 'statistics', 'students', 'settings']) {
    await page.goto('/' + url + '.html');
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), url).toBeLessThanOrEqual(360);
  }
  expect(await page.evaluate(async () => (await document.fonts.load('16px "Loom Icons"', '🔗📊')).length)).toBe(1);
});

test('colours and typefaces live in css/tokens.css only', () => {
  for (const f of ['style', 'loom', 'journeys', 'ielts-journey', 'course', 'dictation-journey', 'results-table', 'student', 'agree']) {
    const css = fs.readFileSync('css/' + f + '.css', 'utf8');
    expect(css.match(/linear-gradient|radial-gradient|Fredoka|Nunito|Jakarta/g), f).toBeNull();
  }
});
