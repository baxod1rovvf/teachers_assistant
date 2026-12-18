// Parents' agreement helpers: Uzbek Latin → Cyrillic, and the lock that hides a parent's answer.
const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
  await page.goto('/tests/support/blank.html');
  await page.addScriptTag({ url: '/js/uz-cyrillic.js' });
  await page.addScriptTag({ url: '/js/agree-lock.js' });
});

test('uzLatinToCyr turns Uzbek Latin into Cyrillic and leaves the rest alone', async ({ page }) => {
  const pairs = [['Salom', 'Салом'], ["o'qituvchi", 'ўқитувчи'], ["G'ulom", 'Ғулом'], ['Shahzoda', 'Шаҳзода'], ['choy', 'чой'],
    ['Yoshlar', 'Ёшлар'], ['yuz', 'юз'], ['yaxshi', 'яхши'], ['yetti', 'етти'], ['ertaga', 'эртага'], ['poeziya', 'поэзия'],
    ["ma'no", 'маъно'], ["Yo'q", 'Йўқ'], ["yo'l", 'йўл'], ['o‘g‘il', 'ўғил'], ['OʻZBEKISTON', 'ЎЗБЕКИСТОН'],
    ["Qo'shimcha uy vazifasi", 'Қўшимча уй вазифаси'], ['Darsdan keyin qolish', 'Дарсдан кейин қолиш'],
    ['telefon: +998 90 123 45 67', 'телефон: +998 90 123 45 67'], ['@teacher_uz va https://t.me/x', '@teacher_uz ва https://t.me/x'],
    ['Салом dunyo', 'Салом дунё'], ["'da ochish", "'да очиш"], ['🙂 Rahmat!', '🙂 Раҳмат!'],
    // links without https:// stay as they are too
    ['Kanal: t.me/teacher_uz', 'Канал: t.me/teacher_uz'], ['instagram.com/ustoz', 'instagram.com/ustoz'], ['Sayt: ustoz.uz, rahmat', 'Сайт: ustoz.uz, раҳмат'],
    ['8.30 dan oldin', '8.30 дан олдин'], ['va h.k.', 'ва ҳ.к.']];
  for (const [lat, cyr] of pairs) expect(await page.evaluate(t => uzLatinToCyr(t), lat), lat).toBe(cyr);
  expect(await page.evaluate(() => [uzLatinToCyr(null), uzLatinToCyr(undefined), uzLatinToCyr(5), uzLatinToCyr('')])).toEqual(['', '', '', '']);
});

test('agLock / agUnlock: the box hides the answer and only the matching private key opens it', async ({ page }) => {
  const r = await page.evaluate(async () => {
    const keys = await agMakeKeys(), other = await agMakeKeys();
    const obj = { parent: 'Test Parent', phone: '+998901234567', photo: 'data:image/jpeg;base64,' + 'A'.repeat(20000) };
    const box = await agLock(keys.pub, keys.kid, obj);
    const fail = p => p.then(() => 'opened', e => e.message);
    const bad = JSON.parse(box); bad.ct = bad.ct.slice(0, -8) + 'AAAAAAAA';
    return { parsed: Object.keys(JSON.parse(box)).sort(), hides: !box.includes('Test Parent') && !box.includes('998901234567'),
      back: await agUnlock(keys, box), obj, privOnline: 'd' in keys.pub, kid: keys.kid,
      other: await fail(agUnlock(other, box)), broken: await fail(agUnlock(keys, JSON.stringify(bad))),
      notJson: await fail(agUnlock(keys, 'nope')), notObject: await fail(agUnlock(keys, '5')),
      noKid: await fail(agUnlock(keys, JSON.stringify({ v: 1 }))) };
  });
  expect(r.parsed).toEqual(['ct', 'iv', 'k', 'kid', 'v']);
  expect(r.hides).toBe(true);
  expect(r.back).toEqual(r.obj);
  expect(r.privOnline).toBe(false);
  expect(r.kid).toMatch(/^[0-9a-f]{8}$/);
  expect(r.other).toBe('other-key');
  expect(r.broken).toBe('broken');
  expect(r.notJson).toBe('broken');
  expect(r.notObject).toBe('broken');
  expect(r.noKid).toBe('other-key');
});

test('agSafePath and agSafePhoto let only drawings and JPEG photos through', async ({ page }) => {
  const r = await page.evaluate(() => [agSafePath('M1 2L3 4M10 20L11 22'), agSafePath('M1 2"/><script>x</script>'), agSafePath(5),
    agSafePath('M1 2L3 4'.repeat(4000)), agSafePhoto('data:image/jpeg;base64,AAAA'), agSafePhoto('data:image/svg+xml;base64,PHN2Zz4='),
    agSafePhoto('javascript:alert(1)'), agSafePhoto('data:image/jpeg;base64,' + 'A'.repeat(200001))]);
  expect(r).toEqual(['M1 2L3 4M10 20L11 22', '', '', '', 'data:image/jpeg;base64,AAAA', '', '', '']);
});
