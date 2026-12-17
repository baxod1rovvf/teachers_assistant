# Parents' agreement — design

Date: 2026-12-17. Approved by the teacher in conversation (ideas 4, 6, 7 chosen; 1, 2, 3, 5 left out —
except the small copy of the rules each answer keeps, which the printable sheet needs).

## Why

The teacher sometimes punishes students, and some parents object afterwards ("how dare you punish my child").
The teacher wants each parent's agreement **before**: the parent reads the class rules and the punishments
for breaking them, says yes, signs, and adds a photo of their face. The teacher keeps every agreement and can
show it if a parent later disputes it. It lives inside Loom (no new site, repo or database).

## Goals

- The teacher writes an agreement (rules + punishments + their contact) in Loom and sends one permanent link.
- A parent opens the link on a phone, gives name / phone / child's name, reads rules then punishments,
  answers Ha / Yo'q; Ha → signs with a finger → takes a face photo in a circle → sends.
- The teacher sees all answers and can print a one-page sheet per parent (or save it as PDF).
- The parents' page is in Uzbek, Latin or Cyrillic letters (switch).

## Non-goals

- Picking the child from the group's list, "hasn't answered" lists (idea 1 — not chosen).
- Saving "No" answers or a "why" box (idea 2 — not chosen). Yo'q only shows the contact.
- Linking agreements to "⚖️ Punish?" in Results (idea 5 — not chosen).
- Russian or English on the parents' page. Face detection. A legally binding e-signature.
- Telegram notifications about new agreements.

## Anti-goals (would be a failure even if it works)

- Parents' photos, signatures, phone numbers or names readable by anyone. **The `results` collection is
  readable by anyone**, so every answer must be encrypted so only the teacher's Loom account can open it.
- Agreement answers showing up among exercise results, Statistics, "✅ N students finished", the results
  cache, or the results backup's restore.
- Every open teacher device downloading every parent's photo (see "Records" — no `submittedAt`).
- A broken agreement link because a database rule changed — no rule change is needed (checked below).

## Constraints (from the project)

- Static site, no build step, GitHub Pages; one `?v=` stamp on every page (`npm run stamp`).
- `firestore.rules`: anyone may create a record of the student shape (`code` 6 chars, `name` string < 100,
  `type`, `v`) that is not a teacher's kind; a signed-in teacher may create `TA_SYNC:*` records and delete
  anything; nothing may be updated. Both records below fit **without changing the rules**. Add the new kinds
  to the stand-in database in `tests/support/fake-firestore.js` if it checks shapes.
- `rsStartDelta` (js/firebase.js) listens to **every** new record with `submittedAt`, from all teachers.
  Parent answers are ~20–40 KB, so they must **not** carry `submittedAt`.
- Teacher-side data that must reach other devices goes in a synced key (`SYNC_KEYS` in js/sync.js) and in
  `TA_BACKUP_KEYS` (js/pages/settings.js).
- Never put real students'/parents' data in the repo or tests (public repo).

## Approaches considered

1. **Inside Loom: agreement online as a `TA_SYNC:AGREE` record, answers as encrypted student-shape records,
   a new parents' page (`agree.html`).** Reuses the permanent-link pattern of the course (class lists, results
   link), no rule change, no new service. **Chosen** (teacher: "build it inside Loom").
2. A separate repo/site and database — the teacher's first idea; dropped by the teacher (too much to run).
3. Google Forms or similar — no finger signature, no face photo in a circle, data outside Loom. Dropped.

Encryption inside approach 1: **public-key** (RSA-OAEP 2048 wrapping a fresh AES-GCM key per answer, Web
Crypto). The parents' page only has the public key, so it can lock but never unlock. Chosen over reusing the
sync key (a password-derived secret can't be given to parents).

## What the teacher sees

**Settings** gets a fourth box, **"📝 Parents' agreement"** — one line of explanation and a button
"Open agreements" → `agreements.html` (a page like Results: not in the top bar or quick search,
"← Back to Settings").

`agreements.html` (`js/pages/agreements.js`):
- **➕ New agreement** form: Title, Rules (textarea, one per line), Punishments (one per line),
  Your contact (free text, e.g. "+998 90 123 45 67 · @teacher"). Buttons: Save, 👁 Preview (opens the parents'
  page in preview mode — nothing is sent; lets the teacher check the Cyrillic version).
- A card per agreement: title, date, number of answers, **🔗 Copy link**, ✎ Edit, 🗑 Delete, and its answers.
- **Answers list** under the card (newest first): parent's name, phone, child's name, date, small round photo,
  small signature. When the same phone number answered more than once **for the same child's name** (case and
  spaces ignored), only the newest is listed (older ones stay in the database). Siblings with one parent phone
  are listed separately. *(Builder check — my call.)*
- Tap an answer → **printable sheet** (a print-friendly view + 🖨 Print; the browser's "Save as PDF" makes the
  PDF): agreement title, the rules and punishments **as the parent saw them**, "Agreed: Ha", parent's name,
  phone, child's name, date and time, the signature, the photo.
- **Edit** re-publishes the agreement; the link stays the same and shows the new text. Old answers keep the
  text they agreed to.
- **Delete** *(my call)* asks ("Delete "<title>" and its N answers?"), then deletes the online record and its answers
  (needs the teacher signed in to the database, like every delete). The link then says the agreement is
  no longer available.

## What the parent sees (`agree.html?a=<code>`)

Look: the students' light Mountain Air look (`css/skill-air.css`, like `skill.html` / `results-link.html`),
phone-first.

- Top: switch **O'zbekcha / Ўзбекча** (Latin default, choice remembered on the phone). All page texts exist in
  both scripts; the teacher's text (title, rules, punishments, contact) is converted Latin → Cyrillic by
  `uzLatinToCyr` (rules: o'→ў, g'→ғ, sh→ш, ch→ч, yo→ё, yu→ю, ya→я, ye→е, e at a word start→э, ʼ/' → ъ,
  q→қ, h→ҳ, x→х, j→ж, y→й, ts stays тс, keep case; numbers, emojis, @names and links unchanged).
  Text already in Cyrillic is left as is.
- **Step 1** — Ismingiz (name), Telefon raqamingiz (+998 prefilled, 9 digits after it; another country code
  can be typed), Farzandingizning ismi (child's name). All required. → Keyingi.
- **Step 2** — the rules, numbered. → Keyingi.
- **Step 3** — the punishments, numbered. → Keyingi.
- **Step 4** — "Bu jazolarga rozimisiz?" **Ha** / **Yo'q**.
  - Yo'q → a card with the teacher's contact; nothing is saved; "← Orqaga" back to step 4.
  - Ha → step 5.
- **Step 5** — sign with a finger (canvas, Tozalash = clear; at least a few strokes needed). → Keyingi.
- **Step 6** — face photo: front camera in a **circle**, 📸 Rasmga olish, then Qayta olish / Keyingi.
  If the camera can't start (refused, not supported): "Rasm tanlash" (file input, `accept="image/*"`,
  `capture="user"`). **Inside Telegram / Instagram / Facebook viewers**: an "Open in Chrome" card, as the
  Pronunciation exercises show (same detection and wording), with the file button still offered.
- **Send** → "Yuborilmoqda…" → **"Rahmat! Roziligingiz o'qituvchiga yuborildi."** On failure: "Qayta yuborish";
  the answer is kept on the phone until the save is confirmed and sent again when the link is opened again
  (same idea as `ta_skill_unsent` in js/skill-player.js).
- Link not found / deleted → "Bu havola endi ishlamaydi" + nothing else. Preview mode → a banner
  "Preview — nothing is sent", and Send only shows the thank-you screen.

## Records (all in `results`)

**The agreement** — `agree-<code>` (code: 6 characters, A–Z/2–9), written by the teacher's app, delete then
create on every save:
`{ v: 1, code: 'TAUSER', type: 'TA_SYNC:AGREE', title: <code>, name: '', builtAt: '', score: 0, warnings: 0,
timeSeconds: 0, timeDisplay: '00:00', date: <ISO>, data: JSON { v, title, rules: [..], punish: [..], contact,
key: <public key, JWK>, sig } }` — same shape as `taPublishShare`. No `submittedAt`.

**A parent's answer** — written by `agree.html`, id `agr_<code>_<random 12>`:
`{ v: 1, code: <code>, name: '', type: 'Parent agreement', sentAt: serverTimestamp(), box: <encrypted> }`.
`box` = JSON `{ k: RSA-OAEP-wrapped AES key (base64), iv, ct }`; the plaintext is JSON
`{ parent, phone, child, agreed: true, at: <ISO>, lang: 'lat'|'cyr', saw: { title, rules, punish },
sign: <SVG path data of the strokes>, photo: <JPEG data URL, 240×240, quality ~0.75> }`.
Size target ≤ 40 KB. **No `submittedAt`**, so the delta listener never sees it; `name` is empty so nothing
personal is in plain text.

## Keys

- On first use the teacher's app makes an RSA-OAEP keypair and keeps it in `ta_agree_keys`
  (`{ pub, priv }` as JWK). Added to `SYNC_KEYS` (so other devices can open answers; sync is encrypted with the
  teacher's password) and to `TA_BACKUP_KEYS` (the backup file is the safety net — a forgotten password means
  synced data can't be read, risk 9).
- Agreements themselves in `ta_agreements` (`[{ code, title, rules, punish, contact, createdAt, editedAt, sig }]`),
  synced and in the backup. Copy link only publishes when `sig` differs from what's online.
- If a device has agreements but no `ta_agree_keys` yet (sync not merged): wait for sync (`taSync.ready()`)
  before making a new keypair — a second keypair would leave earlier answers unopenable.

## Reading answers on the teacher's side

- When `agreements.html` opens, for each agreement: query `code == <code>` and `type == 'Parent agreement'`
  (`getDocsFromServer`). Keep the encrypted records in IndexedDB (per account namespace) and next time read
  only records with `sentAt` newer than the newest kept (minus 10 min), so photos are downloaded once per
  device. Decrypt in the browser; show "🔒 Can't open this answer on this device" if decryption fails.
- These records never enter the results cache (`rs.*`), Statistics, Results, CSV, or `taResultsForBackup`.
  Check that "Delete all results" and the 7-day link sweep leave them and `agree-*` alone (the sweep only
  touches `TA_SYNC:PLAY`).

## Risks to tell the teacher (add to CLAUDE.md's list)

- Anyone with the link can send an answer, including a fake one; the photo and signature make fakes easy to
  spot, and an answer can't be opened by anyone but the teacher.
- A lost password **and** no backup file → answers can't be opened.
- Camera inside Telegram/Instagram viewers often won't start → "Open in Chrome" / choose a photo.
- Photos cost database space: ~40 KB per answer — 100 parents ≈ 4 MB, small next to the 1 GiB limit.

## Calls made in the builder check

- Newest answer per phone **and** child, so a parent with two children keeps both agreements.
- Delete removes the answers too, after a confirmation that names the count and suggests printing first.
- The parents' page Uzbek texts above are mine; the teacher checks them in 👁 Preview before merging.
- No notice on the Dashboard when an answer arrives (not asked for).

## Left to the builder

- Exact file split (`agree.html` + `js/agree.js`, `agreements.html` + `js/pages/agreements.js`, CSS file).
- How the parents' page loads Firebase for the write (follow `skill-player.js`: the vendored SDK, `setDoc` with
  timeouts, 3 tries).
- Teacher-side texts' i18n: follow how other teacher pages handle Uzbek/Russian.
- Tests (Playwright, stand-in database): build an agreement, open the link, Latin/Cyrillic switch, Yo'q shows
  the contact and writes nothing, Ha → signature → photo (fake camera / file) → one encrypted record with no
  `submittedAt` and empty `name`; the teacher's page decrypts and lists it; newest-per-phone; printable sheet;
  edit keeps the link; delete; the record is not in `taResultsCacheInfo()`; preview sends nothing;
  `uzLatinToCyr` on sample words.
- CLAUDE.md notes (feature section + risks). At the end, **ask the teacher whether to add a robot question**
  about it (project rule); if yes, add it with Uzbek and Russian translations.
