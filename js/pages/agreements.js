/* Parents' agreement — the teacher's page (agreements.html, opened from Settings).
   Loaded on every page in the background, so at load it only defines functions and registers the hooks (nothing is drawn or read here).
   Agreements are kept in `ta_agreements`, the key pair in `ta_agree_keys` (both synced and in the backup). Each agreement is put online
   as `results/agree-<code>` with the PUBLIC key only (taPublishAgreement, js/firebase.js). */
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
function agList() {
  try { const v = JSON.parse(localStorage.getItem(AG_LS_LIST) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; }
}
function agSaveList(list) { localStorage.setItem(AG_LS_LIST, JSON.stringify(list)); }
function agKeys() {
  try { const v = JSON.parse(localStorage.getItem(AG_LS_KEYS) || 'null'); return v && v.kid && v.pub && v.priv ? v : null; } catch (e) { return null; }
}
/* the keys; when there are none, a new pair only while this device has no agreements at all (a new key would leave every
   earlier answer unopenable) and once sync has brought what it has */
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
    localStorage.setItem(AG_LS_KEYS, JSON.stringify(keys));
    return keys;
  })().finally(() => { agKeysPending = null; });
  return agKeysPending;
}
function agNewCode() {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ', digits = '23456789', all = letters + digits;
  const used = agList().map(a => a.code);
  for (;;) {
    const b = new Uint8Array(6); crypto.getRandomValues(b);
    const code = Array.from(b, x => all[x % all.length]).join('');
    if (/[A-Z]/.test(code) && /[2-9]/.test(code) && !used.includes(code)) return code;
  }
}
/* a pasted list → clean lines: numbers/bullets off, blanks dropped, at most 30 lines of 300 characters */
function agLines(text) {
  return String(text || '').split(/\r?\n/).map(l => l.replace(/^\s*(?:\d+[.)]|[-•*])\s*/, '').trim()).filter(Boolean).slice(0, 30).map(l => l.slice(0, 300));
}
function agSig(a, kid) {
  return taSha256(JSON.stringify([a.title, a.rules, a.punish, a.contact, kid])).slice(0, 16);
}
/* puts the agreement online when what's online isn't the current text → true when it is online and current */
async function agPublish(a) {
  const keys = agKeys();
  if (!keys) return false;
  const sig = agSig(a, keys.kid);
  if (a.onlineSig === sig) return true;
  const ok = await taPublishAgreement(a.code, { v: 1, code: a.code, title: a.title, rules: a.rules, punish: a.punish, contact: a.contact, kid: keys.kid, key: keys.pub, sig });
  if (!ok) return false;
  const list = agList(), cur = list.find(x => x.code === a.code);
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
    '<div class="ag-card-head"><b class="ag-card-title">' + agEsc(a.title) + '</b><span class="ag-card-line">' + agEsc(made) + '</span></div>' +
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

function renderAgreements() {
  const wrap = document.getElementById('agWrap');
  if (!wrap) return;
  if (!wrap.querySelector('.ag-shell')) {
    wrap.innerHTML = '<div class="ag-shell"><p class="ag-intro">Parents read your rules and punishments, agree, sign and add a photo of their face. Only you can open their answers.</p>' +
      '<div id="agKeyBox"></div><div class="ag-toolbar"><button type="button" class="mini-btn solid" id="agNewBtn" onclick="agOpenForm()">➕ New agreement</button></div>' +
      '<div id="agFormBox"></div><div id="agCards"></div></div>';
  }
  const list = agList();
  document.getElementById('agKeyBox').innerHTML = list.length && !agKeys()
    ? '<p class="ag-key-warn">🔒 Your key hasn\'t arrived on this device yet, so answers can\'t be opened here and new agreements can\'t be made. Open Loom on the device where you made your agreements, or restore your backup file (Settings → Backup).</p>' : '';
  document.getElementById('agCards').innerHTML = list.length ? list.map(agCardHtml).join('') : '<p class="ag-empty">No agreements yet.</p>';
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
    const list = agList(), now = new Date().toISOString();
    let a = agFormCode ? list.find(x => x.code === agFormCode) : null;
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
    agSaveList(agList().filter(x => x.code !== code));
    renderAgreements();
    showToast('🗑 Deleted', 'ok');
  } finally { agBusyCodes[code] = false; }
}

/* sync brought agreements or the key: redraw, but only while this section is the one shown */
window.agStoreChanged = function () { if (typeof currentActiveTab !== 'undefined' && currentActiveTab === 'agreements') renderAgreements(); };

taOnTab('agreements', renderAgreements);
taStartPage('agreements');
