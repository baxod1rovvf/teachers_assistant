/* Parents' agreement — the teacher's page (agreements.html, opened from Settings).
   Loaded on every page in the background, so at load it only defines functions and registers the hooks (nothing is drawn or read here).
   Agreements are kept in `ta_agreements` (a deleted one stays as { code, deleted }), the keys in the ring `ta_agree_keys` (both synced
   and in the backup; sync and restore join them, never shrink them — taAgreeRing / taAgreeJoin* in js/sync.js). Each agreement is put
   online as `results/agree-<code>` with the current PUBLIC key only (taPublishAgreement, js/firebase.js). */
const AG_LS_LIST = 'ta_agreements';
const AG_LS_KEYS = 'ta_agree_keys';
const AG_MSG_NO_KEY = "🔒 Your key hasn't arrived on this device yet.";
const AG_MSG_ARRIVING = '⏳ Your data is still arriving from the cloud — try again in a moment.';

let agFormCode = null;      // the agreement open in the form ('' = a new one); null = form closed
let agBusy = false;         // a Save is running
const agBusyCodes = {};     // a Copy link / Delete is running for this code
let agKeysPending = null;   // one key being made at a time

/* escapes text for HTML text and for attribute values (js/common.js escapeForHtml leaves quotes alone) */
function agEsc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
/* everything kept, deleted agreements ({ code, deleted }) too — whatever writes the list starts from this, so they stay */
function agEntries() {
  try { const v = JSON.parse(localStorage.getItem(AG_LS_LIST) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; }
}
/* the agreements (not the deleted ones) — every reader goes through this */
function agList() { return agEntries().filter(a => a && typeof a.code === 'string' && a.code && !a.deleted); }
function agSaveList(list) { localStorage.setItem(AG_LS_LIST, JSON.stringify(list)); }
function agRing() { return taAgreeRing(localStorage.getItem(AG_LS_KEYS)); }
/* the current key (the earliest — the same on every device): new agreements are put online with it */
function agKeys() { return agRing()[0] || null; }
function agKeyFor(kid) { return agRing().find(k => k.kid === kid) || null; }
/* the keys; a new pair only while the ring is empty, this device has no agreements (a new key would leave every earlier answer
   unopenable here) and sync has brought what it has */
function agEnsureKeys() {
  const have = agKeys();
  if (have) return Promise.resolve(have);
  if (agList().length) return Promise.resolve(null);
  if (agKeysPending) return agKeysPending;
  agKeysPending = (async () => {
    const limit = window.__agSyncWaitMs !== undefined ? window.__agSyncWaitMs : 10000, start = Date.now();
    while (window.taSync && !taSync.ready() && Date.now() - start < limit) await new Promise(r => setTimeout(r, 250));
    if (window.taSync && !taSync.ready()) return null;
    if (agKeys()) return agKeys();
    if (agList().length) return null;          // sync brought agreements but no key
    const keys = await agMakeKeys();
    if (agKeys()) return agKeys();             // a key came while this one was being made: that one is used, this one dropped
    if (agList().length) return null;
    localStorage.setItem(AG_LS_KEYS, JSON.stringify({ v: 2, keys: taAgreeRing(keys) }));
    return agKeys();
  })().finally(() => { agKeysPending = null; });
  return agKeysPending;
}
function agNewCode() {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ', digits = '23456789', all = letters + digits;
  const used = agEntries().map(a => a && a.code);   // never a deleted agreement's code either
  for (;;) {
    const b = new Uint8Array(6); crypto.getRandomValues(b);
    const code = Array.from(b, x => all[x % all.length]).join('');
    if (/[A-Z]/.test(code) && /[2-9]/.test(code) && !used.includes(code)) return code;
  }
}
/* a pasted list → clean lines: numbers/bullets off (only when a space follows: "-5 ball" and "8.30 dan" stay), blanks dropped,
   at most 30 lines of 300 characters */
function agLines(text) {
  return String(text || '').split(/\r?\n/).map(l => l.replace(/^\s*(?:\d+[.)]|[-•*])(?=\s|$)\s*/, '').trim()).filter(Boolean).slice(0, 30).map(l => l.slice(0, 300));
}
function agSig(a, kid) {
  return taSha256(JSON.stringify([a.title, a.rules, a.punish, a.contact, kid])).slice(0, 16);
}
/* puts the agreement online (with the current key) when what's online isn't the current text → true when it is online and current */
async function agPublish(a) {
  const keys = agKeys();
  if (!keys) return false;
  const sig = agSig(a, keys.kid);
  if (a.onlineSig === sig) return true;
  let ok = false;
  try {
    await agWaitDb();                          // js/firebase.js is a module and may still be loading
    ok = await taPublishAgreement(a.code, { v: 1, code: a.code, title: a.title, rules: a.rules, punish: a.punish, contact: a.contact, kid: keys.kid, key: keys.pub, sig });
  } catch (e) { ok = false; }
  if (!ok) return false;
  const list = agEntries(), cur = list.find(x => x && x.code === a.code && !x.deleted);
  if (cur) { cur.onlineSig = sig; agSaveList(list); }
  a.onlineSig = sig;
  return true;
}
function agLink(code) {
  return (window.skAppUrl || (/^https:/.test(TA_APP_URL) ? TA_APP_URL : '')) + 'agree.html?a=' + code;
}

function agNumbered(items) { return '<ol>' + (items || []).map(t => '<li>' + agEsc(t) + '</li>').join('') + '</ol>'; }
function agCardHtml(a) {
  const code = agEsc(a.code), q = "'" + code + "'";
  const made = a.createdAt ? 'Made ' + new Date(a.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '';
  return '<div class="ag-card" data-code="' + code + '">' +
    '<div class="ag-card-head"><b class="ag-card-title">' + agEsc(a.title) + '</b><span class="ag-card-line" data-made="' + agEsc(made) + '">' + agEsc(made) + '</span></div>' +
    '<details class="ag-rules"><summary>Rules and punishments</summary>' +
      '<p class="ag-sub">Rules</p>' + agNumbered(a.rules) + '<p class="ag-sub">Punishments</p>' + agNumbered(a.punish) +
      '<p class="ag-sub">Contact</p><p>' + agEsc(a.contact) + '</p></details>' +
    '<div class="ag-actions">' +
      '<button type="button" class="mini-btn solid" onclick="agCopyLink(' + q + ')">🔗 Copy link</button>' +
      '<button type="button" class="mini-btn" onclick="agPreview(' + q + ')">👁 Preview</button>' +
      '<button type="button" class="mini-btn" onclick="agOpenForm(' + q + ')">✎ Edit</button>' +
      '<button type="button" class="mini-btn danger" onclick="agDelete(' + q + ')">🗑 Delete</button>' +
    '</div><div class="ag-answers"></div></div>';
}
function agFormHtml(a) {
  a = a || {};
  return '<div class="roster-form-box ag-form" id="agForm">' +
    '<p class="ag-hint">Write in Uzbek with Latin letters — parents can switch to Cyrillic, and Loom changes the letters for them. Check it with 👁 Preview.</p>' +
    '<div class="title-field"><label class="field-label" for="agTitle">Title</label><input type="text" id="agTitle" maxlength="120" value="' + agEsc(a.title || '') + '"></div>' +
    '<div class="title-field"><label class="field-label" for="agRules">Rules (one per line)</label><textarea id="agRules" rows="6">' + agEsc((a.rules || []).join('\n')) + '</textarea></div>' +
    '<div class="title-field"><label class="field-label" for="agPunish">Punishments (one per line)</label><textarea id="agPunish" rows="4">' + agEsc((a.punish || []).join('\n')) + '</textarea></div>' +
    '<div class="title-field"><label class="field-label" for="agContact">Your contact (shown to parents who say no)</label><input type="text" id="agContact" maxlength="200" value="' + agEsc(a.contact || '') + '"></div>' +
    '<p class="ag-err" id="agFormErr" role="alert"></p>' +
    '<div class="ag-actions"><button type="button" class="mini-btn solid" onclick="agSaveForm()">Save</button>' +
    '<button type="button" class="mini-btn" onclick="agPreview()">👁 Preview</button>' +
    '<button type="button" class="mini-btn" onclick="agCloseForm()">Cancel</button></div></div>';
}

/* ---------- Answers: kept on this device, opened with the private key, one row per family ---------- */
const AG_NOTE_OFFLINE = "📶 Couldn't check for new answers — showing the ones on this device.";
const AG_FRESH_MS = 30000;      // a redraw within this time reuses what was just loaded (every listed answer is a database read)
const agLastRes = {};           // code → { at, res }
const agLoading = {};           // code → the load that is running
const agShown = new Map();      // id → the opened answer drawn on the page (the sheet reads from here)
const agOpenCache = new Map();  // `kid|id` → the (running or finished) opening of that answer

/* the kept answers: IndexedDB `ta_agree_answers<account>`, store `answers`, key = record id (like taBigDb in common.js) */
function agStoreDb() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open('ta_agree_answers' + (window.__TA_NS || ''), 1);
    r.onupgradeneeded = () => r.result.createObjectStore('answers', { keyPath: 'id' });
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
async function agStoreRead() {
  try {
    const db = await agStoreDb();
    return await new Promise(resolve => {
      const req = db.transaction('answers', 'readonly').objectStore('answers').getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => resolve([]);
    });
  } catch (e) { return []; }       // no IndexedDB: answers are downloaded each time, just not kept
}
async function agStoreWrite(put, del) {
  try {
    const db = await agStoreDb();
    await new Promise(resolve => {
      const tx = db.transaction('answers', 'readwrite'), st = tx.objectStore('answers');
      (put || []).forEach(r => st.put(r)); (del || []).forEach(id => st.delete(id));
      tx.oncomplete = tx.onerror = tx.onabort = () => resolve();
    });
  } catch (e) { /* not kept */ }
}
async function agStoreForgetCode(code) {
  const ids = (await agStoreRead()).filter(r => r.code === code).map(r => r.id);
  if (ids.length) await agStoreWrite([], ids);
}

/* js/firebase.js is a module and can still be loading when the page is first drawn (waits 20 s; test hook window.__agDbWaitMs) */
async function agWaitDb() {
  const ready = () => window.taPublishAgreement && window.taAgreeListAnswers && window.taAgreeGetAnswers;
  const limit = window.__agDbWaitMs !== undefined ? window.__agDbWaitMs : 20000, start = Date.now();
  while (!ready() && Date.now() - start < limit) await new Promise(r => setTimeout(r, 250));
  if (!ready()) throw new Error('database not loaded');
}
/* the answers of one agreement: list the ids (cheap), download only the ones not kept, forget kept ones no longer listed */
async function agLoadAnswers(code) {
  const kept = (await agStoreRead()).filter(r => r.code === code);
  try {
    await agWaitDb();
    const listed = await taAgreeListAnswers(code);
    const have = new Set(kept.map(r => r.id)), ids = new Set(listed.map(x => x.id));
    const need = listed.filter(x => !have.has(x.id)), gone = kept.filter(r => !ids.has(r.id)).map(r => r.id);
    const got = need.length ? await taAgreeGetAnswers(need.map(x => x.id)) : [];
    const fresh = [];
    got.forEach((g, i) => { if (g && typeof g.box === 'string') fresh.push({ id: need[i].id, code, sentAt: g.sentAt || need[i].sentAt || 0, box: g.box }); });
    await agStoreWrite(fresh, gone);
    (window.__agLoadInfo = window.__agLoadInfo || {})[code] = { listed: listed.length, fetched: fresh.length };
    return { records: kept.filter(r => ids.has(r.id)).concat(fresh), note: '' };
  } catch (e) {
    return { records: kept, note: AG_NOTE_OFFLINE };
  }
}
/* one load at a time per code, and a redraw soon after reuses it */
function agLoadOnce(code) {
  const last = agLastRes[code];
  if (last && Date.now() - last.at < AG_FRESH_MS && !last.res.note) return Promise.resolve(last.res);
  if (!agLoading[code]) {
    agLoading[code] = agLoadAnswers(code).then(res => { agLastRes[code] = { at: Date.now(), res }; return res; })
      .finally(() => { delete agLoading[code]; });
  }
  return agLoading[code];
}

/* what comes out of a box can be forged (anyone can lock an answer with the public key): only strings, cut to their limits */
function agCut(v, n) { return typeof v === 'string' ? v.slice(0, n) : ''; }
function agStrings(a) { return Array.isArray(a) ? a.filter(x => typeof x === 'string').slice(0, 30).map(x => x.slice(0, 300)) : []; }
const agBoxKids = new Map();    // id → the key id written in its box ('' when the box can't be read); a record never changes
function agBoxKid(rec) {
  if (!agBoxKids.has(rec.id)) {
    let kid = '';
    try { const b = JSON.parse(rec.box); if (b && typeof b.kid === 'string') kid = b.kid; } catch (e) { /* broken: no key opens it */ }
    agBoxKids.set(rec.id, kid);
  }
  return agBoxKids.get(rec.id);
}
/* opened with the key of the ring the box was locked with (no such key here → 🔒); one decrypt per answer and key, even when a
   redraw asks again while it is running */
function agOpenAnswer(rec) {
  const keys = agKeyFor(agBoxKid(rec));
  if (!keys) return agOpenNow(rec, null);
  const ck = keys.kid + '|' + rec.id;
  if (!agOpenCache.has(ck)) agOpenCache.set(ck, agOpenNow(rec, keys));
  return agOpenCache.get(ck);
}
async function agOpenNow(rec, keys) {
  const base = { id: rec.id, code: rec.code, sentAt: rec.sentAt || 0 };
  if (!keys) return Object.assign(base, { locked: 'other-key' });
  let o;
  try { o = await agUnlock(keys, rec.box); } catch (e) { return Object.assign(base, { locked: e && e.message === 'other-key' ? 'other-key' : 'broken' }); }
  if (!o || typeof o !== 'object') return Object.assign(base, { locked: 'broken' });
  const saw = o.saw && typeof o.saw === 'object' ? o.saw : {};
  const ans = Object.assign(base, {
    parent: agCut(o.parent, 80), phone: agCut(o.phone, 20), child: agCut(o.child, 80), at: agCut(o.at, 40), lang: o.lang === 'cyr' ? 'cyr' : 'lat',
    saw: { title: agCut(saw.title, 120), rules: agStrings(saw.rules), punish: agStrings(saw.punish) },
    sign: agSafePath(o.sign), photo: agSafePhoto(o.photo) });
  return ans;
}
function agTime(a) { return a.sentAt || Date.parse(a.at) || 0; }
/* one row per family (same phone digits + same child name), the newest; locked ones always stay; newest first */
function agNewestPerFamily(list) {
  const best = new Map(), out = [];
  list.forEach(a => {
    if (a.locked) { out.push(a); return; }
    const fam = String(a.phone).replace(/\D/g, '') + '|' + String(a.child).toLowerCase().replace(/\s+/g, ' ').trim();
    const cur = best.get(fam);
    if (!cur || agTime(a) > agTime(cur)) best.set(fam, a);
  });
  return out.concat(Array.from(best.values())).sort((x, y) => agTime(y) - agTime(x));
}
function agRowDate(a) {
  const t = agTime(a);
  return t ? new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false }) : '';
}
function agRowHtml(a) {
  if (a.locked) return '<div class="ag-answer ag-locked" data-id="' + agEsc(a.id) + '"><span class="ag-lock-text">🔒 Can\'t open this answer on this device</span>' +
    '<span class="ag-date">' + agEsc(agRowDate(a)) + '</span></div>';
  return '<div class="ag-answer" data-id="' + agEsc(a.id) + '" role="button" tabindex="0">' +
    (a.photo ? '<img class="ag-photo" alt="" src="' + agEsc(a.photo) + '">' : '') +
    '<div class="ag-answer-info"><b class="ag-name">' + agEsc(a.parent || '—') + '</b><span>' + agEsc(a.phone) + '</span>' +
    '<span>Child: ' + agEsc(a.child) + '</span><span class="ag-date">' + agEsc(agRowDate(a)) + '</span></div>' +
    (a.sign ? '<div class="ag-sign"><svg viewBox="0 0 600 240" aria-hidden="true"><path d="' + agEsc(a.sign) + '"/></svg></div>' : '') + '</div>';
}
/* fills each card's answers (after the cards are drawn); a card drawn over meanwhile is left alone */
function agFillAnswers() {
  document.querySelectorAll('#agCards .ag-card').forEach(card => {
    card.querySelector('.ag-answers').innerHTML = '<p class="ag-note">Loading answers…</p>';
    agFillCard(card, card.dataset.code);
  });
}
async function agFillCard(card, code) {
  let res;
  try { res = await agLoadOnce(code); } catch (e) { res = { records: [], note: AG_NOTE_OFFLINE }; }
  const rows = agNewestPerFamily(await Promise.all(res.records.map(agOpenAnswer)));
  if (!card.isConnected) return;
  rows.forEach(a => { if (!a.locked) agShown.set(a.id, a); });
  const box = card.querySelector('.ag-answers');
  box.innerHTML = (res.note ? '<p class="ag-note">' + agEsc(res.note) + '</p>' : '') +
    (rows.length ? rows.map(agRowHtml).join('') : (res.note ? '' : '<p class="ag-empty">No answers yet.</p>'));
  const line = card.querySelector('.ag-card-line');
  if (line) line.textContent = [line.dataset.made, rows.length + (rows.length === 1 ? ' answer' : ' answers')].filter(Boolean).join(' · ');
}

/* ---------- The printable sheet ---------- */
function agPad(n) { return String(n).padStart(2, '0'); }
function agSheetDate(a) {
  const t = agTime(a); if (!t) return '';
  const d = new Date(t);
  return agPad(d.getDate()) + '.' + agPad(d.getMonth() + 1) + '.' + d.getFullYear() + ' ' + agPad(d.getHours()) + ':' + agPad(d.getMinutes());
}
function agSheetHtml(a) {
  const tr = s => a.lang === 'cyr' ? uzLatinToCyr(s) : s;     // the page's words and the teacher's texts; what the parent typed stays as typed
  const list = items => '<ol>' + items.map(t => '<li>' + agEsc(tr(t)) + '</li>').join('') + '</ol>';
  const row = (label, value) => '<p class="ag-line"><span>' + agEsc(tr(label)) + '</span> ' + agEsc(value) + '</p>';
  return '<div class="ag-sheet-bar"><button type="button" class="mini-btn solid" onclick="agPrint()">🖨 Print</button>' +
    '<button type="button" class="mini-btn" onclick="agCloseSheet()">Close</button></div>' +
    '<div class="ag-sheet-page"><h2>' + agEsc(tr('Ota-ona roziligi')) + '</h2><h3>' + agEsc(tr(a.saw.title)) + '</h3>' +
    row('Ota-ona:', a.parent) + row('Telefon:', a.phone) + row('Farzandi:', a.child) + row('Sana:', agSheetDate(a)) +
    '<h4>' + agEsc(tr('Qoidalar')) + '</h4>' + list(a.saw.rules) + '<h4>' + agEsc(tr('Jazolar')) + '</h4>' + list(a.saw.punish) +
    '<p class="ag-line ag-yes"><b>' + agEsc(tr('Javob: Ha')) + '</b></p>' +
    (a.sign ? '<h4>' + agEsc(tr('Imzo')) + '</h4><div class="ag-sheet-sign"><svg viewBox="0 0 600 240" aria-hidden="true"><path d="' + agEsc(a.sign) + '"/></svg></div>' : '') +
    (a.photo ? '<h4>' + agEsc(tr('Rasm')) + '</h4><img class="ag-sheet-photo" alt="" src="' + agEsc(a.photo) + '">' : '') + '</div>';
}
let agSheetFrom = null;     // the row that opened the sheet (focus goes back to it)
function agShowSheet(id) {
  const a = agShown.get(id);
  if (!a || a.locked) return;
  let el = document.getElementById('agSheet');
  if (!el) {
    el = document.createElement('div'); el.id = 'agSheet'; el.setAttribute('translate', 'no'); el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
    document.body.appendChild(el);
  }
  agSheetFrom = document.activeElement;
  el.innerHTML = agSheetHtml(a); el.hidden = false; el.scrollTop = 0;
  const b = el.querySelector('button'); if (b) b.focus();
}
function agCloseSheet() {
  const el = document.getElementById('agSheet');
  if (el) { el.hidden = true; el.innerHTML = ''; }
  if (agSheetFrom && agSheetFrom.isConnected) agSheetFrom.focus();
  agSheetFrom = null;
}
function agPrint() { window.print(); }   // the print rules (css/agreements.css) follow the open sheet, however printing starts
document.addEventListener('keydown', e => { if (e.key === 'Escape') { const s = document.getElementById('agSheet'); if (s && !s.hidden) agCloseSheet(); } });
/* rows open the sheet by click and by keyboard (the ids come from the database, so they never go into an inline handler) */
function agRowOpen(e) {
  const row = e.target.closest && e.target.closest('#agWrap .ag-answer:not(.ag-locked)');
  if (!row) return;
  if (e.type === 'keydown') { if (e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); }
  agShowSheet(row.dataset.id);
}

function renderAgreements() {
  const wrap = document.getElementById('agWrap');
  if (!wrap) return;
  if (!wrap.querySelector('.ag-shell')) {
    wrap.innerHTML = '<div class="ag-shell"><p class="ag-intro">Parents read your rules and punishments, agree, sign and add a photo of their face. Only you can open their answers.</p>' +
      '<div id="agKeyBox"></div><div class="ag-toolbar"><button type="button" class="mini-btn solid" id="agNewBtn" onclick="agOpenForm()">➕ New agreement</button></div>' +
      '<div id="agFormBox"></div><div id="agCards"></div></div>';
    wrap.addEventListener('click', agRowOpen); wrap.addEventListener('keydown', agRowOpen);
  }
  const list = agList();
  document.getElementById('agKeyBox').innerHTML = list.length && !agKeys()
    ? '<p class="ag-key-warn">🔒 Your key hasn\'t arrived on this device yet, so answers can\'t be opened here and new agreements can\'t be made. Open Loom on the device where you made your agreements, or restore your backup file (Settings → Backup).</p>' : '';
  document.getElementById('agCards').innerHTML = list.length ? list.map(agCardHtml).join('') : '<p class="ag-empty">No agreements yet.</p>';
  agFillAnswers();
}

function agOpenForm(code) {
  const a = code ? agList().find(x => x.code === code) : null;
  if (code && !a) return;
  agFormCode = a ? a.code : '';
  renderAgreements();
  document.getElementById('agFormBox').innerHTML = agFormHtml(a);
  const t = document.getElementById('agTitle'); if (t) t.focus();
}
function agCloseForm() {
  agFormCode = null;
  const box = document.getElementById('agFormBox'); if (box) box.innerHTML = '';
}
function agFormValues() {
  const v = id => (document.getElementById(id) || {}).value || '';
  return { title: v('agTitle').trim(), rules: agLines(v('agRules')), punish: agLines(v('agPunish')), contact: v('agContact').trim() };
}
function agFormError(msg) { const e = document.getElementById('agFormErr'); if (e) e.textContent = msg || ''; }

async function agSaveForm() {
  if (agBusy || agFormCode === null) return;
  const f = agFormValues();
  const err = !f.title ? 'Write a title.' : !f.rules.length ? 'Write at least one rule.' : !f.punish.length ? 'Write at least one punishment.'
    : !f.contact ? 'Write your contact for parents who say no.' : '';
  agFormError(err);
  if (err) return;
  agBusy = true;
  try {
    const keys = await agEnsureKeys();
    if (!keys) { agFormError(agList().length ? AG_MSG_NO_KEY : AG_MSG_ARRIVING); return; }
    const list = agEntries(), now = new Date().toISOString();
    let a = agFormCode ? list.find(x => x && x.code === agFormCode && !x.deleted) : null;
    if (a) { Object.assign(a, f, { editedAt: now }); }
    else { a = Object.assign({ code: agNewCode(), createdAt: now, editedAt: now, onlineSig: '' }, f); list.push(a); }
    agSaveList(list);
    agCloseForm(); renderAgreements();
    const ok = await agPublish(a);
    if (ok) showToast('✅ Saved and online', 'ok');
    else showToast("⚠️ Saved on this device, but couldn't put it online. Press 🔗 Copy link to try again.");
  } finally { agBusy = false; }
}

async function agCopyLink(code) {
  const a = agList().find(x => x.code === code);
  if (!a || agBusyCodes[code]) return;
  agBusyCodes[code] = true;
  try {
    if (!(await agPublish(a))) { showToast("⚠️ Couldn't put the agreement online — check the internet"); return; }
    try { await navigator.clipboard.writeText(agLink(code)); } catch (e) { window.prompt('Copy this link', agLink(code)); }
    showToast('🔗 Link copied', 'ok');
  } finally { agBusyCodes[code] = false; }
}

/* shows the parents' page with the open form (else the saved agreement) — nothing is saved or sent */
function agPreview(code) {
  let p;
  if (!code && document.getElementById('agForm')) p = agFormValues();
  else p = agList().find(x => x.code === code);
  if (!p) return;
  taRaw.set('ta_agree_preview', JSON.stringify({ v: 1, title: p.title, rules: p.rules, punish: p.punish, contact: p.contact }));
  window.open('agree.html?preview=1', '_blank');
}

async function agDelete(code) {
  const a = agList().find(x => x.code === code);
  if (!a || agBusyCodes[code]) return;
  agBusyCodes[code] = true;
  try {
    let ids;
    try { ids = (await taAgreeListAnswers(code)).map(x => x.id); } catch (e) { showToast("⚠️ Couldn't reach the database — nothing was deleted"); return; }
    if (!window.confirm('Delete "' + a.title + '" and its ' + ids.length + (ids.length === 1 ? ' answer' : ' answers') + '? They can\'t be brought back — print any you need first.')) return;
    if (!(await taDeleteAgreementOnline(code, ids))) { showToast("⚠️ Some answers couldn't be deleted — try again"); return; }
    // kept as { code, deleted }: sync and restore then never bring it back from an older copy
    agSaveList(agEntries().filter(x => !(x && x.code === code)).concat([{ code, deleted: new Date().toISOString() }]));
    delete agLastRes[code];
    await agStoreForgetCode(code);
    renderAgreements();
    showToast('🗑 Deleted', 'ok');
  } finally { agBusyCodes[code] = false; }
}

/* sync brought agreements or the key: redraw, but only while this section is the one shown */
window.agStoreChanged = function () { if (typeof currentActiveTab !== 'undefined' && currentActiveTab === 'agreements') renderAgreements(); };

taOnTab('agreements', renderAgreements);
taStartPage('agreements');
