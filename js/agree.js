// The parents' agreement page (agree.html?a=<code>, 2026-12-17). The teacher puts an agreement online from Loom
// (js/pages/agreements.js → results/agree-<code>, type TA_SYNC:AGREE, with the teacher's PUBLIC key). Here a parent gives
// name / phone / child, reads the rules and the punishments, answers Ha / Yo'q, signs with a finger and adds a face photo.
// The answer is locked on the phone with the public key (agLock, js/agree-lock.js) — only the teacher's Loom can open it —
// and saved as results/agr_<code>_<12 a-z0-9> = { v, code, name: '', type: 'Parent agreement', sentAt, box }: nothing
// personal outside the box, and never `submittedAt` (the app's results listener must not see it).
// Weak internet: the answer is kept on the phone (ta_agree_unsent) before the first try and sent again — same id, so never
// twice — when Qayta yuborish is pressed or any agreement link is opened again (30 days).
// Uzbek only: Latin, or Cyrillic by the switch (ta_agree_lang); T() converts the page's words and the teacher's text,
// never what the parent typed. Every text is escaped before it goes into HTML.
// agree.html?preview=1: the teacher's 👁 Preview (raw ta_agree_preview) — a banner, nothing loaded from or sent to the database.
// Raw localStorage keys only: ta_agree_lang, ta_agree_unsent, ta_agree_preview. Test hooks: window.__agSendTimeoutMs, __agSlowNoteMs, __agFetchMs.

const FIREBASE_CONFIG = {
  apiKey: "AIzaSyCefg2YghdSneABh0ZOUu3-snO4soVw0lA",
  authDomain: "teachers-assistant-app-ccd1a.firebaseapp.com",
  projectId: "teachers-assistant-app-ccd1a",
  storageBucket: "teachers-assistant-app-ccd1a.firebasestorage.app",
  messagingSenderId: "185909682129",
  appId: "1:185909682129:web:21fd63e09809eac82d8af0",
  measurementId: "G-7P60GBSYEM"
};
const BASE = 'https://firestore.googleapis.com/v1/projects/teachers-assistant-app-ccd1a/databases/(default)/documents/results/';
const KEY = '?key=AIzaSyCefg2YghdSneABh0ZOUu3-snO4soVw0lA';
const CODE_RE = /^[A-Z2-9]{6}$/;
const ID_RE = /^agr_[A-Z2-9]{6}_[a-z0-9]{12}$/;
const LANG_KEY = 'ta_agree_lang', KEPT_KEY = 'ta_agree_unsent', PREVIEW_KEY = 'ta_agree_preview', KEPT_DAYS = 30;
const PAD_W = 600, PAD_H = 240, PAD_MIN_POINTS = 10, PAD_MAX_POINTS = 2000;   // 2000 points keep the path under 20 000 characters
const STEPS = ['details', 'rules', 'punish', 'ask', 'sign', 'photo'];

const params = new URLSearchParams(location.search);
const app = document.getElementById('agApp');
const $ = sel => document.querySelector(sel);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const wait = ms => new Promise(r => setTimeout(r, ms));
const UA = navigator.userAgent || '';
// inside Telegram / Instagram / Facebook / Line the camera often won't start (same check as the Pronunciation exercises)
const IN_APP = !!(window.TelegramWebviewProxy || window.TelegramWebview) || /; wv\)|Telegram|FBAN|FBAV|Instagram|Line\//i.test(UA);
const IOS = /iPhone|iPad|iPod/i.test(UA);

const state = {
  code: String(params.get('a') || '').trim().toUpperCase(),
  preview: params.get('preview') === '1',
  lang: readLang(),
  step: 'loading',
  data: null,                      // { title, rules, punish, contact, key?, kid? }
  parent: '', phone: '+998 ', child: '',
  err: '',                         // the current step's message (Latin; drawn through T)
  strokes: [],                     // the signature: strokes of [x, y] in the 600 × 240 box
  photo: '',                       // JPEG data URL, 240 × 240
  sending: false,
  slow: false,                     // sending has taken a while: a line says the answer is kept on the phone
  pending: null,                   // { id, box } — made once per Send; Qayta yuborish sends the same
  dbStarted: false
};
const cam = { stream: null, status: 'idle', token: 0 };   // status: idle | starting | live | failed

/* ---------- language ---------- */
function readLang() { try { return localStorage.getItem(LANG_KEY) === 'cyr' ? 'cyr' : 'lat'; } catch (e) { return 'lat'; } }
const T = s => state.lang === 'cyr' ? uzLatinToCyr(s) : s;
function setLang(lang) {
  if (lang === state.lang) return;
  state.lang = lang;
  try { localStorage.setItem(LANG_KEY, lang); } catch (e) { /* private window */ }
  render();
}

/* ---------- answers kept on this phone until the database has them ---------- */
function keptAll() {
  try { const o = JSON.parse(localStorage.getItem(KEPT_KEY) || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch (e) { return {}; }
}
function keptWrite(all) {
  try { if (Object.keys(all).length) localStorage.setItem(KEPT_KEY, JSON.stringify(all)); else localStorage.removeItem(KEPT_KEY); } catch (e) { /* private window / full */ }
}
function keep(id, entry) { const all = keptAll(); all[id] = entry; keptWrite(all); }
function forget(id) { const all = keptAll(); if (id in all) { delete all[id]; keptWrite(all); } }

/* ---------- the database (the vendored SDK, loaded only when needed; never in preview) ---------- */
let fsReady = null;
function loadFirestore() {
  if (state.preview) return Promise.reject(new Error('preview'));
  if (!fsReady) {
    fsReady = Promise.all([
      import('./vendor/firebase-10.12.5/firebase-app.js'),
      import('./vendor/firebase-10.12.5/firebase-firestore.js')
    ]).then(([a, fs]) => ({ fs, db: fs.getFirestore(a.initializeApp(FIREBASE_CONFIG)) }))
      .catch(e => { fsReady = null; throw e; });
  }
  return fsReady;
}
// Offline, Firestore doesn't refuse a write — it waits. Each step gives up after a while.
const sendTimeout = () => window.__agSendTimeoutMs || 12000;
const slowNoteAfter = () => window.__agSlowNoteMs || 10000;   // after this long "Yuborilmoqda…" says the answer is kept here
const fetchTimeout = () => window.__agFetchMs || 20000;        // the agreement itself: after this long, the offline screen
function within(promise, ms) {
  return Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(Object.assign(new Error('timeout'), { code: 'timeout' })), ms))]);
}
// One answer → results/<id>, up to 3 tries. The rules refuse changing a record, so a refused (or lost) try asks the server
// whether the record is already there: then it was sent. true = the database has it.
async function sendRecord(id, code, box) {
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt) await wait(600 * attempt);
    let fs, db;
    try { ({ fs, db } = await within(loadFirestore(), sendTimeout())); } catch (e) { console.warn('Agreement: database not ready', e); continue; }
    const ref = fs.doc(db, 'results', id);
    try {
      await within(fs.setDoc(ref, { v: 1, code, name: '', type: 'Parent agreement', sentAt: fs.serverTimestamp(), box }), sendTimeout());
      return true;
    } catch (e) {
      console.warn('Agreement: sending failed', e);
      try { const snap = await within(fs.getDocFromServer(ref), sendTimeout()); if (snap.exists()) return true; } catch (e2) { /* still not there */ }
    }
  }
  return false;
}
// Every answer kept on this phone (any agreement), one at a time, in the background. Older than 30 days → dropped.
async function sendKept() {
  const old = Date.now() - KEPT_DAYS * 864e5;
  for (const id of Object.keys(keptAll())) {
    const e = keptAll()[id];
    if (!e) continue;
    const at = typeof e.at === 'number' ? e.at : Date.parse(e.at);
    if (!ID_RE.test(id) || e.code !== id.slice(4, 10) || typeof e.box !== 'string' || !(at > old)) { forget(id); continue; }
    if (await sendRecord(id, e.code, e.box)) forget(id);
  }
}
function newId(code) {
  const A = 'abcdefghijklmnopqrstuvwxyz0123456789';
  return 'agr_' + code + '_' + Array.from(crypto.getRandomValues(new Uint8Array(12)), b => A[b % 36]).join('');
}

/* ---------- the agreement ---------- */
// Only strings get through; with needKey, a public RSA key and its id too (the answer is locked with them).
function cleanAgreement(d, needKey) {
  if (!d || typeof d !== 'object' || !Array.isArray(d.rules) || !Array.isArray(d.punish)) return null;
  const strs = a => a.filter(x => typeof x === 'string');
  const out = { title: typeof d.title === 'string' ? d.title : '', rules: strs(d.rules), punish: strs(d.punish),
    contact: typeof d.contact === 'string' ? d.contact : '' };
  if (needKey) {
    if (!d.key || typeof d.key !== 'object' || d.key.kty !== 'RSA' || typeof d.kid !== 'string') return null;
    out.key = d.key; out.kid = d.kid;
  }
  return out;
}
async function loadAgreement() {
  if (state.preview) {
    let p = null;
    try { p = JSON.parse(localStorage.getItem(PREVIEW_KEY) || 'null'); } catch (e) { p = null; }
    state.data = cleanAgreement(p, false);
    go(state.data ? 'details' : 'gone');
    return;
  }
  if (!CODE_RE.test(state.code)) { go('gone'); return; }
  go('loading');
  let res, doc;
  const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), fetchTimeout());   // a dead connection can hang for minutes
  try {
    try { res = await fetch(BASE + 'agree-' + state.code + KEY, { signal: ctl.signal }); } catch (e) { go('offline'); return; }
    if (res.status === 404) { go('gone'); return; }
    if (!res.ok) { go('offline'); return; }
    try { doc = await res.json(); } catch (e) { go('offline'); return; }
  } finally { clearTimeout(timer); }
  const f = doc && doc.fields;
  let data = null;
  if (f && f.type && f.type.stringValue === 'TA_SYNC:AGREE' && f.data && typeof f.data.stringValue === 'string') {
    try { data = cleanAgreement(JSON.parse(f.data.stringValue), true); } catch (e) { data = null; }
  }
  if (!data) { go('gone'); return; }
  state.data = data;
  go('details');
}

/* ---------- checks ---------- */
const clean = s => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 80);
// '+998' and 9 digits; another '+' code: 8–15 digits in all; 9 digits alone (the prefix erased) are an Uzbek number.
function normPhone(raw) {
  const s = String(raw || '').replace(/[\s\-()]/g, '');
  const uz = /^\+998(\d*)$/.exec(s);
  if (uz) return uz[1].length === 9 ? s : '';
  if (/^\+\d{8,15}$/.test(s)) return s;
  if (/^\d{9}$/.test(s)) return '+998' + s;
  if (/^998\d{9}$/.test(s)) return '+' + s;
  return '';
}
const pointCount = () => state.strokes.reduce((n, s) => n + s.length, 0);
const signPath = () => state.strokes.map(s => s.map((p, i) => (i ? 'L' : 'M') + p[0] + ' ' + p[1]).join('')).join('');

/* ---------- drawing ---------- */
const DRAW = {
  loading: () => center('🧶', T('Yuklanmoqda…')),
  gone: () => banner() + center('🔗', T('Bu havola endi ishlamaydi.')),
  offline: () => center('', T("📶 Internet yo'q. Qayta urinib ko'ring."), button('reload', 'sk-btn-main', T('Qayta urinish'))),
  details: drawDetails,
  rules: () => page('<h2>' + esc(T('Qoidalar')) + '</h2>' + lead(T("O'quvchi quyidagi qoidalarga amal qilishi kerak:")) + list(state.data.rules) + nav(true, nextBtn())),
  punish: () => page('<h2>' + esc(T('Jazolar')) + '</h2>' + lead(T('Qoidalar buzilsa:')) + list(state.data.punish) + nav(true, nextBtn())),
  ask: () => page('<h2 class="ag-ask">' + esc(T('Bu jazolarga rozimisiz?')) + '</h2><div class="ag-yesno">' +
    button('yes', 'sk-btn-main', T('Ha')) + button('no', 'sk-btn-ghost', T("Yo'q")) + '</div>' + nav(true, '')),
  no: () => page(lead(T("O'qituvchi bilan bog'laning:")) + '<p class="ag-contact">' + esc(T(state.data.contact)) + '</p>' + nav(true, '')),
  sign: drawSign,
  photo: drawPhoto,
  sending: () => top() + head() + center('<span class="sk-spin ag-spin" aria-hidden="true"></span>', T('Yuborilmoqda…'), state.slow
    ? '<p class="ag-slow">' + esc(T("Javobingiz shu telefonda saqlanib turibdi. Internet yomon bo'lsa, havolani keyinroq qayta oching — javob o'zi yuboriladi.")) + '</p>' : ''),
  thanks: () => top() + head() + center('✅', T("Rahmat! Roziligingiz o'qituvchiga yuborildi.")),
  failed: () => top() + head() + center('', T("Yuborib bo'lmadi. Internetni tekshirib, qayta urinib ko'ring."), button('resend', 'sk-btn-main', T('Qayta yuborish')))
};
const AFTER = { details: startDbInBackground, sign: setupPad, photo: afterPhoto };

function render() {
  app.innerHTML = DRAW[state.step]();
  document.documentElement.lang = state.lang === 'cyr' ? 'uz-Cyrl' : 'uz';
  if (AFTER[state.step]) AFTER[state.step]();
}
function go(step) {
  if (state.step === 'photo' && step !== 'photo') stopCamera();
  if (step === 'photo' && state.step !== 'photo' && cam.status === 'failed') cam.status = 'idle';   // coming back: try the camera again
  state.step = step;
  state.err = '';
  render();
  try { window.scrollTo(0, 0); } catch (e) { /* old browsers */ }
}

// a message on its own card (readable over the picture)
function center(emoji, text, extra) {
  return '<section class="sk-card ag-card ag-msg"><div class="sk-center">' + (emoji ? '<div class="sk-big-emoji">' + emoji + '</div>' : '') +
    '<p>' + esc(text) + '</p>' + (extra || '') + '</div></section>';
}
function button(act, cls, label) {
  return '<button type="button" class="sk-btn ' + cls + '" data-act="' + act + '">' + esc(label) + '</button>';
}
const nextBtn = () => button('next', 'sk-btn-main', T('Keyingi →'));
const lead = text => '<p class="ag-lead">' + esc(text) + '</p>';
const list = items => '<ol class="ag-list">' + items.map(x => '<li>' + esc(T(x)) + '</li>').join('') + '</ol>';
const errBox = () => '<p class="ag-err" id="agErr">' + esc(T(state.err)) + '</p>';
function nav(back, forward) {
  return '<div class="ag-nav">' + (back ? button('back', 'sk-btn-ghost', T('← Orqaga')) : '') + forward + '</div>';
}
const banner = () => state.preview ? '<p class="ag-banner">👁 Preview — nothing is sent</p>' : '';
// the language switch (its two names are never converted) and, in preview, the banner
function top() {
  const b = (id, lang, label) => '<button type="button" id="' + id + '" data-act="' + lang + '" aria-pressed="' + (state.lang === lang) + '">' + label + '</button>';
  return '<div class="ag-top">' + banner() + '<div class="ag-lang" role="group" aria-label="O&#39;zbekcha / Ўзбекча">' +
    b('agLangLat', 'lat', 'O&#39;zbekcha') + b('agLangCyr', 'cyr', 'Ўзбекча') + '</div></div>';
}
// the agreement's title and a dot per step (spans — the rules are the only list items on the page)
function head() {
  const i = STEPS.indexOf(state.step === 'no' ? 'ask' : state.step);
  const dots = i < 0 ? '' : '<div class="ag-dots" aria-hidden="true">' +
    STEPS.map((s, k) => '<span class="' + (k < i ? 'done' : k === i ? 'on' : '') + '"></span>').join('') + '</div>';
  return '<h1 class="ag-title">' + esc(T(state.data.title)) + '</h1>' + dots;
}
const page = body => top() + head() + '<section class="sk-card ag-card">' + body + '</section>';

function field(id, type, label, value, auto, max) {
  return '<div class="ag-field"><label class="sk-label" for="' + id + '">' + esc(label) + '</label><input id="' + id + '" type="' + type +
    '" value="' + esc(value) + '" autocomplete="' + auto + '" maxlength="' + max + '" spellcheck="false"' + (type === 'tel' ? ' inputmode="tel"' : '') + '></div>';
}
function drawDetails() {
  return page('<form id="agForm" novalidate><h2>' + esc(T("Ma'lumotlaringiz")) + '</h2>' +
    field('agParent', 'text', T('Ismingiz va familiyangiz'), state.parent, 'name', 80) +
    field('agPhone', 'tel', T('Telefon raqamingiz'), state.phone, 'tel', 24) +
    field('agChild', 'text', T('Farzandingizning ismi'), state.child, 'off', 80) +
    errBox() + nav(false, '<button type="submit" class="sk-btn sk-btn-main">' + esc(T('Keyingi →')) + '</button>') + '</form>');
}
function drawSign() {
  return page('<h2>' + esc(T("Imzo qo'ying")) + '</h2>' + lead(T("Barmog'ingiz bilan quyidagi oynaga imzo qo'ying.")) +
    '<canvas id="agPad" class="ag-pad" width="' + PAD_W + '" height="' + PAD_H + '" aria-label="' + esc(T("Imzo qo'ying")) + '"></canvas>' +
    '<div class="ag-row">' + button('clear', 'sk-btn-ghost sk-btn-small', T('Tozalash')) + '</div>' + errBox() + nav(true, nextBtn()));
}
function drawPhoto() {
  const failed = cam.status === 'failed';
  const circle = state.photo ? '<img id="agPhotoImg" src="' + esc(state.photo) + '" alt="">'
    : failed ? '<p class="ag-cam-msg">' + esc(T('Kamera ochilmadi. Rasm tanlang.')) + '</p>'
    : '<video id="agVideo" playsinline muted autoplay></video>';
  const pick = button('pick', 'sk-btn-ghost', T('🖼 Rasm tanlash'));
  const actions = state.photo ? button('retake', 'sk-btn-ghost', T('Qayta olish')) + pick
    : (failed ? '' : '<button type="button" class="sk-btn sk-btn-main" id="agShot" data-act="shot"' + (cam.status === 'live' ? '' : ' disabled') + '>' +
      esc(T('📸 Rasmga olish')) + '</button>') + pick;
  return page('<h2>' + esc(T('Yuzingizni rasmga oling')) + '</h2>' + lead(T("Yuzingiz doira ichida bo'lsin.")) + (IN_APP ? chromeCard() : '') +
    '<div class="ag-cam">' + circle + '</div><div class="ag-row">' + actions + '</div>' +
    '<input type="file" id="agFile" class="ag-file" accept="image/*" capture="user" tabindex="-1" aria-hidden="true">' +
    errBox() + nav(true, button('send', state.photo ? 'sk-btn-main' : 'sk-btn-ghost', T('Yuborish'))));
}
// "Open in Chrome" inside Telegram & co. An iPhone can't be sent to Safari from there: copy the link instead.
function chromeCard() {
  const br = IOS ? 'Safari' : 'Chrome';
  return '<div class="ag-chrome" id="agOpenChrome"><p>' + esc(T('🌐 Kamera faqat ') + br + T(' brauzerida ishlaydi.')) + '</p><div class="ag-row">' +
    (IOS ? '' : button('open-browser', 'sk-btn-main', br + T("'da ochish"))) +
    button('copy-link', 'sk-btn-ghost', T('📋 Havolani nusxalash')) + '</div></div>';
}

function showErr(msg, focusId) {
  state.err = msg;
  const el = $('#agErr');
  if (el) el.textContent = T(msg);
  const f = focusId && document.getElementById(focusId);
  if (f) f.focus();
}

/* ---------- step 1 ---------- */
function startDbInBackground() {
  if (state.preview || state.dbStarted) return;
  state.dbStarted = true;
  loadFirestore().catch(e => console.warn('Agreement: database not loaded yet', e));
}
function nextFromDetails() {
  ['agParent', 'agPhone', 'agChild'].forEach(id => { const el = document.getElementById(id); if (el) onInput(el); });
  if (!clean(state.parent)) return showErr('Ismingizni yozing.', 'agParent');
  if (!normPhone(state.phone)) return showErr("Telefon raqamini to'liq yozing.", 'agPhone');
  if (!clean(state.child)) return showErr('Farzandingizning ismini yozing.', 'agChild');
  go('rules');
}
function onInput(el) {
  if (el.id === 'agParent') state.parent = el.value;
  else if (el.id === 'agPhone') state.phone = el.value;
  else if (el.id === 'agChild') state.child = el.value;
}

/* ---------- the signature ---------- */
function setupPad() {
  const c = $('#agPad');
  if (!c) return;
  const ctx = c.getContext('2d');
  Object.assign(ctx, { lineWidth: 4, lineCap: 'round', lineJoin: 'round', strokeStyle: '#12161D' });
  const line = (a, b) => { ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0] + (a === b ? 0.1 : 0), b[1]); ctx.stroke(); };
  state.strokes.forEach(s => s.forEach((p, i) => line(i ? s[i - 1] : p, p)));
  const clamp = (v, max) => Math.min(max, Math.max(0, Math.round(v)));
  const at = e => { const r = c.getBoundingClientRect(); return [clamp((e.clientX - r.left) * PAD_W / r.width, PAD_W), clamp((e.clientY - r.top) * PAD_H / r.height, PAD_H)]; };
  let cur = null;
  c.addEventListener('pointerdown', e => {
    if (e.button > 0 || pointCount() >= PAD_MAX_POINTS) return;
    e.preventDefault();
    try { c.setPointerCapture(e.pointerId); } catch (x) { /* not capturable */ }
    const p = at(e);
    cur = [p];
    state.strokes.push(cur);
    line(p, p);
    if (state.err) showErr('');
  });
  c.addEventListener('pointermove', e => {
    if (!cur) return;
    const p = at(e), last = cur[cur.length - 1];
    if (Math.abs(p[0] - last[0]) + Math.abs(p[1] - last[1]) < 2 || pointCount() >= PAD_MAX_POINTS) return;
    line(last, p);
    cur.push(p);
  });
  const end = () => { cur = null; };
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => c.addEventListener(t, end));
}
function clearPad() {
  state.strokes = [];
  const c = $('#agPad');
  if (c) c.getContext('2d').clearRect(0, 0, PAD_W, PAD_H);
}
function nextFromSign() {
  if (pointCount() < PAD_MIN_POINTS) return showErr("Iltimos, imzo qo'ying.");
  go('photo');
}

/* ---------- the photo ---------- */
function stopTracks(stream) { try { stream.getTracks().forEach(t => t.stop()); } catch (e) { /* already stopped */ } }
function stopCamera() {
  cam.token++;
  if (cam.stream) stopTracks(cam.stream);
  cam.stream = null;
  if (cam.status !== 'failed') cam.status = 'idle';
  const v = $('#agVideo');
  if (v) v.srcObject = null;
}
function cameraFailed(e) {
  if (e) console.warn('Agreement: camera', e);
  cam.status = 'failed';
  if (state.step === 'photo' && !state.photo) render();
}
async function startCamera() {
  const md = navigator.mediaDevices;
  if (!md || !md.getUserMedia) { cameraFailed(); return; }
  const token = ++cam.token;
  cam.status = 'starting';
  let stream;
  try { stream = await md.getUserMedia({ video: { facingMode: 'user' }, audio: false }); } catch (e) { if (token === cam.token) cameraFailed(e); return; }
  if (token !== cam.token || state.step !== 'photo' || state.photo) { stopTracks(stream); return; }   // left the step meanwhile
  cam.stream = stream;
  attachStream();
}
// puts the running camera into the (new) video circle; the shot button opens once frames arrive
function attachStream() {
  const v = $('#agVideo');
  if (!v || !cam.stream) return;
  const ready = () => {
    if (!(v.videoWidth > 0) || !cam.stream) return;
    cam.status = 'live';
    const b = $('#agShot');
    if (b) b.disabled = false;
  };
  v.addEventListener('loadeddata', ready);
  v.srcObject = cam.stream;
  v.play().catch(() => { /* autoplay with muted video; a new draw may replace it */ });
  ready();
}
function afterPhoto() {
  if (state.photo) return;
  if (cam.stream) attachStream();
  else if (cam.status === 'idle') startCamera();
}
// the centre square, 240 × 240, as a JPEG (white behind see-through pictures); the camera's picture as the parent saw it
function squareJpeg(src, w, h, mirror) {
  const s = Math.min(w, h), c = document.createElement('canvas');
  c.width = c.height = 240;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 240, 240);
  if (mirror) { ctx.translate(240, 0); ctx.scale(-1, 1); }
  ctx.drawImage(src, (w - s) / 2, (h - s) / 2, s, s, 0, 0, 240, 240);
  return c.toDataURL('image/jpeg', 0.75);
}
function setPhoto(photo) {
  if (!/^data:image\/jpeg;base64,/.test(photo || '')) { if (state.step === 'photo') showErr('Iltimos, rasmga oling yoki rasm tanlang.'); return; }
  state.photo = photo;
  stopCamera();
  state.err = '';
  if (state.step === 'photo') render();
}
function takeShot() {
  const v = $('#agVideo');
  if (!v || !(v.videoWidth > 0)) return;
  setPhoto(squareJpeg(v, v.videoWidth, v.videoHeight, true));
}
function choosePhoto(file) {
  if (!file) return;
  const url = URL.createObjectURL(file), img = new Image();
  img.onload = () => {
    URL.revokeObjectURL(url);
    let photo = '';
    try { if (img.naturalWidth > 0 && img.naturalHeight > 0) photo = squareJpeg(img, img.naturalWidth, img.naturalHeight, false); } catch (e) { console.warn('Agreement: picture', e); }
    setPhoto(photo);
  };
  img.onerror = () => { URL.revokeObjectURL(url); setPhoto(''); };
  img.src = url;
}
function retake() {
  state.photo = '';
  state.err = '';
  if (cam.status === 'failed') cam.status = 'idle';
  render();
}
function openBrowser() {
  const url = location.href;
  if (/Android/i.test(UA)) {
    location.href = 'intent://' + url.replace(/^https:\/\//, '') + '#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=' + encodeURIComponent(url) + ';end';
    return;
  }
  const w = window.open(url, '_blank');
  if (!w) location.href = url;
}
// copies the link; where the clipboard can't be used, the link is shown selected in a box to copy by hand
function copyLink(b) {
  const url = location.href;
  const done = () => { b.textContent = T('📋 Havolani nusxalash') + ' ✓'; };
  const byHand = () => {
    const card = $('#agOpenChrome');
    if (!card) return;
    let box = card.querySelector('.ag-url');
    if (!box) { box = document.createElement('input'); box.type = 'text'; box.readOnly = true; box.className = 'ag-url'; card.appendChild(box); }
    box.value = url;
    box.focus();
    box.select();
    try { if (document.execCommand('copy')) done(); } catch (e) { /* copy by hand */ }
  };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, byHand);
  else byHand();
}

/* ---------- sending ---------- */
async function send() {
  if (state.sending) return;
  if (!state.photo) { showErr('Iltimos, rasmga oling yoki rasm tanlang.'); return; }
  state.sending = true;
  state.slow = false;
  go('sending');
  const slowTimer = setTimeout(() => { state.slow = true; if (state.step === 'sending') render(); }, slowNoteAfter());
  try {
    if (state.preview) { await wait(400); go('thanks'); return; }
    if (!state.pending) {
      const box = await agLock(state.data.key, state.data.kid, {
        v: 1, parent: clean(state.parent), phone: normPhone(state.phone), child: clean(state.child), agreed: true,
        at: new Date().toISOString(), lang: state.lang,
        saw: { title: state.data.title, rules: state.data.rules, punish: state.data.punish },
        sign: signPath(), photo: state.photo
      });
      state.pending = { id: newId(state.code), box };
      keep(state.pending.id, { code: state.code, box, at: Date.now() });   // before the first try
    }
    if (await sendRecord(state.pending.id, state.code, state.pending.box)) {
      forget(state.pending.id);
      state.pending = null;
      go('thanks');
    } else go('failed');
  } catch (e) {
    console.warn('Agreement: could not send', e);
    go('failed');
  } finally {
    clearTimeout(slowTimer);
    state.sending = false;
    state.slow = false;
  }
}

/* ---------- events ---------- */
const BACK = { rules: 'details', punish: 'rules', ask: 'punish', no: 'ask', sign: 'ask', photo: 'sign' };
const NEXT = { rules: () => go('punish'), punish: () => go('ask'), sign: nextFromSign };
const ACTIONS = {
  lat: () => setLang('lat'), cyr: () => setLang('cyr'),
  next: () => NEXT[state.step] && NEXT[state.step](),
  back: () => BACK[state.step] && go(BACK[state.step]),
  yes: () => go('sign'), no: () => go('no'),
  clear: clearPad, shot: takeShot, retake,
  pick: () => { const f = $('#agFile'); if (f) f.click(); },
  send, resend: send,
  reload: () => { loadAgreement().catch(e => { console.warn('Agreement: load', e); go('offline'); }); },
  'open-browser': openBrowser, 'copy-link': copyLink
};
app.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (b && !b.disabled && ACTIONS[b.dataset.act]) ACTIONS[b.dataset.act](b);
});
app.addEventListener('submit', e => { e.preventDefault(); if (state.step === 'details') nextFromDetails(); });
app.addEventListener('input', e => onInput(e.target));
app.addEventListener('change', e => { if (e.target.id === 'agFile') choosePhoto(e.target.files && e.target.files[0]); });
window.addEventListener('pagehide', stopCamera);

/* ---------- start ---------- */
if (!state.preview && Object.keys(keptAll()).length) sendKept().catch(e => console.warn('Agreement: kept answers', e));
loadAgreement().catch(e => { console.warn('Agreement: load', e); go('offline'); });
