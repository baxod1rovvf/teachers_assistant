// Parents' agreement, teacher side: the page shell, the database helpers and the synced keys.
const fs = require('fs');
const path = require('path');
const { test, expect } = require('@playwright/test');
const { prepare, watchErrors, hideNotices, ADMIN_CLOUD } = require('./support/app');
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
  await page.fill('#agRules', '1. Darsga kechikmaslik\n\n2) Uy vazifasini bajarish\n- Telefon <b>ishlatmaslik</b> & "jim"\n• Kitob olib kelish\n-5 ball\n8.30 dan oldin kelish');
  await page.fill('#agPunish', "Qo'shimcha uy vazifasi\nDarsdan keyin qolish");
  await page.fill('#agContact', '+998 90 000 00 00 · @teacher_uz');
  await page.getByRole('button', { name: 'Save' }).click();
  const card = page.locator('.ag-card'); await expect(card).toHaveCount(1);
  await expect(card).toContainText('Telefon <b>ishlatmaslik</b> & "jim"');
  const st = await page.evaluate(() => ({ list: agList(), keys: agKeys() }));
  expect(st.list[0].rules).toEqual(['Darsga kechikmaslik', 'Uy vazifasini bajarish', 'Telefon <b>ishlatmaslik</b> & "jim"', 'Kitob olib kelish',
    '-5 ball', '8.30 dan oldin kelish']);                                                       // a minus or a time is not a list marker
  const ring = await page.evaluate(() => JSON.parse(localStorage.getItem('ta_agree_keys')));    // the key is kept in a ring
  expect(ring.v).toBe(2); expect(ring.keys.map(k => k.kid)).toEqual([st.keys.kid]);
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

test('Save waits for the database part to load; if it never does, the agreement stays on this device with a note', async ({ page, context }) => {
  await prepare(context); const errors = watchErrors(page);
  await page.goto('/agreements.html'); await hideNotices(page);
  // the database part (a module) is still loading: it arrives 1.5 s later
  await page.evaluate(() => { const f = window.taPublishAgreement; delete window.taPublishAgreement; setTimeout(() => { window.taPublishAgreement = f; }, 1500); });
  await page.getByRole('button', { name: '➕ New agreement' }).click();
  await fillForm(page);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.locator('#toast')).toContainText('✅ Saved and online', { timeout: 10000 });
  const first = await page.evaluate(() => agList()[0].code);
  expect(await page.evaluate(c => window.__fakeDocs.filter(d => d.__id === 'agree-' + c).length, first)).toBe(1);
  // it never loads
  await page.evaluate(() => { window.__agDbWaitMs = 500; delete window.taPublishAgreement; });
  await page.getByRole('button', { name: '➕ New agreement' }).click();
  await fillForm(page, { title: 'Ikkinchi' });
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.locator('#toast')).toContainText("⚠️ Saved on this device, but couldn't put it online.", { timeout: 10000 });
  expect(await page.evaluate(() => agList().length)).toBe(2);
  expect(errors).toEqual([]);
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
  // what's kept says it was deleted (so an older copy from another device can't bring it back)
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('ta_agreements')));
  expect(stored).toHaveLength(1);
  expect(Object.keys(stored[0]).sort()).toEqual(['code', 'deleted']);
  expect(stored[0].code).toBe('AB23CD'); expect(Date.parse(stored[0].deleted)).toBeGreaterThan(Date.now() - 60000);
  await expect(page.locator('#toast')).toContainText('🗑 Deleted');
});

test('Delete removes every listed answer, also one whose id has another shape', async ({ page, context }) => {
  const ans = id => ({ __id: id, v: 1, code: 'AB23CD', name: '', type: 'Parent agreement', box: '{"v":1}', sentAt: new Date().toISOString() });
  const rec = { __id: 'agree-AB23CD', v: 1, code: 'TAUSER', type: 'TA_SYNC:AGREE', title: 'AB23CD', name: '', data: '{}' };
  await prepare(context, { storage: { ta_agreements: JSON.stringify([SAVED]) }, docs: [rec, ans('agr_AB23CD_aaaaaaaaaaaa'), ans('agrAB23CDold1')] });
  await routeAnswerList(context, page);
  await page.goto('/agreements.html'); await hideNotices(page);
  page.once('dialog', d => { expect(d.message()).toContain('and its 2 answers'); d.accept(); });
  await page.locator('.ag-card').getByRole('button', { name: '🗑 Delete' }).click();
  await expect(page.locator('#toast')).toContainText('🗑 Deleted');
  expect(await page.evaluate(() => window.__fakeDocs.filter(d => /AB23CD/.test(d.__id)).map(d => d.__id))).toEqual([]);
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

test('a list request that never answers → after a while the answers kept on this device show, with the note', async ({ page, context }) => {
  await openWithAnswers(page, context, async (keys, lock) => [rec(agId('a'), await lock(plain({ parent: 'Parent One' })), H)]);
  await expect(page.locator('.ag-card .ag-answer')).toHaveCount(1);
  await context.route(/documents:runQuery/, () => {});                                           // the request never answers
  await context.addInitScript(() => { window.__agListMs = 500; });
  await page.reload();
  await expect(page.locator('.ag-card')).toContainText("📶 Couldn't check for new answers — showing the ones on this device.", { timeout: 5000 });
  await expect(page.locator('.ag-card .ag-answer')).toHaveCount(1);
  await expect(page.locator('.ag-card')).toContainText('Parent One');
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

// ---- The key ring and the agreements list are never lost (Settings → Restore, sync) ----
const AT_A = '2026-12-01T10:00:00.000Z', AT_B = '2026-12-10T10:00:00.000Z';
// two key pairs, A made first (on a blank page that has agree-lock.js)
async function twoKeys(page) {
  const { keys } = await makeAgreement(page);
  const kb = await page.evaluate(() => agMakeKeys());
  return { ka: Object.assign(keys, { at: AT_A }), kb: Object.assign(kb, { at: AT_B }) };
}
const ringOf = page => page.evaluate(() => JSON.parse(localStorage.getItem('ta_agree_keys') || 'null'));
const kidsOf = r => (r && r.keys ? r.keys : r ? [r] : []).map(k => k.kid).sort();
// a backup file as Settings → Backup makes it (no results), restored from Settings; the page reloads after
async function restoreBackup(page, fileData) {
  const file = test.info().outputPath('backup.json');
  fs.writeFileSync(file, JSON.stringify({ app: 'teachers-assistant', kind: 'backup', version: 1, login: 'TOXIRJON', createdAt: '2026-11-30T09:00:00.000Z', data: fileData }));
  await page.setInputFiles('#settingsBackupSection input[type=file]', file);
  const reloaded = page.waitForEvent('load', { timeout: 20000 });
  await page.locator('.ta-modal').last().locator('[data-act="ok"]').click();
  await reloaded;
}

test('an answer locked with another key of the ring opens; new agreements use the current key (the earliest)', async ({ page, context }) => {
  const errors = watchErrors(page);
  const { ka, kb } = await twoKeys(page);
  const docs = [rec(agId('a'), await lockAnswer(page, ka, plain({ parent: 'Parent A' })), 2 * H),
    rec(agId('b'), await lockAnswer(page, kb, plain({ parent: 'Parent B', child: 'Child B' })), H)];
  await prepare(context, { docs, storage: { ta_agreements: JSON.stringify([SAVED]), ta_agree_keys: JSON.stringify({ v: 2, keys: [kb, ka] }) } });
  await routeAnswerList(context, page);
  await page.goto('/agreements.html'); await hideNotices(page);
  await expect(page.locator('.ag-card .ag-answer')).toHaveCount(2);
  await expect(page.locator('.ag-answer.ag-locked')).toHaveCount(0);
  await expect(page.locator('.ag-card')).toContainText('Parent A'); await expect(page.locator('.ag-card')).toContainText('Parent B');
  expect(await page.evaluate(() => agKeys().kid)).toBe(ka.kid);
  await page.getByRole('button', { name: '➕ New agreement' }).click();
  await fillForm(page, { title: 'Yangi' });
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.locator('#toast')).toContainText('✅ Saved and online');
  const code = await page.evaluate(() => agList().find(a => a.title === 'Yangi').code);
  const online = await page.evaluate(c => JSON.parse(window.__fakeDocs.find(d => d.__id === 'agree-' + c).data), code);
  expect(online.kid).toBe(ka.kid); expect(online.key.n).toBe(ka.pub.n);
  expect(kidsOf(await ringOf(page))).toEqual([ka.kid, kb.kid].sort());                          // no key made, none lost
  expect(errors).toEqual([]);
});

test('restoring a backup made before the first agreement keeps the key and the agreements (other items restore as before)', async ({ page, context }) => {
  const { ka } = await twoKeys(page);
  await prepare(context, { storage: { ta_agree_keys: JSON.stringify(ka), ta_agreements: JSON.stringify([SAVED]),
    ta_skills_links: JSON.stringify({ 'g1|reading|e1': { code: '111111', sentAt: 1 } }) } });
  await page.goto('/settings.html'); await hideNotices(page);
  await restoreBackup(page, { ta_points_roster: JSON.stringify(data.roster.slice(0, 2)) });
  const got = await page.evaluate(() => ({ keys: localStorage.getItem('ta_agree_keys'), list: localStorage.getItem('ta_agreements'),
    links: localStorage.getItem('ta_skills_links'), roster: JSON.parse(localStorage.getItem('ta_points_roster')).length }));
  expect(kidsOf(JSON.parse(got.keys))).toEqual([ka.kid]);
  expect(JSON.parse(got.list).map(a => a.code)).toEqual(['AB23CD']);
  expect(got.links).toBeNull();                                                                  // an item the file doesn't hold is removed, as before
  expect(got.roster).toBe(2);
});

test('restoring a backup with another key keeps both keys, and answers locked with either still open', async ({ page, context }) => {
  const { ka, kb } = await twoKeys(page);
  const docs = [rec(agId('a'), await lockAnswer(page, ka, plain({ parent: 'Parent A' })), 2 * H),
    rec(agId('b'), await lockAnswer(page, kb, plain({ parent: 'Parent B', child: 'Child B' })), H)];
  const OTHER = { code: 'CD45EF', title: 'Boshqa qoidalar', rules: ['r'], punish: ['p'], contact: 'c', createdAt: '2026-11-01T10:00:00.000Z' };
  await prepare(context, { docs, storage: { ta_agree_keys: JSON.stringify(ka), ta_agreements: JSON.stringify([SAVED]) } });
  await routeAnswerList(context, page);
  await page.goto('/settings.html'); await hideNotices(page);
  await restoreBackup(page, { ta_agree_keys: JSON.stringify(kb), ta_agreements: JSON.stringify([OTHER]) });
  expect(kidsOf(await ringOf(page))).toEqual([ka.kid, kb.kid].sort());
  await page.goto('/agreements.html'); await hideNotices(page);
  await expect(page.locator('.ag-card')).toHaveCount(2);
  const card = page.locator('.ag-card[data-code="AB23CD"]');
  await expect(card.locator('.ag-answer')).toHaveCount(2);
  await expect(card.locator('.ag-answer.ag-locked')).toHaveCount(0);
  await expect(card).toContainText('Parent A'); await expect(card).toContainText('Parent B');
  expect(await page.evaluate(() => agKeys().kid)).toBe(ka.kid);
});

const SK = Buffer.alloc(32, 7).toString('base64');   // a sync key (made from the password at sign-in), as in sync-light.spec.js
// the sync records' names, as the real database answers a "select title" query; other queries go on to the next route
async function routeSyncTitles(context, page) {
  await context.route(/documents:runQuery/, async route => {
    let body = {};
    try { body = JSON.parse(route.request().postData() || '{}'); } catch (e) { /* not ours */ }
    const field = ((((body.structuredQuery || {}).select || {}).fields || [])[0] || {}).fieldPath;
    if (field !== 'title') { await route.fallback(); return; }
    const docs = await page.evaluate(() => window.__fakeDocs.filter(d => d.code === 'TAUSER' && d.type === 'TA_SYNC:TOXIRJON').map(d => ({ id: d.__id, title: d.title })));
    route.fulfill({ contentType: 'application/json', body: JSON.stringify(docs.map(d => ({ document: { name: 'projects/p/databases/(default)/documents/results/' + d.id, fields: { title: { stringValue: d.title } } } }))) });
  });
}

test('sync never loses a key or an agreement: both keys on both devices, the earliest stays current, a deletion stays deleted', async ({ page, context, browser }) => {
  test.setTimeout(120000);
  const { ka, kb } = await twoKeys(page);
  const ag = (code, title, over) => Object.assign({ code, title, rules: ['r'], punish: ['p'], contact: 'c' }, over);
  const X = ag('XX23XX', 'Eski qoidalar', { createdAt: '2026-12-01T10:00:00.000Z', editedAt: '2026-12-05T10:00:00.000Z' });
  const Y = ag('YY34YY', 'Birinchi qurilma', { createdAt: '2026-12-02T10:00:00.000Z' });
  const Z = ag('ZZ45ZZ', 'Ikkinchi qurilma', { createdAt: '2026-12-12T10:00:00.000Z' });
  const device = async (ctx, pg, storage, cloud) => {
    await prepare(ctx, { session: { login: 'TOXIRJON', ce: ADMIN_CLOUD.email, sk: SK }, storage });
    // after a merge the app reloads once to show what came; here the test looks at the page instead
    await ctx.addInitScript(() => sessionStorage.setItem('ta_sync_reloaded_at', String(Date.now())));
    if (cloud) await ctx.addInitScript(docs => { window.__FIXTURE = (window.__FIXTURE || []).concat(docs); }, cloud);
    await routeSyncTitles(ctx, pg); await routeAnswerList(ctx, pg);
  };
  const cloudOf = pg => pg.evaluate(() => window.__fakeDocs.filter(d => d.code === 'TAUSER'));
  const verOf = (docs, k) => (docs.find(d => d.type === 'TA_SYNC:TOXIRJON' && String(d.title).startsWith(k + '␟')) || {}).title;
  const state = pg => pg.evaluate(() => ({ kids: agRing().map(k => k.kid).sort(), current: (agKeys() || {}).kid,
    codes: agList().map(a => a.code).sort(), deleted: agEntries().filter(a => a.deleted).map(a => a.code) }));
  const both = [ka.kid, kb.kid].sort();
  const want = { kids: both, current: ka.kid, codes: ['YY34YY', 'ZZ45ZZ'], deleted: ['XX23XX'] };

  // device 1: key A (in the first, single-key shape), agreements X and Y → up to the cloud
  await device(context, page, { ta_agree_keys: JSON.stringify(ka), ta_agreements: JSON.stringify([X, Y]) });
  await page.goto('/agreements.html');
  await expect.poll(async () => { const c = await cloudOf(page); return !!(verOf(c, 'ta_agree_keys') && verOf(c, 'ta_agreements')); }, { timeout: 20000 }).toBe(true);
  const cloud1 = await cloudOf(page);

  // device 2, changed later: key B (made there before sync came), X deleted (after device 1 edited it), Z new
  const context2 = await browser.newContext(); const page2 = await context2.newPage();
  const now = Date.now();
  await device(context2, page2, { ta_agree_keys: JSON.stringify({ v: 2, keys: [kb] }),
    ta_agreements: JSON.stringify([{ code: 'XX23XX', deleted: '2026-12-11T10:00:00.000Z' }, Z]),
    ta_sync_meta: JSON.stringify({ ta_agree_keys: now, ta_agreements: now }) }, cloud1);
  await page2.goto('/agreements.html');
  await expect.poll(() => state(page2), { timeout: 20000 }).toEqual(want);
  // …and what was joined goes up
  await expect.poll(async () => { const c = await cloudOf(page2);
    return verOf(c, 'ta_agree_keys') !== verOf(cloud1, 'ta_agree_keys') && verOf(c, 'ta_agreements') !== verOf(cloud1, 'ta_agreements'); }, { timeout: 20000 }).toBe(true);
  const cloud2 = await cloudOf(page2);
  await context2.close();

  // device 1 again — its list was changed after the cloud's copy, so its list wins; still X stays deleted and Z comes
  await page.evaluate(() => { const m = JSON.parse(taRaw.get('ta_sync_meta') || '{}'); m.ta_agreements = Date.now() + 3600000; taRaw.set('ta_sync_meta', JSON.stringify(m)); });
  await context.addInitScript(docs => { window.__FIXTURE = (window.__FIXTURE || []).concat(docs); }, cloud2);
  await page.reload();
  await expect.poll(() => state(page), { timeout: 20000 }).toEqual(want);
  await expect(page.locator('#agCards .ag-card')).toHaveCount(2);
  await expect(page.locator('#agCards')).not.toContainText('Eski qoidalar');
});
