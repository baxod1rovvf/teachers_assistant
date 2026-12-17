# Parents' Agreement Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Teachers write an agreement (rules, punishments, contact) in Loom; parents open one permanent link, agree, sign
and add a face photo; only the teacher's Loom account can open the answers, list them and print a sheet per parent.

**Architecture:** Two new pages on the static site. `agreements.html` (teacher, opened from Settings) keeps agreements in a
synced key and puts each one online as `results/agree-<code>` (`TA_SYNC:AGREE`, carrying the teacher's **public** key).
`agree.html` (parent) reads that record over REST, walks the steps, encrypts the answer with the public key (RSA-OAEP
wrapping an AES-GCM key) and saves it as a student-shape record **without `submittedAt`**. The teacher page lists answer
ids over REST (field mask), downloads only new ones, keeps them in IndexedDB and decrypts them with the private key.

**Tech Stack:** Plain JS (no build), Web Crypto, Firestore (vendored SDK 10.12.5 + REST), Playwright tests with the
stand-in database.

**Spec:** `docs/superpowers/specs/2026-12-17-parents-agreement-design.md`

## Global Constraints

- No build step. After any CSS/JS change run `npm run stamp`; every page must use one `?v=` stamp (`tests/housekeeping.spec.js`).
- **No change to `firestore.rules`.** Teacher record: `agree-<code>`, delete then create, fields
  `{ v: 1, code: 'TAUSER', type: 'TA_SYNC:AGREE', title: <code>, name: '', builtAt: '', score, warnings: 0, timeSeconds: 0, timeDisplay: '00:00', date, data }`.
- Parent answer record, exactly: `{ v: 1, code: <code>, name: '', type: 'Parent agreement', sentAt: serverTimestamp(), box: <string> }`,
  id `agr_<code>_<12 chars a-z0-9>`. **Never `submittedAt`**, never anything personal outside `box`.
- Agreement code: 6 characters from `ABCDEFGHJKLMNPQRSTUVWXYZ23456789`, at least one letter **and** one digit
  (never all digits like exercise codes, never `TAUSER`). Validate with `/^[A-Z2-9]{6}$/`.
- The private key is never put online: only in `ta_agree_keys` (synced = encrypted, and in the backup file).
- Parents' page: Uzbek only — Latin by default, Cyrillic by switch; every text is escaped before it goes into HTML.
- Parents' page storage (raw `localStorage`, no accounts.js): `ta_agree_lang`, `ta_agree_unsent`, and `ta_agree_preview`
  (written by the teacher's page through `taRaw.set`). No other app keys.
- Teacher-side text is English; buttons say what they do (no "OK"/"Continue"); no font weight above 700; no text under 12 px.
- Tests use the stand-in database and made-up names only (public repo). Run the suite before merging:
  `npm install` once, then `PW_CHROMIUM=/opt/pw-browsers/chromium npx playwright test`.

## Review Focus

1. **A forged answer** (anyone can encrypt with the public key) with HTML in its names, an SVG/`javascript:` photo or a
   broken signature path must show as plain text on the teacher's page and never run — test in Task 5.
2. **A parent on weak internet** (save fails, or page closed while sending) keeps the answer on the phone, it is sent when
   the link is opened again, and a retry never makes a second record — test in Task 4.
3. **A device that has agreements but no key yet** (sync not arrived, new device) must never make a new key, which would
   leave every earlier answer unopenable — test in Task 3.
4. **No camera or camera refused** (computer without a camera, "Block") — "Rasm tanlash" still gives a photo — test in Task 4.
5. **Pasted rules** with numbers, bullets and blank lines are cleaned and numbered once; rules with `<`, `&`, quotes show
   literally on both pages — tests in Task 3 and Task 4.

---

### Task 1: Shared helpers — Uzbek Cyrillic and the lock

**Files:**
- Create: `js/uz-cyrillic.js`, `js/agree-lock.js` (plain scripts, global functions, no dependencies)
- Test: `tests/agree-lock.spec.js`

**Interfaces:**
- Produces (globals):
  - `uzLatinToCyr(text: string): string`
  - `agMakeKeys(): Promise<{ v: 1, kid: string, pub: JsonWebKey, priv: JsonWebKey, at: string }>` — RSA-OAEP, 2048 bits,
    exponent 65537, SHA-256, extractable; `kid = await agKeyId(pub)`.
  - `agKeyId(pub: JsonWebKey): Promise<string>` — first 8 hex of SHA-256 of `pub.n`.
  - `agLock(pub: JsonWebKey, kid: string, obj: object): Promise<string>` — JSON string `{ v: 1, kid, k, iv, ct }`:
    fresh AES-GCM 256 key, 12-byte iv, `ct` = AES-GCM of `JSON.stringify(obj)` (UTF-8), `k` = the raw AES key encrypted
    with RSA-OAEP; all base64 (encode buffers in chunks of 0x8000 — photos are ~20 KB).
  - `agUnlock(keys: { kid: string, priv: JsonWebKey }, box: string): Promise<object>` — rejects `Error('other-key')` when
    `box.kid !== keys.kid`, `Error('broken')` on any parse/decrypt failure.
  - `agSafePath(d: unknown): string` — `d` if a string ≤ 20 000 chars matching `/^(?:[ML]\d{1,4} \d{1,4})+$/`, else `''`.
  - `agSafePhoto(u: unknown): string` — `u` if a string ≤ 200 000 chars matching `/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/`, else `''`.

- [ ] **Step 1: Write the failing tests** (`tests/agree-lock.spec.js`; open `/tests/support/blank.html`, then
  `page.addScriptTag({ url: '/js/uz-cyrillic.js' })` and `'/js/agree-lock.js'`)

```js
test('uzLatinToCyr turns Uzbek Latin into Cyrillic and leaves the rest alone', async ({ page }) => {
  const pairs = [['Salom', 'Салом'], ["o'qituvchi", 'ўқитувчи'], ["G'ulom", 'Ғулом'], ['Shahzoda', 'Шаҳзода'], ['choy', 'чой'],
    ['Yoshlar', 'Ёшлар'], ['yuz', 'юз'], ['yaxshi', 'яхши'], ['yetti', 'етти'], ['ertaga', 'эртага'], ['poeziya', 'поэзия'],
    ["ma'no", 'маъно'], ["Yo'q", 'Йўқ'], ["yo'l", 'йўл'], ['o‘g‘il', 'ўғил'], ['OʻZBEKISTON', 'ЎЗБЕКИСТОН'],
    ["Qo'shimcha uy vazifasi", 'Қўшимча уй вазифаси'], ['Darsdan keyin qolish', 'Дарсдан кейин қолиш'],
    ['telefon: +998 90 123 45 67', 'телефон: +998 90 123 45 67'], ['@teacher_uz va https://t.me/x', '@teacher_uz ва https://t.me/x'],
    ['Салом dunyo', 'Салом дунё'], ["'da ochish", "'да очиш"], ['🙂 Rahmat!', '🙂 Раҳмат!']];
  for (const [lat, cyr] of pairs) expect(await page.evaluate(t => uzLatinToCyr(t), lat), lat).toBe(cyr);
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
      other: await fail(agUnlock(other, box)), broken: await fail(agUnlock(keys, JSON.stringify(bad))) };
  });
  expect(r.parsed).toEqual(['ct', 'iv', 'k', 'kid', 'v']);
  expect(r.hides).toBe(true);
  expect(r.back).toEqual(r.obj);
  expect(r.privOnline).toBe(false);
  expect(r.kid).toMatch(/^[0-9a-f]{8}$/);
  expect(r.other).toBe('other-key');
  expect(r.broken).toBe('broken');
});

test('agSafePath and agSafePhoto let only drawings and JPEG photos through', async ({ page }) => {
  const r = await page.evaluate(() => [agSafePath('M1 2L3 4M10 20L11 22'), agSafePath('M1 2"/><script>x</script>'), agSafePath(5),
    agSafePath('M1 2L3 4'.repeat(4000)), agSafePhoto('data:image/jpeg;base64,AAAA'), agSafePhoto('data:image/svg+xml;base64,PHN2Zz4='),
    agSafePhoto('javascript:alert(1)'), agSafePhoto('data:image/jpeg;base64,' + 'A'.repeat(200001))]);
  expect(r).toEqual(['M1 2L3 4M10 20L11 22', '', '', '', 'data:image/jpeg;base64,AAAA', '', '', '']);
});
```

- [ ] **Step 2: Run to verify they fail**

Run: `npm install` (once), then `PW_CHROMIUM=/opt/pw-browsers/chromium npx playwright test tests/agree-lock.spec.js`
Expected: 3 FAIL — `uzLatinToCyr is not defined` / 404 on the scripts.

- [ ] **Step 3: Implement `uzLatinToCyr` in `js/uz-cyrillic.js`**

Split on whitespace keeping the separators; a token containing `@`, `://`, `www.` or any Cyrillic letter stays as it is.
Inside other tokens scan left to right; at each position take the first rule that matches (case-insensitive; the output
is upper case when the first Latin character of the match is upper case). Apostrophes = `'` `ʻ` `ʼ` `‘` `’` `` ` ``.

```
1. o + apostrophe → ў      g + apostrophe → ғ
2. y followed by (o + apostrophe) → й        ("Yo'q" → Йўқ, never ё)
3. sh → ш   ch → ч
4. yo → ё   yu → ю   ya → я   ye → е
5. e → э at the start of a token's letters or after a vowel (a e i o u ў), else е
6. an apostrophe right after a letter → ъ   (elsewhere it stays: "'da" → "'да")
7. a а  b б  c ц  d д  f ф  g г  h ҳ  i и  j ж  k к  l л  m м  n н  o о  p п  q қ  r р  s с  t т  u у  v в  x х  y й  z з
8. anything else (digits, punctuation, emoji) unchanged
```

- [ ] **Step 4: Implement the lock functions in `js/agree-lock.js`** as the Interfaces block says (Web Crypto only).

- [ ] **Step 5: Run to verify they pass**

Run: `PW_CHROMIUM=/opt/pw-browsers/chromium npx playwright test tests/agree-lock.spec.js`
Expected: 3 passed.

- [ ] **Step 6: Commit**

```bash
git add js/uz-cyrillic.js js/agree-lock.js tests/agree-lock.spec.js
git commit -m "Parents' agreement: Uzbek Cyrillic and the answer lock"
```

---

### Task 2: The teacher's page shell, database helpers, synced keys

**Files:**
- Create: `agreements.html` (copy `settings.html`'s shell: same head + `<link rel="stylesheet" href="css/agreements.css?v=…">`;
  title `Parents' agreement — Loom`; panel `#panel-agreements` with `<button class="mini-btn res-back-btn" onclick="taNavigate('settings.html')">← Back to Settings</button>`,
  `<h2>📝 Parents' agreement</h2>`, `<div id="agWrap"></div>`; scripts after `common.js`: `js/uz-cyrillic.js`, `js/agree-lock.js`,
  `js/pages/agreements.js`, then the `firebase.js` module), `css/agreements.css`, `js/pages/agreements.js` (for now:
  `taOnTab('agreements', renderAgreements)` and a `renderAgreements()` that draws the intro line "Parents read your rules and
  punishments, agree, sign and add a photo of their face. Only you can open their answers.")
- Modify: `js/common.js` — `TA_PAGES.agreements = 'agreements.html'`; `MASTHEAD_COPY.agreements = { eyebrow: "📝 Parents' agreement", title: "Parents' agreement", sub: "Rules, punishments and every parent's answer." }`;
  in `switchTo`, on `agreements` also add `active` to `.tb-tool[data-tab="settings"]`; `taQuickSearchItems` skips
  `agreements` (like `results`)
- Modify: `settings.html` — a 4th box after Backup: `<div class="title-field" id="settingsAgreementSection">`, label
  `📝 Parents' agreement`, text "Parents read your rules and punishments, agree, sign and add a photo of their face. Only you can open their answers.",
  button `Open agreements` → `taNavigate('agreements.html')`
- Modify: `js/firebase.js` — the four helpers below, next to `taPublishShare`
- Modify: `js/sync.js` `SYNC_KEYS` and `js/pages/settings.js` `TA_BACKUP_KEYS`: add `'ta_agreements', 'ta_agree_keys'`
- Modify: `sw.js` — `'agreements.html'` in `PAGES`, `CACHE = 'ta-app-v7'`
- Modify: `tests/support/fake-firestore.js` — `store()` turns **every** field equal to `{ __server: true }` into an ISO time
  (not only `submittedAt`); `wrap()` hands `sentAt` out as a `Ts` like `submittedAt`
- Modify: `tests/pages.spec.js` — add `'agreements.html'` to `PAGES`
- Create: `tests/support/agree.js` — `routeAnswerList(context, page)`: answers `documents:runQuery` bodies whose filters are
  `code == X` and `type == 'Parent agreement'` from `page.evaluate(() => window.__fakeDocs…)` as
  `{ document: { name: '…/documents/results/<id>', fields: { sentAt: { timestampValue: <ISO> } } } }`; any other body → `route.fallback()`
- Test: `tests/agree-teacher.spec.js`

**Interfaces:**
- Produces (in `js/firebase.js`):
  - `window.taPublishAgreement(code: string, data: object): Promise<boolean>` — `false` without writing unless `code` matches
    `/^[A-Z2-9]{6}$/`; record shape from Global Constraints, `data: JSON.stringify(data)`, `score: data.rules.length`.
  - `window.taDeleteAgreementOnline(code: string, ids: string[]): Promise<boolean>` — deletes each id matching
    `/^agr_[A-Z2-9]{6}_[a-z0-9]{12}$/`, then `agree-<code>`; `true` only if every delete succeeded.
  - `window.taAgreeListAnswers(code: string): Promise<Array<{ id: string, sentAt: number }>>` — REST `runQuery` (like
    `listTitles`): `select sentAt`, `code == code AND type == 'Parent agreement'`; `sentAt` in ms (0 when missing); throws
    when the answer isn't OK (429 → `taReportDbError({ code: 'resource-exhausted' })`).
  - `window.taAgreeGetAnswers(ids: string[]): Promise<Array<{ id, code, sentAt: number, box: string } | null>>` — `getDocFromServer` each.
- Produces (tests): `routeAnswerList(context, page)` in `tests/support/agree.js`.

- [ ] **Step 1: Write the failing tests** (`tests/agree-teacher.spec.js`)

```js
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
  const ans = (id, h) => ({ __id: id, v: 1, code: 'AB12CD', name: '', type: 'Parent agreement', box: '{"v":1}',
    sentAt: new Date(Date.now() - h * 3600000).toISOString() });
  await prepare(context, { docs: [ans('agr_AB12CD_aaaaaaaaaaaa', 2), ans('agr_AB12CD_bbbbbbbbbbbb', 1)] });
  await routeAnswerList(context, page);
  await page.goto('/agreements.html');
  const data = { v: 1, code: 'AB12CD', title: 'T', rules: ['r1', 'r2'], punish: ['p'], contact: 'c', kid: 'k', key: {} };
  expect(await page.evaluate(d => taPublishAgreement('AB12CD', d), data)).toBe(true);
  expect(await page.evaluate(d => taPublishAgreement('AB12CD', d), data)).toBe(true);
  const recs = await page.evaluate(() => window.__fakeDocs.filter(d => d.__id === 'agree-AB12CD'));
  expect(recs).toHaveLength(1);
  expect(recs[0]).toMatchObject({ v: 1, code: 'TAUSER', type: 'TA_SYNC:AGREE', title: 'AB12CD', name: '', score: 2 });
  expect(JSON.parse(recs[0].data)).toEqual(data);
  expect(await page.evaluate(() => taPublishAgreement('123456', { rules: [] }))).toBe(false);
  const list = await page.evaluate(() => taAgreeListAnswers('AB12CD'));
  expect(list.map(x => x.id).sort()).toEqual(['agr_AB12CD_aaaaaaaaaaaa', 'agr_AB12CD_bbbbbbbbbbbb']);
  expect(list.every(x => x.sentAt > 0)).toBe(true);
  const got = await page.evaluate(() => taAgreeGetAnswers(['agr_AB12CD_aaaaaaaaaaaa', 'agr_AB12CD_zzzzzzzzzzzz']));
  expect(got[0]).toMatchObject({ id: 'agr_AB12CD_aaaaaaaaaaaa', code: 'AB12CD', box: '{"v":1}' });
  expect(got[0].sentAt).toBeGreaterThan(0);
  expect(got[1]).toBeNull();
  expect(await page.evaluate(ids => taDeleteAgreementOnline('AB12CD', ids), list.map(x => x.id))).toBe(true);
  expect(await page.evaluate(() => window.__fakeDocs.filter(d => /AB12CD/.test(d.__id)).length)).toBe(0);
});

test('agreements and the key are synced and go into the backup file', async ({ page, context }) => {
  const sync = fs.readFileSync(path.join(__dirname, '../js/sync.js'), 'utf8');
  expect(sync).toMatch(/'ta_agreements'/); expect(sync).toMatch(/'ta_agree_keys'/);
  await prepare(context); await page.goto('/settings.html');
  expect(await page.evaluate(() => ['ta_agreements', 'ta_agree_keys'].every(k => TA_BACKUP_KEYS.includes(k)))).toBe(true);
});
```

- [ ] **Step 2: Run to verify they fail**

Run: `PW_CHROMIUM=/opt/pw-browsers/chromium npx playwright test tests/agree-teacher.spec.js tests/pages.spec.js`
Expected: the 3 new tests and `agreements.html opens without errors` FAIL.

- [ ] **Step 3: Implement the files listed above.**

- [ ] **Step 4: Run to verify they pass** (and nothing else broke)

Run: `npm run stamp && PW_CHROMIUM=/opt/pw-browsers/chromium npx playwright test tests/agree-teacher.spec.js tests/pages.spec.js tests/housekeeping.spec.js tests/sync-light.spec.js tests/backup.spec.js`
Expected: all passed.

- [ ] **Step 5: Commit**

```bash
git add agreements.html css/agreements.css js/pages/agreements.js js/common.js settings.html js/firebase.js js/sync.js js/pages/settings.js sw.js tests/ *.html
git commit -m "Parents' agreement: teacher page shell, database helpers, synced keys"
```

---

### Task 3: Writing agreements — keys, form, save, Copy link, edit, preview, delete

**Files:**
- Modify: `js/pages/agreements.js`, `css/agreements.css`
- Modify: `js/common.js` — in `window.taStoreChanged`, when the key is `ta_agreements` or `ta_agree_keys` (with or without
  the `…::` prefix) call `window.agStoreChanged()` if it exists (redraws the page when sync brings them)
- Test: `tests/agree-teacher.spec.js`

**Interfaces:**
- Consumes: `agMakeKeys`, `taPublishAgreement`, `taDeleteAgreementOnline`, `taAgreeListAnswers` (Tasks 1–2); `taSha256`
  (accounts.js); `taSync.ready()` (sync.js); `taRaw` (accounts.js).
- Produces (globals in `js/pages/agreements.js`):
  - `agList(): Agreement[]` / `agSaveList(list: Agreement[]): void` — `ta_agreements`; `Agreement = { code, title, rules: string[], punish: string[], contact, createdAt, editedAt, onlineSig }`.
  - `agKeys(): { v, kid, pub, priv, at } | null` — `ta_agree_keys`.
  - `agEnsureKeys(): Promise<keys | null>` — existing keys; else, **only when `agList()` is empty**, wait for
    `!window.taSync || taSync.ready()` (poll 250 ms, at most `window.__agSyncWaitMs || 10000`), then `agMakeKeys()` and save;
    otherwise `null`.
  - `agNewCode(): string` (rules in Global Constraints, not already in `agList()`).
  - `agLines(text: string): string[]` — split lines, strip `/^\s*(?:\d+[.)]|[-•*])\s*/`, trim, drop empty; ≤ 30 lines of ≤ 300 chars.
  - `agSig(a: Agreement, kid: string): string` — first 16 hex of `taSha256(JSON.stringify([a.title, a.rules, a.punish, a.contact, kid]))`.
  - `agPublish(a: Agreement): Promise<boolean>` — `data = { v: 1, code, title, rules, punish, contact, kid, key: keys.pub, sig: agSig(a, kid) }`;
    publishes when `a.onlineSig !== agSig(a, kid)`, then saves `onlineSig`; `true` when online and current.
  - `agLink(code: string): string` — `(window.skAppUrl || https TA_APP_URL || '') + 'agree.html?a=' + code`.
  - `renderAgreements(): void`, `agOpenForm(code?: string)`, `agSaveForm(): Promise<void>`, `agCopyLink(code)`,
    `agPreview(code?: string)`, `agDelete(code): Promise<void>`, `window.agStoreChanged = renderAgreements`.
  - DOM: `#agWrap`; button `➕ New agreement`; form `#agForm` with `#agTitle`, `#agRules`, `#agPunish`, `#agContact`, `#agFormErr`,
    buttons `Save`, `👁 Preview`, `Cancel`; cards `.ag-card[data-code]` with buttons `🔗 Copy link`, `👁 Preview`, `✎ Edit`,
    `🗑 Delete` and `.ag-answers` (filled in Task 5); key warning `.ag-key-warn`.

Copy (exact): form labels `Title`, `Rules (one per line)`, `Punishments (one per line)`, `Your contact (shown to parents who say no)`;
hint "Write in Uzbek with Latin letters — parents can switch to Cyrillic, and Loom changes the letters for them. Check it with 👁 Preview.";
errors `Write a title.` · `Write at least one rule.` · `Write at least one punishment.` · `Write your contact for parents who say no.` ·
`⏳ Your data is still arriving from the cloud — try again in a moment.` · `🔒 Your key hasn't arrived on this device yet.`;
key warning "🔒 Your key hasn't arrived on this device yet, so answers can't be opened here and new agreements can't be made. Open Loom on the device where you made your agreements, or restore your backup file (Settings → Backup).";
card line `Made 17 Dec · 3 answers` (`1 answer`); toasts `✅ Saved and online` · `⚠️ Saved on this device, but couldn't put it online. Press 🔗 Copy link to try again.` ·
`🔗 Link copied` · `⚠️ Couldn't put the agreement online — check the internet` · `🗑 Deleted` · `⚠️ Couldn't reach the database — nothing was deleted` ·
`⚠️ Some answers couldn't be deleted — try again`; delete question
`Delete "<title>" and its <n> answer(s)? They can't be brought back — print any you need first.`

Behaviour: every Save (new or edit) saves the list, then `agPublish`; Copy link publishes only when not current, then copies
(no copy if publishing fails). Preview writes `taRaw.set('ta_agree_preview', JSON {v:1,title,rules,punish,contact})` from the
open form (else the saved agreement) and `window.open('agree.html?preview=1', '_blank')`. Delete lists the answers first
(`taAgreeListAnswers`; failure → "nothing was deleted"), asks with `confirm` (n = records listed), then
`taDeleteAgreementOnline`; on success removes it from the list and from the answers kept on this device (Task 5's store; skip if absent).

- [ ] **Step 1: Write the failing tests**

```js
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
  await expect(card).toContainText('Telefon <b>ishlatmaslik</b> & "jim"');           // shown as text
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
  expect(await page.evaluate(() => window.__writes.filter(w => /^agree-/.test(w.id)).length)).toBe(writes);   // nothing new to publish
});

test('Edit keeps the code and puts the new text online', async ({ page, context }) => {
  // as above up to Save, then: ✎ Edit → #agRules 'Yangi qoida' → Save
  // expect: agList()[0].code unchanged; one agree-<code> record; JSON.parse(rec.data).rules toEqual ['Yangi qoida']
});

test('Save says what is missing', async ({ page, context }) => {
  // open the form, Save with everything empty → #agFormErr 'Write a title.'; title only → 'Write at least one rule.';
  // + rules → 'Write at least one punishment.'; + punishments → 'Write your contact for parents who say no.'; agList() stays []
});

test('a device with agreements but no key never makes a new key', async ({ page, context }) => {
  const a = { code: 'AB12CD', title: 'Sinf qoidalari', rules: ['r'], punish: ['p'], contact: 'c', createdAt: new Date().toISOString() };
  await prepare(context, { storage: { ta_agreements: JSON.stringify([a]) } });
  await page.goto('/agreements.html'); await hideNotices(page);
  await expect(page.locator('.ag-key-warn')).toContainText("Your key hasn't arrived on this device yet");
  await page.getByRole('button', { name: '➕ New agreement' }).click();
  // fill all four fields, Save
  await expect(page.locator('#agFormErr')).toHaveText("🔒 Your key hasn't arrived on this device yet.");
  expect(await page.evaluate(() => agKeys())).toBeNull();
  expect(await page.evaluate(() => agList().length)).toBe(1);
});

test('Preview hands the form to the parents\' page', async ({ page, context }) => {
  // open the form, fill title 'Sinf qoidalari' + rules + punishments + contact (not saved),
  // const [popup] = await Promise.all([page.waitForEvent('popup'), click '👁 Preview']);
  // expect(popup.url()).toMatch(/agree\.html\?preview=1$/);
  // expect(JSON.parse(await page.evaluate(() => taRaw.get('ta_agree_preview'))).title).toBe('Sinf qoidalari'); agList() stays []
});

test('Delete asks, then removes the agreement, its record and its answers', async ({ page, context }) => {
  // storage: ta_agreements [a AB12CD 'Sinf qoidalari'] + ta_agree_keys (made in a blank page with agMakeKeys);
  // docs: agree-AB12CD record + agr_AB12CD_aaaaaaaaaaaa + agr_AB12CD_bbbbbbbbbbbb; routeAnswerList(context, page)
  // first: page.once('dialog', d => d.dismiss()) → click 🗑 Delete → all 3 records still there, card still there
  // then: page.once('dialog', d => { expect(d.message()).toContain('"Sinf qoidalari" and its 2 answers'); d.accept(); })
  // → click 🗑 Delete → no __fakeDocs id containing AB12CD, agList() is [], no .ag-card, toast '🗑 Deleted'
});
```

- [ ] **Step 2: Run to verify they fail**

Run: `PW_CHROMIUM=/opt/pw-browsers/chromium npx playwright test tests/agree-teacher.spec.js`
Expected: the 6 new tests FAIL (no button `➕ New agreement`).

- [ ] **Step 3: Implement the Interfaces and behaviour above in `js/pages/agreements.js`**, styled in `css/agreements.css`
  with the app's existing classes (`.title-field`, `.field-label`, `.mini-btn`, `.mini-btn.solid`, `.roster-form-box`).
  All teacher text and every value in HTML goes through an escape function.

- [ ] **Step 4: Run to verify they pass**

Run: `npm run stamp && PW_CHROMIUM=/opt/pw-browsers/chromium npx playwright test tests/agree-teacher.spec.js tests/housekeeping.spec.js`
Expected: all passed.

- [ ] **Step 5: Commit**

```bash
git add js/pages/agreements.js css/agreements.css js/common.js tests/agree-teacher.spec.js *.html
git commit -m "Parents' agreement: write, save, put online, Copy link, edit, preview, delete"
```

---

### Task 4: The parents' page

**Files:**
- Create: `agree.html` (like `results-link.html`: `css/style.css`, `css/skill-air.css`, `css/agree.css`; body
  `class="light-theme sk-body sk-air" id="skBody"`, `<main class="sk-app" id="agApp" aria-live="polite">`; scripts
  `js/uz-cyrillic.js`, `js/agree-lock.js`, then `<script type="module" src="js/agree.js?v=…">`), `js/agree.js`, `css/agree.css`
- Modify: `tests/support/agree.js` — add `makeAgreement(page)` (on blank.html with agree-lock.js: returns
  `{ keys, data }`, `data = { v: 1, code: 'AB12CD', title: 'Sinf qoidalari', rules: ['Darsga kechikmaslik', 'Uy vazifasini bajarish', 'Telefon <b>ishlatmaslik</b>'], punish: ["Qo'shimcha uy vazifasi", 'Darsdan keyin qolish'], contact: '+998 90 000 00 00 · @teacher_uz', kid, key: keys.pub }`),
  `openAgreement(page, data)` (routes `/documents\/results\/agree-AB12CD/` to the REST shape
  `{ fields: { type: { stringValue: 'TA_SYNC:AGREE' }, data: { stringValue: JSON.stringify(data) } } }`, then `goto('/agree.html?a=AB12CD')`),
  `fillDetails(page)` (step 1: `Test Parent` / `90 123 45 67` / `Test Child`, then `Keyingi →` — lands on the rules),
  `drawSignature(page)` (20 mouse moves on `#agPad`), `toPhotoStep(page)` (from the rules: `Keyingi →` ×2, `Ha`,
  `drawSignature`, `Keyingi →`), `unlock(page, keys, box)`
- Test: `tests/agree-parent.spec.js` (each test: `await prepare(context, { empty: true })` so the stand-in database is used
  and nothing leaves the machine)

**Interfaces:**
- Consumes: `uzLatinToCyr`, `agLock` (Task 1); the agreement record shape (Task 2–3); the vendored Firebase SDK, loaded
  lazily like `loadFirestore()` in `js/skill-player.js` (same `FIREBASE_CONFIG`), started in the background once the first
  step shows.
- Produces: the answer record (Global Constraints); box plaintext
  `{ v: 1, parent (≤ 80), phone (normalised, e.g. '+998901234567'), child (≤ 80), agreed: true, at: ISO, lang: 'lat'|'cyr', saw: { title, rules, punish }, sign: <path>, photo: <JPEG data URL> }`;
  raw keys `ta_agree_lang` (`'lat'|'cyr'`), `ta_agree_unsent` (`{ <id>: { code, box, at } }`, dropped after 30 days).
  Test hooks: `window.__agSendTimeoutMs` (default 12000).
- DOM ids: `#agLangLat`, `#agLangCyr`, `#agParent`, `#agPhone` (type tel, starts as `+998 `), `#agChild`, `#agErr`, `#agPad`
  (canvas, internal 600×240), `#agVideo`, `#agPhotoImg`, `#agFile` (`accept="image/*" capture="user"`), `#agOpenChrome`.

Behaviour (spec "What the parent sees"; copy below):
- `?a=` not matching `/^[A-Z2-9]{6}$/`, or REST 404, or a record whose type isn't `TA_SYNC:AGREE` → gone. Network error → offline + `Qayta urinish`.
- Phone: drop spaces, dashes, brackets; `+998` numbers need 9 more digits; another `+` code needs 8–15 digits in all.
- Signature: pointer events with capture; needs ≥ 10 points in all; path `M x yL x y…` in the 600×240 box, integers.
- Photo: `getUserMedia({ video: { facingMode: 'user' }, audio: false })` into `#agVideo` (mirrored, in a circle); shot = centre
  square → 240×240 canvas → `toDataURL('image/jpeg', 0.75)`; stream stopped after the shot and when leaving the step; any
  camera failure → the camera message, `🖼 Rasm tanlash` stays; a chosen file goes through the same crop.
  In-app viewer = `!!(window.TelegramWebviewProxy || window.TelegramWebview) || /; wv\)|Telegram|FBAN|FBAV|Instagram|Line\//i.test(navigator.userAgent)`
  → `#agOpenChrome` on the photo step (Android: `intent://…#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=…;end`,
  as `taOpenInChrome` in the Pronunciation template; iPhone wording says Safari).
- Send: box = `agLock(data.key, data.kid, plaintext)`; id made once per Send; saved in `ta_agree_unsent` **before** writing;
  `setDoc` up to 3 tries with the timeout; a refused/failed try asks `getDocFromServer` whether the id exists (exists = sent);
  sent → removed from `ta_agree_unsent`, thank-you; else failed + `Qayta yuborish` (same id). On every open (not preview)
  kept answers of any code are sent in the background.
- Preview (`?preview=1`): agreement from raw `ta_agree_preview`; banner; Send shows the thank-you, writes nothing, keeps nothing.
- Language: `T(s)` = `uzLatinToCyr(s)` when Cyrillic, applied to the page copy and the teacher's title/rules/punishments/contact;
  `Chrome`/`Safari` are joined **after** `T()`; what the parent types is never converted and survives a switch.

Copy (exact, Latin; Cyrillic comes from `T`): `Yuklanmoqda…` · `Bu havola endi ishlamaydi.` · `📶 Internet yo'q. Qayta urinib ko'ring.` + `Qayta urinish` ·
step 1 `Ma'lumotlaringiz`, labels `Ismingiz va familiyangiz` / `Telefon raqamingiz` / `Farzandingizning ismi`, errors `Ismingizni yozing.` /
`Telefon raqamini to'liq yozing.` / `Farzandingizning ismini yozing.` · buttons `Keyingi →`, `← Orqaga` · rules `Qoidalar` +
`O'quvchi quyidagi qoidalarga amal qilishi kerak:` (numbered) · punishments `Jazolar` + `Qoidalar buzilsa:` (numbered) ·
question `Bu jazolarga rozimisiz?` with `Ha` / `Yo'q` · no `O'qituvchi bilan bog'laning:` + the contact · sign `Imzo qo'ying` +
`Barmog'ingiz bilan quyidagi oynaga imzo qo'ying.`, `Tozalash`, error `Iltimos, imzo qo'ying.` · photo `Yuzingizni rasmga oling` +
`Yuzingiz doira ichida bo'lsin.`, `📸 Rasmga olish`, `Qayta olish`, `🖼 Rasm tanlash`, `Yuborish`, `Kamera ochilmadi. Rasm tanlang.`,
error `Iltimos, rasmga oling yoki rasm tanlang.` · viewer `🌐 Kamera faqat ` + Chrome/Safari + ` brauzerida ishlaydi.`, buttons
Chrome/Safari + `'da ochish`, `📋 Havolani nusxalash` · `Yuborilmoqda…` · `Rahmat! Roziligingiz o'qituvchiga yuborildi.` ·
`Yuborib bo'lmadi. Internetni tekshirib, qayta urinib ko'ring.` + `Qayta yuborish` · banner `👁 Preview — nothing is sent` ·
switch `O'zbekcha` / `Ўзбекча` (never converted).

- [ ] **Step 1: Write the failing tests** (`tests/agree-parent.spec.js`)

In the comments below, "flow" = `fillDetails` + `toPhotoStep`; "flow to the question" = `fillDetails` + `Keyingi →` ×2;
"shot" = press `📸 Rasmga olish`.

```js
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
  const recs = await page.evaluate(() => window.__fakeDocs.filter(d => /^agr_/.test(d.__id)));
  expect(recs).toHaveLength(1);
  expect(recs[0].__id).toMatch(/^agr_AB12CD_[a-z0-9]{12}$/);
  expect(recs[0]).toMatchObject({ v: 1, code: 'AB12CD', name: '', type: 'Parent agreement' });
  expect(recs[0].sentAt).toBeTruthy(); expect('submittedAt' in recs[0]).toBe(false);
  expect(recs[0].box.length).toBeLessThan(60000);
  expect(recs[0].box).not.toContain('Test Parent'); expect(recs[0].box).not.toContain('901234567');
  const a = await unlock(page, keys, recs[0].box);
  expect(a).toMatchObject({ v: 1, parent: 'Test Parent', phone: '+998901234567', child: 'Test Child', agreed: true, lang: 'lat',
    saw: { title: data.title, rules: data.rules, punish: data.punish } });
  expect(a.sign).toMatch(/^(?:[ML]\d{1,4} \d{1,4})+$/); expect(a.photo).toMatch(/^data:image\/jpeg;base64,/);
  expect(await page.evaluate(() => localStorage.getItem('ta_agree_unsent'))).toBeNull();
  expect(errors).toEqual([]);
});

test("Yo'q shows the teacher's contact and sends nothing", async ({ page, context }) => {
  // flow to the question → click "Yo'q" → #agApp contains "O'qituvchi bilan bog'laning:" and '+998 90 000 00 00 · @teacher_uz';
  // no agr_ record; '← Orqaga' → 'Bu jazolarga rozimisiz?' again
});

test('Ўзбекча turns the page and the teacher\'s text into Cyrillic, keeps typed text, and is remembered', async ({ page, context }) => {
  // open; fill #agParent 'Test Parent'; click #agLangCyr → #agApp contains 'Синф қоидалари' and 'Кейинги'; #agParent value 'Test Parent';
  // Keyingi → contains 'Дарсга кечикмаслик'; reload → still 'Синф қоидалари'; localStorage ta_agree_lang === 'cyr';
  // on the question step the buttons read 'Ҳа' and 'Йўқ'; a sent box has lang 'cyr'
});

test('step 1 and the signature say what is missing', async ({ page, context }) => {
  // Keyingi with nothing → #agErr 'Ismingizni yozing.'; + name, phone '90 12' → "Telefon raqamini to'liq yozing.";
  // + phone '90 123 45 67' → 'Farzandingizning ismini yozing.'; on the sign step Keyingi with an empty pad → "Iltimos, imzo qo'ying."
  // on the photo step Yuborish with no photo → 'Iltimos, rasmga oling yoki rasm tanlang.'
});

test('a failed send keeps the answer on the phone; Qayta yuborish sends the same record once', async ({ page, context }) => {
  // after open: page.evaluate(() => { window.__failWrites = 99; window.__agSendTimeoutMs = 500; })
  // flow + shot + Yuborish → 'Qayta yuborish' visible; JSON.parse(localStorage.ta_agree_unsent) has 1 key matching /^agr_AB12CD_/
  // page.evaluate(() => { window.__failWrites = 0 }) → click 'Qayta yuborish' → 'Rahmat!'; exactly 1 agr_ record whose id is that key;
  // ta_agree_unsent is null
});

test('kept answers are sent when the link is opened again, never twice', async ({ page, context }) => {
  // prepare(context, { empty: true, rules: true, docs: [existing agr_AB12CD_bbbbbbbbbbbb record] });
  // addInitScript: localStorage.ta_agree_unsent = { agr_AB12CD_aaaaaaaaaaaa: { code, box, at: now }, agr_AB12CD_bbbbbbbbbbbb: { code, box, at: now } }
  // open the link → poll: one record agr_AB12CD_aaaaaaaaaaaa (sentAt set), still one agr_AB12CD_bbbbbbbbbbbb; ta_agree_unsent becomes null
});

test('camera refused → Rasm tanlash gives the photo', async ({ page, context }) => {
  // addInitScript: navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException('no', 'NotAllowedError'))
  // flow → 'Kamera ochilmadi. Rasm tanlang.'; page.setInputFiles('#agFile', 'images/app/logo-mark.png') → #agPhotoImg visible;
  // Yuborish → 'Rahmat!'; unlocked photo matches /^data:image\/jpeg;base64,/
});

test.describe('inside Telegram', () => {
  test.use({ userAgent: 'Mozilla/5.0 (Linux; Android 13; Pixel 7; wv) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36 Telegram-Android/10.0' });
  test('the photo step offers Open in Chrome', async ({ page, context }) => {
    // flow → #agOpenChrome contains 'Kamera faqat Chrome brauzerida ishlaydi.' and a button "Chrome'da ochish"
  });
});

test('an unknown or deleted agreement says the link no longer works', async ({ page, context }) => {
  // route agree-AB12CD → 404 → 'Bu havola endi ishlamaydi.'; goto '/agree.html?a=xx' → same text
});

test('preview shows the teacher\'s unsaved text with a banner, and Send writes nothing', async ({ page, context }) => {
  // addInitScript: localStorage.ta_agree_preview = JSON { v: 1, title: 'Sinf qoidalari', rules, punish, contact }
  // goto '/agree.html?preview=1' → '👁 Preview — nothing is sent' + 'Sinf qoidalari'; flow + shot + Yuborish → 'Rahmat!';
  // no agr_ record, ta_agree_unsent null
});
```

- [ ] **Step 2: Run to verify they fail**

Run: `PW_CHROMIUM=/opt/pw-browsers/chromium npx playwright test tests/agree-parent.spec.js`
Expected: all FAIL (agree.html is 404).

- [ ] **Step 3: Implement `agree.html`, `js/agree.js`, `css/agree.css`** as above (camera circle, signature pad, step dots,
  language switch; the `sk-air` look's cards and pill buttons; inputs `type="tel"` styled like the text inputs).

- [ ] **Step 4: Run to verify they pass**

Run: `npm run stamp && PW_CHROMIUM=/opt/pw-browsers/chromium npx playwright test tests/agree-parent.spec.js tests/housekeeping.spec.js`
Expected: all passed.

- [ ] **Step 5: Commit**

```bash
git add agree.html js/agree.js css/agree.css tests/support/agree.js tests/agree-parent.spec.js *.html
git commit -m "Parents' agreement: the parents' page (Uzbek Latin/Cyrillic, signature, face photo, locked answer)"
```

---

### Task 5: Answers on the teacher's page and the printable sheet

**Files:**
- Modify: `js/pages/agreements.js`, `css/agreements.css` (print rules)
- Test: `tests/agree-teacher.spec.js`

**Interfaces:**
- Consumes: `taAgreeListAnswers`, `taAgreeGetAnswers` (Task 2); `agUnlock`, `agSafePath`, `agSafePhoto` (Task 1);
  `uzLatinToCyr` (Task 1); `agKeys()`, `agList()` (Task 3); box plaintext (Task 4).
- Produces:
  - IndexedDB `'ta_agree_answers' + (window.__TA_NS || '')`, store `answers`, key = record id, value `{ id, code, sentAt, box }`.
  - `agLoadAnswers(code): Promise<{ records: Array<{ id, code, sentAt, box }>, note: string }>` — list ids; download only
    ids not kept; forget kept ids no longer listed; listing fails → the kept ones and
    `note = '📶 Couldn't check for new answers — showing the ones on this device.'`. Sets
    `window.__agLoadInfo[code] = { listed, fetched }`.
  - `agOpenAnswer(rec): Promise<Answer>` — `Answer = { id, code, sentAt, parent, phone, child, at, lang, saw, sign, photo }`
    (strings cut to their limits; `sign = agSafePath(…)`, `photo = agSafePhoto(…)`; `saw` arrays of strings only) or
    `{ id, code, sentAt, locked: 'other-key'|'broken' }`.
  - `agNewestPerFamily(list: Answer[]): Answer[]` — family = digits of `phone` + `|` + child lowercased with spaces
    collapsed; newest by `sentAt || Date.parse(at)`; locked answers always kept; newest first.
  - `agShowSheet(id)` / `agCloseSheet()` — `#agSheet` (`translate="no"`), buttons `🖨 Print` (`window.print()`) and `Close`.
  - DOM: `.ag-answer[data-id]` rows inside the card's `.ag-answers` (`img.ag-photo` only when a photo passed, name, phone,
    `Child: <child>`, date `17 Dec, 14:05`, `.ag-sign svg` with one `path` only when the path passed); locked row text
    `🔒 Can't open this answer on this device`; empty `No answers yet.`; the card line counts the rows shown.
- Sheet text (Uzbek, through `uzLatinToCyr` when the answer's `lang` is `cyr`): heading `Ota-ona roziligi`, the agreement
  title, `Ota-ona:`, `Telefon:`, `Farzandi:`, `Sana:` (dd.mm.yyyy HH:MM), `Qoidalar` and `Jazolar` (numbered, **from `saw`**),
  `Javob: Ha`, `Imzo` (the path, large), `Rasm` (the photo). Printing: `body.ag-printing` hides everything but `#agSheet`.

- [ ] **Step 1: Write the failing tests** (seed keys + boxes made with `agMakeKeys`/`agLock` on blank.html via `tests/support/agree.js`
  — add `lockAnswer(page, keys, obj)`; `ta_agreements` with `AB12CD` and its `onlineSig`, `ta_agree_keys`; answer records in `docs`;
  `routeAnswerList(context, page)`)

```js
test('answers: one row per family (newest), siblings apart, a locked one says so; downloaded once', async ({ page, context }) => {
  // answers: A1 phone '+998901111111' child 'Child One' parent 'Parent Older' sentAt now-3h;
  //          A2 same phone, child ' child  one ' parent 'Parent Newer' now-1h; A3 same phone, child 'Child Two' parent 'Parent Two';
  //          A4 locked with another key (agMakeKeys again)
  // open agreements.html →
  await expect(page.locator('.ag-card[data-code="AB12CD"] .ag-answer')).toHaveCount(3);
  await expect(page.locator('.ag-card')).toContainText('Parent Newer');
  await expect(page.locator('.ag-card')).not.toContainText('Parent Older');
  await expect(page.locator('.ag-card')).toContainText('Parent Two');
  await expect(page.locator('.ag-card')).toContainText("🔒 Can't open this answer on this device");
  await expect(page.locator('.ag-card')).toContainText('3 answers');
  await expect(page.locator('.ag-answer img.ag-photo').first()).toBeVisible();
  expect(await page.evaluate(() => window.__agLoadInfo.AB12CD)).toEqual({ listed: 4, fetched: 4 });
  await page.reload();
  await expect(page.locator('.ag-card .ag-answer')).toHaveCount(3);
  expect(await page.evaluate(() => window.__agLoadInfo.AB12CD)).toEqual({ listed: 4, fetched: 0 });
});

test('a forged answer can\'t run anything on the teacher\'s page', async ({ page, context }) => {
  // one answer: parent '<img src=x onerror="window.__pwned=1">', child '<script>window.__pwned=2</script>',
  // photo 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=', sign 'M1 1"/><foreignObject>x'
  // → the row contains the literal '<img src=x onerror=' text; row has no img.ag-photo and no path;
  // window.__pwned is undefined (also after opening its sheet)
});

test('the sheet shows what the parent agreed to, in their letters, and Print opens the print dialog', async ({ page, context }) => {
  // addInitScript: window.print = () => { window.__printed = true; };
  // answer lang 'cyr', saw.rules ['Darsga kechikmaslik'], parent 'Test Parent'; the saved agreement's rules are now ['Boshqa qoida']
  // click the row → #agSheet contains 'Ота-она розилиги', 'Дарсга кечикмаслик', 'Test Parent', '+998901111111', 'Test Child';
  // not 'Бошқа қоида' and not 'Boshqa qoida'; has 'svg path' and 'img'; click '🖨 Print' → window.__printed true; 'Close' → #agSheet hidden
});

test('no internet → the answers kept on this device still show, with a note', async ({ page, context }) => {
  // first visit as in test 1; then context.route(/documents:runQuery/, r => r.fulfill({ status: 500, body: '' })); reload →
  // 3 rows and "📶 Couldn't check for new answers — showing the ones on this device."
});

test('parents\' answers never mix with exercise results', async ({ page, context }) => {
  // prepare with data.results(now) + one answer record AB12CD (no submittedAt); goto '/index.html';
  // waitForFunction(__allResults.length > 0); expect no __allResults / __plainCompletions entry with type 'Parent agreement' or code 'AB12CD'
});
```

- [ ] **Step 2: Run to verify they fail**

Run: `PW_CHROMIUM=/opt/pw-browsers/chromium npx playwright test tests/agree-teacher.spec.js`
Expected: the 5 new tests FAIL (no `.ag-answer`); the last one may already pass — it guards against later changes.

- [ ] **Step 3: Implement the answers list, decrypting, newest-per-family and the sheet** in `js/pages/agreements.js`
  (each card fills its answers after the cards are drawn; the decrypt key is imported once per page).

- [ ] **Step 4: Run to verify they pass**

Run: `npm run stamp && PW_CHROMIUM=/opt/pw-browsers/chromium npx playwright test tests/agree-teacher.spec.js tests/housekeeping.spec.js`
Expected: all passed.

- [ ] **Step 5: Commit**

```bash
git add js/pages/agreements.js css/agreements.css tests/agree-teacher.spec.js tests/support/agree.js *.html
git commit -m "Parents' agreement: answers on the teacher's page, newest per family, printable sheet"
```

---

### Task 6: Notes, full test run, hand-over

**Files:**
- Modify: `CLAUDE.md` — a "Parents' agreement (2026-12-17)" bullet in "Other things worth knowing" (pages, records, keys,
  no `submittedAt`, code format, the lock, tests) and, under "Known risks", lines for: fake answers from anyone with the link;
  lost password **and** no backup → answers can't be opened; camera inside Telegram/Instagram; ~40 KB per answer.

- [ ] **Step 1: Write the CLAUDE.md notes** (short, plain words, like the neighbouring bullets).

- [ ] **Step 2: Run the whole suite**

Run: `npm run stamp && PW_CHROMIUM=/opt/pw-browsers/chromium npx playwright test`
Expected: all passed (0 failed).

- [ ] **Step 3: Look at both pages on a phone size** (Playwright screenshot at 390×844 of `agree.html` steps and
  `agreements.html`) and fix anything cut off or overlapping.

- [ ] **Step 4: Commit and push**

```bash
git add CLAUDE.md *.html
git commit -m "Parents' agreement: notes and risks"
git push -u origin claude/optimistic-hamilton-jkwyko
```

- [ ] **Step 5: In the reply to the teacher**: ask whether to add a robot question about it (project rule), and ask them to
  check the parents' page wording and the Cyrillic with 👁 Preview before merging.
