// Stands in for the database's list query of parents' answers (REST runQuery): answers from the stand-in's records.
// Only a query on `code == X` AND `type == 'Parent agreement'` is answered; any other query goes on to the next route.
async function routeAnswerList(context, page) {
  await context.route(/documents:runQuery/, async route => {
    let body = {};
    try { body = JSON.parse(route.request().postData() || '{}'); } catch (e) { /* not ours */ }
    const filters = (((body.structuredQuery || {}).where || {}).compositeFilter || {}).filters || [];
    const val = f => { const x = filters.find(q => q.fieldFilter && q.fieldFilter.field.fieldPath === f); return x ? (x.fieldFilter.value || {}).stringValue : undefined; };
    const code = val('code');
    if (!code || val('type') !== 'Parent agreement') { await route.fallback(); return; }
    const docs = await page.evaluate(c => window.__fakeDocs.filter(d => d.code === c && d.type === 'Parent agreement')
      .map(d => ({ id: d.__id, sentAt: d.sentAt && typeof d.sentAt === 'object' && 'ms' in d.sentAt ? new Date(d.sentAt.ms).toISOString() : d.sentAt })), code);
    route.fulfill({ contentType: 'application/json', body: JSON.stringify(docs.map(d => ({ document: {
      name: 'projects/p/databases/(default)/documents/results/' + d.id,
      fields: d.sentAt ? { sentAt: { timestampValue: d.sentAt } } : {} } }))) });
  });
}

// An agreement as the teacher's page puts it online, with a fresh key pair (made on a blank page with agree-lock.js).
async function makeAgreement(page) {
  await page.goto('/tests/support/blank.html');
  await page.addScriptTag({ url: '/js/agree-lock.js' });
  const keys = await page.evaluate(() => agMakeKeys());
  const data = { v: 1, code: 'AB23CD', title: 'Sinf qoidalari',
    rules: ['Darsga kechikmaslik', 'Uy vazifasini bajarish', 'Telefon <b>ishlatmaslik</b>'],
    punish: ["Qo'shimcha uy vazifasi", 'Darsdan keyin qolish'],
    contact: '+998 90 000 00 00 · @teacher_uz', kid: keys.kid, key: keys.pub };
  return { keys, data };
}

// Serves the agreement record the way the database's REST API does, then opens the parents' link.
async function openAgreement(page, data) {
  await page.route(new RegExp('documents/results/agree-' + data.code), route => route.fulfill({ contentType: 'application/json',
    body: JSON.stringify({ fields: { type: { stringValue: 'TA_SYNC:AGREE' }, data: { stringValue: JSON.stringify(data) } } }) }));
  await page.goto('/agree.html?a=' + data.code);
}

const btn = (page, name) => page.getByRole('button', { name, exact: true });

// Step 1, filled in; lands on the rules.
async function fillDetails(page) {
  await page.fill('#agParent', 'Test Parent');
  await page.fill('#agPhone', '90 123 45 67');
  await page.fill('#agChild', 'Test Child');
  await btn(page, 'Keyingi →').click();
}

// A signature: 20 moves of the mouse across the pad.
async function drawSignature(page) {
  const box = await page.locator('#agPad').boundingBox();
  await page.mouse.move(box.x + 20, box.y + 20);
  await page.mouse.down();
  for (let i = 1; i <= 20; i++) await page.mouse.move(box.x + 20 + i * (box.width - 40) / 20, box.y + 20 + (i % 5) * (box.height - 40) / 4);
  await page.mouse.up();
}

// From the rules to the photo step: rules → punishments → the question → Ha → signature → photo.
async function toPhotoStep(page) {
  await btn(page, 'Keyingi →').click();
  await btn(page, 'Keyingi →').click();
  await btn(page, 'Ha').click();
  await drawSignature(page);
  await btn(page, 'Keyingi →').click();
}

// Opens a box with the private key (on the page, which has agree-lock.js).
function unlock(page, keys, box) {
  return page.evaluate(({ keys, box }) => agUnlock(keys, box), { keys, box });
}

// Locks an answer the way the parents' page does (on a page that has agree-lock.js, e.g. after makeAgreement).
function lockAnswer(page, keys, obj) {
  return page.evaluate(({ keys, obj }) => agLock(keys.pub, keys.kid, obj), { keys, obj });
}

module.exports = { lockAnswer, routeAnswerList, makeAgreement, openAgreement, fillDetails, drawSignature, toPhotoStep, unlock };
