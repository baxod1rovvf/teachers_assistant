// The "classroom" look (teacher, 2026-12-26): the blackboard, a colour per group, a desk per student with a book per finished exercise.
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const crypto = require('crypto');
const { prepare, watchErrors, hideNotices } = require('./support/app');

const hashFor = (code, id) => crypto.createHash('sha256').update(code + '|' + id).digest('hex').slice(0, 24);

test('sign in: your login is written on the blackboard as you type, loom when nothing is typed', async ({ page, context }) => {
  await prepare(context, { signedIn: false });
  await page.goto('/index.html');
  const chalk = page.locator('#loginBoard .chalk');
  await expect(page.locator('#taLoginUser')).toBeVisible();
  await expect(chalk).toHaveText('loom');
  await page.locator('#taLoginUser').fill('Averylongteachername1234');
  await expect(chalk).toHaveText('Averylongteachername1234');
  const fits = await page.evaluate(() => { const c = document.querySelector('#loginBoard .chalk').getBoundingClientRect(), b = document.querySelector('#loginBoard .chalkboard').getBoundingClientRect(); return c.left > b.left && c.right < b.right; });
  expect(fits).toBe(true);
  await page.locator('#taLoginUser').fill('');
  await expect(chalk).toHaveText('loom');
});

test('every group has its own colour, the same everywhere', async ({ page, context }) => {
  await prepare(context);
  await page.goto('/students.html');
  await hideNotices(page);
  const shown = await page.locator('.group-tint').evaluateAll(l => l.map(e => [e.dataset.tint, e.style.getPropertyValue('--g')]));
  expect(shown.map(x => x[0]).sort()).toEqual(['Apex', 'Target']);
  const want = await page.evaluate(() => ({ Apex: taGroupColour('Apex'), Target: taGroupColour(' target ') }));
  expect(Object.fromEntries(shown)).toEqual(want);
  // eight groups: eight different colours
  expect(await page.evaluate(() => { window.getStudentGroups = () => 'ABCDEFGH'.split('').map(n => ({ id: n, name: n })); return new Set(getStudentGroups().map(g => taGroupColour(g.name))).size; })).toBe(8);
});

test('Dashboard: a desk per student with a book per finished exercise; a desk opens what is missing; the groups change the room', async ({ page, context }) => {
  await prepare(context);
  const errors = watchErrors(page);
  await page.goto('/index.html');
  await hideNotices(page);
  await page.locator('.room-door', { hasText: 'Apex' }).click();
  await expect(page.locator('#roomBoard h1')).toContainText('Apex');
  await expect(page.locator('.room-door.on')).toHaveText('Apex');
  const roster = await page.evaluate(() => { const g = getStudentGroups().find(x => x.name === 'Apex'); return getPointsRoster().filter(s => s.group === g.id).map(s => s.name); });
  await expect(page.locator('#roomDesks .desk-plate')).toHaveText(roster);
  // the books on a desk are the exercises its window calls done
  let books = 0;
  for (let i = 0; i < Math.min(3, roster.length); i++) {
    const desk = page.locator('#roomDesks .desk').nth(i), n = await desk.locator('.book').count();
    books += n;
    await desk.click();
    const win = page.locator('.ta-modal');
    await expect(win.locator('.points-modal-title')).toHaveText(roster[i]);
    await expect(win.locator('.desk-list li:not(.no)')).toHaveCount(n);
    await page.keyboard.press('Escape');
    await expect(win).toHaveCount(0);
  }
  expect(books).toBeGreaterThan(0);
  await page.locator('.room-door', { hasText: 'Target' }).click();
  await expect(page.locator('#roomBoard h1')).toContainText('Target');
  // a phone: two desks in a row, nothing wider than the screen
  await page.setViewportSize({ width: 390, height: 800 });
  await page.locator('.room-door', { hasText: 'Apex' }).click();
  await expect.poll(() => page.locator('#roomDesks').evaluate(e => e.style.getPropertyValue('--cols'))).toBe('2');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  expect(errors).toEqual([]);
});

test('Dashboard without groups: an empty classroom says what to do', async ({ page, context }) => {
  await prepare(context, { storage: { ta_student_groups: '[]', ta_points_roster: '[]', ta_weekly_schedule: '[]' } });
  await page.goto('/index.html');
  await hideNotices(page);
  await expect(page.locator('#roomBoard')).toContainText('Your classroom is empty');
  await page.locator('#roomBoard .room-main').click();
  await expect(page.locator('#panel-students')).toHaveClass(/active/, { timeout: 8000 });
});

test('the student\'s page: the blackboard shows their own group once the ID is recognised, and back with "Yo\'q"', async ({ page, context }) => {
  await prepare(context, { docs: [{ __id: 'class-LSN777', v: 1, code: 'TAUSER', type: 'TA_SYNC:CLASS', title: 'LSN777', name: '', data: JSON.stringify([{ h: hashFor('LSN777', '10001'), n: 'Alice Test' }]), date: new Date().toISOString(), group: 'Apex' }] });
  await page.goto('/skill.html?s=listening&st=b5&c=LSN777');
  const board = page.locator('#skBoard');
  await expect(board).toHaveAttribute('data-board', 'Listening');
  await page.locator('#skIdInput').fill('10001');
  await page.getByRole('button', { name: /Start/ }).click();
  await expect(board).toHaveAttribute('data-board', 'Apex');
  await page.locator('#skNo').click();
  await expect(board).toHaveAttribute('data-board', 'Listening');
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
