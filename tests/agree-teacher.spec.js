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

// ---- Task 3: writing agreements ----
async function fillForm(page, over = {}) {
  const v = Object.assign({ title: 'Sinf qoidalari', rules: 'Darsga kechikmaslik', punish: "Qo'shimcha uy vazifasi", contact: '+998 90 000 00 00' }, over);
  await page.fill('#agTitle', v.title); await page.fill('#agRules', v.rules);
  await page.fill('#agPunish', v.punish); await page.fill('#agContact', v.contact);
}
const SAVED = { code: 'AB23CD', title: 'Sinf qoidalari', rules: ['r'], punish: ['p'], contact: 'c', createdAt: '2026-12-17T10:00:00.000Z' };

test('a new agreement: rules cleaned, key made, put online without the private key, Copy link copies agree.html?a=<code>', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await context.addInitScript(() => { window.skAppUrl = 'https://example.github.io/teachers_assistant/'; });
  await prepare(context); await page.goto('/agreements.html'); await hideNotices(page);
  await page.getByRole('button', { name: '➕ New agreement' }).click();
  await page.fill('#agTitle', 'Sinf qoidalari');
  await page.fill('#agRules', '1. Darsga kechikmaslik\n\n2) Uy vazifasini bajarish\n- Telefon <b>ishlatmaslik</b> & "jim"');
  await page.fill('#agPunish', "Qo'shimcha uy vazifasi\nDarsdan keyin qolish");
  await page.fill('#agContact', '+998 90 000 00 00 · @teacher_uz');
  await page.getByRole('button', { name: 'Save' }).click();
  const card = page.locator('.ag-card'); await expect(card).toHaveCount(1);
  await expect(card).toContainText('Telefon <b>ishlatmaslik</b> & "jim"');
  const st = await page.evaluate(() => ({ list: agList(), keys: agKeys() }));
  expect(st.list[0].rules).toEqual(['Darsga kechikmaslik', 'Uy vazifasini bajarish', 'Telefon <b>ishlatmaslik</b> & "jim"']);
  const code = st.list[0].code;
  expect(code).toMatch(/^[A-Z2-9]{6}$/); expect(code).toMatch(/[A-Z]/); expect(code).toMatch(/[2-9]/);
  const rec = await page.evaluate(c => window.__fakeDocs.find(d => d.__id === 'agree-' + c), code);
  const data = JSON.parse(rec.data);
  expect(data).toMatchObject({ code, title: 'Sinf qoidalari', punish: ["Qo'shimcha uy vazifasi", 'Darsdan keyin qolish'], kid: st.keys.kid });
  expect(data.key.n).toBe(st.keys.pub.n); expect('d' in data.key).toBe(false);
  await card.getByRole('button', { name: '🔗 Copy link' }).click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('https://example.github.io/teachers_assistant/agree.html?a=' + code);
  const writes = await page.evaluate(() => window.__writes.filter(w => /^agree-/.test(w.id)).length);
  await card.getByRole('button', { name: '🔗 Copy link' }).click();
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.__writes.filter(w => /^agree-/.test(w.id)).length)).toBe(writes);
});

test('Edit keeps the code and puts the new text online', async ({ page, context }) => {
  await prepare(context); const errors = watchErrors(page);
  await page.goto('/agreements.html'); await hideNotices(page);
  await page.getByRole('button', { name: '➕ New agreement' }).click();
  await fillForm(page);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.locator('.ag-card')).toHaveCount(1);
  const code = await page.evaluate(() => agList()[0].code);
  await page.locator('.ag-card').getByRole('button', { name: '✎ Edit' }).click();
  await expect(page.locator('#agRules')).toHaveValue('Darsga kechikmaslik');
  await page.fill('#agRules', 'Yangi qoida');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.locator('.ag-card')).toContainText('Yangi qoida');
  expect(await page.evaluate(() => agList().length)).toBe(1);
  expect(await page.evaluate(() => agList()[0].code)).toBe(code);
  const recs = await page.evaluate(c => window.__fakeDocs.filter(d => d.__id === 'agree-' + c), code);
  expect(recs).toHaveLength(1);
  expect(JSON.parse(recs[0].data).rules).toEqual(['Yangi qoida']);
  expect(errors).toEqual([]);
});

test('Save says what is missing', async ({ page, context }) => {
  await prepare(context);
  await page.goto('/agreements.html'); await hideNotices(page);
  await page.getByRole('button', { name: '➕ New agreement' }).click();
  const save = () => page.getByRole('button', { name: 'Save' }).click();
  await save(); await expect(page.locator('#agFormErr')).toHaveText('Write a title.');
  await page.fill('#agTitle', 'T'); await save(); await expect(page.locator('#agFormErr')).toHaveText('Write at least one rule.');
  await page.fill('#agRules', 'r'); await save(); await expect(page.locator('#agFormErr')).toHaveText('Write at least one punishment.');
  await page.fill('#agPunish', 'p'); await save(); await expect(page.locator('#agFormErr')).toHaveText('Write your contact for parents who say no.');
  expect(await page.evaluate(() => agList())).toEqual([]);
});

test('a device with agreements but no key never makes a new key', async ({ page, context }) => {
  await prepare(context, { storage: { ta_agreements: JSON.stringify([SAVED]) } });
  await page.goto('/agreements.html'); await hideNotices(page);
  await expect(page.locator('.ag-key-warn')).toContainText("Your key hasn't arrived on this device yet");
  await page.getByRole('button', { name: '➕ New agreement' }).click();
  await fillForm(page);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.locator('#agFormErr')).toHaveText("🔒 Your key hasn't arrived on this device yet.");
  expect(await page.evaluate(() => agKeys())).toBeNull();
  expect(await page.evaluate(() => agList().length)).toBe(1);
});

test('Preview hands the form to the parents\' page', async ({ page, context }) => {
  await prepare(context);
  await page.goto('/agreements.html'); await hideNotices(page);
  await page.getByRole('button', { name: '➕ New agreement' }).click();
  await fillForm(page);
  const [popup] = await Promise.all([page.waitForEvent('popup'), page.getByRole('button', { name: '👁 Preview' }).click()]);
  await popup.waitForLoadState();
  expect(popup.url()).toMatch(/agree\.html\?preview=1$/);
  expect(JSON.parse(await page.evaluate(() => taRaw.get('ta_agree_preview'))).title).toBe('Sinf qoidalari');
  expect(await page.evaluate(() => agList())).toEqual([]);
});

test('Delete asks, then removes the agreement, its record and its answers', async ({ page, context }) => {
  const ans = id => ({ __id: id, v: 1, code: 'AB23CD', name: '', type: 'Parent agreement', box: '{"v":1}', sentAt: new Date().toISOString() });
  const rec = { __id: 'agree-AB23CD', v: 1, code: 'TAUSER', type: 'TA_SYNC:AGREE', title: 'AB23CD', name: '', data: '{}' };
  // a made-up key (the page only needs one to exist)
  const keys = { v: 1, kid: 'k1', pub: { kty: 'RSA', n: 'x', e: 'AQAB' }, priv: { kty: 'RSA', n: 'x', e: 'AQAB', d: 'y' }, at: 1 };
  await prepare(context, { storage: { ta_agreements: JSON.stringify([SAVED]), ta_agree_keys: JSON.stringify(keys) },
    docs: [rec, ans('agr_AB23CD_aaaaaaaaaaaa'), ans('agr_AB23CD_bbbbbbbbbbbb')] });
  await routeAnswerList(context, page);
  await page.goto('/agreements.html'); await hideNotices(page);
  const count = () => page.evaluate(() => window.__fakeDocs.filter(d => /AB23CD/.test(d.__id)).length);
  expect(await count()).toBe(3);
  page.once('dialog', d => d.dismiss());
  await page.locator('.ag-card').getByRole('button', { name: '🗑 Delete' }).click();
  await page.waitForTimeout(500);
  expect(await count()).toBe(3); await expect(page.locator('.ag-card')).toHaveCount(1);
  page.once('dialog', d => { expect(d.message()).toContain('"Sinf qoidalari" and its 2 answers'); d.accept(); });
  await page.locator('.ag-card').getByRole('button', { name: '🗑 Delete' }).click();
  await expect(page.locator('.ag-card')).toHaveCount(0);
  expect(await count()).toBe(0);
  expect(await page.evaluate(() => agList())).toEqual([]);
  await expect(page.locator('#toast')).toContainText('🗑 Deleted');
});
