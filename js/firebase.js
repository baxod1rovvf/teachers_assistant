import { initializeApp } from "./vendor/firebase-10.12.5/firebase-app.js";
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut } from "./vendor/firebase-10.12.5/firebase-auth.js";
import { getFirestore, collection, query, where, onSnapshot, getDocs, getDocsFromServer, deleteDoc, updateDoc, doc, addDoc, setDoc, serverTimestamp, Timestamp, getDocFromServer } from "./vendor/firebase-10.12.5/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyCefg2YghdSneABh0ZOUu3-snO4soVw0lA",
  authDomain: "teachers-assistant-app-ccd1a.firebaseapp.com",
  projectId: "teachers-assistant-app-ccd1a",
  storageBucket: "teachers-assistant-app-ccd1a.firebasestorage.app",
  messagingSenderId: "185909682129",
  appId: "1:185909682129:web:21fd63e09809eac82d8af0",
  measurementId: "G-7P60GBSYEM"
};

let db = null, auth = null;
try {
  const app = initializeApp(firebaseConfig);
  try { auth = getAuth(app); } catch (e) { console.error("Firebase sign-in unavailable:", e); }
  db = getFirestore(app);
} catch (e) {
  console.error("Firebase init failed:", e);
}

/* Database sign-in (see "DATABASE SIGN-IN" in js/accounts.js): the database
   only lets signed-in teachers save the teacher's own kinds of records. */
window.taCloudReady = auth ? new Promise(res => { const stop = onAuthStateChanged(auth, u => { stop(); res(u); }, () => res(null)); }) : Promise.resolve(null);
window.taCloudUser = () => (auth && auth.currentUser) || null;
window.taCloudSignInWith = async function (email, password) {
  if (!auth) return { ok: false, code: 'offline' };
  try { await signInWithEmailAndPassword(auth, email, password); return { ok: true }; }
  catch (e) {
    // no account yet (Firebase gives one answer for "no account" and "wrong password"): make it
    if (!/invalid-credential|invalid-login-credentials|user-not-found|wrong-password/.test(String(e && e.code))) return { ok: false, code: (e && e.code) || 'failed' };
    try { await createUserWithEmailAndPassword(auth, email, password); return { ok: true, created: true }; }
    catch (e2) { return { ok: false, code: (e2 && e2.code) || 'failed' }; }
  }
};
window.taCloudSignOut = () => auth ? signOut(auth).catch(() => {}) : Promise.resolve();

// Cloud sync (js/sync.js): one record per synced item, updated in place.
if (db) {
  window.taSyncBackend = {
    // only this teacher's sync records; changes still on their way to the server are skipped
    listen: (code, type, onData, onErr) => onSnapshot(query(collection(db, 'results'), where('code', '==', code), where('type', '==', type)),
      snap => { if (!snap.metadata.hasPendingWrites) onData(snap.docs.map(d => Object.assign({ __id: d.id }, d.data()))); }, e => { taReportDbError(e); if (onErr) onErr(e); }),
    put: (id, data) => setDoc(doc(db, 'results', id), data).catch(e => { taReportDbError(e); throw e; }),
    remove: id => deleteDoc(doc(db, 'results', id)),
    /* The light way (2026-10-27 — phones re-downloaded every synced item, several MB, at every visit):
       first only the records' names (title), then the full records of the items that changed. */
    listTitles: async (code, type) => {
      const url = 'https://firestore.googleapis.com/v1/projects/' + firebaseConfig.projectId + '/databases/(default)/documents:runQuery?key=' + firebaseConfig.apiKey;
      const eq = (f, v) => ({ fieldFilter: { field: { fieldPath: f }, op: 'EQUAL', value: { stringValue: v } } });
      const body = { structuredQuery: { from: [{ collectionId: 'results' }], select: { fields: [{ fieldPath: 'title' }] },
        where: { compositeFilter: { op: 'AND', filters: [eq('code', code), eq('type', type)] } } } };
      const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (!r.ok) { if (r.status === 429) taReportDbError({ code: 'resource-exhausted' }); throw new Error('titles ' + r.status); }
      const rows = await r.json();
      return rows.filter(row => row && row.document).map(row => ({ __id: row.document.name.split('/').pop(), type: type,
        title: ((row.document.fields || {}).title || {}).stringValue || '' }));
    },
    getByIds: ids => Promise.all(ids.map(id => getDocFromServer(doc(db, 'results', id))
      .then(snap => snap.exists() ? Object.assign({ __id: id }, snap.data()) : null))),
    // the small "something changed" records other devices leave (only what's added after the first answer matters)
    listenSig: (code, type, onAdded, onErr) => onSnapshot(query(collection(db, 'results'), where('code', '==', code), where('type', '==', type)),
      snap => onAdded(snap.docChanges().filter(c => c.type === 'added').map(c => Object.assign({ __id: c.doc.id }, c.doc.data())),
        snap.docs.map(d => Object.assign({ __id: d.id }, d.data()))), e => { taReportDbError(e); if (onErr) onErr(e); })
  };
}

/* ---- Exercise links (play.html?x=<uid>) ----
   Every exercise is also kept online for 7 days, so students can open it from
   a link: iPhones can't open an exercise file at all, and a phone only lets a
   page use the microphone when it comes from a web address. An exercise is
   stored as one or more records ("play-<uid>", "play-<uid>-1"…, 300 000
   characters each — a record may hold 1 MB). CLAUDE.md explains the limits. */
const PLAY_CHUNK = 300000;
const PLAY_DAYS = 7;
window.taPublishPlay = async function (uid, html, oldParts) {
  if (!db || !uid || !html) return null;
  const n = Math.max(1, Math.ceil(html.length / PLAY_CHUNK));
  if (n > 40) return null; // over 12 MB: too big to put online
  const date = new Date().toISOString();
  const id = i => i ? 'play-' + uid + '-' + i : 'play-' + uid;
  try {
    // the security rules allow creating and deleting records, not changing them:
    // a link put online again (renewed, or a new version) first removes its old records
    for (let i = 0; i < Math.max(n, oldParts || 0); i++) await deleteDoc(doc(db, 'results', id(i))).catch(() => {});
    for (let i = 0; i < n; i++) {
      const part = html.slice(i * PLAY_CHUNK, (i + 1) * PLAY_CHUNK);
      await setDoc(doc(db, 'results', id(i)), {
        v: 1, code: 'TAUSER', builtAt: '', type: 'TA_SYNC:PLAY', title: [uid, i, n].join('␟'), name: '', data: part,
        score: part.length, warnings: 0, timeSeconds: 0, timeDisplay: '00:00', date: date
      });
    }
    return { parts: n, bytes: html.length, date: date };
  } catch (e) { taReportDbError(e); console.error('Putting the exercise online failed:', e); return null; }
};
window.taUnpublishPlay = async function (uid, parts) {
  if (!db || !uid) return;
  for (let i = 0; i < Math.max(1, parts || 1); i++) {
    await deleteDoc(doc(db, 'results', i ? 'play-' + uid + '-' + i : 'play-' + uid)).catch(() => {});
  }
};
// The course's class list for one link (teacher, 2026-11-09: "student can only enter exercise with ID"): record
// `class-<code>` = the group's students as [{ h: skClassHash(code, id), n: name }] — the IDs scrambled, so the list can be
// read by the student page (skill.html) to check a typed ID, but the IDs can't be read from the database. Written again
// on every Copy link (a new student, a new ID); the rules allow create + delete, not change, so the old one goes first.
// Like the exercise links it has the sync shape (code 'TAUSER', type 'TA_SYNC:CLASS') and no submittedAt, so it never
// shows up among results. Resolves true when saved.
// The third argument used to be `prev` ("do the step before first", 2026-11-12) — removed 2026-11-23 (teacher: students may do
// any step at any time); it is ignored, so lists never carry `prev` again.
window.taPublishClassList = async function (code, students, _unused, group) {
  if (!db || !code || !Array.isArray(students) || typeof skClassHash !== 'function') return false;
  try {
    const list = [];
    for (const st of students) {
      const h = await skClassHash(code, st.id);
      if (h) { const e = { h: h, n: String(st.name || '').slice(0, 80) }; if (st.groupName) e.g = String(st.groupName).slice(0, 80); list.push(e); }   // g: the student's own group, for a link sent to several groups (2026-11-16)
    }
    if (students.length && !list.length) return false;   // this browser can't scramble the IDs
    const ref = doc(db, 'results', 'class-' + code);
    await deleteDoc(ref).catch(() => {});
    if (!list.length) return true;   // a group with no students yet: no list, so the link stays open to anyone
    const rec = { v: 1, code: 'TAUSER', builtAt: '', type: 'TA_SYNC:CLASS', title: code, name: '', data: JSON.stringify(list),
      score: list.length, warnings: 0, timeSeconds: 0, timeDisplay: '00:00', date: new Date().toISOString() };
    if (group) rec.group = String(group).slice(0, 80);   // shown on the student's "Bu sizmi?" screen (2026-11-15)
    await setDoc(ref, rec);
    return true;
  } catch (e) { taReportDbError(e); console.error('Putting the class list online failed:', e); return false; }
};
// The Telegram bot's daily plan for one group (teacher, 2026-11-23): record `tg-<hash>` (hash = sha256("loom-tg|<connect code>"),
// first 24 hex — the code itself never goes online), type 'TA_SYNC:TG', data = JSON { v, group, hour, on, parts }. The Cloudflare
// helper (tools/ai-worker.js runTelegram) reads it every day. Delete then create (the rules refuse a change). Resolves true when saved.
window.taPublishTgPlan = async function (hash, plan) {
  if (!db || !/^[0-9a-f]{24}$/.test(String(hash || '')) || !plan) return false;
  try {
    const ref = doc(db, 'results', 'tg-' + hash);
    await deleteDoc(ref).catch(() => {});
    await setDoc(ref, { v: 1, code: 'TAUSER', builtAt: '', type: 'TA_SYNC:TG', title: hash, name: '', data: JSON.stringify(plan),
      score: (plan.parts || []).length, warnings: 0, timeSeconds: 0, timeDisplay: '00:00', date: new Date().toISOString() });
    return true;
  } catch (e) { taReportDbError(e); console.error('Putting the Telegram plan online failed:', e); return false; }
};
// A step's results as a link (teacher, 2026-11-12): record `share-<token>` = the step's table for one group (names, bands, the
// writings with their text) — results-link.html?r=<token> reads it, so students see the table and tap a writing band for its AI
// feedback. Sync shape (code 'TAUSER', type 'TA_SYNC:SHARE'); the rules allow create + delete, not change, so the old one goes
// first on every press. Resolves true when saved.
window.taPublishShare = async function (token, data) {
  if (!db || !/^[0-9a-f]{16}$/.test(String(token || '')) || !data) return false;
  try {
    const ref = doc(db, 'results', 'share-' + token);
    await deleteDoc(ref).catch(() => {});
    await setDoc(ref, { v: 1, code: 'TAUSER', builtAt: '', type: 'TA_SYNC:SHARE', title: token, name: '', data: JSON.stringify(data),
      score: (data.rows || []).length, warnings: 0, timeSeconds: 0, timeDisplay: '00:00', date: new Date().toISOString() });
    return true;
  } catch (e) { taReportDbError(e); console.error('Putting the results link online failed:', e); return false; }
};
// Parents' agreement (2026-12): record `agree-<code>` (type 'TA_SYNC:AGREE') = the agreement the parents' page reads, with the
// teacher's PUBLIC key inside. Sync shape like the results link; the rules allow create + delete, not change, so the old one goes
// first. A code is 6 characters, never all digits. Resolves true when saved.
window.taPublishAgreement = async function (code, data) {
  if (!db || !/^[A-Z2-9]{6}$/.test(String(code || '')) || !data) return false;
  try {
    const ref = doc(db, 'results', 'agree-' + code);
    await deleteDoc(ref).catch(() => {});
    await setDoc(ref, { v: 1, code: 'TAUSER', builtAt: '', type: 'TA_SYNC:AGREE', title: code, name: '', data: JSON.stringify(data),
      score: (data.rules || []).length, warnings: 0, timeSeconds: 0, timeDisplay: '00:00', date: new Date().toISOString() });
    return true;
  } catch (e) { taReportDbError(e); console.error('Putting the agreement online failed:', e); return false; }
};
// Takes an agreement offline: every answer id given (the ids taAgreeListAnswers listed — each already matched the code and the
// type, whatever its shape), then the agreement itself. True only if every delete worked.
window.taDeleteAgreementOnline = async function (code, ids) {
  if (!db || !/^[A-Z2-9]{6}$/.test(String(code || ''))) return false;
  let ok = true;
  const all = (ids || []).filter(id => typeof id === 'string' && id && !id.includes('/'));
  for (const id of all.concat(['agree-' + code])) {
    try { await deleteDoc(doc(db, 'results', id)); } catch (e) { ok = false; taReportDbError(e); console.error('Deleting an agreement record failed:', e); }
  }
  return ok;
};
// The ids (and times, in ms) of the parents' answers to one agreement — only those two fields are read (REST, like listTitles).
// Throws when the database doesn't answer, or takes over 20 s (test hook window.__agListMs), so the page can say "couldn't load".
window.taAgreeListAnswers = async function (code) {
  const url = 'https://firestore.googleapis.com/v1/projects/' + firebaseConfig.projectId + '/databases/(default)/documents:runQuery?key=' + firebaseConfig.apiKey;
  const eq = (f, v) => ({ fieldFilter: { field: { fieldPath: f }, op: 'EQUAL', value: { stringValue: v } } });
  const body = { structuredQuery: { from: [{ collectionId: 'results' }], select: { fields: [{ fieldPath: 'sentAt' }] },
    where: { compositeFilter: { op: 'AND', filters: [eq('code', code), eq('type', 'Parent agreement')] } } } };
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), window.__agListMs || 20000);
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: ctl.signal });
    if (!r.ok) { if (r.status === 429) taReportDbError({ code: 'resource-exhausted' }); throw new Error('answers ' + r.status); }
    const rows = await r.json();
    return rows.filter(row => row && row.document).map(row => ({
      id: row.document.name.split('/').pop(),
      sentAt: Date.parse(((row.document.fields || {}).sentAt || {}).timestampValue || '') || 0 }));
  } finally { clearTimeout(timer); }
};
// The answers themselves (what the parents' page saved: code, sentAt, the sealed `box`). A missing record → null; a read that
// fails rejects the whole call. `sentAt` is a Firestore Timestamp (or, in the tests' stand-in, its ISO text) → ms.
window.taAgreeGetAnswers = async function (ids) {
  if (!db) return (ids || []).map(() => null);
  try {
    return await Promise.all((ids || []).map(async id => {
      const snap = await getDocFromServer(doc(db, 'results', id));
      if (!snap.exists()) return null;
      const d = snap.data() || {};
      const s = d.sentAt;
      const sentAt = s && typeof s.toMillis === 'function' ? s.toMillis() : (typeof s === 'string' ? (Date.parse(s) || 0) : 0);
      return { id: id, code: d.code, sentAt: sentAt, box: d.box };
    }));
  } catch (e) { taReportDbError(e); console.error('Reading the parents\' answers failed:', e); throw e; }
};
// Deletes every exercise link older than 7 days (any teacher's), and tells how
// much the ones still online take. Only the records' names, dates and sizes are
// read (not the exercises), so this stays light.
window.taSweepPlayLinks = async function () {
  const url = 'https://firestore.googleapis.com/v1/projects/' + firebaseConfig.projectId + '/databases/(default)/documents:runQuery?key=' + firebaseConfig.apiKey;
  const body = { structuredQuery: { from: [{ collectionId: 'results' }],
    select: { fields: [{ fieldPath: 'title' }, { fieldPath: 'date' }, { fieldPath: 'score' }] },
    where: { fieldFilter: { field: { fieldPath: 'type' }, op: 'EQUAL', value: { stringValue: 'TA_SYNC:PLAY' } } } } };
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!r.ok) { if (r.status === 429) taReportDbError({ code: 'resource-exhausted' }); throw new Error('sweep ' + r.status); }
  const rows = await r.json();
  const cutoff = Date.now() - PLAY_DAYS * 86400000;
  let liveBytes = 0, liveLinks = 0, deleted = 0;
  for (const row of rows) {
    const d = row.document;
    if (!d) continue;
    const id = d.name.split('/').pop();
    const f = d.fields || {};
    const when = Date.parse((f.date && f.date.stringValue) || '') || 0;
    if (when < cutoff) { await deleteDoc(doc(db, 'results', id)).then(() => { deleted++; }, () => {}); continue; }
    liveBytes += +((f.score && f.score.integerValue) || 0);
    if (!/-\d+$/.test(id)) liveLinks++;
  }
  return { liveBytes: liveBytes, liveLinks: liveLinks, deleted: deleted };
};

/* Firebase's free plan has daily and monthly limits; when one is reached it
   answers "resource-exhausted". The app then warns the teacher (common.js). */
function taReportDbError(e) {
  const code = e && (e.code || '');
  window.__taLastDbError = { code: String(code || (e && e.message) || 'error'), at: Date.now() };   // for Settings → Status
  if (/resource-exhausted/.test(String(code)) && window.taDbLimitReached) window.taDbLimitReached();
  if (/permission-denied/.test(String(code)) && window.taCloudRefused) window.taCloudRefused();
}
window.taReportDbError = taReportDbError;

window.taFetchAccounts = async function () {
  if (!db) return null;
  try {
    // account records only (sync records share the TAUSER code but have their own type)
    const snap = await getDocs(query(collection(db, 'results'), where('code', '==', TA_ACCOUNTS_CODE), where('type', '==', 'TA_ACCOUNT')));
    return snap.docs.map(d => d.data());
  } catch (e) { taReportDbError(e); console.error('Account check failed:', e); return null; }
};

/* ================= RESULTS KEPT ON THIS DEVICE =================
   Opening the app used to read every result of every exercise again
   (~1 300 reads a time, against a free limit of 50 000 a day shared by all
   teachers). Now the results already read are kept in this browser
   (IndexedDB, per account), and only these are read from the database:
   - results that arrived since the newest one kept here (by the server's
     time, "submittedAt" — students' clocks can be wrong), minus 10 minutes to
     be safe; the same query keeps listening while the app is open;
   - every result of an exercise code not read before (once);
   - everything again once a week, so results deleted on another device go.
     The old copy stays until the new read has worked: on 2026-10-2x the weekly
     read ran with no internet — the database answered "nothing" from its empty
     offline memory instead of failing, that "nothing" was kept, and a student's
     "21 of 24 done" became "4 of 21". Reads now come from the server only
     (getDocsFromServer: no connection = an error, nothing is kept), a failed code
     is read again when the internet is back, and RS_VERSION 2 makes every device
     that kept such an empty copy read everything again once.
   Everything else (Results, Statistics, Points…) is worked out from
   the copy kept here. Without IndexedDB it simply reads everything, as before. */
const RS_OVERLAP = 10 * 60 * 1000;
const RS_FULL_EVERY = 7 * 86400000;
const RS_VERSION = 2;
const rs = { docs: new Map(), loaded: new Set(), failed: new Set(), mark: 0, fullAt: 0, ready: null, deltaUnsub: null };
function rsDbName() { return 'ta_results_cache' + (window.__TA_NS ? '__' + String(window.__TA_NS).replace(/[^a-z0-9_]/gi, '_') : ''); }
function rsIdb() {
  return new Promise(resolve => {
    try {
      const req = indexedDB.open(rsDbName(), 1);
      req.onupgradeneeded = () => req.result.createObjectStore('kv');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch (e) { resolve(null); }
  });
}
function rsPlain(data) {
  const v = Object.assign({}, data);
  if (v.submittedAt && typeof v.submittedAt.toMillis === 'function') v.submittedAt = v.submittedAt.toMillis();
  return v;
}
// Every kept result carries its database id as `__id` (2026-11-13: the AI writing check names a writing by it — without it the
// safety net and "🤖 Check now" couldn't ask the helper about any writing).
function rsPut(id, v) {
  if (v && typeof v === 'object' && !v.__id) v.__id = id;
  rs.docs.set(id, v);
  if (typeof v.submittedAt === 'number' && v.submittedAt > rs.mark) rs.mark = v.submittedAt;
}
function rsByCode(code) { const out = []; rs.docs.forEach(v => { if (v && v.code === code) out.push(v); }); return out; }
rs.ready = (async function () {
  const idb = await rsIdb();
  rs.idb = idb;
  if (!idb) return;
  const state = await new Promise(resolve => {
    try {
      const r = idb.transaction('kv').objectStore('kv').get('state');
      r.onsuccess = () => resolve(r.result || null);
      r.onerror = () => resolve(null);
    } catch (e) { resolve(null); }
  });
  if (!state) return;
  (state.docs || []).forEach(([id, v]) => { if (v && typeof v === 'object' && !v.__id) v.__id = id; rs.docs.set(id, v); });   // shown straight away, even while a new read runs (copies kept before 2026-11-13 get their id)
  rs.mark = state.mark || 0;
  // time for a full refresh (or a copy kept by an older version): every code is read again, and
  // each code's results are replaced only when its new read has worked
  if (state.v !== RS_VERSION || Date.now() - (state.fullAt || 0) > RS_FULL_EVERY) { rs.fullAt = 0; return; }
  (state.loaded || []).forEach(c => rs.loaded.add(c));
  rs.fullAt = state.fullAt || 0;
})();
let rsSaveTimer = 0;
function rsSave() {
  clearTimeout(rsSaveTimer);
  rsSaveTimer = setTimeout(() => {
    if (!rs.idb) return;
    try {
      rs.idb.transaction('kv', 'readwrite').objectStore('kv').put(
        { v: RS_VERSION, docs: Array.from(rs.docs.entries()), loaded: Array.from(rs.loaded), mark: rs.mark, fullAt: rs.fullAt }, 'state');
    } catch (e) { console.error('Could not keep the results on this device:', e); }
  }, 800);
}
// Reads every result of the codes not read before (30 codes per query), once.
const rsLoading = new Map(); // code -> promise
async function rsEnsureCodes(codes) {
  await rs.ready;
  if (!db) return;
  const fresh = [...new Set(codes)].filter(c => c && !rs.loaded.has(c) && !rsLoading.has(c));
  const waits = [...new Set(codes)].filter(c => rsLoading.has(c)).map(c => rsLoading.get(c));
  for (let i = 0; i < fresh.length; i += 30) {
    const chunk = fresh.slice(i, i + 30);
    // from the server only: offline this fails instead of answering "no results" from an empty memory
    const job = getDocsFromServer(query(collection(db, 'results'), where('code', 'in', chunk))).then(snap => {
      // replace what's kept for these codes (results deleted meanwhile go)
      rs.docs.forEach((v, id) => { if (v && chunk.indexOf(v.code) !== -1) rs.docs.delete(id); });
      snap.docs.forEach(d => rsPut(d.id, rsPlain(d.data())));
      chunk.forEach(c => { rs.loaded.add(c); rs.failed.delete(c); });
      if (!rs.fullAt) rs.fullAt = Date.now();
      rsSave();
    }).catch(e => {
      chunk.forEach(c => rs.failed.add(c));   // read again when the internet is back (the old copy stays meanwhile)
      taReportDbError(e); console.error('Loading results failed:', e);
    })
      .finally(() => chunk.forEach(c => rsLoading.delete(c)));
    chunk.forEach(c => rsLoading.set(c, job));
    waits.push(job);
  }
  await Promise.all(waits);
  rsStartDelta();
}
// Back online: read what couldn't be read, and listen for new results again.
window.addEventListener('online', () => {
  if (!rs.deltaUnsub) rsStartDelta();
  if (rs.failed.size) rsEnsureCodes([...rs.failed]).then(rsChanged);
});
// New results as they arrive (any exercise), from the newest one kept here.
function rsStartDelta() {
  if (rs.deltaUnsub || !db) return;
  const since = rs.mark ? rs.mark - RS_OVERLAP : Date.now() - 86400000;
  rs.deltaUnsub = onSnapshot(query(collection(db, 'results'), where('submittedAt', '>', Timestamp.fromMillis(since))), snap => {
    snap.docChanges().forEach(ch => {
      if (ch.type === 'removed') rs.docs.delete(ch.doc.id);
      else rsPut(ch.doc.id, rsPlain(ch.doc.data()));
    });
    rsSave();
    rsChanged();
  }, err => { taReportDbError(err); console.error('New results listener failed:', err); rs.deltaUnsub = null; });
}
// Results deleted from this device: forget them here too.
function rsForget(ids) { ids.forEach(id => rs.docs.delete(id)); rsSave(); rsChanged(); }

// Everything the pages show is worked out again when the kept results change.
let rsChangedTimer = 0;
function rsChanged() {
  clearTimeout(rsChangedTimer);
  rsChangedTimer = setTimeout(() => { rsDeriveLive(); rsDerivePoints(); rsDerivePlain(); rsDeriveHwc(); }, 30);
}
window.taResultsCacheInfo = () => ({ kept: rs.docs.size, codes: rs.loaded.size, newest: rs.mark ? new Date(rs.mark).toISOString() : '', fullAt: rs.fullAt ? new Date(rs.fullAt).toISOString() : '' });

window.__liveResults = [];
function setStatus(text, cls) {
  const el = document.getElementById('liveSyncStatus');
  if (!el) return;
  el.innerText = text;
  el.className = 'live-sync-status' + (cls ? ' ' + cls : '');
}

// ---- Results page: one exercise code ----
let liveCode = '';
function rsDeriveLive() {
  if (!liveCode) return;
  window.__liveResults = rsByCode(liveCode);
  const n = window.__liveResults.filter(r => !r || r.kind !== 'ta-reset').length;
  setStatus('🟢 Live — ' + n + ' result' + (n === 1 ? '' : 's') + ' synced automatically for code ' + liveCode, 'ok');
  if (window.renderResultsTable) window.renderResultsTable();
}
window.startLiveSync = function (code) {
  liveCode = '';
  window.__liveResults = [];
  if (!db) {
    setStatus('🔴 Live sync unavailable — Firebase failed to load.', 'err');
    if (window.renderResultsTable) window.renderResultsTable();
    return;
  }
  if (!code || code.length !== 6) {
    setStatus('⚪ Enter a class code above to start live sync.', '');
    if (window.renderResultsTable) window.renderResultsTable();
    return;
  }
  liveCode = code;
  setStatus('🟡 Connecting to live results...', '');
  rsEnsureCodes([code]).then(() => { if (liveCode === code) rsDeriveLive(); });
};
// Kick off live sync for whatever code is already showing (active code or
// whatever the teacher last typed into the "Class code to view" box).
const startingCode = (document.getElementById('res-code-input') || {}).value || '';
window.startLiveSync(startingCode.trim());

// ---- Points board ----
let pointsBoard = '';
window.__pointsLedger = [];
function rsDerivePoints() {
  if (!pointsBoard) return;
  window.__pointsLedger = rsByCode(pointsBoard).map(v => window.taParsePointsDoc(v)).filter(Boolean);
  if (window.renderPointsBoard) window.renderPointsBoard();
  if (window.renderDashboard) window.renderDashboard();
}
window.startPointsSync = function (boardCode) {
  pointsBoard = boardCode || '';
  window.__pointsLedger = [];
  if (!db || !boardCode) { if (window.renderPointsBoard) window.renderPointsBoard(); return; }
  rsEnsureCodes([boardCode]).then(() => { if (pointsBoard === boardCode) rsDerivePoints(); });
};
if (window.getPointsBoardCode) window.startPointsSync(window.getPointsBoardCode());

// ---- Every result of every exercise (Statistics, Didn't do it…) ----
// Types like English Content and Bidirectional Language never award points, so
// their completions never show up in the points ledger — Statistics counts them
// from here, picked out by the result's own type (so the ones inside
// Homework/Class sets count too). __allResults keeps every result of every
// exercise (sets' exercises included) for Top Active Students.
window.__plainCompletions = [];
window.__allResults = [];
let plainCodes = new Set();
/* How long a student spent on each exercise of a Homework/Class set, as the set
   itself measured it (its progress records): "exercise code|student" → seconds. */
let rsRoundTimes = {};
function rsBuildRoundTimes() {
  const out = {};
  rs.docs.forEach(v => {
    if (!v || v.type !== 'HWC_PROGRESS' || !v.roundCode || !(v.timeSeconds > 0)) return;
    out[v.roundCode + '|' + String(v.studentId || '').trim().toLowerCase()] = v.timeSeconds;
  });
  rsRoundTimes = out;
}
function taRoundTimeFor(code, student) {
  return rsRoundTimes[code + '|' + String(student || '').trim().toLowerCase()] || 0;
}
window.taRoundTimeFor = taRoundTimeFor;
function rsFmtTime(sec) { return String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0'); }

function rsDerivePlain() {
  if (!plainCodes.size) return;
  // Sets made before their exercises' codes were saved in My Exercises: the set's
  // own progress records name the code of every exercise a student finished.
  const more = [];
  rs.docs.forEach(v => { if (v && v.type === 'HWC_PROGRESS' && v.roundCode && plainCodes.has(v.code) && !plainCodes.has(v.roundCode)) more.push(v.roundCode); });
  if (more.length) { more.forEach(c => plainCodes.add(c)); rsEnsureCodes(more).then(rsChanged); }
  const NO_POINTS_TYPES = ['EnglishContent', 'BilingualReader']; // as a result's type names them
  rsBuildRoundTimes();
  const all = [];
  rs.docs.forEach(v => {
    if (!(v && plainCodes.has(v.code) && typeof v.type === 'string' && v.type.indexOf('POINTS:') !== 0 && v.type !== 'HWC_PROGRESS')) return;
    // Flashcard files made before 2026-10-02 sent 0 seconds; inside a set, the set timed the exercise itself
    const t = v.type === 'Flashcard' && !v.timeSeconds ? taRoundTimeFor(v.code, v.studentId || v.name) : 0;
    all.push(t ? Object.assign({}, v, { timeSeconds: t, timeDisplay: rsFmtTime(t), timeFromSet: true }) : v);
  });
  window.__allResults = all;
  window.__plainCompletions = all.filter(r => NO_POINTS_TYPES.indexOf(r.type) !== -1);
  if (window.renderDashboard) window.renderDashboard();
  if (window.renderDashboardStats) window.renderDashboardStats();
  if (window.taCompletionsChanged) window.taCompletionsChanged();
  if (window.taWritingAiSyncSoon) window.taWritingAiSyncSoon();   // course writings with no AI feedback yet (common.js)
  if (window.taCourseResultsChanged) window.taCourseResultsChanged();   // the Course page: its tiles' 🏆 Results table buttons and an open results table
}
window.startPlainCompletionsSync = function () {
  if (!db || !window.getRecentExercises) return;
  const exercises = window.getRecentExercises() || [];
  const codes = [];
  exercises.forEach(e => {
    if (e.mergedItems && e.mergedItems.length) {
      // a set's own code only has its progress records; its exercises report under their own codes
      e.mergedItems.forEach((r, k) => {
        let c = r && r.code;
        if (!c && window.setRoundHtml) { const h = window.setRoundHtml(e, k); c = h && (h.match(/const EXERCISE_CODE = "([^"]*)"/) || [])[1]; }
        if (c) codes.push(c);
      });
      if (e.code) codes.push(e.code);
    } else if (e.code) codes.push(e.code);
  });
  // Skills course: each step + part + group's code is kept in ta_skills_links (no My Exercises item since 2026-11-05;
  // keys old or new — only the codes matter here), so its results reach the Course page's dots and results table
  try {
    // every code: the entries' own, old codes kept with them (alsoCodes), and the raw stored entries (an old numeric
    // key whose slot now has a new key too — its code was sent to students, so its results must still load)
    const links = window.taSkillsLinks ? window.taSkillsLinks() : {};
    let raw = null;
    try { raw = JSON.parse(localStorage.getItem('ta_skills_links') || 'null'); } catch (e) { raw = null; }
    [links, raw && typeof raw === 'object' ? raw : {}].forEach(o => Object.keys(o).forEach(k => {
      const v = o[k];
      if (v && typeof v === 'object') [v.code].concat(Array.isArray(v.alsoCodes) ? v.alsoCodes : []).forEach(c => { if (c) codes.push(c); });
    }));
  } catch (e) { /* ignore */ }
  // Grammar Journey (2026-11-16): one code per lesson, kept in ta_grammar_links
  try {
    const gl = JSON.parse(localStorage.getItem('ta_grammar_links') || 'null');
    if (gl && typeof gl === 'object') Object.keys(gl).forEach(k => { const v = gl[k]; if (v && typeof v === 'object' && v.code) codes.push(String(v.code)); });
  } catch (e) { /* ignore */ }
  // Dictation Journey (2026-11-19): one code per dictation, kept in ta_dictation_links
  try {
    const dl = JSON.parse(localStorage.getItem('ta_dictation_links') || 'null');
    if (dl && typeof dl === 'object') Object.keys(dl).forEach(k => { const v = dl[k]; if (v && typeof v === 'object' && v.code) codes.push(String(v.code)); });
  } catch (e) { /* ignore */ }
  plainCodes = new Set(codes);
  rsEnsureCodes(codes).then(rsDerivePlain);
};
window.startPlainCompletionsSync();

/* ---- Results backup (Settings → Backup) ----
   The backup file also carries every result of this teacher's exercises (and
   points), as kept on this device — read first, so nothing is missing. Results
   deleted from the database can be put back from such a file, under their own
   ids (so nothing is doubled). */
window.taResultsForBackup = async function () {
  await rs.ready;
  if (!db) return null;
  const codes = [...plainCodes];
  const board = window.getPointsBoardCode ? window.getPointsBoardCode() : '';
  if (board) codes.push(board);
  await rsEnsureCodes(codes);
  const own = new Set(codes.concat([...rs.loaded]));
  const out = [];
  rs.docs.forEach((v, id) => {
    if (!v || !own.has(v.code) || (typeof v.type === 'string' && v.type.indexOf('TA_SYNC:') === 0)) return;
    out.push(Object.assign({ __id: id }, v));
  });
  return out;
};
window.taRestoreResults = async function (list) {
  const res = { added: 0, there: 0, hidden: 0, failed: 0 };
  if (!db) { res.failed = list.length; return res; }
  const ok = r => r && typeof r.__id === 'string' && /^[A-Za-z0-9_-]{1,100}$/.test(r.__id) && typeof r.code === 'string' && r.kind !== 'ta-reset'
    && !(typeof r.type === 'string' && (r.type.indexOf('TA_SYNC:') === 0 || r.type === 'TA_ACCOUNT'));
  list = list.filter(ok);
  const codes = [...new Set(list.map(r => r.code))];
  // what the database still has, read fresh (and each code's "all results deleted" time)
  const have = new Set(), cutoff = Object.assign({}, window.getLocalResets ? window.getLocalResets() : {});
  for (let i = 0; i < codes.length; i += 30) {
    const snap = await getDocsFromServer(query(collection(db, 'results'), where('code', 'in', codes.slice(i, i + 30))));
    snap.docs.forEach(d => {
      have.add(d.id);
      const v = d.data() || {};
      if (v.kind === 'ta-reset' && v.resetAt && !(cutoff[v.code] >= v.resetAt)) cutoff[v.code] = v.resetAt;
    });
  }
  const todo = [];
  list.forEach(r => {
    if (have.has(r.__id)) { res.there++; return; }
    // results of an exercise whose results the teacher deleted on purpose would stay hidden anyway
    if (cutoff[r.code] && (!r.builtAt || r.builtAt <= cutoff[r.code])) { res.hidden++; return; }
    todo.push(r);
  });
  for (let i = 0; i < todo.length; i += 20) {
    await Promise.all(todo.slice(i, i + 20).map(r => {
      const data = Object.assign({}, r);
      delete data.__id;
      // a new server time, so every device's "anything new?" listener picks it up
      data.submittedAt = serverTimestamp();
      data.restoredAt = new Date().toISOString();
      return setDoc(doc(db, 'results', r.__id), data).then(() => { res.added++; }, e => { res.failed++; taReportDbError(e); });
    }));
  }
  codes.forEach(c => rs.loaded.delete(c));
  await rsEnsureCodes(codes);
  rsChanged();
  return res;
};

// Lets the teacher's own page write points directly (manual +/- adjustments,
// and "disable points" markers) using the same schema-safe document shape
// the exercise files use.
window.taAwardPoints = async function (payload) {
  if (!db) return 'failed';
  try { await addDoc(collection(db, 'results'), Object.assign({ submittedAt: serverTimestamp() }, payload)); return 'ok'; }
  catch (e) { taReportDbError(e); console.error('Points write failed:', e); return 'failed'; }
};

window.taDisableExercisePoints = async function (boardCode, exerciseCode) {
  if (!db) return 'failed';
  try {
    await addDoc(collection(db, 'results'), {
      v: 1, code: boardCode, builtAt: '', type: 'POINTS:DISABLE',
      title: 'x\u241F' + exerciseCode, name: '', score: 0, warnings: 0,
      timeSeconds: 0, timeDisplay: '00:00', date: new Date().toISOString(), submittedAt: serverTimestamp()
    });
    return 'ok';
  } catch (e) { taReportDbError(e); console.error('Disable points failed:', e); return 'failed'; }
};

// Watches every student's progress through one Homework/Class set,
// live \u2014 used by the teacher-facing results drill-down. The results
// collection is append-only (matching the rest of this app's Firestore
// rules), so each completed round is its own small record; this
// aggregates all of them, per student, into the completedFlags/lastActive
// shape the results list actually renders.
let hwcCode = '';
function rsDeriveHwc() {
  if (!hwcCode) return;
  const records = rsByCode(hwcCode).filter(v => v && v.type === 'HWC_PROGRESS');
  const byStudent = {};
  // a student whose ID was changed (✎ on the Students page) is one row: their records under an old ID count too
  const idx = typeof window.taRosterIndex === 'function' ? window.taRosterIndex() : null;
  const rosterOf = id => (idx && window.rosterStudentForId ? window.rosterStudentForId(id, idx) : null);
  records.forEach(r => {
    const st = rosterOf(r.studentId);
    const key = st ? 'roster:' + String(st.id) : r.studentId;
    if (!byStudent[key]) {
      byStudent[key] = {
        studentId: st ? st.id : r.studentId, studentName: r.name, totalCount: r.totalCount,
        ids: st && window.taStudentIds ? new Set(window.taStudentIds(st).map(x => x.toLowerCase())) : null,
        completedFlags: new Array(r.totalCount).fill(false),
        roundLabels: new Array(r.totalCount).fill(''),
        roundCodes: new Array(r.totalCount).fill(''),
        roundTimeSeconds: new Array(r.totalCount).fill(0),
        lastActive: r.date
      };
    }
    const entry = byStudent[key];
    if (typeof r.roundIndex === 'number' && r.roundIndex < entry.totalCount) {
      entry.completedFlags[r.roundIndex] = true;
      entry.roundLabels[r.roundIndex] = r.roundLabel;
      entry.roundCodes[r.roundIndex] = r.roundCode;
      entry.roundTimeSeconds[r.roundIndex] = typeof r.timeSeconds === 'number' ? r.timeSeconds : 0;
    }
    if (!entry.lastActive || new Date(r.date) > new Date(entry.lastActive)) entry.lastActive = r.date;
  });
  // A round whose answers are there counts as done even without its progress record: a
  // Dictation's record was only written when the student pressed the button under their
  // mistakes, and some closed the page first (2026-10-05).
  const codeAt = [];
  records.forEach(r => { if (typeof r.roundIndex === 'number' && r.roundCode) codeAt[r.roundIndex] = r.roundCode; });
  const setItem = (window.getRecentExercises ? window.getRecentExercises() : []).find(e => e && e.code === hwcCode);
  ((setItem && setItem.mergedItems) || []).forEach((m, i) => { if (!codeAt[i] && m && m.code) codeAt[i] = m.code; });
  const norm = x => String(x || '').trim().toLowerCase();
  Object.values(byStudent).forEach(entry => {
    for (let i = 0; i < entry.totalCount; i++) {
      if (entry.completedFlags[i] || !codeAt[i]) continue;
      const answer = rsByCode(codeAt[i]).find(v => v && typeof v.type === 'string' && v.type !== 'HWC_PROGRESS' && v.type.indexOf('POINTS:') !== 0 &&
        ((entry.studentId && (norm(v.studentId) === norm(entry.studentId) || (entry.ids && entry.ids.has(norm(v.studentId))))) || (!v.studentId && norm(v.name) === norm(entry.studentName))));
      if (!answer) continue;
      entry.completedFlags[i] = true;
      entry.roundCodes[i] = codeAt[i];
      entry.roundTimeSeconds[i] = typeof answer.timeSeconds === 'number' ? answer.timeSeconds : 0;
      if (answer.date && (!entry.lastActive || new Date(answer.date) > new Date(entry.lastActive))) entry.lastActive = answer.date;
    }
  });
  window.__hwcProgressDocs = Object.values(byStudent).map(e => ({
    studentId: e.studentId, studentName: e.studentName,
    totalCount: e.totalCount, completedCount: e.completedFlags.filter(Boolean).length,
    completedFlags: e.completedFlags, roundLabels: e.roundLabels, roundCodes: e.roundCodes,
    totalTimeSeconds: e.roundTimeSeconds.reduce((a, b) => a + b, 0),
    lastActive: e.lastActive
  }));
  window.__hwcProgressError = '';
  if (window.renderHwcResultsList) window.renderHwcResultsList();
}
// Every student's progress through one Homework/Class set (the Results drill-down):
// each finished exercise of the set is its own small record; they're gathered per student.
window.taListenHwcProgress = function (code) {
  hwcCode = code || '';
  window.__hwcProgressDocs = [];
  window.__hwcProgressError = '';
  if (!db || !code) { if (window.renderHwcResultsList) window.renderHwcResultsList(); return; }
  rsEnsureCodes([code]).then(() => {
    if (hwcCode !== code) return;
    if (!rs.loaded.has(code)) {
      window.__hwcProgressError = 'no connection';
      if (window.renderHwcResultsList) window.renderHwcResultsList();
      return;
    }
    rsDeriveHwc();
    // the set's exercises too (answers, Checked / Not checked)
    const setItem = (window.getRecentExercises ? window.getRecentExercises() : []).find(e => e && e.code === code);
    rsEnsureCodes(rsByCode(code).filter(v => v && v.type === 'HWC_PROGRESS' && v.roundCode).map(v => v.roundCode)
      .concat(((setItem && setItem.mergedItems) || []).map(m => m && m.code).filter(Boolean))).then(rsChanged);
  });
};

// Looks up one student's result for a single exercise inside a merged
// set, by that exercise's own code \u2014 used by the eye-icon drill-down.
// A round's answers: matched by the student's ID (names can differ between rounds,
// e.g. the roster name in one and the typed ID in another), then by name.
window.taFindResultByCodeAndName = async function (code, studentName, studentId) {
  if (!db || !code) return null;
  try {
    await rsEnsureCodes([code]);
    const docs = rsByCode(code).filter(v => v && typeof v.type === 'string' && v.type.indexOf('POINTS:') !== 0);
    const norm = x => String(x || '').trim().toLowerCase();
    // the student's old IDs too (✎ on the Students page can change an ID)
    const ids = studentId && typeof window.taSameStudentIds === 'function' ? window.taSameStudentIds(studentId) : new Set([norm(studentId)]);
    let matches = studentId ? docs.filter(v => norm(v.studentId) === norm(studentId)) : [];
    if (!matches.length && studentId) matches = docs.filter(v => v.studentId && ids.has(norm(v.studentId)));
    if (!matches.length) matches = docs.filter(v => norm(v.name) === norm(studentName));
    if (!matches.length && studentId) matches = docs.filter(v => norm(v.name) === norm(studentId));
    if (!matches.length) return null;
    matches.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
    return matches[0];
  } catch (e) { taReportDbError(e); console.error('Result lookup failed:', e); return null; }
};

// Permanently deletes every live (Firebase) result for a class code, so
// the teacher can reuse that same code for a fresh run of an exercise.
window.deleteAllPointsForBoard = async function (boardCode) {
  if (!db || !boardCode) return { ok: false, count: 0 };
  try {
    const SEP = '\u241F';
    const q = query(collection(db, 'results'), where('code', '==', boardCode));
    // live from the database: offline this fails, so nothing is queued (2026-10: resets pressed with
    // no internet waited on the phone, then all arrived together the next day — totals went to −120)
    const snap = await getDocsFromServer(q);
    // We never update or delete existing point records — the security rules
    // only allow creating new documents, and deleting/editing would also
    // erase "this student completed this exercise" history (which the
    // Dashboard's completion counts depend on). Instead, for every student
    // with a positive total we add ONE new negative entry that brings their
    // total to exactly 0, while every original entry (and its exercise
    // name) stays visible exactly as it was when they tap their name.
    const totals = {}; // studentId -> { total, name }
    snap.docs.forEach(d => {
      const v = d.data() || {};
      if (typeof v.type !== 'string' || v.type.indexOf('POINTS:') !== 0 || v.type === 'POINTS:DISABLE') return;
      if (typeof v.title !== 'string') return;
      const parts = v.title.split(SEP);
      if (parts.length < 3) return;
      const studentId = parts[2];
      if (!studentId) return;
      if (!totals[studentId]) totals[studentId] = { total: 0, name: v.name || studentId };
      totals[studentId].total += (v.score || 0);
      if (v.name) totals[studentId].name = v.name;
    });

    // every total that isn't 0 goes to exactly 0 — below zero too (that mends the doubled resets)
    const toReset = Object.keys(totals).filter(id => totals[id].total !== 0);
    await Promise.all(toReset.map(studentId => {
      const info = totals[studentId];
      return addDoc(collection(db, 'results'), {
        v: 1, code: boardCode, builtAt: '', type: 'POINTS:Removed',
        title: 'By teacher' + SEP + '__RESET__' + SEP + studentId,
        name: info.name, score: -info.total, warnings: 0,
        timeSeconds: 0, timeDisplay: '00:00', date: new Date().toISOString(), submittedAt: serverTimestamp()
      });
    }));

    if (window.renderPointsBoard) window.renderPointsBoard();
    if (window.renderDashboard) window.renderDashboard();
    // the students set to 0 (a student whose ID was changed has records under each of their IDs)
    const who = new Set(toReset.map(id => { const st = window.rosterStudentForId ? window.rosterStudentForId(id) : null; return st ? 'roster:' + st.id : 'id:' + id; }));
    return { ok: true, count: who.size };
  } catch (e) {
    console.error('Failed resetting points for board', boardCode, e);
    return { ok: false, count: 0 };
  }
};

// True deletion — unlike deleteAllPointsForBoard above (which preserves
// completion history), this genuinely removes every points record for the
// board, so completion counts and the Dashboard both go back to 0 too.
window.deleteAllPointsEntirelyForBoard = async function (boardCode) {
  if (!db || !boardCode) return { ok: false, count: 0 };
  try {
    const q = query(collection(db, 'results'), where('code', '==', boardCode));
    const snap = await getDocsFromServer(q);
    const pointsDocs = snap.docs.filter(d => {
      const v = d.data() || {};
      return typeof v.type === 'string' && v.type.indexOf('POINTS:') === 0;
    });
    await Promise.all(pointsDocs.map(d => deleteDoc(doc(db, 'results', d.id))));
    rsForget(pointsDocs.map(d => d.id));
    if (window.renderPointsBoard) window.renderPointsBoard();
    if (window.renderDashboard) window.renderDashboard();
    return { ok: true, count: pointsDocs.length };
  } catch (e) {
    console.error('Failed deleting points entirely for board', boardCode, e);
    return { ok: false, count: 0 };
  }
};

window.deleteLiveResultsForCode = async function (code, resetAt) {
  if (!db || !code) return { ok: false, count: 0 };
  try {
    const q = query(collection(db, 'results'), where('code', '==', code));
    const snap = await getDocsFromServer(q);
    const realCount = snap.docs.filter(d => (d.data() || {}).kind !== 'ta-reset').length;
    await Promise.all(snap.docs.map(d => deleteDoc(doc(db, 'results', d.id))));
    rsForget(snap.docs.map(d => d.id));
    // Leave a single marker behind that says "everything built before this
    // moment is expired", so old copies of the file can never pollute the
    // results again — on this computer or any other.
    await addDoc(collection(db, 'results'), {
      v: 1, kind: 'ta-reset', code: code, resetAt: resetAt || new Date().toISOString(), submittedAt: serverTimestamp()
    });
    snap.docs.length = 0;
    // Refresh the live listener's local copy immediately so the table
    // updates even before Firestore's own change notification arrives.
    window.__liveResults = [];
    if (window.renderResultsTable) window.renderResultsTable();
    return { ok: true, count: realCount };
  } catch (e) {
    taReportDbError(e);
    console.error('Failed deleting live results for code', code, e);
    return { ok: false, count: 0 };
  }
};
