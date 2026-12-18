# Loom (formerly Teacher's Assistant) — notes for Claude

A teacher's web app called **Loom** (renamed from "Teacher's Assistant" 2026-10-27; logo in `images/app/`; the site address and repo name stay `teachers_assistant` — don't change them, risk 11) (static site on GitHub Pages: `https://baxod1rovvf.github.io/teachers_assistant/`,
deployed from `main`). Plain HTML/CSS/JS, no build step. The teacher (the owner of this
repo) builds exercises on the Create page; each exercise is a single self-contained HTML
file (templates in `js/exercise-templates.js`) that students open, and results come back
through Firebase Firestore (project `teachers-assistant-app-ccd1a`, collection `results`).

The teacher asks for changes in plain words, often by screenshot, and merges to `main`
when asked ("merge it"). Explain things simply — they are a teacher, not a developer.

## 🤖 New features and the AI robot — ask the teacher (they asked for this)

**Whenever you add a new feature, option or button, ask the teacher (in your reply) whether
to add a question + answer about it to the AI robot** — the floating help robot on every page.
They want the robot short: **only useful, not-obvious questions** — no easy ones like "How do I
rename / find / delete an exercise?" or "Can I switch day/night?" (those were removed
2026-10-03). On 2026-10-04 the teacher picked what stays: Dashboard (`main`) — colours/look, the note
about students who finished, language; My Exercises — the link, one exercise out of a set; Students —
all but "What are groups?" and "How do points work?"; Create and Statistics as they were. Don't
add questions back unless the teacher agrees. **When a feature is removed or changed, remove or fix its questions in the same
change** (questions about things that no longer exist must never stay). Where: `AI_ROBOT_FAQ_BY_TAB`
(one list per section: `main`, `createpicker`, `builder`, `hwcbuilder`, `dashboard` = Statistics,
`myexercises`, `students`, `results`, `points`, `settings`, IELTS ones) and `AI_ROBOT_TYPE_FAQ`
(one list per exercise type) in `js/common.js`. Plain words, real button names. **Every question
needs its Uzbek and Russian translation** in `TA_ROBOT_I18N` in `js/i18n-strings.js` (keyed by the
English question; button names as they appear on screen in that language) — `tests/robot.spec.js`
fails when a question has no translation, or a translation's question no longer exists.

## ⚠️ Tell the teacher at the start of a new chat — database limits

**If this is a new conversation, remind the teacher of the points below once, briefly,
before or alongside the first task** (they asked for this so they don't forget):

1. **Exercise links use the free Firebase plan.** An exercise is put online when the teacher
   first presses 🔗 Copy link, for **7 days** from then (`play.html?x=<id>`), so students — especially on iPhones — can open it from a
   link. The free (Spark) plan has limits: about **1 GiB of storage** and **10 GiB of
   downloads a month**, plus daily read/write limits. Big exercises (dictations with audio,
   sets with pictures — one set was ~3.5 MB) cost the most: every student who opens the link
   downloads the whole exercise. Suggest checking usage now and then at
   https://console.firebase.google.com/project/teachers-assistant-app-ccd1a/usage
   and sharing heavy exercises as files instead of links.
2. **The app warns in the top-right corner** when Firebase refuses a request because a limit
   was reached ("⚠️ The database has reached a limit"), and when exercise links take more
   than 400 MB ("⚠️ Exercise links are taking a lot of space"). If the teacher mentions
   either warning, results not arriving, or links not opening, check the limits first.
3. **Anyone can read the `results` collection** (no login; the rules allow reads — the database
   lock only protects writes and deletes). Online
   exercises — including their answers and the class list (names, IDs) — can be read by
   anyone who finds the database. The exercise files contain the same data. Synced app data
   (`TA_SYNC:<login>` records) is encrypted and not affected.

## ⚠️ Known risks — warn the teacher (they asked: even unlikely ones, under 20 %)

The teacher wants to hear about problems **before** they happen. In a new chat, after the
database reminder above, give a **short** list of the risks below (one line each, plain
words), and whenever a task touches one of these areas, mention the relevant risk again.
Check whether anything below has changed (fixed, or got worse) before repeating it, and
update this list when you fix or discover something. Rough likelihoods are for the next
few months of normal use (1 teacher account in heavy use, ~20 more accounts, ~100 students).

**More likely (≥ 20 %)**
1. **Daily read limit (50 000 reads/day, shared by all teacher accounts)** — *much reduced
   2026-09-30.* Opening the app used to read every result again (~1 300 reads a time). Now
   results are kept on the device (IndexedDB, `js/firebase.js` "RESULTS KEPT ON THIS DEVICE")
   and only new ones are read (by server time `submittedAt`), plus a full re-read once a week
   per device and once per new exercise code. Still possible on a busy day with many teachers,
   new devices, or cleared browsers (each starts with one full read).
   **2026-10-05: the limit ran out (55 K reads, only 224 writes).** Cause: exercise files, on every
   Start, read the whole points board (`taCheckAward`: `code == board`, ~430 records) — and a
   Homework/Class set does that for every round, and also read every student's progress
   (`hwcLoadProgress`). Fixed in the templates: awards now carry `uid` + `studentId`, the check
   reads `code+uid+studentId` and `code+type==POINTS:DISABLE` (2 reads); the set reads only its
   student's progress. **Old files still do the full read** (`TA_FILE_FIXES` `reads`/`readsone`)
   — the sets students still use must be recreated. Database then: 2 202 records (29 synced,
   32 link, 21 account, 432 points). Never read a whole code/board from an exercise file.
23. **Class lists are re-published on every roster change** (Grammar and Dictation: 2 writes per sent link — ≈300 writes per roster edit once ~150 links are out; fine under the free 20 K/day).
2. **Monthly download limit (10 GiB)** from exercise links — heavy for audio/picture
   exercises (dictation audio is now shrunk, ~0.4 MB per minute of audio; sets with many
   pictures are still heavy).
3. **Old exercise files keep old bugs.** Files made before a fix never change: Sentences with
   multi-line instructions (fixed 2026-09-30), Pronunciation microphone on phones (fixed
   2026-09-30), dictation extra-word scoring inside the student's own score, Homework/Class sets
   counting a round as done when its answers failed to upload (fixed 2026-10-01), Flashcard
   sending 0 seconds and Sentences showing the start screen instead of the certificate (both:
   `showCertificate` left full screen while the full-screen guard was still on, so the guard
   "restarted" the finished exercise; fixed 2026-10-02 — 44 of 246 Flashcard results had 0 s). The teacher has
   to recreate them ("Use again") — since 2026-10-01 the app points these out (see "Old
   exercise files" below). Renewing a link from Share re-uploads the app's saved copy
   — which is the old broken one for "Review - Apex" (its fixed copy was put online by hand
   under a different link, `xfix7ee298e757c4`, until 2026-10-07).
4. **Links expire 7 days after the first 🔗 Copy link** — students who open a link late see
   "This link has expired"; Copy link then shows "This link has expired" too (no renewal since
   2026-10-03) — the teacher makes a new copy with "Use again" or sends the file.
5. **Students open files inside Telegram/Instagram viewers** — no microphone there, and
   iPhones can't open .html files at all. Links (play.html) are the answer; the exercise
   shows "Open in Chrome" when it detects the problem.

6b. **Working with no internet** (fixed 2026-10-27, after it hurt): the weekly re-read of results ran offline,
   the database answered "nothing" from its empty memory and that was kept → Top 5 dropped ("21 of 24" → "4 of 21");
   "Reset All Points" pressed offline queued on the phone and every press arrived the next day → −120. Now reads that
   decide anything use `getDocsFromServer` (offline = error, nothing kept/written), the old results copy stays until
   a re-read works (`rs.failed` re-read on `online`, `RS_VERSION` 2 forced one full re-read everywhere), Reset needs
   the internet, runs once at a time and sets every total — below zero too — to 0. Other teacher writes (bonus +/−)
   still queue offline and arrive later — that's intended. `tests/data-safety.spec.js`.

24. **The Telegram bot posts students' names and results into the class chat** (the teacher's choice) — everyone in the chat sees them,
   and anyone added to the chat later too. It needs the Cloudflare helper pasted again (version `2026-11-24a`) and the secret
   `TELEGRAM_BOT_TOKEN`; without them nothing is posted (no error for students). If the bot token leaks, anyone can post as the bot —
   make a new one with @BotFather (/revoke) and save it again.

25. **Parents' agreement: the camera may not open inside Telegram/Instagram** (parents often open links there). The page then says
   "open in Chrome/Safari" and always offers "🖼 Rasm tanlash" (choose a photo instead), so nobody is stuck — but some parents will need that extra step.

**Less likely (< 20 %) but serious**
18. **"Delete all results"** — its marker is allowed since the lock (2026-09-30). A deletion made on one device reaches the others' kept copy only at their weekly full re-read.
6. **The database lock is on (rules published 2026-09-30; CP showed "🟢 The database is
   locked").** Only signed-in teachers can save their own kinds of records or delete. Still:
   anyone can *read* everything and send *fake student results or points* (students' scores
   are computed on their device), and the passwords' fingerprints (`TA_ACCOUNT` hashes) are
   public, so a weak password could be guessed offline. If someone pastes old rules back into
   Firebase, the lock is gone — CP's "🔐 Database lock" box shows the state.
7. **A fake exercise link could run someone else's code on the teacher's site** — much less
   likely since the lock: only signed-in teachers can create `TA_SYNC:PLAY` records. Still advise: only open exercise links the teacher shared themselves.
19. **Teachers whose password isn't saved in the Control Panel can't save to the locked
    database** (their synced data, links, points). CP shows "🔐 Database: can't save yet" — the
    administrator sets their password again with 🔑 Change password (it can be the same one).
20. **If the administrator's password changes**, the administrator gets a new database account
    (new id), so the rules must be copied from CP and published again.
8. **Browser storage filling up** (~5–10 MB per site): My Exercises keeps copies of exercise
   files and builder forms (pictures included). Files over 1 MB go to IndexedDB instead
   (`taPutBigFile` in common.js, newest 15, since 2026-10-02 — before that they weren't kept
   at all, so a 2.1 MB set with pictures couldn't be Redownloaded or split); a missing copy is
   fetched back from its online link while it lasts (`taEnsureExerciseHtml`). Big files are
   not in the backup file or synced to other devices. When full, older saved copies are dropped
   (so "Redownload"/"Use again"/Share-renewal may stop working for old exercises) and, in the
   worst case, new data can't be saved.
9. **Forgotten password = synced data can't be read.** Sync is encrypted with a key from the
   teacher's password; on a new device without the password, cloud copies are unreadable.
   The backup file (Settings → Backup, weekly reminder) is the safety net — it also holds
   every result, so deleted results can be put back. It only protects if the teacher
   actually downloads it and keeps it somewhere other than the same device.
10. **Speech recognition depends on Google's servers** (Chrome's Web Speech API): needs the
    internet, can be slow or refuse at times; Safari on iPhone works less reliably.
11. **The site's address must not change.** Renaming the GitHub repo/user, making the repo
    private (Pages may stop), or a stuck Pages deployment breaks every link and the login
    animation inside exercise files (the address is written into each file).
12. **The Firebase SDK in exercise files is loaded from gstatic.com (version 10.12.5)**; if
    that URL ever stopped working, students' results would stop. The teacher app itself keeps
    its own copy since 2026-10-01 (`js/vendor/firebase-10.12.5/`). Very unlikely.
13. **Upgrading Firebase to the paid (Blaze) plan** would turn limits into bills — heavy link
    traffic would then cost money instead of stopping. Warn before any such upgrade; suggest
    a budget alert.
14. **Two Claude chats editing at once** → merge conflicts on `main` (it happened once with the
    `?v=` stamp). Always fetch `main` before merging and re-test after resolving.
15. **Very long audio in the Dictation builder** (e.g. 30+ min) is shrunk in the teacher's
    browser; on a weak phone this can take long or crash the tab — suggest a computer.
16. **Student ID typos / shared IDs**: results then don't match the Students list and are
    left out of Statistics and "Didn't do it". Since 2026-11-18 a wrong ID can be corrected with ✎ on the Students page
    without losing anything: results, points and links sent with the old ID still count for the student (`oldIds`).
17. **Reminders and notifications only work while the app is open** (no server to push them).
22. **Listening voices for Steps 9–20 come from OmniVoice, whose model weights are licensed for non-commercial use only (CC-BY-NC).**
    The 100 Dictation Journey recordings (`audio/dictation/`) use the same voice, so the same applies to them.
    If the course is sold or used commercially, check the licence — the recordings can be remade with Kokoro (Apache-2.0) instead.
21. **Writings are checked by the AI helper (since 2026-11-12; the LanguageTool check is gone).** If the helper is down, Google's free
    daily limit is used up, or the Cloudflare setup (KV `loom-writings` + Cron) isn't done, writings **wait** (never lost) and
    results tables / results links show ⏳ until it works again. Also: **anyone with a results link can read the writings on it**
    (the teacher's choice).
26. **Parents' agreement: anyone with an agreement's link can send fake answers** — anyone can lock an answer with the public key. Loom shows
   every answer as plain text and never runs it; the photo and the signature help the teacher spot fakes.
27. **Parents' agreement: lost password AND no backup file → the private key is gone and no answer can be opened** (sync is encrypted with the
   password; the backup file also holds the key). Remind the teacher about Settings → Backup after the first agreement is made. **The other side:
   the backup file is plain text (JSON) with the private key in it** — the file (or the teacher's password) unlocks every parent's photo, signature
   and phone number, so keep the backup file private (not in a class chat, not on a shared computer). Since 2026-12-18 a restore or sync never
   removes a key or an agreement: a restore adds the file's keys and agreements to the device's (it used to delete them when the file had none).
28. **Parents' agreement: answers take room.** Each answer (photo + signature) is a record of about 20–30 KB in the database (measured 20 KB with a plain
   test photo; 100 parents ≈ 2–3 MB), downloaded once per teacher device and then kept there (IndexedDB) — counts toward the free plan's storage/downloads.
29. **Parents' agreement: answers kept on a device stay there** if the agreement is deleted on another device, until that device's own 🗑 Delete (small privacy note).

## Automatic tests — run them before every merge

`npm test` (Playwright, `tests/*.spec.js`, ~40 s; see `tests/README.md`). In this cloud
environment: `npm install` then `PW_CHROMIUM=/opt/pw-browsers/chromium npx playwright test`.
They also run on GitHub for every push (`.github/workflows/tests.yml`). **Run them before
merging into `main`, and don't merge while any fail.** When you add or change a feature, add
or update a test for it. The tests use a stand-in database and a made-up class — never put
real students' names or results into the repository (it is public).

## Homework/Class sets: a round is done only when its answers are saved

- The set file (`buildAndDownloadHwc` in `js/pages/create.js`) runs each round in an iframe
  and puts `hwcRoundHook` into it: the round's `submitResultToFirebase` hands the result to the
  set, which saves it with its own id (`r_<code>_<student>_<date>`, `setDoc`; a retry of a
  record that's already there is refused → `getDocFromServer` confirms it), up to 3 tries, and
  only then writes `HWC_PROGRESS` and moves on. If it can't, the student sees "Try again".
  Before 2026-10-01 a round said "done" before its own upload finished, so a failed upload
  still counted as Completed with no answers (seen for 2 of ~15 students in "Present simple";
  `TA_FILE_FIXES` id `setsave` points out the old sets). A round type that sends no result
  moves on after 3 s. `tests/exercises.spec.js` ("Homework set: …").
- Every round (the last too) is saved as soon as it's finished, so the teacher sees progress
  live. At the end the student presses "📤 Send my answers to my teacher" (`hwcSendNow` →
  `hwcVerifyAll`): for each round it asks the server (`getDocsFromServer`, `code` + `studentId`,
  else `name`) whether that round's answers are there; missing ones answered on this visit are
  sent again (`hwcSaved`), missing ones from an earlier visit → "Do it again" (`hwcRedoMissing`);
  missing progress records are written again. `animations/sending-answers.json` plays (lottie
  from the site, a CSS bar offline) for at least 5.3 s, then "✅ All your answers have reached
  your teacher" + the certificate. A result without a time gets the time the set measured
  (`timeFromSet`), so no 00:00. A **Dictation** round (label "… — Dictation" or a result of type
  Dictation) isn't covered when it ends: its page with the mistakes stays, saving in the
  background, with `#hwcReviewBar` "Next exercise →" (2026-10-02); since 2026-10-05 its button waits
  30 s with a countdown (`HWC_LOOK_SECONDS`, `hwcReviewSince`) so students look at their mistakes first.
- **A round counts as done when its answers are there** (2026-10-05): a Dictation's progress record used to be written
  only when the student pressed the button under the mistakes — 2 students closed the page first, so the teacher saw 5/6
  though the dictation answers had arrived. Now the set writes it as soon as the answers are saved (`hwcProgressSent`, no
  duplicate on the press), and the teacher's view (`rsDeriveHwc` in firebase.js) marks a round done when the student's
  answers for its code exist even without a progress record (codes from other progress records or the set's `mergedItems`,
  which are also loaded). `tests/results.spec.js` ("a set: a Dictation whose answers…").

- **No ID screen and no certificate inside a set** (teacher, 2026-10-27 — each flashed ~2 s and confused students):
  `hwcRoundHook` gives the round a ready answer for `taCheckAward` (the set checks the last round's points once at
  `hwcBegin`, `hwcCheckSetAward`, and passes `award` in the identity), so it starts at once; a style in the round never
  draws its start screen (`#startOverlay`, `#slide-welcome`, overlays with `.ta-login-stage`) or its certificate
  (`#certModal`, `#slide-certificate`, `#slide-thanks`, `#endOverlay`, `.certificate-card`); a MutationObserver posts
  `round-finishing` the moment one would show, and the set covers the round with "Sending your answers…" (not a dictation —
  its mistakes stay). Rounds never go full screen inside a set (`noFull`). Maze in a set: after GAME OVER a new try starts by
  itself (no result screen there). Old sets: `TA_FILE_FIXES` `setflash`, `setfull`.

## Results kept on the device (keep this in mind when changing how results load)

- `js/firebase.js` keeps every result it has read in IndexedDB (`ta_results_cache…`, per
  account namespace) and derives `__allResults`, `__plainCompletions`, `__pointsLedger`,
  `__liveResults` and `__hwcProgressDocs` from it (`rsDerive*`). Loading: `rsEnsureCodes(codes)`
  reads a code's results once (`code in […]`, 30 per query); `rsStartDelta` listens to
  `submittedAt > newest kept − 10 min` for everything new. Records without `submittedAt`
  are never seen by that listener — every result/points/progress record must carry
  `submittedAt: serverTimestamp()` (exercise files do; the teacher's own points writes do
  since 2026-09-30). `taResultsCacheInfo()` in the console shows what's kept.
  **Every kept result carries its database id as `__id`** (`rsPut`, and copies loaded from IndexedDB — 2026-11-13: without it the
  AI writing safety net and "🤖 Check now" found no writing to send; the test stand-in now keeps ids out of `data()`, like the real database).

## Old exercise files (made before a fix)

- `TA_FILE_FIXES` in `js/common.js` lists fixes that need the teacher to recreate files: `at`
  (when the fix reached the site), `types` (regex on the My Exercises type / a set round's
  label / a result's `type`), or `test(html)` (the kept file shows the problem itself —
  `taFileScriptBroken` tries to read each plain `<script>` with `new Function`), and `minor`.
  **When you fix a bug that lives inside exercise files, add an entry here** (with the time
  the fix is merged), so the teacher is told which files to recreate.
- Shown in: My Exercises (a line under the exercise, `taOldFileIssues`), Results (a note when
  results came from a file whose `builtAt` is before a fix, `taOldFileBannerHtml`), and a
  top-right note on entry ("⚠️ Old exercise files", `taOldFileWarnCheck`, 12 s after load;
  "Got it" → `ta_old_file_ack`). Minor fixes only show in My Exercises/Results.
  `tests/old-files.spec.js`.

## Results backup (Settings → Backup)

- "Download backup" (`downloadBackup` in `js/pages/settings.js`) puts the app's data **and**
  `results: [...]` — every record of this teacher's exercise/points codes, with its database id
  as `__id` — into one JSON file (`taResultsForBackup` in firebase.js reads the teacher's codes
  first). Restoring such a file offers two checkboxes: the app data (replaces it, as before — except the parents' agreement keys and agreements, which are joined with the device's, never removed)
  and "put back results deleted from the database" (`taRestoreResults`: reads the codes fresh,
  re-creates only missing ids with `setDoc`, `submittedAt: serverTimestamp()` and `restoredAt`;
  skips `ta-reset` markers, `TA_SYNC:*`, and results of codes the teacher deleted on purpose).
- A browser can't save files by itself, so `taBackupReminderIfDue` (common.js) shows
  "💾 Time for a backup" when the last backup from this device is over 7 days old
  (`ta_last_backup_at`; "Remind me tomorrow" → `ta_backup_remind_at`). The tests seed
  `ta_last_backup_at` so the reminder stays out of the way.

## Database lock (Firebase Authentication) — keep this in mind when changing writes

- `firestore.rules` (in the repo, with `__ADMIN_UID__`; CP.html → "🔐 Database lock" shows it
  with the administrator's id filled in, to paste into Firebase). Reads stay open. Students'
  exercise files can create records of the student shape (`code` 6 chars, `name`, `type`, `v`)
  that aren't a teacher's kind. Teacher's kinds — `TA_SYNC:*` (sync, exercise links),
  `POINTS:Bonus`/`DISABLE`/`Removed`, `kind: 'ta-reset'` — and **every delete** need a signed-in
  teacher; `TA_ACCOUNT` and the `accounts` collection only the administrator (by uid). No
  updates. **A new kind of record the teacher's app writes must be added to `teachersKind` in
  the rules, and to the stand-in in `tests/support/fake-firestore.js`.**
- Each teacher's database account (`taCloudIdentity` in `js/accounts.js`, copied in CP.html):
  e-mail `<login>+<tag>@teachers-assistant.app`, tag = first 12 hex of
  sha256(`TA-AUTH-v1|LOGIN|password`), password `TA1|LOGIN|password`. The app signs in at login
  (`taCloudSignIn`, making the account the first time) and saves the e-mail as `ce` in the
  session; on load `taCloudCheck` (common.js) asks for the password once if this browser isn't
  signed in to that account ("🔐 Enter your password once"), and again when a write is refused
  (`permission-denied` → `taCloudRefused`). Logout signs out too.
- CP.html signs in as the administrator at its sign-in, and keeps `accounts/<login>` =
  `{ status, tag }` in step with the teacher accounts (it can work out the tag because it
  keeps the teachers' passwords, encrypted). A new password → a new tag → the old database
  account stops working by itself; turning a teacher off → `status: 'off'`.
- Tests: `tests/support/fake-auth.js` stands in for firebase-auth; `prepare(context, { rules:
  true })` makes the stand-in database refuse teacher's kinds without a sign-in.
  `tests/database-lock.spec.js`. The real rules were checked with the Firestore emulator
  (`firebase-tools` + `@firebase/rules-unit-testing`, needs Java) — do that again when changing them.

## How exercise links work (keep this in mind when changing them)

- `js/firebase.js` → `taPublishPlay` writes an exercise as records `play-<uid>`,
  `play-<uid>-1`, … (300 000 characters each; a Firestore record may hold 1 MB). Fields follow
  the sync record shape (`code: 'TAUSER'`, `type: 'TA_SYNC:PLAY'`) because the security rules
  only allow certain record shapes — a different `type`/`code` is refused (403).
  `title` = `uid␟part␟total`, `score` = characters in that part, `date` = when published.
  **The rules allow creating and deleting records but not changing them** (a PATCH/`setDoc`
  on an existing record is refused, 403) — so re-publishing deletes the old records first.
- **Exception (2026-10-05):** an exercise whose file has "Open in Chrome" (`taOpenChrome` — Pronunciation, or a set
  with a Pronunciation round) goes online as soon as it's made (`taPutOnlineNow` in `pushRecentExercise`, sets `linkAt`),
  or the button led to "This exercise isn't online". In a set, a round's button opens the set's link (`buildAndDownloadHwc`
  rewrites the round's `play.html?x=`). Older such files: press ⋯ → Copy link once and their button works.
- Since 2026-10-03 nothing goes online by itself (before, `pushRecentExercise` published every
  new exercise 5 s after it was made). The first ⋯ → 🔗 Copy link (`copyRecentExerciseLink` in
  `js/pages/my-exercises.js`) publishes it and sets `linkAt` on the My Exercises item; later
  presses copy the same link without publishing; from `linkAt` + 7 days (`taLinkExpired` in
  common.js) it shows "⌛ This link has expired" (`showLinkExpired`) and never renews.
  `taPublishPlayable` records `playAt`/`playParts`/`playBytes`. (The old Share window,
  `shareRecentExercise`, unreachable, still renews.) `tests/links.spec.js`. Exercises merged into a
  Homework/Class set are taken offline (`removeRecentExercise`).
- **7-day cleanup:** `taSweepPlayLinks` (firebase.js) runs at most every 12 h per device
  (`taSweepPlayLinksIfDue` in common.js). It lists only the records' title/date/score (REST
  `runQuery` with a field mask — cheap), deletes those older than 7 days (any teacher's), and
  totals the space of the rest → the space warning. `play.html` also refuses links older
  than 7 days, even if nothing deleted them yet.
- `play.html` fetches the parts (REST), then `document.write`s the exercise, so it runs at
  the site's https address — that's what lets phones use the microphone (Pronunciation).
  Exercise pages share the site's origin with the teacher app; they must not use the app's
  `localStorage` keys (checked: they only use `ta_reader_*` and `ta_ielts_reader_prefs`).
- The app can't read Firebase's usage itself; the warnings come from `resource-exhausted`
  errors (`taReportDbError` in firebase.js → `taDbLimitReached` in common.js) and from the
  sweep's total.

## Other things worth knowing

- Dictation audio chosen as a file is packed inside the exercise (base64). It is made smaller
  first in the builder (`taShrinkSpeechAudio` in `js/pages/create.js`: one channel, 22 kHz,
  MP3 48 kbps, using `js/vendor/lame.min.js` — lamejs, LGPL, loaded only then); a 64 s clip went
  from 2.4 MB to 0.4 MB. Keep it that way: audio is what makes exercises heavy.

- Every change to CSS/JS needs the `?v=` stamp bumped in all the `*.html` pages (they share
  one stamp, e.g. `v=20261001c`), or browsers keep the old files: run `npm run stamp`
  (`tools/bump-version.js`; date + letter). `tests/housekeeping.spec.js` checks every page
  uses one stamp and that the files exist.
- Sections open without a reload (`taNavigate` → `taLoadPage` fetches the other page's HTML
  and adds its panels and scripts). That fetch uses `cache: 'no-cache'` (GitHub Pages lets
  browsers reuse a page for ~10 min, which mixed a new section with an old one after an
  update — 2026-10-02), and if the other page's `?v=` stamp differs from the open page's,
  it opens with a full page load instead. `tests/pages.spec.js`.
- Speed (2026-10-04): every device except "data saver" loads the other sections in the
  background (`taPreloadSections`). My Exercises used to re-read the whole saved-files store
  (`ta_exercise_html_cache`, several MB) once per card (~1 s with ~60 exercises): it's now read
  once per drawing (`taReadHtmlCache`, cleared after the current task and by every writer via
  `taForgetHtmlCache`). Don't read that key directly in loops — use `getCachedExerciseHtml`.
  The Dashboard (Top 5 + overall %) re-scored every dictation each time (word-by-word diff,
  twice per result, twice per drawing — ~2 s+ with many dictations): `taDictAlign` now compares
  each word pair once, and `taDictDiff` keeps finished answers (`TA_DICT_DIFF_KEPT`; callers must
  not change the returned list). Test: "the Dashboard opens quickly…" in `tests/pages.spec.js`.
- Firebase for the app (js/firebase.js, CP.html) comes from `js/vendor/firebase-10.12.5/`
  (the npm package's browser builds, import of firebase-app pointed at the folder — see its
  README). Exercise files and the downloadable points board still use gstatic.com (they open
  from anywhere). To upgrade: new folder with the new version, change the imports, re-test.
- `sw.js` (offline helper) keeps copies of the site's own files, the Firebase copy included;
  the tests block it (`serviceWorkers: 'block'` in playwright.config.js), or it would hand
  out the real Firebase files instead of the stand-ins.
- Settings → 🩺 Status (`renderStatusPanel` in js/pages/settings.js): database, database
  sign-in, results kept, sync, last backup, links space, browser storage, version. When
  something "doesn't work", ask the teacher for a screenshot of it. Last database error:
  `window.__taLastDbError` (set by `taReportDbError`).
- Text put into an exercise template's `<script>` must be escaped for a JS string
  (`escapeForJsString`); titles use `escapeForTemplateText` (page text and script at once).
  Raw line breaks or quotes there break the whole exercise.
- Exercise templates are stored as JSON strings on one line each in
  `js/exercise-templates.js`; edit them by parsing the string, changing it, and writing it
  back with `JSON.stringify(t).replace(/<\//g, '<\\/')`.
- Accounts: each teacher's `localStorage` is namespaced (`js/accounts.js`); the admin
  `TOXIRJON` uses un-prefixed keys.
- **Top bar (no sidebar since 2026-10-03)**: `taMountTopBar` in common.js builds it on every page
  (`#taTopbar`, fixed, no background of its own — the buttons float over the page): 🧶 loom (emoji only on phones) ·
  5 sections in the middle as emojis in a sticker pill — the name is the tooltip (`TA_TOPBAR_TABS`:
  Dashboard 🏠, Create ✨, My Exercises 📚, Statistics 📊, Students 🧑‍🎓) · 🔍 search, ☀️/🌙 Day/Night (`#themeToggleBtn`,
  `toggleDayNight`; only Day and Night), ⚙️ Settings (no sound button since 2026-10-03), profile picture (red dot when sync needs the teacher, `data-sync`). The section
  you're in sits in a circle of that section's colour drawn as an SVG path; `taMoveTabBlob` animates it like the
  teacher's "Liquid Tab Bar" lottie (front races ahead, back follows, a narrowing neck, then a wobble).
  Results lights up My Exercises. Phones (≤ 860px): the sections float at the bottom (no background; never put
  a backdrop-filter on `#taTopbar` — it would hold the fixed tab bar inside it). Toasts and the
  top-right notes sit below the bar. `tests/pages.spec.js` ("top bar: …", "on a phone …").
- **Results isn't in the top bar or the quick search** (2026-10-03): it opens from My Exercises
  ("📊 View Results" on a card, `results.html?exercise=<uid>`), and has "← Back to My Exercises".
- My Exercises is a grid of cards (`.myex-grid`, 4 in a row): the type's Create-page picture (`myexTypeIconHtml`,
  `MYEX_TYPE_ICONS` typeLabel → `picker-icon-*`; sets show Homework/Class; also small on the type filter chips — as `<i>`, since a
  chip's `<span>` is its count and the class `chip` is taken), title ✎ ⚠️(made before a fix) ⋯,
  🗑 + View Results — both with the teacher's coloured pictures (`myexPicHtml`: `myex/delete.png`, `myex/view-results.png`). ⋯ (since 2026-10-04) starts with what it is — type + group (👥 changes it),
  code · date (no year) (`myexInfoHtml`) — then Use again, Get one exercise (sets), Copy link, Redownload, each with the teacher's line icon (`images/icons/myex/`, `myexIconHtml`, CSS mask in the design's colour). The Share window code (`shareRecentExercise`) is no longer
  reachable from the cards.
- Results → "⚖️ Punish?" / "⚠️ Will be punished" (`taPunishChipHtml` etc. in common.js): per
  exercise/set code + student, kept in `ta_punished` (synced, in the backup); marked rows turn
  red in the results table, a set's student list and "Didn't do it". My Exercises shows
  Homework/Class sets with a coloured edge (their Homework/Class label is at the top of ⋯).

## Students & Points, profile, Settings (2026-10-03)

- **Students & Points** (`students.html`, `js/pages/students.js` + `js/pages/points.js`) is one
  section: groups (with their lesson days/times), students' IDs and points. `points.html` only
  redirects there; `switchTo('points')` opens `students`. A group's lessons are the
  `ta_weekly_schedule` entries with the group's **name** — `openGroupEditor`/`saveGroup` keep them
  in step (rename, ticked days, level; unticked days are archived so "Lessons taught" never
  drops), deleting a group removes them (Undo puts them back). Inside a group each student is a
  row: name ✎ (`renameRosterStudent`: name + group) 🗑 ID-chip, then − 🪙 + (tap 🪙 → `openStudentPoints`).
  Every name gets the longest name's width (`alignStudentNames`, `--sp-name-w`), so ✎ 🗑 ID stand in columns.
  "➕ Add student" opens ID then Name (`studentsAddOpen`). Group level is a list (`GROUP_LEVELS`:
  Beginner … Advanced, IELTS; an old typed level like "A2" stays as a choice).
  New points only update the numbers (`renderPointsBoard` → `[data-pts-for]`/`[data-group-pts]`),
  so the add-student form isn't wiped. `tests/students-points.spec.js`.
- **Changing a student's ID (teacher, 2026-11-18)**: ✎ has Name, **ID**, Group. A changed ID is refused when empty or when it is any
  student's ID now or before (`taRosterIdOwner`, `taIdKey`); saved as `{ ...st, id: new, oldIds: [...old ones, previous id] }` (going back
  to an old ID takes it out of `oldIds`; `studentIdChange` in students.js; "⚠️ Will be punished" marks are copied to the new ID). **Old IDs
  mean the same student everywhere**: `taRosterIndex` also indexes `oldIds` (never over another student's current ID), so
  `rosterStudentForId`/`rosterStudentForResult` match old results (Results, Statistics, Didn't do it, Course and Grammar tables, Not
  finished, Not on your Students list); points add every ID's records (`taPointsEntriesFor`/`pointsTotalFor`; new points go under the
  current ID; Reset zeroes each ID); a set's progress merges the IDs (`rsDeriveHwc`). Helpers in common.js: `taStudentIds(st)` (current
  first), `taStudentHasId`, `taSameStudentIds(id)`, `taClassListEntries` (one class-list entry per ID — Grammar and Skills Course lists
  let a student in with an old ID too). Add student and "Add many" refuse old IDs as well. **Skills Course class lists follow the roster
  by themselves** (`skRefreshLists` in course.js, like `grRefreshLists`: per link `rosterSig` = the group's IDs incl. old ones, names, group
  name; only changed groups' links are published again, with `skPrevPart` and the group's name; links copied before (no `rosterSig`) are
  published once; empty groups never; Copy link saves `rosterSig` too). **Both refreshers wait for sync** (`taSync.ready()` in js/sync.js —
  true once the first cloud check is merged, or when sync isn't running; `setReady` calls both refreshers; `taStoreChanged` runs them 3 s
  later, one timer) — a device with an old Students list must never publish it. **A refresh never changes a link's `prev`**: each link
  keeps the `prev` that is online (`prevJson` on the link, saved by Copy link; links without it have their `class-<code>` record read
  once, `taReadClassList`), so a link sent without "do the earlier part first" never gains it; the group name is the current one. A second publish
  of a code waits for the first (`skPublishing` Map). **Old IDs stay reserved**: a typo ID can't be given to another student, and two
  students' swapped IDs can't be swapped back. Undo of a deleted student drops old IDs someone else has meanwhile. Not covered: a Course/Grammar one-try check doesn't know that a
  result under the old ID is the same student's, and exercise files' points check (`taCheckAward`) is per ID.
- **Top 5 Active Students and Quick actions were removed from the Dashboard (teacher, 2026-11-15: "they hide our image")** —
  with `getTopActiveStudents`, `taAssignedCodesByGroup` and their tests; robot answers no longer mention Top 5. "Students' overall results"
  (`renderDashboardStats`, now also redrawn when results/roster/ratings change) is what's left of it; Sentences stars count there.
- The lesson plan opens from the group's name on an Upcoming Lesson (Dashboard). Lessons in the next
  24 hours stand out there (`.lesson-row.lesson-soon`, tinted in the group's colour `--lesson-c`).
- **Statistics** (`renderDashboard` in `js/pages/statistics.js`, 2026-10-03): one card per exercise
  type with activity in the last 7 days — a line of completions per day (roster students only),
  today vs yesterday (▲/▼), today's piece of the line dashed (`.sc-tail`), dotted 7-day average.
  Types aren't compared with each other any more. `tests/statistics.spec.js`.
- **Profile**: only in the top bar — the picture opens a menu `#tbProfileMenu`: name →
  `taOpenProfile` (name + language), the sync status line, Change profile picture (`taPickAvatar`),
  Log out (`taLogout`). The Dashboard's greeting card has the teacher's "Programming Computer"
  lottie instead (`animations/welcome-computer.json`, `#heroTaskAnim`, `initHeroTaskAnim`; before it
  a "task" lottie) — not on phones, where the greeting + robot stay on one line. **Settings** has only Install, Backup, Status.
- **Can Knockdown** (2026-10-04, tab `canknock`, prefix `ck`, type label "Can Knockdown", icon
  `images/icons/create/canknock.png`): the teacher writes word + translation (Flashcard-style rows, 🌐 fill
  translations, at least 2). `createCanKnockdown` builds on **QUIZ_TEMPLATE with `QUIZ_MODE` "canknock"**
  (items `{word, prompt: translation, options: [translation], answer: 0}`). The student file (`#slide-cans`,
  `ck*` functions in the template) fills the whole screen with the teacher's room photo
  (`images/canknock/room-wide.webp` 2560 px — its baked "Cans left: 6" box blurred out — and `room-tall.webp` 1536 px for
  portrait; pinned to the top so the title on it is never cut; loaded from the site via `APP_URL_FOR_CK` = `__TA_APP_URL__`, a dark-room gradient offline;
  `ckLayout` puts the cans on the photo's table line). Six cans — the teacher's three can pictures, mixed,
  given depth with masked shading/shine and shadows — stand on the table (1 on top · 2 3 · 4 5 6, each on the
  lids below; the numbers only set which falls next); the translation (e.g. Uzbek) is handwritten (Caveat, OFL, from
  `fonts/caveat-700.woff2` on the site, else Google Fonts) on a paper with the teacher's blue scribble
  under it (right; above the cans on phones); the student types
  the English word in the bottom bar and presses Hit/Enter — no voice (`ckAccepts`: "a / b" accepts either; case,
  ʻ ' ’ and one wrong letter in words of 5+ letters don't matter). Right → the teacher's tennis ball
  (`CANKNOCK_IMAGES_CSS` — ball, cans, scribble, ~40 KB — only in these files) knocks the lowest-numbered can down; wrong → miss, the right
  English word shows, the word comes back later in the round; next round only when every can is down.
  Only the first try counts (`answers[i]` 0/1, typed text in `ckTyped` → the result's mistakes). Also in Homework/Class sets, "Use these words in…",
  Use again. `tests/canknock.spec.js`. Spelling/Test files are unchanged (all `ck` code is behind
  `QUIZ_MODE === 'canknock'`).
- **Car Game** (2026-10-04, tab `cargame`, prefix `cg`, type label "Car Game", icon `images/icons/create/cargame.png`): until
  then Flashcard's "Car game" design (Flashcard no longer has a Design choice). `createCarGame` builds `CAR_GAME_TEMPLATE`
  (word + translation rows, at least 4; Seconds to answer, Driving speed) and adds `CARGAME_IMAGES_CSS` (the teacher's two
  buildings `.cg-bld1/.cg-bld2`, the warning sign `.cg-sign`, fence, trees, bush, puddle — webp, ~90 KB — only in these files). The player's car is the
  teacher's "Car on track" lottie car as an inline SVG; warning signs stand in two lanes (no oncoming cars); the buildings stand in the
  far skyline only; by the road: the teacher's trees/bush (`.cg-trees/.cg-bush`), lamps, green grass; the fence (`.cg-fence`, the teacher's
  isometric picture un-skewed into a flat panel) is one straight strip per side standing on the road's edge between path and
  grass (`.fence-wall`, `FENCE_H/FENCE_FROM/FENCE_LEN`, scrolls with `fenceRun`); coloured puddles (`.cg-puddle`) lie flat on the grass
  among the trees (`placeFlat`). Results have `type: 'Car Game'` (old car-design files still say Flashcard). "Use again" on an old
  Flashcard file made with the car design opens the Car Game builder (`carGameFromFlashcard` in my-exercises.js). Headless
  Chromium without GPU doesn't draw the player's car (3D) — screenshots need `--enable-gpu --use-angle=swiftshader`.
  `tests/cargame.spec.js`.
- **Rocket Game** (2026-10-06, tab `rocket`, prefix `rk`, type label "Rocket Game", icon `images/icons/create/rocket.png`, in the
  "Ready to use" group after Car Game, with Pronunciation — both moved there from "In process" on 2026-10-06): until then Pronunciation's "Rocket game" design (Pronunciation no longer has a Design
  choice; it keeps Pass score, no "Tries per word"). Same word + pronunciation + icon rows (`makePronRow(rkRows)`, 🔎 look up);
  Pass score, Accent, Strictness. `createRocketGame` builds `ROCKET_GAME_TEMPLATE` and adds `ROCKETGAME_IMAGES_CSS` (the teacher's
  rocket, Earth, Jupiter (yellow), Mars (red), stars and laser pictures, webp, ~36 KB — only in these files). The teacher's design
  (same day): the whole screen is the game — no box in the middle; the stars stream down while playing (`.sky`, two copies for a seamless loop, Web
  Animations `skyAnim` — `skySpeed(1)` cruising, 9 while flying through a gap, 0 when not playing) but Jupiter, the Earth and
  Mars stay put at the sides, in proportion Jupiter > Earth > Mars — the Earth is **not** under the rocket, the teacher asked); the rocket flies **bottom → top** (`rocketTo('home'|'above'|'below')`); for each word a laser on the
  left and one on the right (`#laserRow`, right one mirrored) with a red sparkling beam between them (`#beam`) and the word above
  it — said right (≥ pass score) → the beam switches off, the rocket flies out of the top and the next one rises from the bottom.
  **3 hearts** (`HEARTS`): a wrong try (not silence) costs one and the laser stays; none left → "💔 Out of hearts", result sent
  (`heartsLeft`). **Press and hold 🎤 while speaking** (teacher, 2026-10-06; the space bar works too): the microphone is
  off otherwise — after the first screen gets the permission it's let go (`rkMicRest`); `micDown` starts the engine and collects
  what's heard (`rkArm`), `micUp` stops it and `holdDone` marks it 0.45 s later (1.5 s if nothing arrived yet — the last words
  come just after letting go); pressing again first checks the waiting try. No pressing while no laser is on, or 1.3 s after a
  wrong try. Results have `type: 'Rocket Game'`. It has "Open in Chrome", so it goes
  online as soon as it's made (like Pronunciation). "Use again" on an old Pronunciation file with `pr-design: 'game'` opens the
  Rocket Game builder (`rocketFromPronunciation` / `builderFormNow` in my-exercises.js, set rounds too). `tests/rocket.spec.js`.
- **Maze** (2026-10-07, tab `maze`, prefix `mz`, type label "Maze", icon `images/icons/create/maze.png` — the teacher's; "Ready to use", after Rocket Game): a quiz in a 3D labyrinth. Builder: questions, each with a
  ✅ right and a ❌ wrong answer (`makeMazeRow`, 3 empty rows to start, at least 2). `createMaze` builds `MAZE_TEMPLATE`
  (questions as `__QUESTIONS_JSON__` `[{q,a,b}]`, `<` written as `\u003c`). The file draws with **three.js r128**, loaded from the
  teacher's site (`js/vendor/three-0.128.0/three.min.js`, MIT) via `APP_URL_FOR_MZ`, else cdnjs/jsdelivr; without it or without
  WebGL the game still works (questions only, `#mzNoGl` note). **three.js is downloaded only after the student's ID**
  (`loadMaze3D` in `startGame`), behind `#mzLoading` with the Homework sets' `animations/sending-answers.json` (lottie from the
  site; a CSS bar when opened as a file — the JSON can't be fetched from file://), at least 2.6 s. `buildMaze(N)` makes a new labyrinth every try: a cell grid
  (centre = the light), the route built backwards from the centre — straight piece, turn, … one T-turn per question, the way
  straight on (backwards) a 1-cell dead end, then straight out to the edge (the entrance); the rest is ordinary maze passages that
  never open onto the route. Seen from above (slow orbit), then `flyToStart` swoops to the entrance;
  the player walks on rails to just before each turn (`goToJunction`, 2.2 before the cell): the question on the wall ahead, the two
  answers on the walls left/right (canvas-text planes) + HTML banner/buttons (`#mzQuestion`, `#mzOptL/R`, ← → keys). Right → turn,
  walk on; wrong → turn into the dead end, "GAME OVER" on its wall → end screen with the right answer and "🔄 Try again — new
  order" (`newOrder` never repeats the last order) or "📤 Stop and send my result". **One result per game** (teacher, 2026-10-07):
  sent when the maze ends — the light reached, Stop pressed, or the time limit (`sendFinal`); nothing after a game over alone (a
  student who closes the page then sends nothing). It holds every try (`tries: [{n, correct, total, won, end, q, chose, right,
  seconds}]`, `attempts`), `score` = 100 if the light was reached, else the best try's %; points only for reaching the light.
  Results → "👁 N attempts" (`viewMazeResult` / `taMazeTriesHtml` in common.js) lists each try. `window.__mzFast` speeds the animations (tests).
  `tests/maze.spec.js` (also checks 16 labyrinths' shape).
- **Phones (2026-10-27)**: the glass design has no blur on phones (`--glass-blur: none`, more solid panes — dozens of blurred
  layers made scrolling lag/flicker); ⟳ in the top bar on phones / the installed app (`taRefreshApp`: sends what's waiting, reloads);
  the installed app opens the section the teacher was on in the last 6 h (`taRememberPage`/`taResumeLastPage`, `ta_last_page`);
  the hero lottie isn't even downloaded on phones; `sw.js` uses a saved `?v=` file as it is (no background re-download — every
  visit re-downloaded ~3 MB); Results rows are cards (`td.res-c-*`), a set's student rows put name + "4/4 · %" on one line; the notice
  stack fits the screen and scrolls; no tap highlight in the top bar; `html, body { overflow-x: clip }`. **Light sync**
  (`listTitles` REST select title → `getByIds` only for items whose newest version ≠ `ta_sync_seen`; other open devices learn of a
  change from small `TA_SYNC:<login>:SIG` records via `listenSig`, own signals skipped, older than 1 h deleted; on any error the old
  full listener runs). `tests/phone.spec.js`, `tests/sync-light.spec.js`.
- **One look for every student exercise (2026-10-27)**: `js/student-theme.js` (`TA_STUDENT_THEME_CSS`, loaded on the Create page)
  is added once to every student exercise file (has `.ta-login-stage`) and every set (`hwcBegin`) by `taApplyStudentTheme` in
  common.js — in `downloadFile`, `pushRecentExercise` and each round of `buildAndDownloadHwc` (`<style id="ta-student-theme">`
  before `</body>`, so it comes last). It styles only what all exercises share: the start card (`.ta-login-form` title/`.headline`,
  one type chip — `.eyebrow` hidden —, 54 px name box, a gradient Start button; `:is(#ta-theme, …)` gives rules an id's weight over
  templates' own `!important` colours; never `display` on `.ta-input-wrap` — a hidden class-code box must stay hidden), the top-bar
  toggles, the finish cards (`.certificate-card`, `.certificate-box`, `#endOverlay .panel-card`, `.ta-cert-box`) and a set's screens
  (light `.ta-screen`, `.ta-btn`, `#hwcBar`, `#hwcReviewBar`). Games' own pictures are untouched; the name tag is hidden on phones.
  Files made before keep the old look. `tests/student-theme.spec.js`.
  **Since 2026-11-02 it uses the app's playful design** (teacher: "make the students' exercise files match the new design"):
  cream/white sticker cards with a 3 px dark outline and a hard shadow (`--tas-shadow`), a yellow tilted type chip, a rainbow
  underline (`.ta-underline`, `.divider-dash`), cream name boxes (also `#dcNameInput`, `#ecNameInput`, `#ilNameInput`, `#irNameInput`,
  `#iwNameInput`), a pink → purple → blue Start button that sinks when pressed, Fredoka (Google Fonts, `@import`; offline: system
  font); slide-deck exercises (Flashcard, Sentences, Spelling, Test…) get the sticker on `.deck-container:has(#slide-welcome.active)`.
  Set screens: plain cream page (no confetti dots since 2026-11-05), 🎉 after the headline.
- **Teacher Studio design (teacher, 2026-11-07: "make loom's design like this" + 2 screenshots; dark only; icons instead of emojis)** —
  a layer at the very end of css/style.css on `body.loom-studio` (added by `applyTheme` on the teacher's pages; skill.html and exercise
  files keep their own look): page `#0E1017`, cards `#161922` with a 1 px border and soft shadow (no stickers, no tilting), indigo
  `#6366F1` buttons, green eyebrow `#34D399`, Plus Jakarta Sans, the playful yellow highlights turned soft indigo (`--c-yellow`).
  **Dark only**: `getTheme()` always 'dark', no ☀️/🌙 button (`toggleDayNight` does nothing). **Icons are Lucide** (ISC, the set the
  teacher liked in WeWeb) — `css/icons.css` made by `node tools/make-icons.js <lucide-static icons folder>` (add a name to its list):
  `<i class="lc lc-<name>">` draws in the text colour; `--ic-<name>` for `::before` masks. Top bar: logo square + "loom / Teacher Studio",
  `TA_TOPBAR_TABS[].icon`; exercise types: `--ti` per `picker-icon-*`; My Exercises: `MYEX_ICON`. Dashboard greeting: date + session line
  (`#heroEyebrow`) and "Next class on schedule" (`renderHeroNext`). Many emojis inside texts/messages remain.
- **Mountain Air design (teacher, 2026-11-15: a screenshot of a light outdoor-gear site — "like this, but not exactly")** — the newest
  layer, at the very end of css/style.css, on `body.loom-air` (added by `applyTheme` with `loom-studio`, which keeps its behaviour; `getTheme()`
  is now 'light', so `light-theme` is on too). The teacher chose: **light only**; **the teacher's picture behind every teacher page** (since
  2026-11-21: a blue sky over clouds and snowy mountains, a ringed planet, and a small white robot waving from a rock on the right; until
  then a sunrise with a red carabiner) — `images/app/sky.webp` (1672 px, ~120 KB) and `sky-tall.webp` (a crop round the robot, for screens
  taller than 4:5; a new picture gets new file names, since pictures have no `?v=` stamp) on a fixed `body.loom-air::before`, under a white veil at the
  top/left so the greeting reads (the sign-in cover `.welcome-splash` has its own copy; a drawn SVG landscape was used the first hour, removed); **frosted-glass cards** (white 72 %,
  `--glass-blur`; none on phones ≤ 860 px — near-solid white there); menus, windows and notes solid `#FBFCFB` (text behind showed through);
  **dark pill buttons** (`--brand` #14181F, radius 999px; an → arrow `--ic-arrow-right` after Sign in); **one italic serif accent**
  (Instrument Serif, OFL, Google Fonts — the greeting's name `#mainGreetingName` and the top bar's "loom"); **thinner icons** (Lucide
  stroke 1.6, in tools/make-icons.js). The greeting sits on the landscape with no card; moss green `--air-moss` for small accents.
  Teacher pages; the students' course pages got it too (see below); exercise files are unchanged. `tests/pages.spec.js` ("top bar: …").
  **Keep the picture visible (teacher, same day)**: on computers the Dashboard's four numbers sit in one row above Upcoming Lessons, both
  ≤ 820 px on the left; the Create picker is ≤ 700 px, 3 cards a row; the Course Journey (≥ 761 px) is one column on the left — a marker per
  step on a vertical line (`.sk-row::before`: hollow, orange ✓ done, orange ★ the step to teach; `::after` the line, solid orange when done),
  the card, then the part dots small in a glass pill (no `.sk-seg`/🏁). CSS only, at the very end of css/style.css; phones unchanged.
- **Students' course pages in the light Mountain Air look (teacher, 2026-11-15: preview, then "apply it")** — skill.html and
  results-link.html have `id="skBody"` + `sk-air` and load `css/skill-air.css` (hand-written; `html body#skBody.sk-air` in front outweighs
  the student theme): the teacher's picture behind (same files as the app, with a white veil), frosted cards (near-solid on phones), dark
  pill buttons (Start, Submit), white answer pills (chosen = dark), white word chips with the Uzbek meaning in green. The dark
  `css/skill-dark.css` + `tools/make-skill-dark.js` (2026-11-08) are gone. The results table (`.sk-rt`) keeps its own colours (it matches the
  downloaded picture). The word emojis stay. Create-page exercise files keep their look.
- **AI robot (2026-11-07, teacher: "AI robot should be AI completely… user should ask any question")**: the robot is a chat (`renderAiRobotChat`,
  `aiRobotAsk` in common.js): a greeting, two of the section's questions as chips, a box + Send. Questions go to `TA_AI_URL` (`https://loom-ai.toxiraxii010.workers.dev`, the teacher's worker, set 2026-11-08) — a
  Cloudflare Worker (`tools/ai-worker.js`; **Google Gemini's free plan since 2026-11-08** — teacher chose free over Claude — model
  `gemini-flash-latest` or the variable `GEMINI_MODEL`, the key kept as its secret `GEMINI_API_KEY`, only the teacher's site allowed,
  8 questions/min per IP; on the free plan Google may use the questions — no students' private details) — with the chat so far, the section, the language, and all the saved questions + answers as
  Loom's notes (`aiRobotKnowledge`). **The saved FAQ stays** (it's the AI's knowledge and the fallback): with no `TA_AI_URL` or when the
  AI fails, the closest saved answer shows (`aiRobotBestFaq`, rare words weigh more). `localStorage.ta_ai_url` overrides the address
  (tests). The chat's text is selectable (the widget is `user-select: none` + grab for dragging; `.ai-robot-bubble` turns it back). `tests/robot.spec.js`.
- **Playful design (teacher, 2026-11-02: "change Loom's design entirely, build it from 0 — colourful, playful,
  satisfying, use emojis")** — replaces the 2026-10-27 glass/black+red look and the line icons. The look lives in the
  "LOOM — PLAYFUL DESIGN" layer at the end of css/style.css (tokens in `:root` = Night, `body.light-theme` = Day); the
  rules above it only place things. Recipe: candy colours (`--c-red/orange/yellow/green/teal/blue/purple/pink`), every
  block is a "sticker" — 2.5 px dark outline `--line` + a hard shadow under it that the block sinks into when pressed
  (`--shadow-md` = `0 5px 0 var(--line)`), bouncy motion (`--bounce`), Fredoka headings + Nunito text, confetti dots on the
  page. **Page background (teacher, 2026-11-05: the confetti dots looked childish): plain cool slate — Day `#EDF0F4`, Night deep navy `#121722`, no dots** (the sign-in screen too); the students' course page (`body.sk-body`, skill.html) keeps cream `#FFF5E1` / plum `#1B1535`, also without dots (teacher, 2026-11-05: "delete background dots in exercises"; new exercise files' set screens too — files made before keep theirs); body class `loom-fun` (no more `glass-ui`). Gradients are
  allowed again. **Icons are emojis**: the top bar's sections (`TA_TOPBAR_TABS` `emoji` + `color` — the moving circle takes
  the section's colour, `--blob-c`), tools 🔍 ☀️/🌙 ⚙️ 🔄, logo 🧶 + "loom" in four colours; every exercise type's
  `picker-icon-<type>` gets an emoji (`--te`) on a sticker of its colour (`--tc`) from one CSS list
  (`:is(.picker-card, .tab-btn, .myex-card, .myex-type-chip):has(.picker-icon-x), .picker-icon-x`) — a new type: add a line
  there. My Exercises' buttons use `MYEX_EMOJI`; emojis that sit inside buttons are drawn from `data-emo` (`::before`) so the
  button's text stays its words. The old pictures are still in `images/icons/` (unused). Exercise files (student side) are
  unchanged. `tests/pages.spec.js` ("top bar: …"), `tests/my-exercises.spec.js`.
- **The Course is four pages (teacher, 2026-11-23: "Course is a html file including three journeys. It is too big so separate every
  journey")**: `course.html` = three cards only (`js/pages/course.js` — new, `renderCourseHub`, `.cr-card`, `css/course.css`): 🎯 IELTS
  Journey → `ieltsjourney.html` (`#ieltsWrap`, tab `ieltsjourney`, **`js/pages/ielts-journey.js` = the former js/pages/course.js** — wherever
  the notes below say course.js / renderCourse / #courseWrap for the skills course, read ielts-journey.js / renderCourse / #ieltsWrap; +
  telegram.js, `css/ielts-journey.css`), 📚 Grammar Journey → `grammarjourney.html` (`#grammarWrap`, `renderGrammarJourney`, view in `grView`,
  `css/grammar-journey.css` — empty for now: everything Grammar draws is shared with Dictation), ✍️ Dictation Journey → `dictationjourney.html`
  (`#dictationWrap`, `renderDictationJourney`, view in `dcView`, `css/dictation-journey.css`). Shared: `js/pages/journey-shared.js`
  (`skResultsMap`, `skPlaceText`, `skShortDate`, `skCourseShownScroll`, `grUsedCodes`, `grClassStudents`, `grRosterSig`, `jrMakeRefresher`,
  the `jr*` lists, `jrShown`, `jrBackToCourseHtml`; `taCourseResultsChanged` calls every page's redraw added with `jrOnResultsChanged`) and
  `css/journeys.css`. Each journey's first view has "← Course"; Grammar/Dictation levels "← Grammar/Dictation Journey", a lesson/dictation
  "← <level name>". The top bar's 🗺️ Course stays lit on the three (`TA_JOURNEY_TABS`); quick search lists them. **`taLoadPageNow` now also
  adds a section's own stylesheets** (waits for them) when it opens in place. grammar.js / dictation.js refresh their class lists as soon as
  they load (any page). The CSS was moved out of css/style.css by a script (rules whose classes only the journeys use, in their order); after
  it every computed style in every view matched the old one, except four bold words' `font-family: 'Fredoka'`, dropped because
  `body.loom-studio *` (same weight, later) always beat it. **Mistake found 2026-11-24 (teacher: "why did you change this welcome board in
  dashboard"):** that first split also moved 8 app-wide rules whose `:is(…)`/`:where(…)` lists named one journey class among others (the
  Dashboard's `.hero-card`, the main buttons, the 44 px tap areas) — so the greeting got a card and buttons changed on every other page for a
  day. The split was redone: a rule moves only when every class in such a list is a journey's; then the computed styles of Dashboard,
  Create, My Exercises, Students, Statistics, Settings, Results and the sign-in screen (computer + phone) matched the version before the split.
  **When moving CSS between files, compare every page, not only the ones being changed.**
  **2026-11-24 (teacher): the Course page's cards have a Lucide icon (target / book-open / pen-line; the page title `lc-map`) and no texts under
  the titles; each lists its groups (IELTS, from the Students page) or levels (Grammar, Dictation — `CR_GRAMMAR_LEVELS` / `CR_DICTATION_LEVELS`
  in course.js, written out because the data files are 150–400 KB; a test compares them with the data; Grammar levels without lessons say
  "Soon"). A row opens `ieltsjourney.html?group=<id>` (that group's Journey, scrolled to the step to teach — `skShowPage`),
  `grammarjourney.html?level=<id>` (`grShowPage`) or `dictationjourney.html?level=<id>` (`dcShowPage`). The journeys' own "all groups" (the
  group cards with squares and ▶ Teach STEP — `skCardsHtml`, `skTeach`, `skTeachLabel` are gone) and "all levels" views (`grJourneyHtml`,
  `dcJourneyHtml`) are removed: with no group/level asked a page opens the last group (`ta_course_group`) / Beginner; the back buttons say
  "← Course". The journey pages' headings are an icon + title too. `tests/pages.spec.js` ("Course: icon cards …").
- **Skills Course (2026-11-04, teacher: replace the old Course with four skills)**: the old lesson Course (Block 1 lessons, slide
  editor, Teach mode, handouts, exam marks, `audio/course/`, `js/course-data.js`, `js/course-slides.js`, `ta_course_*`) is deleted.
  `course.html` + `js/pages/course.js`, tab `course` 🗺️. **Since 2026-11-05 (teacher) it opens on group cards** (`skCardsHtml`, one per
  Students-page group; none → "Add a group on the Students page"): name (its button covers the card), level chip (`skGroupLevel`: the
  level kept on the group itself (`level` in `ta_student_groups`, saved by `saveGroup` since 2026-11-05), else on its lessons in `ta_weekly_schedule`, "—" if none), 20 squares `.sk-stepbox` in rows of 10 (green done, red outline
  the step the group is on = first ready step not done from its start, grey skipped, dashed coming soon), ⭐ the students' average band,
  🐢 N behind, **▶ Teach STEP N** (`skTeach`; none left → "🎉 All ready steps done", or "🎉 All steps done" once every step is ready and done). **Start** (`skStartNo`): the teacher's choice "Starts at Step N" on the group page (`courseStart` on the group, `skSetStart`, 2026-11-07), else Beginner or no level → Step 1, any other level → Step 11; steps
  before are skipped (grey, still open). One `skResultsMap` for all cards; `skGroupStats(g, ctx)` works out everything per group.
  A card opens the **group page** (`skOpenGroup`, "← All groups", last group in `ta_course_group`) with tabs **🧭 Journey** / **📈 Progress**
  (`skShowTab`). Journey = the path Step 1 → … → Step 20 (`skPathHtml`; a winding snake on computers, straight down on phones ≤ 760 px)
  with **plain dots** (one per part the step has — no 🎧📖✍️🗣️, a step's first part isn't always Listening; the tooltip names the part);
  the step the group is on is singled out (`.sk-row.focus`: bigger node, pulsing ring, "👉 Teach this step"), Teach scrolls to it.
  Progress (`skProgressHtml`): a row per roster student — ⭐ average band (`skOverall` of their per-step Overalls), "N of M steps done"
  (M = ready steps with Listening/Reading/Writing from the start; done = a result in every such part), 20 squares coloured by their
  band in each step (`skBandColour`: b-good/b-mid/b-low); **behind** students first with 🐢 and the reason as tooltip — missed ≥ 2
  parts whose link was first copied for the group at least 2 days ago (`SK_MISSED_AFTER_DAYS`, the entry's `sentAt`; entries without one
  = sent long ago — right after a lesson nobody is behind yet), or average band < 5. A drawing reads `ta_skills_links` once (`ctx.links`
  from `skPathCtx`, passed down — never call `taSkillsLinks()` per dot). **All steps open, nothing locked**; steps without content are greyed "Coming soon". **Each step + skill has its own permanent link** the teacher sends to a group
  (from that group's page). **Steps (2026-11-05, "Level" → "Step" everywhere)**: content in `js/skills-data.js`,
  `TA_SKILLS.steps` = 20 entries `{id, no, stage, theme, emoji, listening?, reading?, writing?, speaking?}` — stable ids `b1…b10`
  (stage 'Beginner', Steps 1–10) then `e1…e10` ('Elementary', Steps 11–20); `no` = position, shown as "Step N". `e1…e8` = the old
  Levels 1–8 (audio unchanged), `e9`, `e10` stubs; `b1` has old Level 1's writing (About me) + speaking (Talk about yourself), `e1` a new
  writing ("An email to a new classmate", 50–70 words, 20 min) + speaking ("A person you met recently", 45 s); **`b1…b10` complete (2026-11-05) — so Steps 1–18 are complete, 19–20 (`e9`, `e10`) "Coming soon"**: very easy listenings
  (~2 min with the writing pauses, 10 one-word/number gaps — names, ages, numbers, colours, prices, days, o'clock times, phone
  numbers —, two spelled names each, `audio/skills/beg-<n>-listening.mp3`, entries 9–18 of `elementary-scripts.json`, so
  `… audio/skills 9` remakes Step 1, `… 14` Step 6), readings: see "Reading Journey" below (the old beginner readings are gone), writing 20–50 words / 10–15 min, Part 2 30–45 s (b1 keeps About me (25–35 words, 12 min, 3 simple points) + Talk about yourself (30 s); b6 Days & times, b7 Food,
  b8 Animals & pets, b9 My room, b10 My friend). A step with no part = "Coming soon". Use the ids, never the number, in links/keys/results. `TA_BETTER_WORDS` for the writing tips. **A dot is done** (`skDotState`) when at least half
  of the group's students (Students list, by ID) have a result for that step + skill (a group with no students: one result); Speaking
  (sends nothing) when the teacher copied its link for the group (`ta_skills_links["<groupId>|speaking|<stepId>"] = { sentAt }`, no My
  Exercises item). Dot tooltips say why ("2 of 3 students done", "Link sent 5 Nov"); a step with all its parts done shows ✓.
  **A step opens its page** (`skStepPageHtml`, `skOpenStep(id)`, "← <group> · Journey", not remembered): the four parts first, then the results table below them (teacher, 2026-11-05), inline
  (`skTableHtml`, ⬇️ Download picture; a ✍️ band opens the writing, `skViewWriting`; an empty state before any result); the parts
  (`.sk-part` — `.sk-card` belongs to the student page) with their done state, ▶️ Try (`skTry`, `&preview=1`, sends nothing) and 🔗 Copy link
  for <group> (`skCopyLink`). **No "View Results"/"Results table" buttons on the Course page** (one exercise's results: My Exercises).
- **Student page** `skill.html` + `js/skill-player.js` (`js/skill-bands.js` shared): link `skill.html?s=<listening|reading|writing|speaking>&st=<step id>&c=<code>`
  (`taSkillLink(skill, stepId, code)` in common.js; an old link's `lv=N` with no `st` opens `e<N>` — `taSkillStepId` turns a number into `e<N>`; speaking has no code, never expires, loads from GitHub Pages not Firebase). **Start card: ID only (teacher, 2026-11-15,
  approach C — no name box anywhere)** → Start shows a spinner (`.sk-spin`) while `skCheckStudent(id)` reads `class-<code>` (tried again
  until `__skCheckTimeoutMs || 20000`; can't read → "📶 We couldn't check your ID…", never let in) → on the list: **"Bu sizmi:" / <listed
  name> — <ID> / "Guruh:" / <group>** (`showConfirm`, the teacher's Uzbek; `group` is put on the list by Copy link since 2026-11-15 —
  older lists have none and the "Guruh" lines are left out) with **Ha** (→ `skBeginChecks`: kept answers, "already done", the part
  before → the exercise; a problem → back to the start card with the message) and **Yo'q (boshqa ID kiritish)** (`skNotMe`: empty ID box,
  remembered ID forgotten); not on the list → "This ID is not on your teacher's list"; **no list** (a link copied before 2026-11-09 and
  not copied again) → straight in, the result has the ID and `name: ''` (the teacher's page matches by ID). `skNameFits` is no longer
  used on Start. `tests/course-id-check.spec.js` (`passIdCheck` in tests/support/app.js presses Ha in other tests). The code is checked. Listening: audio + 10 gaps, Submit → ✅/❌, score, 10 useful words, **Analyze >** = transcript with the
  answer lines marked. Reading: text + any number of questions (elementary: 15 — 5 T/F/NG, 5 gaps, 5 a/b/c; types `tfng`, `tf` = True/False for beginner steps, `gap`, `choose`), same flow. Writing: topic + 3 points, timer (submits by
  itself), word counter, Submit → the writing is saved and put on the AI helper's waiting list (until 2026-11-12: LanguageTool + better words at Submit); the text + the clock's start are kept as the student types
(`ta_skill_draft|<code>|<stepId>`, `{text, startedAt, id}`, the page's own key; not in preview; opened from an old `lv=N` link, a draft under the old key `…|<N>` is moved to it) so a reload — phones reload background
tabs — brings them back with the clock going on (time already up → sent at once); cleared once sent. **Speaking is practice only**: topic words, simple questions, a Part 2 card
  with timers — no microphone, nothing sent, no ID screen. One result per Submit: record id from `skResultId`, `setDoc` with timeouts,
  "Send again" on failure; result `type` 'Listening course' / 'Reading course' / 'Writing course' with `code, name, studentId, step, stepNo, skill,
  correct, total, score, band` (writing, since 2026-11-12: `text, words, minWords, maxWords, asked, timeSeconds` — no `band`, `mistakes`,
  `mistakeList` or `grammarChecked`; older writings may still carry them), `builtAt`
  (= the Submit time, same as `date`: a page opened before "Delete all results" and sent after it counts), `submittedAt`. Preview sends nothing. Results sent before steps carry `level: n` and no `step`; they belong to the step by their code (kept per step in `ta_skills_links`).
- **Teacher's side**: first Copy link for step + skill + group only keeps a fresh code (`skEnsureCode` in course.js) as `{ code, sentAt }` in
  `ta_skills_links` under "<groupId>|<skill>|<stepId>" (`taSkillLinkKey`) — **no My Exercises item since 2026-11-05** (teacher). Older
  entries have `{uid, code}` and their "… course" items are **hidden** in My Exercises (list, type chips, counts — `taIsSkillCourseItem`;
  not deleted). Old keys ended in the level number ("g1|reading|3"): `taSkillsLinks()` hands them out as "…|e3", `taSaveSkillsLinks`
  writes the new form, and Copy link rewrites old keys (`taSkillsLinksMigrate`); codes never change, so sent links and results stay. When an old
  and a new key hold the same slot with different codes, the new one wins and the old code is kept in its `alsoCodes` (`taSkillsEntryCodes`,
  `skCodesFor`): both codes load (firebase.js also reads the raw stored object) and both count in dots, Progress and the table. `firebase.js` loads the codes
  from `ta_skills_links`; `isExpiredResult` falls back to the date for " course" types; the results table uses `isExpiredResult` too (`skResultsMap`, one
read per drawing; the hidden/preloaded Course panel isn't redrawn). Listening/Reading bands are always worked out from correct/total
(a result's own `band` is ignored); writing bands (estimate and teacher's mark) are kept to 1–9. (Top 5, which left the course out, was removed 2026-11-15.) CSV: a
writing's band goes in "Other result". Results for writing: `viewSkillWriting` (text, words,
  time, mistakes, a band box). **The teacher's mark wins everywhere**: `ta_skills_marks` keyed "<code>|<studentId>". Both keys are synced and
  in the backup. **Results table** per step + group, on the step page (`skTableRows`, `skTableHtml`, PNG by `skDrawTablePng`): ranked by Overall (equal places
  share a number, medals), 🎧 📖 ✍️ bands with raw scores, best try per skill, a missing skill "—", footer average.
- **Fairer writing check + one try + forgiving IDs (teacher, 2026-11-09)**: only real mistakes count (`skCountsAsMistake` in
  skill-bands.js — not extra spaces, American/British spelling, or spelling "mistakes" in capitalised words = names; old results
  are filtered the same way when shown, `skWritingMistakes`); each mistake is saved with its position `at` (+ `rule`), and Loom
  finds older ones as whole words (`skFindMistake` — before, "i" was marked inside "pencils"); `skWritingBand(…, maxWords)` (removed 2026-11-12 — bands now come from the AI, see below): more words
  than asked add half a band (teacher: never lower it for writing more). Old writings keep the band they were sent with (the teacher can Save band). Writing words:
  ~60 at Step 1 → ~200 at Step 18 (±10; minutes ≥ ~7 words a minute). **One try per course exercise**: on Start, `skAlreadyDone`
  checks the database (code + studentId, code + name in [typed, Capitalised, lower]) → `showAlreadyDone` ("You have already done
  this …", the result) — since 2026-11-13 only the database decides (see "Answers that didn't arrive"); a failed check → "check the internet";
  preview never blocked. Create-page exercise files are unchanged. **IDs**: `taIdKey` (common.js) — case, spaces/dots/dashes,
  a leading "ID"/"№"/"#", leading zeros, full-width digits and Cyrillic look-alikes don't matter; used by `taRosterIndex` /
  `rosterStudentForId` / `rosterStudentForResult` (a swapped name/ID box matches too); it lives in skill-bands.js (the student page uses it).
  **Only the group's students can start (teacher, 2026-11-09)**: every Copy link (not Speaking) also writes `class-<code>` =
  `{ code: 'TAUSER', type: 'TA_SYNC:CLASS', title: code, data: JSON [{h, n}] }` (`taPublishClassList` in firebase.js, delete then
  create; h = `skClassHash(code, id)` = first 24 hex of sha256("<code>|<taIdKey(id)>"), so IDs can't be read from the database;
  names are). On Start, `skCheckStudent` (skill-player.js): the typed ID's hash must be on the list ("This ID is not on your
  teacher's list…") and the typed name must fit that student (`skNameFits`: one word of 3+ letters, or its start — "Mohlaroy" fits
  "Yuldasheva Mohlaroy"; else "This ID belongs to another student…"); the result carries the listed name. No list (links copied
  before 2026-11-09 until Copy link is pressed again; a group with no students) or no internet → let in. `tests/course-fairness.spec.js`.
- **Reading Journey (teacher, 2026-11-09 — replaces all earlier readings)**: 20 readings, source `docs/reading-journey.json` (what the
  teacher approved; `docs/reading-journey.md` is the readable copy with the answer key), put into `js/skills-data.js` by
  `node tools/build-readings.js` (edit the JSON, run the tool — never edit the readings in skills-data.js by hand). Texts grow
  from ~185 words (Step 1, the teacher's "A Day in My Life") to ~600 (Step 20); Steps 1–10: 5 `tf` + 5 `open` (odd steps) or
  5 `tf` + 5 `gap` (even); Steps 11–20: 5 `tfng` (one Not given) + 5 `gap` + 5 `open` = 15. **`open`** = a WH-question with a text
  box, right when the answer has one of its main words (`keys`; `skOpenRight` in skill-bands.js: case/accents/commas in numbers
  don't matter, a key ≥ 3 letters matches the start of a word, short keys/digits the whole word, several words = a phrase).
  Words: the teacher's 10 with `uz` + an emoji + `ex` (the text's sentence, found by the tool). After Submit: the words, Analyze,
  then a **Retelling** reminder card (`retell` + "Try to use at least 5 vocabulary items from the text." — nothing typed or sent).
  `tests/reading-journey.spec.js`.
- **Writing Journey (teacher, 2026-11-09 — replaces all earlier writings)**: 20 tasks, source `docs/writing-journey.json`
  (`docs/writing-journey.md` readable; spec `docs/superpowers/specs/2026-11-09-writing-journey-design.md`), put into
  `js/skills-data.js` by `node tools/build-writings.js` (never edit them by hand): `writing { topic, instruction, words[{w, uz}] (8–10
  asked words — the student must use all; ticked live, `skAskedWords` in skill-bands.js accepts other forms), minWords, maxWords, minutes }`
  (1 My Daily Routine 80–100/15 … 20 My Favourite Season 120–150/25). Steps 19–20 now have Reading + Writing. **AI check (since 2026-11-12 not at Submit)**:
  the student's page saves the writing and, once saved, puts it on the helper's waiting list (job `queue`, `tools/ai-worker.js`); the helper checks it later →
  JSON `scores {grammar 0–3, vocabulary 0–2, structure 0–2, task 0–2}`, `mistakes[{wrong,right,why}]`, `better[{word,instead,why}]`, `tips[3]`;
  Loom's band = `skWritingAiBand` (sum, −0.5 only when under the minimum, 1–9, nearest 0.5). Feedback order: score /9 · word count · grammar ·
  better words · asked words · 3 tips. The result has `asked` but no `band`/`ai`; Loom keeps the feedback per writing in `ta_skills_ai[<result id>]`
  (synced, in the backup) — see "Writing AI feedback kept per writing" below. "🤖 Check now" in the teacher's writing window (`skCheckWritingNow`)
  only fetches feedback; it never writes a mark. **After changing the worker, the teacher must
  paste it into Cloudflare again** (`/status` shows its version). `tests/writing-journey.spec.js`.
- **Listening Journey (teacher, 2026-11-10 — replaces all earlier listenings and their recordings)**: 20 recordings
  `audio/skills/listen-step-<N>.mp3` (2–5 min; Kokoro, made the way below from `audio/skills/listening-journey-scripts.json` — one
  voice per speaker: af_heart, af_bella, af_nicole, am_michael, am_puck, am_fenrir; spelled names slow, "Olivia. That's O, L, …";
  phone numbers digit by digit, twice). The teacher's files: `docs/listening-journey-steps-1-7.md`, `…-8-20.md` (scripts, questions,
  answer key for 8–20; the 1–7 key was worked out from the scripts). `docs/listening-journey-transcripts.json` (by
  `tools/listening-transcripts.py`) + `docs/listening-journey-questions.json` (questions, answers, and a few words of the script that
  hold each answer) → `node tools/build-listenings.js` writes each step's `listening` (never edit it in skills-data.js). Questions
  have types like Reading — `choose` (a–d; matching too), `tf`, `gap` (a spelled name counts letter by letter: `skMark`), `open`
  (keys) — and `sec` = the teacher's heading for the group; counts 10 → 20 (the teacher's plan). No word list after Submit (the
  teacher gave none), Analyze shows the paragraphs with the speaker's name (`who`, `man`). 4 of the teacher's questions had no
  answer in the script and were changed (Step 8 Q4, Q9; Step 10 Q14; Step 14 Q12); Step 11 Q15 asks for one farm animal, Step 18
  Q19 is about Jack only. The scripts keep a few non-English names/words the teacher wrote (plov, Uzbekistan, Layla Karim, Yusuf):
  the "only English" test skips the listenings. The old listenings (beg-/elem- mp3s, `elementary-scripts.json`) were removed;
  where notes below mention them, read `listening-journey-scripts.json` / `listen-step-<N>.mp3`. `tests/listening-journey.spec.js`.
- **Course fixes (teacher, 2026-11-12)**: (1) the "✅ N students finished exercises" note (`getUncheckedCompletions`) leaves out
  results of type "… course". (2) **One after another — removed 2026-11-23** (teacher: "delete the whole function that student can't do step 8 until they finish
  step 7"): any step and any part, in any order. Copy link and the refresher (`skRefreshLists`) put lists online with no `prev`
  (`taPublishClassList`'s third argument is ignored); lists already online with a `prev` are put online again without it on the next
  refresh; the student page never reads `prev` (`skPrevDone`, `skPrevPart`, `skNextPart`, `taReadClassList`, the "Oldingi … tugatilmagan"
  warning are gone). `window.skLoadDb()` waits for the database in tests. (3) **Replaced 2026-11-12 (the free check, `skBasicGrammar` and `skMergeMatches` are deleted; `aiError` is now shown from the queue):** Writing: Loom's own grammar rules `skBasicGrammar` (skill-bands.js) — "I/he/she/we/they +
  -ing" without am/is/are, "I/you/we/they + goes/has…", "he/she/it + go/play…" (not after does/can/will/to…) — added to the free
  check's list at Submit (`skMergeMatches`) and to older writings when shown (`skWritingMistakes`); a missing-space mistake is shown
  with its word ("Yusuf.I → Yusuf. I", `skMistakeShown`); `aiError` = why the AI check didn't run, shown in the teacher's window.
  `tests/course-order.spec.js`.
- **Writing AI feedback kept per writing + safety net (2026-11-12)**: a writing's AI feedback is `ta_skills_ai[<result __id>]` (older: the
  result's own `ai`, or the old "<code>|<id>" key — `skAiFor`); its band is worked out from the scores (`skWritingBandFor`: teacher's mark → AI →
  an old writing's own `band` → none). A writing with text and none of these is **waiting** (`skWritingPending`): the results table shows ⏳
  (`skTableRows` keeps `{ band: null, pending: true }`; no ⏳ in averages). `taWritingAiSync` (common.js; `taWritingAiSyncSoon` is called from
  firebase.js when results change, 5 s debounce) asks the helper `feedback` for every course writing without feedback (60 at a time, each at
  most once per 10 min, in memory) — done → kept, unknown → `queue` (never for empty text), waiting → tries/reason for the writing's window
  (`.sk-wv-wait`, "🤖 Check now" = `skCheckWritingNow`, job `check`, writes **no** mark). `tests/writing-queue.spec.js`.
- **Writings checked later + results link (teacher, 2026-11-12)**: Submit never waits for a check. The student page saves the writing
  (no band) and, once it is saved, sends it to the helper's waiting list (job `queue`, KV `q:<id>`); the helper's timer (Cron every 5 minutes → `runQueue`,
  the 5 oldest writings that are due; a Google 429 or a refused key (401/403, or 400 "API key") stops the run without writing anything; any other
  failure keeps the writing with tries + reason and **backs off**: due again after 5 min × 2^(tries−1), at most 6 h — `next` in the KV metadata — so a
  few broken writings never block the rest) writes the feedback (KV `f:<id>`). **The worker reads the writing itself from Firestore** (REST, the
  public key, `results/<id>` must be `type: 'Writing course'`; its `text`, `minWords`, `maxWords`, `asked` used+missing — the request's copy is
  never trusted; only topic/instruction come from the request): not there / not a writing → 404; database unreachable → `queue` keeps the
  request's copy marked `unverified` and the timer reads the record before checking (drops it if it isn't a writing), `check` answers an error.
  `queue` never overwrites a waiting writing. `/status` keeps its waiting count for 60 s.
  **Generous check (teacher, 2026-11-13: "too strict — make it a little generous to motivate students"; worker `2026-11-13b`)**: the AI's
  rules are the teacher's "Generous Examiner" — never hunt for mistakes, no double deduction, meaning over accuracy, simple English is
  fine, small spelling/punctuation slips barely count, unsure → no deduction — and their score guide (excellent 9 · good, a few minor
  mistakes 8–8.5 · understandable, some grammar mistakes 7–7.5 · several mistakes but task done 6–6.5 · hard to understand or incomplete
  ≤ 5); the AI picks the level first, then parts that add up to it. At most 5 mistakes (`mistakes` sliced to 5). Two new parts in the
  feedback: `praise` (2–3, "⭐ What you did well", shown first, `.sk-wv-praise`) and `betterVersion` (the student's writing rewritten a
  little better at their level, "✨ Better version", last, `.sk-wv-betterv`) — in the teacher's writing window (`skAiFeedbackHtml`) and on
  the results link (`feedbackHtml` in results-link.js); feedback from before has neither and is shown as it was. Writings already checked
  **keep their scores** (teacher's choice — no re-check). The −0.5 under the minimum and the teacher's mark winning are unchanged. The Origin check is not protection (any script can send
  any Origin). Loom asks `feedback` (`taWritingAiSync`, also every 10 minutes while anything waits) and keeps it in `ta_skills_ai` (read and parsed
  once and kept — `skAiStore`; written only with `skAiSave`, which re-reads and merges; dropped on `storage` events and when sync puts a copy,
  `taStoreChanged` from js/sync.js `setLocal`); a missing one is queued again (safety net). **A blank writing** (no text, no mark) counts as band 1
  (`skWritingBandFor`, and on the link). **On the first open after the new worker is deployed, the safety net queues the backlog of all older
  writings** — that uses KV writes and Gemini's quota for a day or two, and old writings' bands change to the AI's as they are checked. **Gemini's
  free quota is shared with the robot chat** (a busy checking day can make the robot answer from the saved FAQ).
  **Results link**: "🔗 Share results link" on a step's page makes a token in `ta_skills_shares` (synced, in the backup) and the record
  `share-<token>` (`TA_SYNC:SHARE`, delete + create) → `results-link.html?r=<token>` (`js/results-link.js`): live bands from `feedback`, ⏳ while waiting
  (asks again only about writings the helper says are waiting: after `__rlPollMs || 60000` ms, then 2×, 4× … at most 10 min, not while the tab
  is hidden, for an hour at most — `__rlPollForMs`), tap a writing band → its AI feedback (the helper's, else `w.ai` = the feedback Loom had when the
  link was shared, `skShareData`); the helper doesn't know it and there's none → "No AI feedback for this writing yet." with the text and band. **Anyone with the link can read the writings on it** (teacher's choice).
  **Cloudflare, done once by the teacher**: create a KV namespace `loom-writings` and bind it to the worker as `LOOM_KV`; add a Cron Trigger
  `*/5 * * * *`; paste `tools/ai-worker.js` and Deploy; `/status` must show version `2026-11-24a` (was `2026-11-13b` before the Telegram bot) and `kv: true` (also `running`, `keySaved`, `waiting`, `jobs`).
  Limits per IP per minute: queue 30, feedback 60, check 10, chat 8, writing 40. **KV free plan: about 1 000 writes and 1 000 lists a day** (the timer
  uses 288 lists); busy days can run out → writings just wait. `tests/ai-queue.spec.js`, `tests/results-link.spec.js`.
- **Answers that didn't arrive (teacher, 2026-11-13: "students send me screenshots that they completed listening, but the system
  says they haven't")**: the student page shows the score at Submit, before the save; when the save failed (weak internet) or the
  page was closed while sending, the student had a score but Loom had nothing (Step 5 Apex: 5 of 25 on the list had no Listening
  answers, all 20 saved ones matched the list), the phone's "done" note (`ta_skill_done`) said "already done", and the next part
  said "Oldingi … tugatilmagan" — stuck. Now every Submit keeps its answers on the phone (`ta_skill_unsent`, `{ <record id>: payload }`,
  the page's own key, 30 days) until the save is confirmed (`keepUnsent`/`forgetUnsent`); any course link sends them again when it
  opens (`skSendKept`, Start waits ≤ 15 s for it before the checks); the same link with kept answers sends them and shows "already
  done", or, still not sent, "📤 Your answers haven't reached your teacher yet" + "📤 Send my answers". **"Already done" only when the
  answers are in the database** (teacher, same day): the phone's "done" note (`ta_skill_done`, `markDone`) is gone; the database can't be
  asked → "📶 We couldn't check your answers — check the internet and press Start again" (teacher's choice — never let in on a guess).
  `tests/course-unsent.spec.js`.
- **Analysis mode (teacher, 2026-11-20)**: a finished Listening/Reading link (answers in the database, or kept on the phone) shows
  "Bu mashqni allaqachon tugatgansiz" (`.sk-done-card`, still with "You have already done this …") and the page from after Submit,
  rebuilt from the result's `answers` (`showReview` in skill-player.js, marking shared with Submit via `markQuestions`): own answers,
  right answers, score, words, Analyze, Retelling — locked, **no recording player, nothing sent**. Answers whose `q` texts no longer
  match today's questions (Listening 8–20 rewritten 2026-11-13) → a plain list (`.sk-old-answers`). No `answers` → the old plain card.
  Leaving before Submit still starts the exercise afresh (typed answers not kept). `tests/course-analysis.spec.js`.
- **Not finished (teacher, 2026-11-13)**: under a step's results table (`skMissingHtml` in course.js) "🚫 Not finished — <group> (N)": the
  group's students who haven't done every part of the step **whose link was sent** (Listening/Reading/Writing; Speaking sends nothing) — any
  result counts as done (a writing waiting for the AI too), matched like the dots — each with the parts still to do, most missing first
  (`skMissingRows`); nothing sent / no students → no list; everyone done → "🎉 Everyone has finished". "📋 Copy list" (`skCopyMissing`) copies
  "Step 5 · Free Time — Apex / Not finished yet: / 1. Name — Reading, Writing" (the teacher's choice). `tests/course-missing.spec.js`.
  Below it, "❓ Not on your Students list (N)" (`skUnlistedRows`, 2026-11-14): answers of the step's sent parts whose ID matches no
  student (a new student, or a wrong ID on a link without the class check) — typed name, ID and parts, so the teacher can add them.
  An answer saved again under the right ID carries `correctedFrom` = the old record's id, and the old one is left out of this box
  (the lock forbids deleting it without the teacher's sign-in; 2026-11-14 Muhlisa A.'s Step 4 Listening + Writing, typed 1415 → 90613).
- **"Already done" though not done, and the reverse (teacher, 2026-11-14)** — what the database showed for Steps 4–5 (Apex): three
  Step 4 writings with **0 words**, sent 21–63 min after the page opened — the writing clock goes on while the page is closed, and a
  student who came back after it ran out had an empty writing sent at once → "already done" without writing; one student's answers came
  with an ID not on the list (old links without a class list) → counted for nobody. Fixes in js/skill-player.js: **the time runs out
  with nothing written → nothing is sent** (`skNothingWritten`: "Time's up — nothing was written" + ✍️ Start again, a fresh clock);
  **an empty writing in the database doesn't count as done** (`skBlankWriting`) so those students can write it; the one-try check and
  kept answers match **the same ID, or the same name only when the result has no ID** (`skSameStudent` — a "Mubina" with another ID is
  someone else; with a class list the names are the listed ones anyway); **"already done" shows whose answers** (name · ID) with
  "Not you? Write your own name and ID" (`skNotMe` forgets the phone's remembered name + ID — on a shared phone the next student could
  start as the first). (The "part before" check, `skPrevDone`, was removed 2026-11-23.)
  `tests/course-done-check.spec.js`.
- **Listening Steps 8–20 rewritten (teacher, 2026-11-13: "listening is a little weird" — up to 15 spelled words, 5 named people,
  questions jumping back and forth, six temperatures in a row)**: the teacher's rules — **1–2 spelled words** (the first is Question 1,
  a second Question 5 or later; one word each, never a two-word name), **1 spelled number** (a phone number said digit by digit, read
  back once), every other answer easy, **questions in recording order** (3–4 blocks, each one type, each the next part of the
  recording), **no look-alikes** (at most one price / clock time / temperature / date; no fact asked twice), **≤ 2 named people**
  (others by role: "my uncle", "the reporter in Tokyo"), same events, same question counts. Source: `docs/listening-journey-steps-8-20-v2.md`
  (a step there replaces the old file's — `tools/listening-transcripts.py` reads it last); questions JSON entries have `inOrder: true`
  (the build tool refuses out-of-order questions), `names`, `audioV` (the mp3's `?v=`); keep the questions file's one-question-per-line
  layout with `python3 tools/format-listening-questions.py`. `tests/listening-rules.spec.js` checks every rule for Steps 8–20.
  Spec/plan: `docs/superpowers/specs/2026-11-13-listening-journey-8-20-rewrite-design.md`, `docs/superpowers/plans/…-rewrite.md`.
  **Voices**: Step 8 Kokoro (as before); **Steps 9–20 VoiceStudio's OmniVoice** (teacher's choice, "Energetic Male") —
  `tools/make-omnivoice-audio.py` for scripts entries with `"engine": "omnivoice"` (the Kokoro tool skips them): each voice designed once
  from `voices` (Energetic Male = `"male, young adult, high pitch"` seed 4 — other seeds of that setting sounded higher than a woman;
  women `"female, young adult, moderate pitch"` seed 1 / `"female, middle-aged, moderate pitch"`; a second man `"male, middle-aged, low
  pitch"`), every line cloned from it and checked by Whisper; **the first spelled word slow, letter by letter (~1.3 s apart), the second
  in one go** (the teacher's choice after hearing Step 9); clips kept in `OMNIVOICE_CACHE`, so a rerun only remakes what changed
  (~45 s per clip on this CPU, ~40 min per step). Setup: venv with torch/transformers≥5.10/pydub/audioop-lts/sherpa-onnx + a clone of
  github.com/debpalash/voicestudio; the model `k2-fsa/OmniVoice` downloads from Hugging Face (the environment allows huggingface.co,
  us.aws.cdn.hf.co and the xethub/cdn-lfs hosts). **Licence: OmniVoice's weights are CC-BY-NC (non-commercial)** — the teacher was told.
  **Time to write (teacher, 2026-11-14: "in this text there are 3 or 4 answers… students should have a time to write the answer… after
  one question speakers should speak about other things… like IELTS Part 1")**: after each answer the speakers talk about things that
  aren't asked — **at least 35 words from one answer to the next** (`"spaced": true` in the questions JSON; the build tool refuses a
  closer pair, `MIN_GAP`; `tests/listening-rules.spec.js` checks it) — and each step has **1–2 gentle traps** (a speaker says one thing,
  then the right one: "the app says minus five, but the thermometer says minus three"; listed under "Traps:" in the v2 file; never in a
  True/False question). Same stories and questions as 2026-11-13, so the recordings are longer: ~700–950 words, 4–7 minutes.
- **Step names (teacher, 2026-11-10: "rename them")**: each step's `theme` + `emoji` = its Speaking Journey topic (1 Daily Routine ⏰ …
  20 Weather & Seasons ☀️), so the map matches the four parts; older names in the notes above ("Hello!", "Meeting people"…) are gone.
  Results sent before keep the old name in their `title`.
- **Grammar Journey (teacher, 2026-11-16)**: a fifth part of the Course, under the group cards on the Course page (`js/pages/grammar.js`; 7 levels; Beginner's 15
  lessons g1–g15, Elementary's 17 lessons g16–g32 and Pre-Intermediate's 18 lessons g33–g50 (2026-11-16) are written). Source `docs/grammar-journey.json` → `node tools/build-grammar.js` → `js/grammar-data.js` (`TA_GRAMMAR`) + `docs/grammar-journey.md` —
  edit the JSON and run the tool, never edit grammar-data.js by hand. A lesson = 3 chunks (learn cards with the Uzbek line, then practise questions with a hint after a wrong
  answer) and a 20-question test (g2–g15: 4 questions from earlier lessons). Student page: `skill.html?s=grammar&gl=<gN>&c=<code>` (`js/grammar-player.js`, `window.GR`,
  branches in js/skill-player.js; same ID check + "Bu sizmi"). **Only the first test Submit is sent** (`type: 'Grammar course'`, `code, name, studentId, skill 'grammar',
  lesson, lessonNo, level, title, correct, total 20, score, timeSeconds, timeDisplay, answers[{given,right,ok}], date, builtAt`); retakes send nothing. Progress is kept on
  the phone in `ta_grammar_draft|<code>` = `{ v, lesson, studentId, chunk, stage, q, answers, activeMs, at }`; **time counts only while the page is visible and touched in
  the last 5 minutes** (`activeMs`). Teacher: one permanent link per lesson, `ta_grammar_links = { <lessonId>: { code, sentAt, rosterSig } }` (synced, in the backup;
  firebase.js loads its codes); the lesson page has a group filter, a results table (first try, current group), "🚫 Not finished" + "📋 Copy list", "❓ Not on your Students
  list". Class list entries are `{h, n, g}` (`g` = group name, shown as "Guruh"); `grRefreshLists()` publishes the lists again when the roster changes (Course draw,
  savePointsRoster/saveStudentGroups, `taStoreChanged`, `storage`; 5 s debounce; retry after 30 s, 3 times). Tests: `tests/grammar-content.spec.js`,
  `grammar-player.spec.js`, `grammar-teacher.spec.js`.
  **Easy Uzbek explanations (teacher, 2026-11-22: "explain it in a very easy way… life examples"; Lesson 1, then "yes change lesson 2-15")**: every
  Beginner part has `story` — Uzbek lines from a child's day that compare with Uzbek (-man → am, u → he/she/it, -lar → -s, -ma → don't, -mi → Do…?),
  shown first on the learn card as "🧒 Oddiy qilib aytganda" (`.gr-story`; `**word**` bold, "• " list lines); Uzbek is allowed only in `uz` and `story`.
  Lesson 1's rules and examples were made simpler too (v 2). Elementary and Pre-Intermediate have no story yet.
  Raise a lesson's `v` in docs/grammar-journey.json whenever its questions change after links were sent (old drafts then start again). Grammar CSS for the teacher's side is scoped under `#courseWrap` (skill.html also loads css/style.css).
- **Dictation Journey (teacher, 2026-11-19)**: a sixth part of the Course, under the Grammar Journey (`js/pages/dictation.js`; 5 levels × 20 dictations, 711 sentences).
  **Rebuilt 2026-11-21 (teacher: "make dictation difficult")**: kept the last 5 Beginner (d16–20), last 10 Elementary (d31–40), last 10 Pre-intermediate
  (d51–60), last 5 Intermediate (d76–80) and all 20 Upper (d81–100) of the first 100, and added the teacher's "50 Progressive Transcripts" (80 → 200 words)
  as d101–d150. Levels now: Beginner d16–20, d31–40, d51–55 · Elementary d56–60, d76–80, d81–90 · Pre-intermediate d91–100, d101–110 · Intermediate
  d111–130 · Upper d131–150. **Ids are fixed** (they name the recordings and links; "## Dictation N" in the md = id dN); the app shows each one's place
  (`no`, 1–100: "Dictation 1" is d16). The other 50 (and their recordings) were deleted — links already sent for them say "This dictation doesn't exist"
  and their results no longer show. `tests/dictation-content.spec.js` checks the layout; the player/teacher tests use the old "My Name" as a stand-in d1.
  Source `docs/dictation-journey.md` (5 "# Level N — Name" headings, 20 passages under each) → `node tools/build-dictations.js` → `js/dictation-data.js` (`TA_DICTATION`) — never edit it by hand. Sentences are split the way
  `tools/make-dictation-audio.py` splits them (keep the two in step; `tests/dictation-content.spec.js` compares them). Audio: `audio/dictation/dN-s<k>.mp3` (one per sentence) +
  `dN.mp3` (the whole passage, the teacher's ▶ Play), made by `tools/make-dictation-audio.py` with OmniVoice "Energetic Male" (instruct "male, young adult, high pitch", seed 4,
  speed 0.9, 1.2 s gaps; numbers said in words by `spoken()`; each clip checked with Whisper). The student page is `skill.html?s=dictation&dl=dN&c=<code>` (`js/dictation-player.js`, same ID
  check + "Bu sizmi"): one sentence at a time plays by itself, ▶ Play again / 🐢 slower, the student types, Check marks mistakes and can try again, or skips; `DC.prime` unlocks the audio on
  iPhone inside the "Ha" tap; `DC_SHOW_ANSWER` switches showing the right words in green after a wrong try (on — teacher, 2026-11-20: keep it); on phones the marks sit above the keyboard. Checker `js/dictation-check.js`
  `dcCheck`: words only (case, punctuation, spacing don't matter); numbers either way ("13" = "thirteen"); ordinals and cardinals stay different outside dates; "o'clock" is required when the
  passage writes it; Doctor = Dr, Mister = Mr; joined hyphen words ("wellbeing" = "well-being"; "well known" = "well-known" for the space form). **Only the first run is sent** (`type: 'Dictation course'`, `code, name, studentId, skill 'dictation',
  dictation, dictationNo, level, title, sentences[{first, tries, skipped, ok}], total, correctFirst, score, skips, timeSeconds, timeDisplay, date, builtAt`); progress is kept on the phone
  until the save is confirmed, like the other course exercises. Teacher: one permanent link per dictation for every group, `ta_dictation_links = { <dN>: { code, sentAt, rosterSig } }`
  (synced, in the backup; firebase.js loads its codes); the dictation's page has a group filter, a results table (first run; a row shows what the student wrote, marked), "🚫 Not finished" +
  "📋 Copy list", "❓ Not on your Students list". The class lists follow the Students list through the Grammar refresher (`jrMakeRefresher` in grammar.js, shared `jr*` helpers); Copy link
  with an empty Students list never publishes over a list already online (also Grammar's). The teacher's ▶ stops when she leaves the page. **Changing a passage's text after links were sent
  re-marks old answers against the new text** (results keep no per-item version). Tests: `dictation-content`, `dictation-check`, `dictation-player`, `dictation-teacher` (`.spec.js`);
  the "all 100 recorded" test runs with `DC_ALL_AUDIO=1`. **All 100 are recorded (2026-11-21, 711 sentences)**; recording them took ~11 h of an active session
  (the container is switched off when the chat is idle, which stops `make-dictation-audio.py`; restart it with the ids still missing — finished clips are cached;
  while recording, pause the recorder during tests, or the "`recorded` matches" test races a file that appears half-way).
  **Look (teacher, 2026-11-20 — a mock-up)**: "SENTENCE **1 of 7**" (orange) + a dot per sentence (done/now orange), an orange ✓ in Check;
  a right sentence = a cream → green banner with a round green ✓ and the sentence (`.dc-right`, `.dc-tick`; no "Right!" text). css/skill-air.css.
  **"Recording…" guard**: `tools/build-dictations.js` writes `recorded: true|false` per item from `audio/dictation/dN.mp3` existing (the whole passage — the recording tool writes it last).
  An unrecorded item shows "🎙 Recording…" (muted) instead of ▶ Play / ▶️ Try / 🔗 Copy link, its level card counts only recorded ones ("12 ready · 20 dictations"), and its
  student link says "🎙 This dictation isn't ready yet — ask your teacher." **After recording more: run the build tool, `npm run stamp`, commit audio + data.**
- **Telegram bot (teacher, 2026-11-23: "connect telegram bot with loom … warn students who don't finish exercise yet and results
  too"; chose: into each group's Telegram chat, automatically every day)** — the bot lives in the Cloudflare helper (`tools/ai-worker.js`,
  version `2026-11-24a`: `runTelegram` in `scheduled`, the webhook `POST /tg/update`, jobs `tg-setup` / `tg-status` / `tg-test`). Loom: a
  "📨 Telegram" box on a group's Course page (`js/pages/telegram.js`, `skTgBoxHtml` called from `skGroupPageHtml`): Set up Telegram makes an
  8-letter connect code, kept in `ta_telegram[groupId] = { code, hour, on, sig }` (synced, in the backup); 🔌 Connect the bot (once, sets the
  webhook), "/connect CODE" to send in the class chat (📋 Copy), **the days** (Mo … Su buttons, `days` = JS weekdays, 0 = Sunday; new
  setups Mon–Sat; an entry without `days` = every day — teacher, same day: "it should not send messages every day") + the hour (15–21,
  Tashkent) + On, 📨 Send today's message now, Stop Telegram. **Each group is its own message** (two groups can share one chat: send both
  /connect lines there). Loom puts the group's plan online as `tg-<hash>` (`taPublishTgPlan` in firebase.js, `TA_SYNC:TG`, data `{ v, group, hour, days, on,
  parts: [{ label 'Step 5 · Reading', codes, sentAt }], links: [{ label 'Step 5', url, sentAt }] }` = its Listening/Reading/Writing links sent
  in the last 21 days, and each of those steps' **results link** — the same page as "🔗 Share results link" (`skShareToken`); `tgSyncNow` also
  puts that page's table online again whenever it changed (`taPublishShare`, `shares[step]` = the table's sig), so it is as fresh as the last
  time Loom was open; the helper only accepts `https://baxod1rovvf.github.io/teachers_assistant/results-link.html?r=<16 hex>` links) whenever it changes
  (`skTgSyncSoon` from renderCourse — Copy link redraws; waits for sync). hash = sha256("loom-tg|CODE") first 24 hex — **the code never goes
  online**, so nobody can connect another chat. The helper, in the first 15 minutes of each hour from 06:00 (≈50 database reads a day per
  group), reads the plans; at a plan's hour on one of its days (on, connected, not sent today — KV `tgsent:<hash>:<date>`) it posts one message: "🏆 New results"
  since the last post (KV `tglast:<hash>`; names from the class list by scrambled ID, Listening/Reading bands like skBand, writings from KV
  `f:<id>` like skWritingAiBand, else ⏳) and "⏰ Not finished yet" for parts sent in the last 7 days (most missing first; a student with old IDs
  once), or "🎉 Everyone has finished", then "📊 Results" with the links of the steps sent in the last 7 days. `tgIdKey`/`tgClassHash`/`tgBand` are copies of skill-bands.js (`tests/telegram.spec.js` compares them).
  **Setup by the teacher (once)**: @BotFather → /newbot → token → Cloudflare: the worker's secret `TELEGRAM_BOT_TOKEN`; paste the new
  `tools/ai-worker.js` and Deploy (`/status` shows `telegram: true`, version `2026-11-24a`); in Loom press 🔌 Connect the bot; per group: add the
  bot to the chat and send the /connect line. Grammar and Dictation links aren't in the messages (they aren't sent per group).
  **Two posts a day (teacher, 2026-11-23: "a list of students who don't finish exercise at 17:00 and results at 19:00")**: the plan has
  `remindHour` (default 17 — "⏰ Not finished yet", or "🎉 Everyone has finished") and `resultsHour` (default 19 — "🏆 New results" since the
  last results post + "📊 Results" links; **no post when there are no new results**), both on the chosen days; each once a day
  (KV `tgsent:<hash>:<date>:remind|results`), only the results post moves `tglast`. Loom: two pickers 8:00–22:00 (`tgSetHour(id, kind, h)`,
  `tgRemindHour`/`tgResultsHour`); an entry or plan from before with one `hour` keeps it for the results (and, in the helper, for both).
  "📨 Send both messages now" (job `tg-test`) sends both at once.
  **Only the step the group is on (teacher, 2026-11-23: "only send the list of students who don't finish the step that should have been
  done … and the result of step 8"; "results … as 'Step 8 - results'")**: the helper picks the step whose Listening/Reading/Writing link was
  copied last (`tgCurrentStep`: newest `sentAt` among the plan's parts, last 21 days) — the plan from Loom is unchanged. 17:00 = "⏰ Not
  finished yet" for that step only ("1. Ali — Reading, Writing"; everyone done → "🎉 Everyone has finished Step 8"); 19:00 = "🏆 Results":
  every student who did something in it with their best band per part ("• Ali — 🎧 Listening 7 · 📖 Reading 6.5 · ✍️ Writing ⏳") and
  `👉 <a href=…>Step 8 — results</a>` (a tappable link, not the address) — **only when a result of it arrived after the last results post**.
  "📨 Send both messages now" shows the whole table. The old "last 7 days of every step" lists are gone.
  **Top 3 only (teacher, 2026-11-24: "this results should only show top 3 students, other students can see themselves via link")**: the
  19:00 post (and Send both now) lists 3 students, ranked like Overall — every sent part counts, a part not done = 0, a writing still ⏳ is
  left out — as "• Name — 🎧 L - 7 · 📖 R - 6.5 · ✍️ W - ⏳" (parts done only, L/R/W order), then "👉 Step 8 — results". Helper `2026-11-24a`.
  **Channels work too (teacher's class is a channel, 2026-11-23)**: the webhook asks for `channel_post` as well (after a new helper, press 🔌
  Connect the bot again so Telegram is told); in a channel the bot must be an **admin that can post and delete messages**. The bot deletes
  every `/connect` post at once (students shouldn't see the code), and a code already connected to one chat is refused from another
  ("already used by another chat" — Stop Telegram + Set up Telegram makes a new code).
  **Folded + your own messages (teacher, same day: "hide the telegram box … if i want bot to send something else too add an 'add'
  button"; chose a repeating message and a course link)**: the box is a `<details>` — one line "📨 Telegram" + the status, a tap opens it
  (`tgOpenBoxes`, kept while the page is open). "Your own messages" + **➕ Add** (`tgAddExtra`, a taModal): 🔁 a repeating message (text ≤ 1000,
  days — the group's to start with — and an hour) or 🔗 a course link (step + part + optional note; days optional, none = only with 📨 Send now;
  saving does what Copy link does — code, sentAt, class list — so it also becomes the step the bot reports on if it's the newest). Kept as
  `extras` on the entry (≤ 10, `{id, kind, text, step, skill, label, url, days, hour}`) and in the plan; the helper posts each on its days at its
  hour (`tgsent:<hash>:<date>:x<id>`), the link as "📚 Step 9 · Listening / note / 👉 Open the exercise" (only `skill.html` links to the
  teacher's site, `TG_LINK_RE`); 📨 Send now = job `tg-extra` {code, id} — the helper reads the text from the plan online, never from the request
  (once a minute each). Off stops them too. `tgSyncNow` runs one at a time (`tgSyncChain`) so Send now waits for the plan to be online.
- **Parents' agreement (teacher, 2026-12-17)**: parents read the teacher's rules and punishments, agree, sign and add a face photo, from a link.
  Teacher: Settings → "📝 Parents' agreement" → Open agreements (`agreements.html`, `js/pages/agreements.js`, `css/agreements.css`; in Settings, ⚙️ stays lit).
  An agreement = title, rules, punishments (one per line; numbers/bullets/blank lines cleaned — only "1. ", "2) ", "- ", "• ", "* " with a space after,
  so "-5 ball" and "8.30 dan oldin kelish" stay), contact → `ta_agreements` (synced, in the backup). Its
  **code**: 6 of `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` with a letter and a digit (`/^[A-Z2-9]{6}$/`, never `TAUSER`). Buttons: 🔗 Copy link
  (`agree.html?a=<code>`), 👁 Preview (hands the unsaved form to the parents' page, `ta_agree_preview`, sends nothing), ✎ Edit (same code, put online again),
  🗑 Delete (asks; deletes the record, its answers online and the answers kept on this device; in `ta_agreements` it leaves `{ code, deleted }`, which
  the page hides, so an older copy from another device or a backup can't bring it back). **Online**: `results/agree-<code>` (`TA_SYNC:AGREE`,
  `taPublishAgreement`, delete then create) with the text, the contact and the **public key**; no change to `firestore.rules`. **Keys**: made once
  (`agMakeKeys` in `js/agree-lock.js`, RSA-OAEP 2048 wrapping an AES-GCM key) → `ta_agree_keys` (synced = encrypted with the password, in the backup);
  **the private key never goes online**. **A key ring (2026-12-18)**: `ta_agree_keys` = `{ v: 2, keys: [{ kid, pub, priv, at }, …] }` (the first
  one-key shape is still read). Two devices can each make a key (a new device whose sync didn't load): no key is ever thrown away — sync (`merge` →
  `joinSides` in js/sync.js) and Settings → Restore join both sides' keys (`taAgreeJoinKeys`), and both sides' agreements by code, the newer
  `deleted`/`editedAt`/`createdAt` winning (`taAgreeJoinList`; helpers at the top of js/sync.js, `taAgreeRing`). The **current key** = the earliest
  `at` (the same on every device) — new agreements go online with it; an answer is opened with the key its box names (`kid`). A key is made only when
  the ring is empty; a device that has agreements (not deleted ones) but no key never makes one — it shows a warning (`.ag-key-warn`) and the answers
  stay 🔒. A slow send on the parents' page says after 10 s that the answer is kept on the phone; the agreement (20 s) and the answer list (20 s)
  give up instead of loading for ever.
  Parents (`agree.html`, `js/agree.js`, `css/agree.css`): Uzbek Latin, a switch to Cyrillic (`js/uz-cyrillic.js`, `ta_agree_lang`); name, phone, child → rules →
  punishments → "Bu jazolarga rozimisiz?" **Ha / Yo'q** (Yo'q shows the teacher's contact and sends nothing) → signature → face photo (camera in a circle;
  "🖼 Rasm tanlash" when the camera is refused or missing; inside Telegram/Instagram an "open in Chrome/Safari" card) → Yuborish. All text is escaped.
  The answer is locked with the public key (`agLock`) and saved as `{ v: 1, code, name: '', type: 'Parent agreement', sentAt, box }`, id `agr_<code>_<12 a-z0-9>`;
  **no `submittedAt`** — so it never enters exercise results or the results listener (and nothing personal is outside `box`). It is kept on the phone
  (`ta_agree_unsent`) until the save is confirmed and sent again when a link is opened again (same id, never two records). The parents' page uses only the keys
  `ta_agree_lang`, `ta_agree_unsent`, `ta_agree_preview`.
  Answers on the teacher's page: ids listed over REST with a field mask (`taAgreeListAnswers`), only new ones downloaded (`taAgreeGetAnswers`), kept in
  IndexedDB `ta_agree_answers<ns>`, opened with the private key (`agUnlock`); one row per family (phone digits + child, the newest), a row opens a
  printable sheet (`#agSheet`, Uzbek labels in the parent's letters, the rules as the parent saw them; 🖨 Print, and printing while it's open prints only it).
  Everything in an answer is shown as plain text — a forged answer can't run anything. Size: see risk 28. Tests: `tests/agree-lock.spec.js`,
  `agree-teacher.spec.js`, `agree-parent.spec.js` (helpers `tests/support/agree.js`).
- **Speaking Journey (teacher, 2026-11-09)**: **Speaking** follows the teacher's "Speaking Journey" (20 topics: 1 Daily Routine,
  2 Family, 3 Home & Living, 4 Food & Meals, 5 Free Time, 6 Friends, 7 School & Education, 8 Hobbies & Sports, 9 Shopping, 10 Your City,
  11 Holidays, 12 Future Plans, 13 Jobs & Careers, 14 Clothes & Fashion, 15 Transport, 16 Animals & Pets, 17 Health & Lifestyle,
  18 Technology, 19 Movies & Music, 20 Weather & Seasons): `speaking.topic` + `words[{w, uz, emoji, ex}]` — **`uz` = the teacher's
  Uzbek meaning, shown under the word (`.sk-uz`); the teacher asked for it, the only Uzbek in the course** — + 5 questions + a Part 2
  card on the topic (seconds unchanged). **All 20 done** (Steps 11–20 on 2026-11-09: source `docs/speaking-journey-11-20.json`,
  put in by `node tools/build-speaking.js` — keeps each Part 2's seconds, Steps 19–20 got a Speaking part, 90 s; example sentences
  use no Uzbek names). Since the Listening Journey (2026-11-10) all 20 steps have all four parts. `tests/course-fairness.spec.js`.
- **Bands** (`js/skill-bands.js`; Writing band: see the AI bullets — the estimate below was used until 2026-11-12): Listening/Reading = round(correct/total × 40) → IELTS table (19/20 → 8.5, 16/20 → 7.5, 9/20 → 5.5);
  Writing estimate = 3 + 3×length (words/min below the minimum, else 1; +0.5 when over the maximum) + 3×max(0, 1 − mistakes per 100 words/10), nearest 0.5, 1–9 (grammar check didn't run → last
  part 1.5; **blank writing = band 1**); Overall = average of the present skills, rounded like IELTS; CEFR from Overall.
  **Since 2026-11-19 (teacher: "reading 9, listening and writing not done → 9/3 = 3") a step's Overall counts every part whose link was sent
  to the group, a part not done = 0** (`skStepOverall` in skill-bands.js; the table shows it as 0 · "not done"); parts not sent don't count; a
  sent writing waiting for the AI → Overall ⏳ (`overallPending`). Used by the step table + its picture, Progress (per-step bands → the
  student's average) and the results link (`skShareData` carries `parts`; links shared before have none → the old way). `tests/course-overall.spec.js`.
- **LanguageTool** — removed 2026-11-12 (it allowed ~20 checks a minute per connection); the AI helper checks writings later.
- **Recordings**: Kokoro voices `af_heart` (woman, also the narrator) and `am_michael` (man), American accent (teacher, 2026-11-04: the British one dropped its r's — "four" sounded like "faw"); spelled names slow and complete (`spell_slow`, teacher 2026-11-04): "That's." said on its own (before a letter it was clipped), ~0.9 s pause, then each letter as the end of its own sentence "The letter T." cut out with the model's timings (the model file gets a `duration` output — `kokoro-timed.onnx`, needs `pip install onnx`; letters inside a list were said in 0.25 s and sounded cut off, "That's S" sounded like F), ~1.3 s per letter; phone numbers digit by digit, longer pause per group (`slow_phone`); 0.25 s between speakers; `tools/make-course-audio.py … audio/skills 1` remakes only level 1; styled on the teacher's sample exam recording (2026-11-04): speed 0.95, the other speaker reads back numbers/phone numbers ("…?" "Yes, that's right."), a 3.5 s pause to write after each answer (3rd item of a script line); `tools/make-course-audio.py <model folder>
  audio/skills/listening-journey-scripts.json audio/skills` makes `audio/skills/elem-<n>-listening.mp3` (needs ffmpeg; `ASR_DIR` = a sherpa-onnx
  Whisper base.en folder checks every line and remakes it until heard right). Spelled names are said "That's T, H, O…" slowly; write full
  sentences (one-word lines garble); phone numbers in Ofcom drama ranges. The checker's false alarms: whose/who's, number words with a capital.
  **To fill a step**: give its entry in `TA_SKILLS.steps` (keep `id`, `no`, `stage`) `theme, emoji, listening {src, title, intro, questions[{q, a[]}], words, transcript[{who, text, answers}]},
  reading {title, text, questions (tfng/tf/gap/choose, `line` = sentence index)}, writing {topic, points, minutes, minWords, maxWords},
  speaking {words, questions[{q, use}], part2}` like e1; add its entry to `elementary-scripts.json`; run the audio command; keep
  `transcript` in step with the script; English names only, no Uzbek (except the Speaking words' `uz` meanings the teacher gave). `tests/skills.spec.js`.
- **🎧 Making course listening audio — do it exactly like this (teacher approved levels 1–5 on 2026-11-04).** When the teacher asks
  for a new level's recording (or to remake one), follow these steps; don't invent a new way. Setup in the scratchpad (not the repo):
  `python3 -m venv venv && ./venv/bin/pip install kokoro-onnx soundfile sherpa-onnx onnx`; download from GitHub releases (Hugging Face
  is blocked here) `kokoro-v1.0.int8.onnx` (save as `kokoro.onnx`) + `voices-v1.0.bin` (as `voices.bin`) from
  `thewh1teagle/kokoro-onnx` release `model-files-v1.0`, and `sherpa-onnx-whisper-base.en.tar.bz2` from `k2-fsa/sherpa-onnx` release
  `asr-models` (unpack). Write the script lines in `audio/skills/listening-journey-scripts.json` (`[voice, text]` or `[voice, text, 3.5]` =
  pause to write after an answer) and the same lines in the level's `transcript` in `js/skills-data.js`. Run
  `ASR_DIR=<whisper folder> ./venv/bin/python tools/make-course-audio.py <kokoro folder> audio/skills/listening-journey-scripts.json audio/skills <level>`
  (the tool adds the timings model `kokoro-timed.onnx` itself). Every spelling must print ✓; "⚠️ line" about digits/"Dr."/"O" for
  "oh" are false alarms. Then bump `?v=` on that level's `src`, `npm run stamp`, run the tests, **send the teacher the mp3
  (SendUserFile) to listen before merging**. What the teacher asked for, all built into the tool — keep it:
  two voices `af_heart` (woman, narrator) + `am_michael` (man), American accent (the British voice dropped its r's); normal speed (0.95),
  the next speaker answers at once (0.25 s); short natural turns; numbers, prices and phone numbers read back by the other speaker
  ("Thirty pounds a month?" "Yes, that's right.") so students hear them twice, then a ~3.5 s pause to write; **spelling slow and
  complete**: a calm pause, a full "That's.", a pause, then every letter said in full ("ess", not "f") with an even ~1.3 s per letter
  — never let letters run together ("tho … m … pso … n") or get cut off; phone numbers digit by digit with a longer pause after each
  group; spelled names and phone numbers in their own lines; full sentences (one-word lines garble). Real human voices/acting can't be
  made with this tool — say so if asked, and never copy a real person's voice.
- **Builders are short (2026-10-04)**: no description or coloured chips under a builder's title (IELTS
  too; the Homework/Class set builder keeps its round guidance), and short labels: Group, Points, Class
  code, Time limit (the hints moved into the placeholders). No "Instructions for Students" box — except
  Sentences (used when there are no words) and Jungle (shown on the board), which are part of the exercise.
- The robot (lottie `AI_ROBOT_ANIM`) has a small "Smile" shape added to the eyes layer (lowered a little, 2026-10-03).
- **Look rules from the design check (teacher, 2026-10-28)**: no font weight above 700 in the app (the Inter 800 import is gone;
  exercise files keep theirs); no text under 12 px; buttons say what they do (no "OK"/"Continue").
  **Tooltips**: buttons/links with a `title` show the app's own label (`#taTip`, end of common.js) after 300 ms under the mouse
  or at once on keyboard focus; the title is lent to it and put back, so i18n and `getByTitle` still work; `data-kbd` adds a key
  (search: Ctrl K / ⌘ K). **Tap areas**: top-bar tools 44 px; small buttons get an invisible 44 × 44 `::before`
  (the `:where(…)` list at the end of css/style.css — add new small buttons there). **The robot** stays in the bottom-right
  corner (`TA_ROBOT_WANDERS = false`; still draggable), 132 px on computers, only its circle takes clicks; pages have
  104 px room at the bottom on computers so nothing stays under it. `tests/pages.spec.js` ("buttons show the app's own tooltip…").
