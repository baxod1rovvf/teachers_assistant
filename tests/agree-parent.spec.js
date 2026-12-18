// Parents' agreement, the parents' page (agree.html?a=<code>): details, rules, punishments, Ha / Yo'q, a signature, a face
// photo, and one answer locked with the teacher's public key. The stand-in database only — nothing leaves the machine.
const path = require('path');
const { test, expect } = require('@playwright/test');
const { prepare, watchErrors } = require('./support/app');
const { makeAgreement, openAgreement, fillDetails, drawSignature, toPhotoStep, unlock } = require('./support/agree');

const answers = page => page.evaluate(() => (window.__fakeDocs || []).filter(d => /^agr_/.test(d.__id)));
const kept = page => page.evaluate(() => localStorage.getItem('ta_agree_unsent'));
const btn = (page, name) => page.getByRole('button', { name, exact: true });

test('a parent agrees: details, rules, punishments, Ha, signature, photo → one locked answer', async ({ page, context }) => {
  await prepare(context, { empty: true }); const errors = watchErrors(page);
  const { keys, data } = await makeAgreement(page);
  await openAgreement(page, data);
  await expect(page.locator('#agApp')).toContainText('Sinf qoidalari');
  await fillDetails(page);
  await expect(page.locator('#agApp li')).toHaveCount(3);
  await expect(page.locator('#agApp')).toContainText('Telefon <b>ishlatmaslik</b>');              // literal text
  await toPhotoStep(page);
  await page.getByRole('button', { name: '📸 Rasmga olish' }).click();
  await page.getByRole('button', { name: 'Yuborish' }).click();
  await expect(page.locator('#agApp')).toContainText("Rahmat! Roziligingiz o'qituvchiga yuborildi.");
  const recs = await answers(page);
  expect(recs).toHaveLength(1);
  expect(recs[0].__id).toMatch(/^agr_AB23CD_[a-z0-9]{12}$/);
  expect(recs[0]).toMatchObject({ v: 1, code: 'AB23CD', name: '', type: 'Parent agreement' });
  expect(Object.keys(recs[0]).sort()).toEqual(['__col', '__id', 'box', 'code', 'name', 'sentAt', 'type', 'v']);
  expect(recs[0].sentAt).toBeTruthy(); expect('submittedAt' in recs[0]).toBe(false);
  expect(recs[0].box.length).toBeLessThan(60000);
  expect(recs[0].box).not.toContain('Test Parent'); expect(recs[0].box).not.toContain('901234567');
  const a = await unlock(page, keys, recs[0].box);
  expect(a).toMatchObject({ v: 1, parent: 'Test Parent', phone: '+998901234567', child: 'Test Child', agreed: true, lang: 'lat',
    saw: { title: data.title, rules: data.rules, punish: data.punish } });
  expect(Date.parse(a.at)).toBeGreaterThan(Date.now() - 60000);
  expect(a.sign).toMatch(/^(?:[ML]\d{1,4} \d{1,4})+$/); expect(a.photo).toMatch(/^data:image\/jpeg;base64,/);
  expect(await kept(page)).toBeNull();
  expect(errors).toEqual([]);
});

test("Yo'q shows the teacher's contact and sends nothing", async ({ page, context }) => {
  await prepare(context, { empty: true }); const errors = watchErrors(page);
  const { data } = await makeAgreement(page);
  await openAgreement(page, data);
  await fillDetails(page);
  await btn(page, 'Keyingi →').click();
  await btn(page, 'Keyingi →').click();
  await btn(page, "Yo'q").click();
  await expect(page.locator('#agApp')).toContainText("O'qituvchi bilan bog'laning:");
  await expect(page.locator('#agApp')).toContainText('+998 90 000 00 00 · @teacher_uz');
  expect(await answers(page)).toHaveLength(0);
  expect(await kept(page)).toBeNull();
  await btn(page, '← Orqaga').click();
  await expect(page.locator('#agApp')).toContainText('Bu jazolarga rozimisiz?');
  expect(errors).toEqual([]);
});

test('Ўзбекча turns the page and the teacher\'s text into Cyrillic, keeps typed text, and is remembered', async ({ page, context }) => {
  await prepare(context, { empty: true }); const errors = watchErrors(page);
  const { keys, data } = await makeAgreement(page);
  await openAgreement(page, data);
  await page.fill('#agParent', 'Test Parent');
  await page.click('#agLangCyr');
  await expect(page.locator('#agApp')).toContainText('Синф қоидалари');
  await expect(page.locator('#agApp')).toContainText('Кейинги');
  await expect(page.locator('#agParent')).toHaveValue('Test Parent');
  await expect(page.locator('#agLangLat')).toHaveText("O'zbekcha");                               // the switch is never converted
  await page.fill('#agPhone', '90 123 45 67');
  await page.fill('#agChild', 'Test Child');
  await btn(page, 'Кейинги →').click();
  await expect(page.locator('#agApp')).toContainText('Дарсга кечикмаслик');
  await page.reload();
  await expect(page.locator('#agApp')).toContainText('Синф қоидалари');
  expect(await page.evaluate(() => localStorage.getItem('ta_agree_lang'))).toBe('cyr');
  await page.fill('#agParent', 'Test Parent');
  await page.fill('#agPhone', '90 123 45 67');
  await page.fill('#agChild', 'Test Child');
  for (let i = 0; i < 3; i++) await btn(page, 'Кейинги →').click();
  await expect(btn(page, 'Ҳа')).toBeVisible();
  await expect(btn(page, 'Йўқ')).toBeVisible();
  await btn(page, 'Ҳа').click();
  await drawSignature(page);
  await btn(page, 'Кейинги →').click();
  await page.getByRole('button', { name: '📸 Расмга олиш' }).click();
  await btn(page, 'Юбориш').click();
  await expect(page.locator('#agApp')).toContainText('Раҳмат!');
  const recs = await answers(page);
  expect(recs).toHaveLength(1);
  const a = await unlock(page, keys, recs[0].box);
  expect(a).toMatchObject({ lang: 'cyr', parent: 'Test Parent', child: 'Test Child' });
  expect(errors).toEqual([]);
});

test('step 1 and the signature say what is missing', async ({ page, context }) => {
  await prepare(context, { empty: true }); const errors = watchErrors(page);
  const { data } = await makeAgreement(page);
  await openAgreement(page, data);
  await expect(page.locator('#agPhone')).toHaveValue('+998 ');
  await btn(page, 'Keyingi →').click();
  await expect(page.locator('#agErr')).toHaveText('Ismingizni yozing.');
  await page.fill('#agParent', 'Test Parent');
  await page.fill('#agPhone', '90 12');
  await btn(page, 'Keyingi →').click();
  await expect(page.locator('#agErr')).toHaveText("Telefon raqamini to'liq yozing.");
  await page.fill('#agPhone', '90 123 45 67');
  await btn(page, 'Keyingi →').click();
  await expect(page.locator('#agErr')).toHaveText('Farzandingizning ismini yozing.');
  await page.fill('#agChild', 'Test Child');
  await btn(page, 'Keyingi →').click();
  await expect(page.locator('#agApp')).toContainText('Qoidalar');
  await btn(page, 'Keyingi →').click();
  await btn(page, 'Keyingi →').click();
  await btn(page, 'Ha').click();
  await btn(page, 'Keyingi →').click();
  await expect(page.locator('#agErr')).toHaveText("Iltimos, imzo qo'ying.");
  await drawSignature(page);
  await btn(page, 'Tozalash').click();                                                            // cleared → missing again
  await btn(page, 'Keyingi →').click();
  await expect(page.locator('#agErr')).toHaveText("Iltimos, imzo qo'ying.");
  await drawSignature(page);
  await btn(page, 'Keyingi →').click();
  await btn(page, 'Yuborish').click();
  await expect(page.locator('#agErr')).toHaveText('Iltimos, rasmga oling yoki rasm tanlang.');
  expect(await answers(page)).toHaveLength(0);
  expect(errors).toEqual([]);
});

test('a failed send keeps the answer on the phone; Qayta yuborish sends the same record once', async ({ page, context }) => {
  await prepare(context, { empty: true }); const errors = watchErrors(page);
  const { data } = await makeAgreement(page);
  await openAgreement(page, data);
  await page.evaluate(() => { window.__failWrites = 99; window.__agSendTimeoutMs = 500; });
  await fillDetails(page);
  await toPhotoStep(page);
  await page.getByRole('button', { name: '📸 Rasmga olish' }).click();
  await btn(page, 'Yuborish').click();
  await expect(page.getByRole('button', { name: 'Qayta yuborish' })).toBeVisible({ timeout: 15000 });
  await expect(page.locator('#agApp')).toContainText("Yuborib bo'lmadi. Internetni tekshirib, qayta urinib ko'ring.");
  const ids = Object.keys(JSON.parse(await kept(page)));
  expect(ids).toHaveLength(1);
  expect(ids[0]).toMatch(/^agr_AB23CD_[a-z0-9]{12}$/);
  expect(await answers(page)).toHaveLength(0);
  await page.evaluate(() => { window.__failWrites = 0; });
  await page.getByRole('button', { name: 'Qayta yuborish' }).click();
  await expect(page.locator('#agApp')).toContainText('Rahmat!');
  const recs = await answers(page);
  expect(recs.map(r => r.__id)).toEqual(ids);
  expect(await kept(page)).toBeNull();
  expect(errors).toEqual([]);
});

test('closed while sending: the answer is kept before the first try and sent when the link is opened again', async ({ page, context }) => {
  await prepare(context, { empty: true }); const errors = watchErrors(page);
  const { keys, data } = await makeAgreement(page);
  await openAgreement(page, data);
  await page.evaluate(() => { window.__holdWrites = true; });                                     // offline: the write just waits
  await fillDetails(page);
  await toPhotoStep(page);
  await page.getByRole('button', { name: '📸 Rasmga olish' }).click();
  await btn(page, 'Yuborish').click();
  await expect(page.locator('#agApp')).toContainText('Yuborilmoqda…');
  await expect.poll(() => kept(page)).not.toBeNull();
  const ids = Object.keys(JSON.parse(await kept(page)));
  expect(ids).toHaveLength(1);
  expect(await answers(page)).toHaveLength(0);
  await page.reload();                                                                            // the page is closed and opened again
  await expect.poll(() => kept(page), { timeout: 15000 }).toBeNull();
  const recs = await answers(page);
  expect(recs.map(r => r.__id)).toEqual(ids);
  expect((await unlock(page, keys, recs[0].box)).parent).toBe('Test Parent');
  expect(errors).toEqual([]);
});

test('a slow send says the answer is kept on the phone (Latin and Cyrillic), and the note goes when it arrives', async ({ page, context }) => {
  await prepare(context, { empty: true }); const errors = watchErrors(page);
  const { data } = await makeAgreement(page);
  await openAgreement(page, data);
  await page.evaluate(() => { window.__holdWrites = true; window.__agSlowNoteMs = 1500; });      // a dead connection: the write just waits
  await fillDetails(page);
  await toPhotoStep(page);
  await page.getByRole('button', { name: '📸 Rasmga olish' }).click();
  await btn(page, 'Yuborish').click();
  const NOTE = "Javobingiz shu telefonda saqlanib turibdi. Internet yomon bo'lsa, havolani keyinroq qayta oching — javob o'zi yuboriladi.";
  await expect(page.locator('#agApp')).toContainText('Yuborilmoqda…');
  expect(await page.locator('#agApp').textContent()).not.toContain(NOTE);                       // not at once
  await expect(page.locator('#agApp')).toContainText(NOTE);
  await page.locator('#agLangCyr').click();
  await expect(page.locator('#agApp')).toContainText('Юборилмоқда…');
  await expect(page.locator('#agApp')).toContainText('Жавобингиз шу телефонда сақланиб турибди. Интернет ёмон бўлса, ҳаволани кейинроқ қайта очинг — жавоб ўзи юборилади.');
  await page.evaluate(() => window.__releaseWrites());
  await expect(page.locator('#agApp')).toContainText('Раҳмат!');
  await expect(page.locator('#agApp')).not.toContainText('Жавобингиз шу телефонда');
  expect(await answers(page)).toHaveLength(1);
  expect(errors).toEqual([]);
});

test('an agreement that takes too long to load → the offline screen, and Qayta urinish loads it', async ({ page, context }) => {
  await prepare(context, { empty: true }); const errors = watchErrors(page);
  const { data } = await makeAgreement(page);
  await context.addInitScript(() => { window.__agFetchMs = 500; });
  let answer = false;
  await page.route(/documents\/results\/agree-AB23CD/, route => {
    if (!answer) return;                                                                          // a request that never answers
    route.fulfill({ contentType: 'application/json',
      body: JSON.stringify({ fields: { type: { stringValue: 'TA_SYNC:AGREE' }, data: { stringValue: JSON.stringify(data) } } }) });
  });
  await page.goto('/agree.html?a=AB23CD');
  await expect(page.locator('#agApp')).toContainText("📶 Internet yo'q. Qayta urinib ko'ring.", { timeout: 5000 });
  answer = true;
  await btn(page, 'Qayta urinish').click();
  await expect(page.locator('#agApp')).toContainText('Sinf qoidalari');
  expect(errors).toEqual([]);
});

test('kept answers are sent when the link is opened again, never twice', async ({ page, context }) => {
  const existing = { __id: 'agr_AB23CD_bbbbbbbbbbbb', v: 1, code: 'AB23CD', name: '', type: 'Parent agreement', box: 'box-b',
    sentAt: new Date(Date.now() - 3600000).toISOString() };
  await prepare(context, { empty: true, rules: true, docs: [existing] }); const errors = watchErrors(page);
  const { data } = await makeAgreement(page);
  await context.addInitScript(() => {
    if (sessionStorage.getItem('__keptSeeded')) return;
    sessionStorage.setItem('__keptSeeded', '1');
    const now = Date.now();
    localStorage.setItem('ta_agree_unsent', JSON.stringify({
      agr_AB23CD_aaaaaaaaaaaa: { code: 'AB23CD', box: 'box-a', at: now },
      agr_AB23CD_bbbbbbbbbbbb: { code: 'AB23CD', box: 'box-b', at: now },
      agr_AB23CD_cccccccccccc: { code: 'AB23CD', box: 'box-c', at: now - 31 * 864e5 }   // older than 30 days: dropped
    }));
  });
  await openAgreement(page, data);
  await expect.poll(() => kept(page), { timeout: 15000 }).toBeNull();
  const recs = await answers(page);
  expect(recs.filter(r => r.__id === 'agr_AB23CD_aaaaaaaaaaaa')).toHaveLength(1);
  expect(recs.filter(r => r.__id === 'agr_AB23CD_bbbbbbbbbbbb')).toHaveLength(1);
  expect(recs.filter(r => r.__id === 'agr_AB23CD_cccccccccccc')).toHaveLength(0);
  const a = recs.find(r => r.__id === 'agr_AB23CD_aaaaaaaaaaaa');
  expect(a).toMatchObject({ v: 1, code: 'AB23CD', name: '', type: 'Parent agreement', box: 'box-a' });
  expect(a.sentAt).toBeTruthy(); expect('submittedAt' in a).toBe(false);
  expect(recs.find(r => r.__id === 'agr_AB23CD_bbbbbbbbbbbb').sentAt).toBe(existing.sentAt);       // not written again
  await expect(page.locator('#agApp')).toContainText('Sinf qoidalari');                           // the page itself worked meanwhile
  expect(errors).toEqual([]);
});

test('camera refused → Rasm tanlash gives the photo', async ({ page, context }) => {
  await prepare(context, { empty: true }); const errors = watchErrors(page);
  await context.addInitScript(() => {
    if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no', 'NotAllowedError'));
  });
  const { keys, data } = await makeAgreement(page);
  await openAgreement(page, data);
  await fillDetails(page);
  await toPhotoStep(page);
  await expect(page.locator('#agApp')).toContainText('Kamera ochilmadi. Rasm tanlang.');
  await expect(btn(page, '🖼 Rasm tanlash')).toBeVisible();
  await page.setInputFiles('#agFile', path.join(__dirname, '..', 'images/app/logo-mark.png'));
  await expect(page.locator('#agPhotoImg')).toBeVisible();
  await btn(page, 'Yuborish').click();
  await expect(page.locator('#agApp')).toContainText('Rahmat!');
  const recs = await answers(page);
  expect(recs).toHaveLength(1);
  const a = await unlock(page, keys, recs[0].box);
  expect(a.photo).toMatch(/^data:image\/jpeg;base64,/);
  expect(errors).toEqual([]);
});

test('the camera: one stream at a time — the language switch keeps it, the shot, Orqaga and Qayta olish stop it', async ({ page, context }) => {
  await prepare(context, { empty: true }); const errors = watchErrors(page);
  await context.addInitScript(() => {
    window.__streams = [];
    const md = navigator.mediaDevices, gum = md.getUserMedia.bind(md);
    md.getUserMedia = c => gum(c).then(s => { window.__streams.push(s); return s; });
  });
  const cams = () => page.evaluate(() => ({ made: window.__streams.length,
    live: window.__streams.flatMap(s => s.getTracks()).filter(t => t.readyState === 'live').length }));
  const { data } = await makeAgreement(page);
  await openAgreement(page, data);
  await fillDetails(page);
  await toPhotoStep(page);
  await expect(page.locator('#agShot')).toBeEnabled();
  await page.click('#agLangCyr'); await page.click('#agLangLat');
  await expect(page.locator('#agShot')).toBeEnabled();
  expect(await cams()).toEqual({ made: 1, live: 1 });                                             // redrawn, same camera
  await btn(page, '← Orqaga').click();
  expect((await cams()).live).toBe(0);
  await btn(page, 'Keyingi →').click();
  await expect(page.locator('#agShot')).toBeEnabled();
  await page.getByRole('button', { name: '📸 Rasmga olish' }).click();
  await expect(page.locator('#agPhotoImg')).toBeVisible();
  expect(await cams()).toEqual({ made: 2, live: 0 });
  await btn(page, 'Qayta olish').click();
  await expect(page.locator('#agShot')).toBeEnabled();
  expect(await cams()).toEqual({ made: 3, live: 1 });
  await btn(page, '← Orqaga').click();
  await btn(page, 'Keyingi →').click(); await btn(page, '← Orqaga').click();                     // left again while starting
  await expect.poll(async () => (await cams()).live).toBe(0);
  expect(errors).toEqual([]);
});

test.describe('inside Telegram', () => {
  test.use({ userAgent: 'Mozilla/5.0 (Linux; Android 13; Pixel 7; wv) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36 Telegram-Android/10.0' });
  test('the photo step offers Open in Chrome', async ({ page, context }) => {
    await prepare(context, { empty: true }); const errors = watchErrors(page);
    const { data } = await makeAgreement(page);
    await openAgreement(page, data);
    await fillDetails(page);
    await toPhotoStep(page);
    await expect(page.locator('#agOpenChrome')).toContainText('Kamera faqat Chrome brauzerida ishlaydi.');
    await expect(page.locator('#agOpenChrome').getByRole('button', { name: "Chrome'da ochish" })).toBeVisible();
    await expect(btn(page, '🖼 Rasm tanlash')).toBeVisible();
    expect(errors).toEqual([]);
  });
});

test('an unknown or deleted agreement says the link no longer works', async ({ page, context }) => {
  await prepare(context, { empty: true }); const errors = watchErrors(page);
  await page.route(/documents\/results\/agree-AB23CD/, route => route.fulfill({ status: 404, contentType: 'application/json', body: '{"error":{"code":404}}' }));
  await page.goto('/agree.html?a=AB23CD');
  await expect(page.locator('#agApp')).toContainText('Bu havola endi ishlamaydi.');
  await expect(page.locator('#agApp button')).toHaveCount(0);
  await page.goto('/agree.html?a=xx');
  await expect(page.locator('#agApp')).toContainText('Bu havola endi ishlamaydi.');
  expect(errors).toEqual([]);
});

test('preview shows the teacher\'s unsaved text with a banner, and Send writes nothing', async ({ page, context }) => {
  await prepare(context, { empty: true }); const errors = watchErrors(page);
  const { data } = await makeAgreement(page);
  await context.addInitScript(d => {
    localStorage.setItem('ta_agree_preview', JSON.stringify({ v: 1, title: d.title, rules: d.rules, punish: d.punish, contact: d.contact }));
  }, data);
  const db = [];
  page.on('request', r => { if (/firebase-firestore|firestore\.googleapis/.test(r.url())) db.push(r.url()); });
  await page.goto('/agree.html?preview=1');
  await expect(page.locator('#agApp')).toContainText('👁 Preview — nothing is sent');
  await expect(page.locator('#agApp')).toContainText('Sinf qoidalari');
  await fillDetails(page);
  await toPhotoStep(page);
  await page.getByRole('button', { name: '📸 Rasmga olish' }).click();
  await btn(page, 'Yuborish').click();
  await expect(page.locator('#agApp')).toContainText('Rahmat!');
  expect(await answers(page)).toHaveLength(0);
  expect(await kept(page)).toBeNull();
  expect(db).toEqual([]);                                                                         // the database isn't even loaded
  expect(errors).toEqual([]);
});
