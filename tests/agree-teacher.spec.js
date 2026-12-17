// Parents' agreement, teacher side: the page shell, the database helpers and the synced keys.
const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');
const { prepare, watchErrors, hideNotices } = require('./support/app');
const { routeAnswerList } = require('./support/agree');

test('Settings → Open agreements opens the page in place, with ⚙️ lit', async ({ page, context }) => {
  await prepare(context); const errors = watchErrors(page);
  await page.goto('/settings.html'); await hideNotices(page);
  await page.getByRole('button', { name: 'Open agreements' }).click();
  await expect(page.locator('#panel-agreements')).toBeVisible();
  await expect(page).toHaveURL(/agreements\.html/);
  await expect(page.locator('.tb-tool[data-tab="settings"]')).toHaveClass(/active/);
  expect(errors).toEqual([]);
});

test('database helpers: publish (one record), list, get, delete', async ({ page, context }) => {
  const ans = (id, h) => ({ __id: id, v: 1, code: 'AB23CD', name: '', type: 'Parent agreement', box: '{"v":1}',
    sentAt: new Date(Date.now() - h * 3600000).toISOString() });
  await prepare(context, { docs: [ans('agr_AB23CD_aaaaaaaaaaaa', 2), ans('agr_AB23CD_bbbbbbbbbbbb', 1)] });
  await routeAnswerList(context, page);
  await page.goto('/agreements.html');
  const data = { v: 1, code: 'AB23CD', title: 'T', rules: ['r1', 'r2'], punish: ['p'], contact: 'c', kid: 'k', key: {} };
  expect(await page.evaluate(d => taPublishAgreement('AB23CD', d), data)).toBe(true);
  expect(await page.evaluate(d => taPublishAgreement('AB23CD', d), data)).toBe(true);
  const recs = await page.evaluate(() => window.__fakeDocs.filter(d => d.__id === 'agree-AB23CD'));
  expect(recs).toHaveLength(1);
  expect(recs[0]).toMatchObject({ v: 1, code: 'TAUSER', type: 'TA_SYNC:AGREE', title: 'AB23CD', name: '', score: 2 });
  expect(JSON.parse(recs[0].data)).toEqual(data);
  expect(await page.evaluate(() => taPublishAgreement('123456', { rules: [] }))).toBe(false);
  const list = await page.evaluate(() => taAgreeListAnswers('AB23CD'));
  expect(list.map(x => x.id).sort()).toEqual(['agr_AB23CD_aaaaaaaaaaaa', 'agr_AB23CD_bbbbbbbbbbbb']);
  expect(list.every(x => x.sentAt > 0)).toBe(true);
  const got = await page.evaluate(() => taAgreeGetAnswers(['agr_AB23CD_aaaaaaaaaaaa', 'agr_AB23CD_zzzzzzzzzzzz']));
  expect(got[0]).toMatchObject({ id: 'agr_AB23CD_aaaaaaaaaaaa', code: 'AB23CD', box: '{"v":1}' });
  expect(got[0].sentAt).toBeGreaterThan(0);
  expect(got[1]).toBeNull();
  expect(await page.evaluate(ids => taDeleteAgreementOnline('AB23CD', ids), list.map(x => x.id))).toBe(true);
  expect(await page.evaluate(() => window.__fakeDocs.filter(d => /AB23CD/.test(d.__id)).length)).toBe(0);
});

test('agreements and the key are synced and go into the backup file', async ({ page, context }) => {
  const sync = fs.readFileSync(path.join(__dirname, '../js/sync.js'), 'utf8');
  expect(sync).toMatch(/'ta_agreements'/); expect(sync).toMatch(/'ta_agree_keys'/);
  await prepare(context); await page.goto('/settings.html');
  expect(await page.evaluate(() => ['ta_agreements', 'ta_agree_keys'].every(k => TA_BACKUP_KEYS.includes(k)))).toBe(true);
});
