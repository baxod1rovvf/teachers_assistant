// Parents' agreement, teacher side: the page shell, the database helpers and the synced keys.
const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');
const { prepare, watchErrors, hideNotices } = require('./support/app');
const { routeAnswerList, makeAgreement, lockAnswer } = require('./support/agree');
const data = require('./support/data');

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

// ---- Task 5: answers and the printable sheet ----
const JPEG = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';
const SIGN = 'M10 10L100 100L200 20';
const H = 3600000;
// What the parents' page puts in a box (made-up family).
const plain = (o = {}) => Object.assign({ v: 1, parent: 'Test Parent', phone: '+998901234567', child: 'Test Child', agreed: true, at: new Date().toISOString(), lang: 'lat',
  saw: { title: 'Sinf qoidalari', rules: ['Darsga kechikmaslik'], punish: ["Qo'shimcha uy vazifasi"] }, sign: SIGN, photo: JPEG }, o);
const rec = (id, box, ageMs) => ({ __id: id, v: 1, code: 'AB23CD', name: '', type: 'Parent agreement', box, sentAt: new Date(Date.now() - ageMs).toISOString() });
const agId = c => 'agr_AB23CD_' + String(c).repeat(12);
// Seeds keys + the saved agreement, answers as records, and opens the agreements page. `make(keys, lock)` returns the records.
async function openWithAnswers(page, context, make, opts = {}) {
  const { keys } = await makeAgreement(page);
  const lock = obj => lockAnswer(page, keys, obj);
  const docs = await make(keys, lock);
  await prepare(context, { docs, storage: Object.assign({ ta_agreements: JSON.stringify([SAVED]), ta_agree_keys: JSON.stringify(keys) }, opts.storage || {}) });
  await routeAnswerList(context, page);
  await page.goto('/agreements.html'); await hideNotices(page);
  return keys;
}

test('answers: one row per family (newest), siblings apart, a locked one says so; downloaded once', async ({ page, context }) => {
  const errors = watchErrors(page);
  await openWithAnswers(page, context, async (keys, lock) => {
    const other = await page.evaluate(() => agMakeKeys());
    return [
      rec(agId('a'), await lock(plain({ parent: 'Parent Older' })), 3 * H),
      rec(agId('b'), await lock(plain({ parent: 'Parent Newer', child: ' test   CHILD ' })), 1 * H),
      rec(agId('c'), await lock(plain({ parent: 'Parent Two', child: 'Child Two' })), 2 * H),
      rec(agId('d'), await page.evaluate(({ o }) => agLock(o.pub, o.kid, { v: 1 }), { o: other }), 4 * H)
    ];
  });
  await expect(page.locator('.ag-card[data-code="AB23CD"] .ag-answer')).toHaveCount(3);
  await expect(page.locator('.ag-card')).toContainText('Parent Newer');
  await expect(page.locator('.ag-card')).not.toContainText('Parent Older');
  await expect(page.locator('.ag-card')).toContainText('Parent Two');
  await expect(page.locator('.ag-card')).toContainText("🔒 Can't open this answer on this device");
  await expect(page.locator('.ag-card')).toContainText('3 answers');
  await expect(page.locator('.ag-card-line')).toContainText('Made 17 Dec · 3 answers');
  await expect(page.locator('.ag-answer img.ag-photo').first()).toBeVisible();
  await expect(page.locator('.ag-answer .ag-sign svg path').first()).toHaveCount(1);
  expect(await page.evaluate(() => window.__agLoadInfo.AB23CD)).toEqual({ listed: 4, fetched: 4 });
  await page.reload();
  await expect(page.locator('.ag-card .ag-answer')).toHaveCount(3);
  expect(await page.evaluate(() => window.__agLoadInfo.AB23CD)).toEqual({ listed: 4, fetched: 0 });
  expect(errors).toEqual([]);
});

test("a forged answer can't run anything on the teacher's page", async ({ page, context }) => {
  const errors = watchErrors(page);
  await openWithAnswers(page, context, async (keys, lock) => [rec(agId('a'), await lock(plain({
    parent: '<img src=x onerror="window.__pwned=1">', child: '<script>window.__pwned=2</script>',
    photo: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=', sign: 'M1 1"/><foreignObject>x',
    saw: { title: '<b onmouseover=1>T</b>', rules: ['<i>r</i>', 5, { x: 1 }], punish: 'not a list' } })), 1 * H)]);
  const row = page.locator('.ag-answer');
  await expect(row).toHaveCount(1);
  await expect(row).toContainText('<img src=x onerror=');
  await expect(row).toContainText('<script>window.__pwned=2</script>');
  await expect(row.locator('img.ag-photo')).toHaveCount(0);
  await expect(row.locator('path')).toHaveCount(0);
  await row.click();
  await expect(page.locator('#agSheet')).toContainText('<i>r</i>');
  await expect(page.locator('#agSheet')).toContainText('<b onmouseover=1>T</b>');
  await expect(page.locator('#agSheet img, #agSheet path, #agSheet i, #agSheet h3 b')).toHaveCount(0);
  expect(await page.evaluate(() => window.__pwned)).toBeUndefined();
  expect(errors).toEqual([]);
});

test('the sheet shows what the parent agreed to, in their letters, and Print opens the print dialog', async ({ page, context }) => {
  await context.addInitScript(() => { window.print = () => { window.__printed = true; }; });
  await openWithAnswers(page, context, async (keys, lock) => [rec(agId('a'), await lock(plain({ lang: 'cyr' })), 1 * H)]);
  await page.evaluate(() => { const l = agList(); l[0].rules = ['Boshqa qoida']; agSaveList(l); });
  await page.locator('.ag-answer').click();
  const sheet = page.locator('#agSheet');
  for (const t of ['Ота-она розилиги', 'Дарсга кечикмаслик', 'Test Parent', '+998901234567', 'Test Child', 'Жавоб: Ҳа', 'Ота-она:'])
    await expect(sheet).toContainText(t);
  await expect(sheet).not.toContainText('Бошқа қоида'); await expect(sheet).not.toContainText('Boshqa qoida');
  await expect(sheet.locator('svg path')).toHaveCount(1); await expect(sheet.locator('img')).toHaveCount(1);
  await expect(sheet).toHaveAttribute('translate', 'no');
  await sheet.getByRole('button', { name: '🖨 Print' }).click();
  expect(await page.evaluate(() => window.__printed)).toBe(true);
  await sheet.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(sheet).toBeHidden();
  // opened by keyboard; the date is dd.mm.yyyy HH:MM
  await page.locator('.ag-answer').focus(); await page.keyboard.press('Enter');
  await expect(sheet).toContainText('Ота-она розилиги');
  await expect(sheet).toContainText(/Сана:\s*\d\d\.\d\d\.\d{4} \d\d:\d\d/);
  await page.keyboard.press('Escape'); await expect(sheet).toBeHidden();
});

test('no internet → the answers kept on this device still show, with a note', async ({ page, context }) => {
  await openWithAnswers(page, context, async (keys, lock) => [
    rec(agId('a'), await lock(plain({ parent: 'Parent One' })), 2 * H),
    rec(agId('b'), await lock(plain({ parent: 'Parent Two', child: 'Child Two' })), 1 * H),
    rec(agId('c'), await lock(plain({ parent: 'Parent Three', phone: '+998909999999' })), 1 * H)]);
  await expect(page.locator('.ag-card .ag-answer')).toHaveCount(3);
  await context.route(/documents:runQuery/, r => r.fulfill({ status: 500, body: '' }));
  await page.reload();
  await expect(page.locator('.ag-card .ag-answer')).toHaveCount(3);
  await expect(page.locator('.ag-card')).toContainText("📶 Couldn't check for new answers — showing the ones on this device.");
});

test("parents' answers never mix with exercise results", async ({ page, context }) => {
  const results = data.results(Date.now());
  const answer = { __id: agId('a'), v: 1, code: 'AB23CD', name: '', type: 'Parent agreement', box: '{"v":1}', sentAt: new Date().toISOString() };
  await prepare(context, { docs: results.concat([answer]) });
  await page.goto('/index.html');
  await page.waitForFunction(() => (window.__allResults || []).length > 0);
  await page.waitForTimeout(500);
  const bad = await page.evaluate(() => [].concat(window.__allResults || [], window.__plainCompletions || []).filter(r => r.type === 'Parent agreement' || r.code === 'AB23CD').length);
  expect(bad).toBe(0);
});

test('a device with agreements but no key: answers are locked, nothing is opened', async ({ page, context }) => {
  const { keys } = await makeAgreement(page);
  const box = await lockAnswer(page, keys, plain());
  await prepare(context, { docs: [rec(agId('a'), box, H)], storage: { ta_agreements: JSON.stringify([SAVED]) } });
  await routeAnswerList(context, page);
  await page.goto('/agreements.html'); await hideNotices(page);
  await expect(page.locator('.ag-answer.ag-locked')).toHaveCount(1);
  await expect(page.locator('.ag-key-warn')).toBeVisible();
});

test('Delete also forgets the answers kept on this device', async ({ page, context }) => {
  await openWithAnswers(page, context, async (keys, lock) => [rec(agId('a'), await lock(plain()), H),
    { __id: 'agree-AB23CD', v: 1, code: 'TAUSER', type: 'TA_SYNC:AGREE', title: 'AB23CD', name: '', data: '{}' }]);
  await expect(page.locator('.ag-answer')).toHaveCount(1);
  const kept = () => page.evaluate(async () => (await agStoreRead()).filter(r => r.code === 'AB23CD').length);
  expect(await kept()).toBe(1);
  page.once('dialog', d => d.accept());
  await page.locator('.ag-card').getByRole('button', { name: '🗑 Delete' }).click();
  await expect(page.locator('.ag-card')).toHaveCount(0);
  expect(await kept()).toBe(0);
});

test('a redraw while answers load never loads twice and draws only into the new card', async ({ page, context }) => {
  await openWithAnswers(page, context, async (keys, lock) => [rec(agId('a'), await lock(plain()), H)]);
  await expect(page.locator('.ag-answer')).toHaveCount(1);
  await page.evaluate(() => { window.__lists = 0; const o = window.taAgreeListAnswers; window.taAgreeListAnswers = async c => { window.__lists++; await new Promise(r => setTimeout(r, 300)); return o(c); }; Object.keys(agLastRes).forEach(k => delete agLastRes[k]); });
  await page.evaluate(() => { renderAgreements(); renderAgreements(); renderAgreements(); });
  await expect(page.locator('.ag-answer')).toHaveCount(1);
  expect(await page.evaluate(() => window.__lists)).toBe(1);
  await expect(page.locator('.ag-card')).toHaveCount(1);
});

test('print layout: with the sheet open only it shows, however printing starts (no Print press needed)', async ({ page, context }) => {
  await openWithAnswers(page, context, async (keys, lock) => [rec(agId('a'), await lock(plain()), H)]);
  await page.locator('.ag-answer').click();
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('#agSheet')).toBeVisible();
  await expect(page.locator('#agWrap')).toBeHidden();
  await expect(page.locator('#agSheet .ag-sheet-bar')).toBeHidden();
});

test('the key is imported once and a redraw never decrypts an answer twice', async ({ page, context }) => {
  await openWithAnswers(page, context, async (keys, lock) => [rec(agId('a'), await lock(plain()), H), rec(agId('b'), await lock(plain({ child: 'Child Two' })), H)]);
  await expect(page.locator('.ag-answer')).toHaveCount(2);
  await page.evaluate(() => {
    window.__imports = 0; const o = crypto.subtle.importKey.bind(crypto.subtle);
    crypto.subtle.importKey = (...a) => { if (a[0] === 'jwk') window.__imports++; return o(...a); };
    window.__unlocks = 0; const u = window.agUnlock; window.agUnlock = (...a) => { window.__unlocks++; return u(...a); };
    renderAgreements(); renderAgreements();
  });
  await expect(page.locator('.ag-answer')).toHaveCount(2);
  expect(await page.evaluate(() => [window.__imports, window.__unlocks])).toEqual([0, 0]);
});
