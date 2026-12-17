/* ================= PAGES & TAB SWITCHING =================
   Every sidebar section is its own HTML file. A "tab" is one panel; the Create
   page holds several (the picker plus every exercise builder). Moving between
   sections doesn't reload the app: taNavigate() fetches the other section's
   file once, adds its panels and scripts to this page, and switches to it
   (see PAGE NAVIGATION below). Opening any file directly still works too. */
/* ================= ANIMATION BUDGET =================
   Every looping Lottie animation pauses while it can't be seen (scrolled
   away, inside the closed sidebar, or the tab is in the background) and
   resumes when it comes back. Phones also draw them at lower quality. This
   keeps the app smooth on phones and saves battery. */
const TA_LOW_POWER = (window.matchMedia && window.matchMedia('(max-width: 860px), (pointer: coarse)').matches) ||
  !!(navigator.connection && navigator.connection.saveData);
(function () {
  if (typeof lottie === 'undefined' || lottie.__taManaged) return;
  lottie.__taManaged = true;
  if (TA_LOW_POWER && lottie.setQuality) lottie.setQuality('low');
  const managed = new Map(); // container -> { anim, visible }
  const sync = entry => {
    const { anim, visible } = entry;
    const shouldRun = visible && !document.hidden;
    if (!shouldRun && !anim.isPaused) { anim.__taAutoPaused = true; anim.pause(); }
    else if (shouldRun && anim.__taAutoPaused) { anim.__taAutoPaused = false; anim.play(); }
  };
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
    entries.forEach(e => {
      const entry = managed.get(e.target);
      if (!entry) return;
      // off-screen or hidden (visibility:hidden, e.g. the closed sidebar) counts as not visible
      entry.visible = e.isIntersecting && getComputedStyle(e.target).visibility !== 'hidden';
      sync(entry);
    });
  }) : null;
  document.addEventListener('visibilitychange', () => managed.forEach(sync));
  // the sidebar hides with visibility, which IntersectionObserver doesn't report: re-check when it opens/closes
  document.addEventListener('transitionend', e => {
    if (!e.target.classList || !e.target.classList.contains('sidebar')) return;
    managed.forEach((entry, el) => { if (e.target.contains(el)) { entry.visible = getComputedStyle(el).visibility !== 'hidden'; sync(entry); } });
  });
  const load = lottie.loadAnimation.bind(lottie);
  lottie.loadAnimation = function (params) {
    const anim = load(params);
    const el = params && params.container;
    if (io && el && params.loop !== false && params.autoplay !== false) {
      const old = managed.get(el);
      if (old) managed.delete(el);
      managed.set(el, { anim: anim, visible: true });
      io.observe(el);
      anim.addEventListener('destroy', () => { managed.delete(el); io.unobserve(el); });
    }
    return anim;
  };
})();

const TA_PAGES = {
  main: 'index.html',
  createpicker: 'create.html',
  dashboard: 'statistics.html',
  course: 'course.html',
  // the Course's three journeys (2026-11-23: one page each; the top bar's 🗺️ Course stays lit on them)
  ieltsjourney: 'ieltsjourney.html',
  grammarjourney: 'grammarjourney.html',
  dictationjourney: 'dictationjourney.html',
  myexercises: 'my-exercises.html',
  students: 'students.html',
  results: 'results.html',
  settings: 'settings.html',
  agreements: 'agreements.html'
};
const BUILDER_TABS = ['wordorder', 'makeaword', 'flashcard', 'presentation', 'pronunciation', 'spelling', 'canknock', 'cargame', 'rocket', 'maze', 'test', 'sentences', 'bilingual', 'engcontent', 'dictation', 'jungle', 'bamboozle', 'ielts-listening', 'ielts-reading', 'ielts-writing', 'ielts-speaking'];
const READY_TABS = ['flashcard', 'wordorder', 'makeaword', 'spelling', 'canknock', 'cargame', 'pronunciation', 'rocket', 'maze', 'sentences', 'bilingual', 'engcontent', 'dictation', 'jungle', 'bamboozle'];
const INPROCESS_TABS = ['presentation', 'test'];
const CREATE_TABS = READY_TABS.concat(INPROCESS_TABS);

function pageForTab(tab) {
  if (TA_PAGES[tab]) return TA_PAGES[tab];
  if (BUILDER_TABS.indexOf(tab) !== -1 || tab === 'hwcbuilder' || tab === 'hwcround') return TA_PAGES.createpicker;
  return TA_PAGES.main;
}

/* Each page script registers what to render when one of its panels is shown. */
const TA_TAB_HOOKS = {};
function taOnTab(tab, fn) { TA_TAB_HOOKS[tab] = fn; }

const MASTHEAD_COPY = {
  builderDefault: { eyebrow: "✎ Loom", title: "Build exercises in minutes", sub: "Type your content, hit create, and a ready-to-use interactive exercise downloads straight to your computer — no coding required." },
  createpicker: { eyebrow: "➕ Create", title: "Pick an exercise type", sub: "Ready to use, in process, or merge a few together — everything starts here." },
  hwcbuilder: { eyebrow: "📚 Homework & Class", title: "Build your set", sub: "Pick exercises from My Exercises, put them in order, then generate one combined file." },
  main: { eyebrow: "🎓 Loom", title: "Welcome back", sub: "Everything you need to build, share, and track classroom exercises." },
  ieltsjourney: { eyebrow: "🎯 IELTS Journey", title: "IELTS Journey", sub: "Your groups on the 20 steps." },
  grammarjourney: { eyebrow: "📚 Grammar Journey", title: "Grammar Journey", sub: "One link per lesson for every group." },
  dictationjourney: { eyebrow: "✍️ Dictation Journey", title: "Dictation Journey", sub: "One link per dictation for every group." },
  course: { eyebrow: "🗺️ Course", title: "Skills course", sub: "Your groups on the 20 steps. Open a group to teach its next step, send each part's link and see how every student is doing." },
  dashboard: { eyebrow: "📊 Statistics", title: "Your classroom at a glance", sub: "Each exercise type's last 7 days, and today compared with yesterday." },
  myexercises: { eyebrow: "📁 My Exercises", title: "Everything you've built", sub: "Every exercise you've created — reopen it to make a new version, jump to its results, or turn off its points." },
  students: { eyebrow: "Students & Points", title: "Your groups and students", sub: "Groups, their lesson times, students' IDs and points." },
  results: { eyebrow: "📊 Results", title: "Student Results", sub: "Track your students' progress, view results and help them achieve their goals." },
  settings: { eyebrow: "⚙️ Settings", title: "Settings", sub: "Install on this device, backup and status." },
  agreements: { eyebrow: "📝 Parents' agreement", title: "Parents' agreement", sub: "Rules, punishments and every parent's answer." }
};

function updateMasthead(tab) {
  const copy = MASTHEAD_COPY[tab] || MASTHEAD_COPY.builderDefault;
  const eyebrowEl = document.getElementById('mastheadEyebrow');
  const titleEl = document.getElementById('mastheadTitle');
  const subEl = document.getElementById('mastheadSubtitle');
  if (eyebrowEl) eyebrowEl.textContent = copy.eyebrow;
  if (titleEl) titleEl.textContent = copy.title;
  if (subEl) subEl.textContent = copy.sub;
}

/* ================= SOUND EFFECTS ================= */
let __taAudioCtx = null;
function taGetAudioCtx() {
  try {
    if (!__taAudioCtx) __taAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (__taAudioCtx.state === 'suspended') __taAudioCtx.resume();
    return __taAudioCtx;
  } catch (e) { return null; }
}
function taBeep(freq, dur, type, vol) {
  const ctx = taGetAudioCtx();
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(vol || 0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(gain); gain.connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + dur);
  } catch (e) { /* ignore */ }
}
const LS_SOUND_ENABLED = 'ta_sound_enabled';
function taSoundEnabled() {
  try { return localStorage.getItem(LS_SOUND_ENABLED) !== 'off'; } catch (e) { return true; }
}
function setSoundEnabled(on) {
  try { localStorage.setItem(LS_SOUND_ENABLED, on ? 'on' : 'off'); } catch (e) { /* ignore */ }
  updateSoundToggleUI();
  if (on) taBeep(880, 0.08, 'triangle', 0.14);
}
// The speaker button at the top of the Dashboard.
function updateSoundToggleUI() {
  const btn = document.getElementById('soundToggleBtn');
  if (!btn) return;
  const on = taSoundEnabled();
  const label = on ? 'Sound effects: On' : 'Sound effects: Off';
  btn.textContent = on ? '🔊' : '🔇';
  btn.title = label;
  btn.setAttribute('aria-label', label);
  btn.classList.toggle('muted', !on);
}
function taSuccessChime() {
  if (!taSoundEnabled()) return;
  [880, 1175].forEach((f, i) => setTimeout(() => taBeep(f, 0.16, 'triangle', 0.13), i * 90));
}
function taErrorBuzz() {
  if (!taSoundEnabled()) return;
  [220, 165].forEach((f, i) => setTimeout(() => taBeep(f, 0.16, 'square', 0.09), i * 90));
}
function taPointsChime() {
  if (!taSoundEnabled()) return;
  [988, 1319, 1568].forEach((f, i) => setTimeout(() => taBeep(f, 0.2, 'triangle', 0.15), i * 70));
}
const TA_CONFETTI_COLORS = ['#8B87FF', '#F5B301', '#4F7EE3', '#2ACBC5', '#D85A86', '#45AF6E', '#E5814D'];
function taConfettiBurst(x, y, count) {
  try {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const n = count || 26;
    for (let i = 0; i < n; i++) {
      const piece = document.createElement('div');
      piece.className = 'ta-confetti-piece';
      const color = TA_CONFETTI_COLORS[i % TA_CONFETTI_COLORS.length];
      piece.style.background = color;
      if (Math.random() < 0.4) piece.style.borderRadius = '50%';
      const angle = (Math.random() * Math.PI * 2);
      const dist = 60 + Math.random() * 120;
      const dx = Math.cos(angle) * dist;
      const dy = Math.sin(angle) * dist - 40;
      const rot = (Math.random() * 720 - 360) + 'deg';
      const dur = 700 + Math.random() * 500;
      piece.style.left = x + 'px';
      piece.style.top = y + 'px';
      piece.style.transform = 'translate(-50%, -50%)';
      piece.style.opacity = '1';
      piece.style.animation = 'taConfettiFall ' + dur + 'ms ease-out forwards';
      document.body.appendChild(piece);
      const start = performance.now();
      function step(now) {
        const t = Math.min(1, (now - start) / dur);
        const ease = 1 - Math.pow(1 - t, 2);
        const curX = x + dx * ease;
        const curY = y + dy * (1 - Math.pow(1 - t, 3)) + (t * t) * 140;
        piece.style.left = curX + 'px';
        piece.style.top = curY + 'px';
        piece.style.transform = 'translate(-50%, -50%) rotate(' + (parseFloat(rot) * t) + 'deg)';
        if (t < 1) requestAnimationFrame(step); else piece.remove();
      }
      requestAnimationFrame(step);
    }
  } catch (e) { /* ignore */ }
}

let currentActiveTab = 'main';
const TA_JOURNEY_TABS = ['ieltsjourney', 'grammarjourney', 'dictationjourney'];
// Phones and small tablets (860px and narrower): the top bar's sections become a tab bar at the bottom.
const TA_PHONE_MQ = window.matchMedia ? window.matchMedia('(max-width: 860px)') : { matches: false };
function taIsPhone() { return TA_PHONE_MQ.matches; }

function switchTo(tab) {
  if (tab === 'points') tab = 'students'; // Points & Rewards is part of Students & Points now
  const panel = document.getElementById('panel-' + tab);
  if (!panel) {
    const page = pageForTab(tab);
    if (page === taCurrentPageFile()) return; // it isn't on this page either
    taNavigate(page + (TA_PAGES[tab] === page ? '' : '#' + tab));
    return;
  }
  currentActiveTab = tab;
  // Keep the address bar and tab title on the section being shown.
  const page = pageForTab(tab);
  if (taStarted && page !== taCurrentPageFile()) history.pushState(null, '', taAddressFor(page));
  if (TA_PAGE_TITLES[page]) document.title = TA_PAGE_TITLES[page];
  document.body.classList.toggle('main-hero-active', tab === 'main');
  document.querySelectorAll('.tab-btn, .side-btn, .tb-link').forEach(b => b.classList.remove('active'));
  document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));

  document.querySelectorAll('[data-tab="' + tab + '"]').forEach(b => b.classList.add('active'));
  panel.classList.add('active');
  updateMasthead(tab);

  const isBuilder = BUILDER_TABS.indexOf(tab) !== -1;
  const subRow = document.getElementById('subTabRow');
  if (subRow) subRow.style.display = isBuilder ? '' : 'none';
  const readyRow = document.getElementById('readyTabRow');
  const inprocessRow = document.getElementById('inprocessTabRow');
  const isReady = READY_TABS.indexOf(tab) !== -1;
  const isInProcess = INPROCESS_TABS.indexOf(tab) !== -1;
  if (readyRow) readyRow.style.display = isReady ? '' : 'none';
  if (inprocessRow) inprocessRow.style.display = isInProcess ? '' : 'none';
  if (CREATE_TABS.indexOf(tab) !== -1 || tab === 'hwcbuilder') {
    document.querySelectorAll('[data-tab="createpicker"]').forEach(b => b.classList.add('active'));
  }
  if (tab === 'results') document.querySelectorAll('.tb-tab[data-tab="myexercises"]').forEach(b => b.classList.add('active'));
  if (tab === 'agreements') document.querySelectorAll('.tb-tool[data-tab="settings"]').forEach(b => b.classList.add('active'));
  if (TA_JOURNEY_TABS.includes(tab)) document.querySelectorAll('.tb-tab[data-tab="course"]').forEach(b => b.classList.add('active'));
  taMoveTabBlob(taStarted);

  if (TA_TAB_HOOKS[tab]) TA_TAB_HOOKS[tab]();

  // Keep the AI robot's FAQ bubble in sync with whichever section is now active.
  if (typeof aiRobotBubbleOpen !== 'undefined' && aiRobotBubbleOpen) renderAiRobotQuestionList();
}

// Builder tabs on the Create page are buttons that switch panels; top bar
// entries are links to the other sections, opened in place by taNavigate().
// Listening on the document also covers sections added later.
document.addEventListener('click', function (e) {
  const btn = e.target.closest('button.tab-btn[data-tab], button.side-btn[data-tab]');
  if (btn) { switchTo(btn.dataset.tab); return; }
  const link = e.target.closest('a.side-btn[href], a.tb-link[href]');
  if (!link || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  taNavigate(link.getAttribute('href'));
});

/* ================= PAGE NAVIGATION (no reloads) ================= */
// On GitHub Pages the address bar shows clean names (…/students instead of
// …/students.html); GitHub serves students.html for both. Other hosts (and
// files opened from disk) keep the .html names so refreshing still works.
const TA_CLEAN_URLS = /\.github\.io$/.test(location.hostname);

// "students", "students.html" or "" (the site root) -> "students.html"
function taPageFileFromPath(pathname) {
  const last = decodeURIComponent(pathname.split('/').pop() || '');
  if (!last) return 'index.html';
  return /\.html$/.test(last) ? last : last + '.html';
}
function taCurrentPageFile() { return taPageFileFromPath(location.pathname); }

function taAddressFor(file, search, hash) {
  const name = TA_CLEAN_URLS ? file.replace(/\.html$/, '') : file;
  return name + (search || '') + (hash || '');
}

// Sections whose panels and scripts are already on this page.
const TA_LOADED_PAGES = new Set();
const TA_PAGE_TITLES = {};
const TA_PAGE_HTML = {};
function taFetchPage(file) {
  if (!TA_PAGE_HTML[file]) {
    // no-cache: ask the server whether there's a newer copy (the browser would otherwise
    // reuse its saved page for a while after an update, with the old scripts in it)
    TA_PAGE_HTML[file] = fetch(file, { cache: 'no-cache' }).then(r => {
      if (!r.ok) throw new Error(file + ': ' + r.status);
      return r.text();
    });
    TA_PAGE_HTML[file].catch(() => { delete TA_PAGE_HTML[file]; });
  }
  return TA_PAGE_HTML[file];
}

function taLoadScript(src) {
  return new Promise((resolve, reject) => {
    const el = document.createElement('script');
    el.src = src;
    el.async = false;
    el.onload = resolve;
    el.onerror = () => reject(new Error('Could not load ' + src));
    document.body.appendChild(el);
  });
}

// Adds another section's panels, pop-ups and scripts to this page.
// The ?v= stamp of the app's files a page uses (one stamp for every page).
function taPageStamp(doc) {
  const sc = Array.from(doc.querySelectorAll('script[src]')).map(x => x.getAttribute('src') || '').find(x => /js\/common\.js\?v=/.test(x));
  return sc ? sc.split('?v=')[1] : '';
}
// one load per section, even when a click and the background loading ask at the same time
const TA_PAGE_LOADING = {};
function taLoadPage(file) {
  if (!TA_PAGE_LOADING[file]) {
    TA_PAGE_LOADING[file] = taLoadPageNow(file);
    TA_PAGE_LOADING[file].catch(() => { delete TA_PAGE_LOADING[file]; });
  }
  return TA_PAGE_LOADING[file];
}
async function taLoadPageNow(file) {
  const doc = new DOMParser().parseFromString(await taFetchPage(file), 'text/html');
  // A newer (or older) version of the app than the page already open: mixing them would
  // show one section new and another old — open that section with a full page load.
  const mine = taPageStamp(document), theirs = taPageStamp(doc);
  if (mine && theirs && mine !== theirs) throw new Error('another version of the app');
  const wrap = document.querySelector('.main-content .wrap');
  doc.querySelectorAll('.main-content .wrap > *:not(.masthead)').forEach(el => {
    if (!el.id || !document.getElementById(el.id)) wrap.appendChild(document.importNode(el, true));
  });
  Array.from(doc.body.children).forEach(el => {
    if (el.id && el.tagName !== 'SCRIPT' && !document.getElementById(el.id)) document.body.appendChild(document.importNode(el, true));
  });
  // the section's own stylesheets (the Course's journeys have one each, 2026-11-23) — before its panels show
  const haveCss = new Set(Array.from(document.querySelectorAll('link[rel="stylesheet"]')).map(l => l.href));
  await Promise.all(Array.from(doc.querySelectorAll('head link[rel="stylesheet"][href]')).map(l => {
    const href = new URL(l.getAttribute('href'), location.href).href;
    if (haveCss.has(href)) return null;
    return new Promise(resolve => {
      const el = document.createElement('link');
      el.rel = 'stylesheet'; el.href = href;
      el.onload = el.onerror = resolve;
      document.head.appendChild(el);
    });
  }));
  const have = new Set(Array.from(document.scripts).map(sc => sc.src));
  for (const sc of doc.querySelectorAll('script[src]:not([type="module"])')) {
    const src = new URL(sc.getAttribute('src'), location.href).href;
    if (!have.has(src)) await taLoadScript(src);
  }
  TA_PAGE_TITLES[file] = doc.title;
  TA_LOADED_PAGES.add(file);
  taInitSectionAnims();
}

// Animations that live inside one section's panels (not the shared top bar).
// taStartPage() only sees the first section's panels, so this runs again each
// time taLoadPage() adds another section; each init skips a spot already playing.
function taInitSectionAnims() {
  initHeroTaskAnim();
  initCreateHeadingAnim();
  initPercentStatAnims();
}

let taNavigateBusy = null;
async function taNavigate(url, fromHistory) {
  const target = new URL(url, location.href);
  const file = taPageFileFromPath(target.pathname);
  if (!TA_PAGES_FILES.has(file)) { location.href = target.href; return; }
  const myTurn = taNavigateBusy = {};
  if (!TA_LOADED_PAGES.has(file)) {
    document.body.classList.add('ta-page-loading');
    try { await taLoadPage(file); }
    catch (e) { location.href = target.href; return; } // fall back to a normal page load
    finally { document.body.classList.remove('ta-page-loading'); }
  }
  if (myTurn !== taNavigateBusy) return; // the teacher already clicked somewhere else
  if (!fromHistory) history.pushState(null, '', taAddressFor(file, target.search, target.hash));
  const hashTab = decodeURIComponent(target.hash.slice(1));
  const defaultTab = Object.keys(TA_PAGES).find(t => TA_PAGES[t] === file);
  switchTo(hashTab && document.getElementById('panel-' + hashTab) ? hashTab : defaultTab);
  if (!fromHistory) window.scrollTo(0, 0);
  taRememberPage(file);
}
const TA_PAGES_FILES = new Set(Object.values(TA_PAGES));
/* The installed app (on a phone) opens where the teacher left off, if that was in the last 6 hours —
   like a phone's own apps (the teacher asked the app to "remember the last visit", 2026-10-27). */
const LS_LAST_PAGE = 'ta_last_page';
function taRememberPage(file) {
  try { localStorage.setItem(LS_LAST_PAGE, JSON.stringify({ file: file, at: Date.now() })); } catch (e) { /* ignore */ }
}
function taResumeLastPage() {
  let standalone = false;
  try { standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch (e) { /* ignore */ }
  const here = taPageFileFromPath(location.pathname);
  let last = null;
  try { last = JSON.parse(localStorage.getItem(LS_LAST_PAGE) || 'null'); } catch (e) { /* ignore */ }
  if (standalone && here === 'index.html' && !location.search && !location.hash && !sessionStorage.getItem('ta_resumed') &&
      last && last.file && last.file !== 'index.html' && TA_PAGES_FILES.has(last.file) && Date.now() - last.at < 6 * 3600000) {
    try { sessionStorage.setItem('ta_resumed', '1'); } catch (e) { /* ignore */ }
    taNavigate(last.file);
    return;
  }
  try { sessionStorage.setItem('ta_resumed', '1'); } catch (e) { /* ignore */ }
  taRememberPage(here);
}

window.addEventListener('popstate', function () { taNavigate(location.href, true); });

// Once the app is idle, quietly download the other sections so opening them is instant.
// Computers also get every section fully loaded in the background, one at a time, so
// the first click on a section doesn't wait for its page and scripts (2026-10-03).
async function taPreloadSections() {
  for (const file of TA_PAGES_FILES) {
    if (TA_LOADED_PAGES.has(file)) continue;
    await new Promise(r => (window.requestIdleCallback || setTimeout)(r, { timeout: 2000 }));
    try { await taLoadPage(file); } catch (e) { /* it'll load when it's opened */ }
  }
}
// Phones load the other sections in the background too (2026-10-04: opening a section the
// first time waited ~2 s for its page and scripts); only "data saver" keeps to the pages' text.
function taPrefetchPages() {
  if (!(navigator.connection && navigator.connection.saveData)) { taPreloadSections(); return; }
  TA_PAGES_FILES.forEach(file => {
    if (!TA_LOADED_PAGES.has(file)) taFetchPage(file).catch(() => { /* it'll load normally when opened */ });
  });
}

/* ================= TOAST ================= */
let toastTimeout = null;
function showToast(message, kind) {
  const toast = document.getElementById('toast');
  toast.innerText = message;
  taUndoAction = null; // a newer message replaces any Undo button
  toast.className = 'toast show' + (kind === 'ok' ? ' ok' : '');
  if (kind === 'ok') taSuccessChime(); else taErrorBuzz();
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.remove('show'), 2800);
}

/* A toast with an Undo button, used instead of "Are you sure?" pop-ups:
   the change happens straight away and can be taken back for a few seconds
   (the button, or Ctrl+Z). */
let taUndoAction = null;
function showUndoToast(message, onUndo) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = message + ' ';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'toast-undo';
  btn.textContent = '↶ Undo';
  const action = function () {
    if (taUndoAction !== action) return;
    taUndoAction = null;
    clearTimeout(toastTimeout);
    toast.classList.remove('show');
    onUndo();
  };
  btn.onclick = action;
  toast.appendChild(btn);
  toast.className = 'toast show ok';
  taSuccessChime();
  taUndoAction = action;
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toast.classList.remove('show');
    if (taUndoAction === action) taUndoAction = null;
  }, 7000);
}
document.addEventListener('keydown', function (e) {
  if (!taUndoAction || !(e.ctrlKey || e.metaKey) || e.shiftKey || e.key.toLowerCase() !== 'z') return;
  const tag = (e.target.tagName || '').toLowerCase();
  if (tag === 'input' || tag === 'textarea' || e.target.isContentEditable) return; // let text fields undo their own typing
  e.preventDefault();
  taUndoAction();
});

/* ================= DOWNLOAD HELPER ================= */
// Exercise files load their login animation from this site, so every
// downloaded file gets the site's address (e.g. https://…github.io/teachers_assistant/).
// Opened from disk the app has no web address, and the files keep the 🔐 instead.
const TA_APP_URL = /^https?:$/.test(location.protocol) ? new URL('.', location.href).href : '';

/* ---- Exercise links (play.html?x=<uid>) ----
   An exercise is put online (js/firebase.js) when the teacher first presses
   🔗 Copy link, and its link works for 7 days from then, so students can open
   it from a link — iPhones can't open exercise files, and a phone only allows
   the microphone on a web page. After the 7 days the link stays expired.
   See CLAUDE.md for the limits this runs into. */
const TA_PLAY_DAYS = 7;
/* Skills course (course.html, skill.html): the students' link for a step — skill.html?s=<skill>&st=<id>&c=<code>
   (speaking: no code). Absolute on the real site (https), else relative; window.skAppUrl lets a test pretend.
   Steps have stable ids (js/skills-data.js): b1…b10 (Beginner, Steps 1–10), e1…e10 (Elementary, Steps 11–20).
   Before 2026-11-05 they were "Level 1…10" = e1…e10: a number given here (an old link's lv=N, an old key, a result's
   `level`) means e<N> (taSkillStepId).
   ta_skills_links = { "<groupId>|<skill>|<stepId>": { code, sentAt } (+ uid on entries made before 2026-11-05, when Copy link
   also made a My Exercises item; speaking: { sentAt }; entries made before 2026-11-05 have no sentAt) }. Old keys ended in
   the level number ("g1|reading|3"): taSkillsLinks() hands them out as "g1|reading|e3" and taSaveSkillsLinks writes them
   back that way; when both exist the new one wins and the old code is kept in its alsoCodes (its results still count). */
function taSkillStepId(v) {
  const s = String(v == null ? '' : v).trim().toLowerCase();
  if (/^\d+$/.test(s)) return Number(s) > 0 ? 'e' + Number(s) : '';
  return /^[be]\d+$/.test(s) ? s : '';
}
function taSkillLink(skill, step, code) {
  const base = window.skAppUrl || (/^https:/.test(TA_APP_URL) ? TA_APP_URL : '');
  return base + 'skill.html?s=' + encodeURIComponent(skill) + '&st=' + encodeURIComponent(taSkillStepId(step)) + (code ? '&c=' + encodeURIComponent(code) : '');
}
/* A Grammar Journey lesson's link (2026-11-16): one per lesson, the same for every group. */
function taGrammarLink(lessonId, code) {
  const base = window.skAppUrl || (/^https:/.test(TA_APP_URL) ? TA_APP_URL : '');
  return base + 'skill.html?s=grammar&gl=' + encodeURIComponent(lessonId) + (code ? '&c=' + encodeURIComponent(code) : '');
}
/* A Dictation Journey dictation's link (2026-11-19): one per dictation, the same for every group. */
function taDictationLink(itemId, code) {
  const base = window.skAppUrl || (/^https:/.test(TA_APP_URL) ? TA_APP_URL : '');
  return base + 'skill.html?s=dictation&dl=' + encodeURIComponent(itemId) + (code ? '&c=' + encodeURIComponent(code) : '');
}
function taSkillLinkKey(groupId, skill, step) { return groupId + '|' + skill + '|' + taSkillStepId(step); }
/* The kept links with every key in the new form (an old numeric key → e<N>; when both exist, the new one wins). */
function taSkillsLinksFix(v) {
  const out = {};
  if (!v || typeof v !== 'object') return out;
  const old = [];
  Object.keys(v).forEach(k => {
    const m = /^(.*)\|(listening|reading|writing|speaking)\|(\d+)$/.exec(k);
    if (m) old.push([m[1] + '|' + m[2] + '|' + taSkillStepId(m[3]), v[k]]);
    else out[k] = v[k];
  });
  old.forEach(([k, val]) => {
    if (!(k in out)) { out[k] = val; return; }
    // both kept: the new key wins, but the old code's results must still load and count (it was sent to students)
    const cur = out[k], oldCode = val && typeof val === 'object' ? val.code : taSkillsLegacyCode(val);
    if (!cur || typeof cur !== 'object' || !oldCode || oldCode === cur.code || (cur.alsoCodes || []).includes(oldCode)) return;
    out[k] = Object.assign({}, cur, { alsoCodes: (cur.alsoCodes || []).concat(oldCode) });
  });
  return out;
}
/* the code of an entry made before 2026-11-04's fix (just the My Exercises item's uid) */
function taSkillsLegacyCode(uid) {
  if (!uid || typeof uid !== 'string' || typeof getRecentExercises !== 'function') return '';
  const item = getRecentExercises().find(e => e.uid === uid);
  return item && item.code ? item.code : '';
}
/* Every code kept for one entry: its own and any old one (alsoCodes — an old numeric key with another code). */
function taSkillsEntryCodes(v) {
  if (!v) return [];
  if (typeof v !== 'object') { const c = taSkillsLegacyCode(v); return c ? [c] : []; }
  return [v.code].concat(Array.isArray(v.alsoCodes) ? v.alsoCodes : []).filter(Boolean);
}
function taSkillsLinks() {
  try { return taSkillsLinksFix(JSON.parse(localStorage.getItem('ta_skills_links') || 'null')); } catch (e) { return {}; }
}
function taSaveSkillsLinks(v) {
  try { localStorage.setItem('ta_skills_links', JSON.stringify(taSkillsLinksFix(v))); return true; } catch (e) { return false; }
}
/* Writes the kept links back in the new form if some keys are still old (called when the teacher copies a link). */
function taSkillsLinksMigrate() {
  try {
    const raw = JSON.parse(localStorage.getItem('ta_skills_links') || 'null');
    if (raw && typeof raw === 'object' && Object.keys(raw).some(k => /\|\d+$/.test(k))) taSaveSkillsLinks(raw);
  } catch (e) { /* ignore */ }
}
/* { skill, step } of a My Exercises "… course" item (made by Copy link before 2026-11-05), or null for any other item */
function taSkillItemInfo(item) {
  if (!item || !/ course$/.test(item.typeLabel || '')) return null;
  const own = taSkillStepId(item.step) || taSkillStepId(item.level);
  if (item.skill && own) return { skill: item.skill, step: own };
  const links = taSkillsLinks();
  for (const k in links) {
    const v = links[k], uid = v && typeof v === 'object' ? v.uid : v;
    const m = /\|(listening|reading|writing)\|([be]\d+)$/.exec(k);
    if (uid && uid === item.uid && m) return { skill: m[1], step: m[2] };
  }
  return null;
}
function taSkillItemLink(item) {
  const i = taSkillItemInfo(item);
  return i && item.code ? taSkillLink(i.skill, i.step, item.code) : '';
}
/* "… course" items are no longer shown in My Exercises (the Course page has the parts); old ones are kept, hidden. */
function taIsSkillCourseItem(item) { return !!item && / course$/.test(item.typeLabel || ''); }
function taPlayUrl(uid) { return /^https:/.test(TA_APP_URL) && uid ? TA_APP_URL + 'play.html?x=' + encodeURIComponent(uid) : ''; }
// online now, and for at least another hour
function taPlayLive(item) {
  const t = item && Date.parse(item.playAt || '');
  return !!t && Date.now() - t < TA_PLAY_DAYS * 86400000 - 3600000;
}
function taPlayUntil(item) {
  const t = item && Date.parse(item.playAt || '');
  return t ? new Date(t + TA_PLAY_DAYS * 86400000) : null;
}
// The link's own 7 days, from the first 🔗 Copy link (linkAt); after them it stays expired.
function taLinkUntil(item) {
  const t = item && Date.parse(item.linkAt || '');
  return t ? new Date(t + TA_PLAY_DAYS * 86400000) : null;
}
function taLinkExpired(item) {
  const until = taLinkUntil(item);
  return !!until && Date.now() >= until.getTime();
}
async function taPublishPlayable(uid, html) {
  if (!taPlayUrl(uid) || !html) return false;
  const publish = await taWaitFor('taPublishPlay', 9000);
  if (!publish) return false;
  const before = getRecentExercises().find(e => e.uid === uid);
  const res = await publish(uid, html.split('__TA_APP_URL__').join(TA_APP_URL), before && before.playParts);
  if (!res) return false;
  const list = getRecentExercises();
  const item = list.find(e => e.uid === uid);
  if (item) { item.playAt = res.date; item.playParts = res.parts; item.playBytes = res.bytes; delete item.playPublished; saveRecentExercises(list); }
  if (window.renderRecentExercises) window.renderRecentExercises();
  return true;
}
window.taPlayUrl = taPlayUrl;
window.taPlayLive = taPlayLive;
window.taPlayUntil = taPlayUntil;
window.taLinkUntil = taLinkUntil;
window.taLinkExpired = taLinkExpired;
window.taPublishPlayable = taPublishPlayable;

/* ---- Database limits: warn the teacher ----
   The app can't read Firebase's usage, so it warns from what it sees:
   - Firebase answering "resource-exhausted" (a daily or monthly limit of the
     free plan was reached) — from any read or write (js/firebase.js);
   - the space exercise links take, measured by the twice-a-day cleanup. */
const TA_DB_FREE_BYTES = 1024 * 1024 * 1024;   // the free plan's storage: 1 GiB
const TA_PLAY_WARN_BYTES = 400 * 1024 * 1024;   // links alone over 400 MB: warn
function taDbWarning(id, title, text) {
  if (!window.__TA_USER) return;
  try { if (+localStorage.getItem('ta_db_warn_hidden_' + id) > Date.now()) return; } catch (e) { /* ignore */ }
  let box = document.getElementById(id);
  if (!box) {
    box = document.createElement('div');
    box.id = id;
    box.className = 'lesson-warn db-warn';
    box.setAttribute('role', 'alert');
    taNoticeStack().prepend(box);
  }
  box.innerHTML = '<div class="lesson-warn-head"><span>' + title + '</span><button type="button" class="lesson-warn-close" aria-label="Close">✕</button></div>' +
    '<div class="db-warn-text">' + text + '</div>' +
    '<div class="done-warn-foot"><a class="done-warn-results" href="https://console.firebase.google.com/project/teachers-assistant-app-ccd1a/usage" target="_blank" rel="noopener">Open Firebase usage</a>' +
    '<button type="button" class="done-warn-all">Remind me tomorrow</button></div>';
  box.querySelector('.lesson-warn-close').onclick = () => box.classList.remove('show');
  box.querySelector('.done-warn-all').onclick = () => {
    try { localStorage.setItem('ta_db_warn_hidden_' + id, String(Date.now() + 86400000)); } catch (e) { /* ignore */ }
    box.classList.remove('show');
  };
  void box.offsetWidth;
  box.classList.add('show');
}
let taDbLimitShown = false;
window.taDbLimitReached = function () {
  if (taDbLimitShown) return;
  taDbLimitShown = true;
  taDbWarning('taDbLimitWarn', '⚠️ The database has reached a limit',
    'Firebase (where results, sync and exercise links live) refused a request because a limit of its free plan was reached — usually a <b>daily</b> limit, which resets at the start of the next day (Pacific time). Until then results may not arrive and links may not open. If this happens often, check the usage page, and consider sharing big exercises (audio, pictures) as files instead of links.');
};
/* ---- Weekly backup reminder ----
   A browser can't save a file by itself, so once a week (from the last
   backup downloaded on this device) the app reminds the teacher to download
   one: Settings → Backup, which includes every result from the database. */
const TA_BACKUP_EVERY = 7 * 86400000;
function taBackupReminderIfDue() {
  if (!window.__TA_USER) return;
  let last = 0, snooze = 0, exercises = [];
  try {
    last = Date.parse(localStorage.getItem('ta_last_backup_at') || '') || 0;
    snooze = +localStorage.getItem('ta_backup_remind_at') || 0;
    exercises = JSON.parse(localStorage.getItem('ta_recent_exercises') || '[]');
  } catch (e) { /* ignore */ }
  if (!exercises.length || Date.now() - last < TA_BACKUP_EVERY || Date.now() < snooze) return;
  let box = document.getElementById('taBackupWarn');
  if (!box) {
    box = document.createElement('div');
    box.id = 'taBackupWarn';
    box.className = 'lesson-warn db-warn';
    box.setAttribute('role', 'status');
    taNoticeStack().appendChild(box);
  }
  box.innerHTML = '<div class="lesson-warn-head"><span>💾 Time for a backup</span><button type="button" class="lesson-warn-close" aria-label="Close">✕</button></div>' +
    '<div class="db-warn-text">' + (last ? 'Your last backup from this device was ' + Math.floor((Date.now() - last) / 86400000) + ' days ago.' : 'You haven\'t downloaded a backup from this device yet.') +
    ' One file keeps your students, exercises and <b>all results</b> — if results are ever deleted, they can be put back from it. Keep it somewhere safe (e.g. Google Drive or Telegram "Saved Messages").</div>' +
    '<div class="done-warn-foot"><button type="button" class="done-warn-later">Remind me tomorrow</button><button type="button" class="done-warn-all">Download a backup</button></div>';
  const later = () => { try { localStorage.setItem('ta_backup_remind_at', String(Date.now() + 86400000)); } catch (e) { /* ignore */ } box.classList.remove('show'); };
  box.querySelector('.lesson-warn-close').onclick = later;
  box.querySelector('.done-warn-later').onclick = later;
  box.querySelector('.done-warn-all').onclick = () => {
    box.classList.remove('show');
    if (typeof downloadBackup === 'function') downloadBackup(); else location.href = 'settings.html#backup';
  };
  void box.offsetWidth;
  box.classList.add('show');
}
window.taBackupReminderDone = function () { const b = document.getElementById('taBackupWarn'); if (b) b.classList.remove('show'); };
function taSweepPlayLinksIfDue() {
  if (!window.__TA_USER || !window.taSweepPlayLinks) return;
  let last = 0;
  try { last = +localStorage.getItem('ta_play_sweep_at') || 0; } catch (e) { /* ignore */ }
  if (Date.now() - last < 12 * 3600000) return;
  try { localStorage.setItem('ta_play_sweep_at', String(Date.now())); } catch (e) { /* ignore */ }
  window.taSweepPlayLinks().then(r => {
    try { localStorage.setItem('ta_play_usage', JSON.stringify({ at: Date.now(), bytes: r.liveBytes, links: r.liveLinks })); } catch (e) { /* ignore */ }
    if (r.liveBytes > TA_PLAY_WARN_BYTES) {
      const mb = Math.round(r.liveBytes / 1048576);
      taDbWarning('taDbSpaceWarn', '⚠️ Exercise links are taking a lot of space',
        r.liveLinks + (r.liveLinks === 1 ? ' exercise link is' : ' exercise links are') + ' online, taking about <b>' + mb + ' MB</b> of the database\'s ' + Math.round(TA_DB_FREE_BYTES / 1048576) + ' MB (free plan). They are deleted 7 days after they were shared, so this goes down by itself — but if it keeps growing, share exercises with audio or pictures as files instead of links.');
    }
  }).catch(() => { /* try again next time */ });
}

// One look for every student exercise (js/student-theme.js, loaded on the Create page): added to a
// student's exercise file (its start screen has .ta-login-stage) or a Homework/Class set, once.
function taApplyStudentTheme(html) {
  if (typeof html !== 'string' || typeof TA_STUDENT_THEME_CSS === 'undefined') return html;
  if (html.indexOf('id="ta-student-theme"') !== -1) return html;
  if (html.indexOf('ta-login-stage') === -1 && html.indexOf('hwcBegin') === -1) return html;
  const at = html.lastIndexOf('</body>');
  const style = '<style id="ta-student-theme">' + TA_STUDENT_THEME_CSS + '</style>\n';
  return at === -1 ? html + style : html.slice(0, at) + style + html.slice(at);
}
function downloadFile(filename, content) {
  content = taApplyStudentTheme(content);
  content = content.split('__TA_APP_URL__').join(TA_APP_URL);
  const blob = new Blob([content], { type: 'text/html' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function safeFilename(title, fallback) {
  const base = (title || fallback).trim().replace(/[^a-z0-9\-_ ]/gi, '').replace(/\s+/g, '_');
  return (base || fallback) + '.html';
}

/* Exercise-type-labelled filename, e.g. "Flashcard_Animals.html" */
function typedFilename(typeLabel, title, fallback) {
  const base = (title || fallback).trim().replace(/[^a-z0-9\-_ ]/gi, '').replace(/\s+/g, '_');
  return (base || fallback) + '.html';
}

function taParsePointsDoc(v) {
  if (!v || typeof v.type !== 'string' || v.type.indexOf('POINTS:') !== 0 || v.type === 'POINTS:DISABLE') return null;
  if (typeof v.title !== 'string') return null;
  const parts = v.title.split('\u241F');
  if (parts.length < 3) return null;
  return {
    exerciseTitle: parts[0],
    uid: parts[1],
    studentId: parts[2],
    teacherName: parts[3] || 'Teacher',
    exerciseType: v.type.slice(7),
    studentName: v.name || parts[2],
    points: v.score || 0,
    date: v.date || '',
    hasCode: !!v.hasCode,
    isRosterMatch: !!v.isRosterMatch
  };
}
window.taParsePointsDoc = taParsePointsDoc;

/* ================= POINTS TAB ================= */
const LS_POINTS_ROSTER = 'ta_points_roster'; // [{name, id}]

function getPointsRoster() {
  try { return JSON.parse(localStorage.getItem(LS_POINTS_ROSTER) || '[]'); } catch (e) { return []; }
}
function savePointsRoster(list) {
  try { localStorage.setItem(LS_POINTS_ROSTER, JSON.stringify(list)); } catch (e) { /* ignore */ }
  if (typeof window.grRefreshLists === 'function') window.grRefreshLists();   // the Grammar class lists follow the roster
  if (typeof window.dcRefreshLists === 'function') window.dcRefreshLists();   // …the Dictation Journey ones
  if (typeof window.skRefreshLists === 'function') window.skRefreshLists();   // …and the Skills Course ones
}
/* A student's IDs (2026-11-18: the teacher can change an ID with ✎ on the Students page). The roster entry keeps the IDs it
   had before in `oldIds`, so results, points and links sent with an old ID still belong to the student. Current ID first. */
function taStudentIds(st) {
  if (!st) return [];
  const out = [], seen = new Set();
  [st.id].concat(Array.isArray(st.oldIds) ? st.oldIds : []).forEach(v => {
    const s = String(v == null ? '' : v).trim(), k = s.toLowerCase();
    if (s && !seen.has(k)) { seen.add(k); out.push(s); }
  });
  return out;
}
/* Is this one of the student's IDs (now or before)? Compared like taRosterIndex: exact (any case), else taIdKey. */
function taStudentHasId(st, id) {
  const want = String(id == null ? '' : id).trim().toLowerCase(), key = taIdKey(id);
  if (!want) return false;
  return taStudentIds(st).some(x => x.toLowerCase() === want || (key && taIdKey(x) === key));
}
/* The roster student who has (or had) this ID, other than `except` — for refusing an ID that is already used. */
function taRosterIdOwner(id, except, roster) {
  return (roster || getPointsRoster()).find(s => s && !(except && s.id === except.id) && taStudentHasId(s, id)) || null;
}
/* Every ID (lower-case) that means the same student as this one: the roster student's IDs, else just this one. */
function taSameStudentIds(id, idx) {
  const st = rosterStudentForId(id, idx);
  return new Set((st ? taStudentIds(st) : [id]).map(x => String(x == null ? '' : x).trim().toLowerCase()).filter(Boolean));
}
/* The class list as it goes online (Grammar and the Skills Course): one entry per ID, so a student can start with an old ID too. */
function taClassListEntries(students) {
  const out = [];
  (students || []).forEach(s => taStudentIds(s).forEach(id => {
    const e = { id: id, name: s.name };
    if (s.groupName !== undefined) e.groupName = s.groupName;
    out.push(e);
  }));
  return out;
}
window.taStudentIds = taStudentIds;
window.taStudentHasId = taStudentHasId;
window.taSameStudentIds = taSameStudentIds;
window.taClassListEntries = taClassListEntries;
function rosterNameFor(id) {
  const r = getPointsRoster().find(s => s.id === id);
  return r ? r.name : null;
}

/* ================= STUDENT GROUPS =================
   Every student belongs to one group (e.g. two classes). Groups are kept in
   this browser like the roster itself. A student with no group, or whose
   group was deleted, shows up under "Not in a group" until moved. */
const LS_STUDENT_GROUPS = 'ta_student_groups'; // [{id, name}]

function getStudentGroups() {
  let list = null;
  try { list = JSON.parse(localStorage.getItem(LS_STUDENT_GROUPS) || 'null'); } catch (e) { list = null; }
  if (!Array.isArray(list)) {
    list = [{ id: 'g1', name: 'Group 1' }, { id: 'g2', name: 'Group 2' }];
    saveStudentGroups(list);
  }
  return list;
}
function saveStudentGroups(list) {
  try { localStorage.setItem(LS_STUDENT_GROUPS, JSON.stringify(list)); } catch (e) { /* ignore */ }
  if (typeof window.grRefreshLists === 'function') window.grRefreshLists();   // the Grammar class lists follow the roster
  if (typeof window.dcRefreshLists === 'function') window.dcRefreshLists();   // …the Dictation Journey ones
  if (typeof window.skRefreshLists === 'function') window.skRefreshLists();   // …and the Skills Course ones
}
function groupNameFor(groupId) {
  const g = getStudentGroups().find(x => x.id === groupId);
  return g ? g.name : '';
}
/* Returns [{id, name, students:[...]}] in group order, plus an
   "unassigned" bucket (id '') only when someone is in it. */
function assignLooseStudentsToFirstGroup() {
  const groups = getStudentGroups();
  if (!groups.length) return;
  const known = new Set(groups.map(g => g.id));
  const roster = getPointsRoster();
  let changed = false;
  roster.forEach(st => { if (!st.group || !known.has(st.group)) { st.group = groups[0].id; changed = true; } });
  if (changed) savePointsRoster(roster);
}
function getRosterByGroup() {
  assignLooseStudentsToFirstGroup();
  const groups = getStudentGroups();
  const roster = getPointsRoster();
  const known = new Set(groups.map(g => g.id));
  const out = groups.map(g => ({ id: g.id, name: g.name, students: roster.filter(s => s.group === g.id) }));
  const loose = roster.filter(s => !s.group || !known.has(s.group));
  if (loose.length) out.push({ id: '', name: 'Not in a group', students: loose, unassigned: true });
  return out;
}

function renderGroupSelect() {
  const sel = document.getElementById('pt-student-group');
  if (!sel) return;
  const prev = sel.value;
  const groups = getStudentGroups();
  sel.innerHTML = groups.map(g => '<option value="' + escapeForHtml(g.id) + '">' + escapeForHtml(g.name) + '</option>').join('') +
    (groups.length ? '' : '<option value="">No groups yet</option>');
  if (prev && groups.some(g => g.id === prev)) sel.value = prev;
}

function refreshRosterViews() {
  renderGroupSelect();
  if (window.renderStudentsList) window.renderStudentsList();
  if (window.renderPointsBoard) window.renderPointsBoard();
  if (window.renderDashboard) window.renderDashboard();
  if (window.renderDashboardStats) window.renderDashboardStats();
  if (window.renderResultsTable) { try { window.renderResultsTable(); } catch (e) { /* ignore */ } }
}

function removePointsStudent(id) {
  const roster = getPointsRoster();
  const at = roster.findIndex(s => s.id === id);
  if (at === -1) return;
  const st = roster[at];
  roster.splice(at, 1);
  savePointsRoster(roster);
  refreshRosterViews();
  showUndoToast('Removed ' + st.name + ' (ID ' + st.id + ').', function () {
    const now = getPointsRoster();
    if (now.some(s => s.id === st.id)) return;
    // an old ID given to someone else meanwhile is theirs now (else both students' points would add it up)
    let back = st;
    if (Array.isArray(st.oldIds)) {
      const keep = st.oldIds.filter(o => !taRosterIdOwner(o, st, now));
      back = Object.assign({}, st);
      if (keep.length) back.oldIds = keep; else delete back.oldIds;
    }
    now.splice(Math.min(at, now.length), 0, back);
    savePointsRoster(now);
    refreshRosterViews();
    showToast(st.name + ' is back.', 'ok');
  });
}

/* ---- Is a result / points entry from one of MY students? ----
   A student counts as yours only if they entered with an ID that is on
   your Students list. Returns that roster student, or null for anyone who
   just typed a name. Works for older results too (before exercises
   recorded the ID), by matching the resolved name. */
/* taIdKey (how an ID is compared) lives in js/skill-bands.js — the student page uses it too. */
function taRosterIndex() {
  const byId = {}, byName = {};
  const roster = getPointsRoster();
  roster.forEach(s => {
    byId[String(s.id).trim().toLowerCase()] = s;
    const k = taIdKey(s.id);
    if (k && !byId[k]) byId[k] = s;
    byName[String(s.name).trim().toLowerCase().replace(/\s+/g, ' ')] = s;
  });
  // IDs a student had before (✎ changed it): their old results and points are still theirs — never over another student's current ID
  roster.forEach(s => (Array.isArray(s.oldIds) ? s.oldIds : []).forEach(o => {
    const a = String(o == null ? '' : o).trim().toLowerCase(), k = taIdKey(o);
    if (a && !byId[a]) byId[a] = s;
    if (k && !byId[k]) byId[k] = s;
  }));
  return { byId: byId, byName: byName };
}
function rosterStudentForId(id, idx) {
  if (id === undefined || id === null || id === '') return null;
  idx = idx || taRosterIndex();
  return idx.byId[String(id).trim().toLowerCase()] || idx.byId[taIdKey(id)] || null;
}
/* Results: the students of an exercise's group (chosen when it was made, or
   in My Exercises) who haven't done it. An exercise made without a group has
   no such list. doneStudents: the roster students who did it. */
function taMissingStudentsHtml(exercise, doneStudents) {
  if (!exercise) return '';
  const group = getStudentGroups().find(g => g.id === exercise.groupId) || null;
  if (!group) return '';
  const done = new Set((doneStudents || []).filter(Boolean).map(st => String(st.id).trim().toLowerCase()));
  const missing = getPointsRoster().filter(st => st.group === group.id && !done.has(String(st.id).trim().toLowerCase()));
  const chip = st => {
    const pk = taPunishKey(exercise.code, st.id);
    return '<span class="missing-student' + (taIsPunished(pk) ? ' punished' : '') + '"><span class="res-avatar" style="background:' + avatarColorForName(st.name) + ';">' +
      escapeForHtml(initialsForName(st.name)) + '</span><span translate="no">' + escapeForHtml(st.name) + '</span><small>ID ' + escapeForHtml(String(st.id)) + '</small>' +
      (exercise.code ? taPunishChipHtml(pk) : '') + '</span>';
  };
  const gName = '<span translate="no">' + escapeForHtml(group.name) + '</span>';
  return '<div class="results-section missing-section">' +
    '<div class="results-section-head"><h3>🚫 Didn\'t do it — ' + gName + ' (' + missing.length + ')</h3>' +
    '<p>Students in ' + gName + ' (this exercise\'s group) with no result yet.</p></div>' +
    (missing.length ? '<div class="missing-list">' + missing.map(chip).join('') + '</div>'
      : '<div class="empty-results">Everyone in ' + gName + ' has done it. 🎉</div>') +
    '</div>';
}
function taExerciseForCode(code) {
  return code ? (getRecentExercises() || []).find(e => e.code === code) || null : null;
}
function rosterStudentForResult(r, idx) {
  if (!r) return null;
  idx = idx || taRosterIndex();
  const byId = rosterStudentForId(r.studentId, idx);
  if (byId) return byId;
  const nameKey = String(r.name || '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (!nameKey) return null;
  // Typed an ID that wasn't in the exercise's built-in list but is on the
  // Students list now — the typed ID became the recorded name (or the name and ID boxes were swapped).
  const asId = rosterStudentForId(r.name, idx);
  if (asId) return asId;
  // Exercise says the student typed a plain name: not one of yours.
  if (r.isRosterMatch === false) return null;
  // ID matched when the exercise ran (or an older result with no flag):
  // the name was replaced by the roster name.
  return idx.byName[nameKey] || null;
}
window.rosterStudentForResult = rosterStudentForResult;
try { assignLooseStudentsToFirstGroup(); } catch (e) { /* ignore */ }
window.rosterStudentForId = rosterStudentForId;

/* A student's points records: those under their ID now and under every ID they had before (oldIds).
   New points always go under the current ID; Reset All Points zeroes each ID's records, so the sum is 0 too. */
let taLedgerIdsMemo = { raw: null, map: null };
function taPointsIdsFor(id) {
  let raw = null;
  try { raw = localStorage.getItem(LS_POINTS_ROSTER); } catch (e) { raw = null; }
  if (raw !== taLedgerIdsMemo.raw || !taLedgerIdsMemo.map) {
    const map = {};
    getPointsRoster().forEach(s => { if (s) map[String(s.id).trim().toLowerCase()] = new Set(taStudentIds(s).map(x => x.toLowerCase())); });
    taLedgerIdsMemo = { raw: raw, map: map };
  }
  const key = String(id == null ? '' : id).trim().toLowerCase();
  return taLedgerIdsMemo.map[key] || new Set([key]);
}
function taPointsEntriesFor(id) {
  const keys = taPointsIdsFor(id);
  return (window.__pointsLedger || []).filter(e => e && e.studentId && keys.has(String(e.studentId).trim().toLowerCase()));
}
function pointsTotalFor(id) {
  return taPointsEntriesFor(id).reduce((a, e) => a + (e.points || 0), 0);
}

/* ================= TEACHER NAME (for bonus labels) ================= */
const LS_TEACHER_NAME = 'ta_teacher_name';

function getTeacherName() {
  try { return localStorage.getItem(LS_TEACHER_NAME) || taDefaultTeacherName(); } catch (e) { return taDefaultTeacherName(); }
}

function setTeacherName(v) {
  const name = (v || '').trim() || taDefaultTeacherName();
  try { localStorage.setItem(LS_TEACHER_NAME, name); } catch (e) { /* ignore */ }
  const sp = document.getElementById('tbProfileName');
  if (sp) sp.textContent = name;
  const fb = document.getElementById('tbAvatarFallback');
  if (fb) fb.textContent = name.charAt(0).toUpperCase();
  if (window.renderMainGreeting) window.renderMainGreeting();
}

/* ================= THEME (day / night) ================= */
const LS_THEME = 'ta_theme';

/* Loom has one look: dark "Teacher Studio" from 2026-11-07, light "Mountain Air" since 2026-11-15 (teacher's screenshot) */
function getTheme() { return 'light'; }

function setTheme(t) {
  try { localStorage.setItem(LS_THEME, t); } catch (e) { /* ignore */ }
  applyTheme();
}

function applyTheme() {
  const t = getTheme();
  document.body.classList.toggle('light-theme', t === 'light');
  document.body.classList.add('loom-fun', 'loom-studio', 'loom-air');   // "Mountain Air" (2026-11-15) on top of "Teacher Studio" (2026-11-07) and the 2026-11-02 layout
  // the phone's status bar (installed app) takes the page colour
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', '#EEF2F2');
  const btn = document.getElementById('themeToggleBtn');
  if (btn) {
    btn.innerHTML = t === 'light' ? TA_MOON_SVG : TA_SUN_SVG;
    btn.title = t === 'light' ? 'Night mode' : 'Day mode';
    btn.setAttribute('aria-label', btn.title);
  }
}

/* ================= DAY / NIGHT =================
   Only two looks since 2026-10-27 — the teacher removed the six colour designs and the
   Classic style: the ☀️/🌙 button in the top bar switches Day and Night (css/style.css). */
const TA_SUN_SVG = '<span class="tb-emo" aria-hidden="true">☀️</span>';
const TA_MOON_SVG = '<span class="tb-emo" aria-hidden="true">🌙</span>';
function toggleDayNight() { /* dark only since 2026-11-07 */ }
window.toggleDayNight = toggleDayNight;

/* ================= PROFILE PICTURE ================= */
const LS_AVATAR = 'ta_avatar';

function getAvatar() {
  try { return localStorage.getItem(LS_AVATAR) || ''; } catch (e) { return ''; }
}

function applyAvatar() {
  const url = getAvatar();
  document.querySelectorAll('.avatar-img').forEach(img => {
    if (url) { img.src = url; img.style.display = ''; } else { img.style.display = 'none'; }
  });
  document.querySelectorAll('.avatar-fallback').forEach(el => {
    el.style.display = url ? 'none' : '';
  });
}

function onAvatarFileChosen(input) {
  const file = input.files && input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function (e) {
    const img = new Image();
    img.onload = function () {
      const size = 128;
      const canvas = document.createElement('canvas');
      canvas.width = size; canvas.height = size;
      const ctx = canvas.getContext('2d');
      const scale = Math.max(size / img.width, size / img.height);
      const w = img.width * scale, h = img.height * scale;
      ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
      try {
        localStorage.setItem(LS_AVATAR, canvas.toDataURL('image/jpeg', 0.85));
      } catch (err) { showToast("Couldn't save that picture — try a smaller image."); }
      applyAvatar();
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(file);
}

// Tapping the profile picture on the Dashboard changes it (the top bar's picture opens a menu).
function taPickAvatar() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*';
  input.onchange = () => onAvatarFileChosen(input);
  input.click();
}

// Tapping the name (top bar menu or Dashboard): your name and the app's language.
function taOpenProfile() {
  const login = taCurrentLogin() || '';
  const m = taModal('👤 Profile',
    '<label class="field-label">Your name (shown as "Bonus: By Teacher ...")</label>' +
    '<input type="text" class="profile-name-input" placeholder="Your name">' +
    '<label class="field-label" style="margin-top:16px;">🌐 Language</label>' +
    '<p class="ta-modal-text">The app\'s menus and buttons. Exercises for students stay in English.</p>' +
    '<div class="lang-pick profile-lang-pick">' + taLangPickerHtml() + '</div>' +
    (login ? '<p class="ta-modal-text profile-login">Signed in as <b translate="no">' + escapeForHtml(login) + '</b></p>' : '') +
    '<div class="ta-modal-btns"><button type="button" class="mini-btn" data-act="pic">🖼 Change picture</button><button type="button" class="mini-btn solid" data-act="ok">Done</button></div>');
  const input = m.body.querySelector('.profile-name-input');
  input.value = getTeacherName();
  input.addEventListener('input', () => setTeacherName(input.value));
  input.addEventListener('keydown', e => { if (e.key === 'Enter') m.close(); });
  m.body.querySelector('[data-act="pic"]').onclick = () => { m.close(); taPickAvatar(); };
  m.body.querySelector('[data-act="ok"]').onclick = m.close;
  return m;
}

let __settingsModalOriginParent = null;
let __settingsModalOriginNext = null;

function openSettingsModal(prefix) {
  const content = document.getElementById(prefix + '-extra-settings');
  const body = document.getElementById('settingsModalBody');
  const backdrop = document.getElementById('settingsModalBackdrop');
  if (!content || !body || !backdrop) return;
  __settingsModalOriginParent = content.parentNode;
  __settingsModalOriginNext = content.nextSibling;
  content.style.display = '';
  body.appendChild(content);
  backdrop.classList.add('show');
}

function closeSettingsModal() {
  const body = document.getElementById('settingsModalBody');
  const backdrop = document.getElementById('settingsModalBackdrop');
  const content = body ? body.firstElementChild : null;
  if (content && __settingsModalOriginParent) {
    content.style.display = 'none';
    __settingsModalOriginParent.insertBefore(content, __settingsModalOriginNext);
  }
  if (backdrop) backdrop.classList.remove('show');
  __settingsModalOriginParent = null;
  __settingsModalOriginNext = null;
}

const LS_POINTS_CODE = 'ta_points_code';

function getPointsBoardCode() {
  try {
    let c = localStorage.getItem(LS_POINTS_CODE);
    if (!c) { c = generateClassCode(); localStorage.setItem(LS_POINTS_CODE, c); }
    return c;
  } catch (e) { return '000000'; }
}

function regeneratePointsBoardCode() {
  let c = '000000';
  try {
    c = generateClassCode();
    localStorage.setItem(LS_POINTS_CODE, c);
  } catch (e) { /* ignore */ }
  if (window.startPointsSync) window.startPointsSync(c);
  if (window.renderPointsBoard) window.renderPointsBoard();
  return c;
}

function generateExerciseUid() {
  return 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

/* ================= RECENT EXERCISES (last 5) ================= */
const LS_RECENT_EXERCISES = 'ta_recent_exercises';

function getRecentExercises() {
  try { return JSON.parse(localStorage.getItem(LS_RECENT_EXERCISES) || '[]'); } catch (e) { return []; }
}

/* The list must not be lost when the browser's storage is full: make room by
   dropping saved copies of exercise files (they're only for "Redownload"),
   oldest first, and say so if it still can't be saved. */
function saveRecentExercises(list) {
  slimSetRounds(list, false);
  for (let tries = 0; tries < 25; tries++) {
    try { localStorage.setItem(LS_RECENT_EXERCISES, JSON.stringify(list)); return true; }
    catch (e) {
      if (taFreeExerciseCacheSpace(list)) continue;
      if (slimSetRounds(list, true)) continue; // last resort: sets keep "Use again", lose "Get one"
      break;
    }
  }
  if (typeof showToast === 'function') showToast('⚠️ This browser\'s storage is full, so My Exercises couldn\'t be saved. Download a backup in Settings, then delete some old exercises.');
  return false;
}
/* Homework/Class sets used to keep a full copy of every round's file in the list
   itself, which filled the browser's storage. The rounds are inside the set's own
   file (kept for Redownload), so the copies are dropped whenever that file is there
   — or, with force, from the oldest set that still has them. True if any went. */
function slimSetRounds(list, force) {
  let slimmed = false;
  const sets = list.filter(e => e && e.mergedItems && e.mergedItems.some(r => r && r.html));
  if (force) sets.reverse(); // oldest first
  for (const e of sets) {
    if (!force && !getCachedExerciseHtml(e.uid)) continue;
    e.mergedItems = e.mergedItems.map(r => ({ title: r.title, typeLabel: r.typeLabel }));
    slimmed = true;
    if (force) break;
  }
  return slimmed;
}

/* One exercise of a Homework/Class set as a file of its own, taken from the set's
   file: with the set's class code, and the set's points. Null if the set's file
   isn't saved in this browser any more. */
function setRoundHtml(item, i) {
  const r = item.mergedItems && item.mergedItems[i];
  if (r && r.html) return r.html; // sets made before this change
  const memo = taReadHtmlCache().rounds;
  let rounds = memo.get(item.uid);
  if (rounds === undefined) {
    const wrapper = getCachedExerciseHtml(item.uid);
    const m = wrapper && wrapper.match(/const HWC_ROUNDS = (.*);\n/);
    rounds = null;
    if (m) { try { rounds = JSON.parse(m[1]); } catch (e) { rounds = null; } }
    memo.set(item.uid, rounds);
  }
  if (!rounds) return null;
  if (!rounds[i]) return null;
  const pts = Math.max.apply(null, rounds.map(x => Number((x.html.match(/const POINTS_AWARD = (-?\d+(?:\.\d+)?);/) || [])[1]) || 0));
  return rounds[i].html
    .replace(/const REQUIRED_CODE = "[^"]*";/, 'const REQUIRED_CODE = ' + JSON.stringify(item.requiredCode || '') + ';')
    .replace(/const POINTS_AWARD = -?\d+(?:\.\d+)?;/, 'const POINTS_AWARD = ' + pts + ';');
}

// Drops one saved exercise file (the oldest in the list, or one no longer listed). False when there's none left.
function taFreeExerciseCacheSpace(list) {
  try {
    const cache = JSON.parse(localStorage.getItem(LS_EXERCISE_HTML_CACHE) || '{}');
    const keys = Object.keys(cache);
    if (!keys.length) return false;
    const order = (list || getRecentExercises()).map(e => e.uid);
    const unlisted = keys.find(k => order.indexOf(k) === -1);
    const victim = unlisted || keys.sort((a, b) => order.indexOf(b) - order.indexOf(a))[0];
    delete cache[victim];
    taForgetHtmlCache(); localStorage.setItem(LS_EXERCISE_HTML_CACHE, JSON.stringify(cache));
    return true;
  } catch (e) { return false; }
}

function pushRecentExercise(entry) {
  if (entry.html) entry = Object.assign({}, entry, { html: taApplyStudentTheme(entry.html) });
  const list = getRecentExercises();
  const snap = (window.taSnapshotForMyExercises && !entry.mergedItems) ? window.taSnapshotForMyExercises() : null;
  list.unshift({
    title: entry.title,
    typeLabel: entry.typeLabel,
    code: entry.code,
    requiredCode: entry.requiredCode || '',
    contentSummary: entry.contentSummary || '',
    uid: entry.uid,
    boardCode: getPointsBoardCode(),
    date: new Date().toISOString(),
    disabled: false,
    mergedItems: entry.mergedItems || null,
    // The builder's form as it was, so "Use again" can reopen it filled in (set by the Create page).
    builderTab: entry.builderState ? entry.builderTab : (snap && snap.state ? snap.tab : null),
    builderState: entry.builderState || (snap ? snap.state : null),
    groupId: entry.groupId || (snap && snap.groupId) || '',
    setKind: entry.setKind || null,          // Homework/Class sets: 'homework' | 'class'
    setTitle: entry.setTitle || '',          // … and the title the teacher gave it
    builderRounds: entry.builderRounds || null // … and each round's form
  });
  saveRecentExercises(list.slice(0, 200));
  if (entry.html) cacheExerciseHtml(entry.uid, entry.html);
  // An exercise with a microphone (Pronunciation, or a set with one) offers "Open in Chrome" with its link,
  // so it goes online right away — its 7 days start now, and Copy link gives the same link.
  if (entry.html && entry.html.indexOf('taOpenChrome') !== -1) taPutOnlineNow(entry.uid, entry.html);
  if (window.startPlainCompletionsSync) { clearTimeout(window.__taResyncTimer); window.__taResyncTimer = setTimeout(window.startPlainCompletionsSync, 3000); }
  if (window.renderRecentExercises) window.renderRecentExercises();
}

async function taPutOnlineNow(uid, html) {
  if (!(await taPublishPlayable(uid, html))) {
    showToast('⚠️ Couldn\'t put this exercise online, so its "Open in Chrome" button won\'t work yet. Press ⋯ → Copy link in My Exercises when you\'re online.');
    return;
  }
  const list = getRecentExercises();
  const item = list.find(e => e.uid === uid);
  if (item && !item.linkAt) { item.linkAt = item.playAt; saveRecentExercises(list); }
}

/* Used when an exercise is moved into a Homework/Class set \u2014 it should
   no longer appear as its own separate entry in My Exercises. */
function removeRecentExercise(uid) {
  const gone = getRecentExercises().find(e => e.uid === uid);
  if (gone && gone.playAt && window.taUnpublishPlay) window.taUnpublishPlay(uid, gone.playParts);
  const list = getRecentExercises().filter(e => e.uid !== uid);
  saveRecentExercises(list);
  try {
    const cache = JSON.parse(localStorage.getItem(LS_EXERCISE_HTML_CACHE) || '{}');
    delete cache[uid];
    taForgetHtmlCache(); localStorage.setItem(LS_EXERCISE_HTML_CACHE, JSON.stringify(cache));
  } catch (e) { /* ignore */ }
  taDeleteBigFile(uid);
  if (window.renderRecentExercises) window.renderRecentExercises();
}

/* Exercise files are cached separately from the lightweight metadata list
   above (and capped in count) so My Exercises can offer a real
   re-download of each exercise, without risking this growing large
   enough to threaten the browser's storage quota for everything else. */
const LS_EXERCISE_HTML_CACHE = 'ta_exercise_html_cache';
const MAX_CACHED_EXERCISE_HTML = 20;

// All saved copies together stay under this many characters (the browser allows ~5 million
// for everything this site keeps), so there's always room left for the lists themselves.
const MAX_CACHED_EXERCISE_CHARS = 2200000;

function cacheExerciseHtml(uid, html) {
  // Big files (pictures, audio) don't fit in this small storage (or cloud sync): IndexedDB keeps them.
  if (typeof html === 'string' && html.length > 1048576) { taPutBigFile(uid, html); return; }
  try {
    const cache = JSON.parse(localStorage.getItem(LS_EXERCISE_HTML_CACHE) || '{}');
    cache[uid] = html;
    // newest first: this file, then the list's order; files no longer listed go first
    const order = getRecentExercises().map(e => e.uid);
    const rank = k => k === uid ? -1 : (order.indexOf(k) === -1 ? 1e9 : order.indexOf(k));
    const keys = Object.keys(cache).sort((a, b) => rank(a) - rank(b));
    let total = 0;
    keys.forEach((k, i) => {
      total += cache[k].length;
      if (k !== uid && (i >= MAX_CACHED_EXERCISE_HTML || total > MAX_CACHED_EXERCISE_CHARS)) delete cache[k];
    });
    for (;;) {
      try { taForgetHtmlCache(); localStorage.setItem(LS_EXERCISE_HTML_CACHE, JSON.stringify(cache)); break; }
      catch (e) {
        const oldest = Object.keys(cache).sort((a, b) => rank(b) - rank(a)).find(k => k !== uid);
        if (!oldest) throw e;
        delete cache[oldest];
      }
    }
  } catch (e) { if (typeof html === 'string') taPutBigFile(uid, html); /* storage full: keep it in IndexedDB instead */ }
}
// The saved copies are one big text (several MB). Drawing My Exercises asks for them once per
// card, so they're read once and shared until the drawing is done (2026-10-04: reading them
// again for every card made opening My Exercises take ~1 s).
let taHtmlCacheMemo = null;
function taReadHtmlCache() {
  if (!taHtmlCacheMemo) {
    let cache = {};
    try { cache = JSON.parse(localStorage.getItem(LS_EXERCISE_HTML_CACHE) || '{}') || {}; } catch (e) { cache = {}; }
    taHtmlCacheMemo = { cache: cache, rounds: new Map() };
    setTimeout(() => { taHtmlCacheMemo = null; }, 0);
  }
  return taHtmlCacheMemo;
}
function taForgetHtmlCache() { taHtmlCacheMemo = null; }
function getCachedExerciseHtml(uid) {
  return taReadHtmlCache().cache[uid] || taBigHtml.get(uid) || null;
}

/* ---- Big exercise files (over 1 MB: sets with pictures, dictations with audio) ----
   The browser's small storage (~5 MB for everything this site keeps) can't hold
   them, so they're kept in IndexedDB (room for hundreds of MB), per account, the
   newest MAX_BIG_FILES of them, and read into memory at page start so
   getCachedExerciseHtml stays instant. Before 2026-10-02 such files weren't kept
   at all, so "Redownload" and "Get one exercise" didn't work for them;
   taEnsureExerciseHtml fetches those back from their online link (7 days). */
const MAX_BIG_FILES = 15;
const taBigHtml = new Map();
let taBigReady = null;
function taBigDb() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open('ta_big_files' + (window.__TA_NS || ''), 1);
    r.onupgradeneeded = () => r.result.createObjectStore('html');
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
function taLoadBigFiles() {
  if (!taBigReady) {
    taBigReady = taBigDb().then(db => new Promise(resolve => {
      const req = db.transaction('html', 'readonly').objectStore('html').openCursor();
      req.onsuccess = () => { const c = req.result; if (c) { if (!taBigHtml.has(c.key)) taBigHtml.set(c.key, c.value); c.continue(); } else resolve(); };
      req.onerror = () => resolve();
    })).catch(() => { /* no IndexedDB here: big files just aren't kept */ })
      .then(() => { if (taBigHtml.size && window.renderRecentExercises && document.getElementById('recentExercisesWrap')) window.renderRecentExercises(); });
  }
  return taBigReady;
}
function taPutBigFile(uid, html) {
  taForgetHtmlCache(); taBigHtml.set(uid, html);
  // keep the newest ones that are still in My Exercises
  const order = getRecentExercises().map(e => e.uid);
  const rank = k => k === uid ? -1 : (order.indexOf(k) === -1 ? 1e9 : order.indexOf(k));
  const drop = Array.from(taBigHtml.keys()).sort((a, b) => rank(a) - rank(b)).filter((k, i) => k !== uid && (i >= MAX_BIG_FILES || order.indexOf(k) === -1));
  taForgetHtmlCache(); drop.forEach(k => taBigHtml.delete(k));
  taBigDb().then(db => {
    const st = db.transaction('html', 'readwrite').objectStore('html');
    st.put(html, uid);
    drop.forEach(k => st.delete(k));
  }).catch(() => { /* only kept in memory until the page closes */ });
}
function taDeleteBigFile(uid) {
  taForgetHtmlCache();
  if (!taBigHtml.delete(uid)) return;
  taBigDb().then(db => db.transaction('html', 'readwrite').objectStore('html').delete(uid)).catch(() => {});
}
// The exercise's file: kept here, or else fetched back from its online link (and kept from now on).
const taRecovering = {};
async function taEnsureExerciseHtml(item) {
  if (!item) return null;
  await taLoadBigFiles();
  const have = getCachedExerciseHtml(item.uid);
  if (have || !taPlayLive(item)) return have;
  if (!taRecovering[item.uid]) {
    if (typeof showToast === 'function') showToast('⏳ Getting the file back from its online link…', 'ok');
    taRecovering[item.uid] = taFetchPlayHtml(item.uid).then(html => {
      if (html) taPutBigFile(item.uid, html);
      return html;
    }).finally(() => { delete taRecovering[item.uid]; });
  }
  return taRecovering[item.uid];
}
// An exercise as it is online (play.html reads it the same way)
async function taFetchPlayHtml(uid) {
  const base = 'https://firestore.googleapis.com/v1/projects/teachers-assistant-app-ccd1a/databases/(default)/documents/results/';
  const key = '?key=AIzaSyCefg2YghdSneABh0ZOUu3-snO4soVw0lA';
  const part = async id => {
    const r = await fetch(base + encodeURIComponent(id) + key);
    if (!r.ok) throw new Error('http ' + r.status);
    const f = (await r.json()).fields || {};
    if (!f.type || f.type.stringValue !== 'TA_SYNC:PLAY' || !f.data) throw new Error('missing');
    return f;
  };
  try {
    const first = await part('play-' + uid);
    const n = Math.max(1, parseInt(String((first.title && first.title.stringValue) || '').split('\u241F')[2], 10) || 1);
    const rest = [];
    for (let i = 1; i < n; i++) rest.push(part('play-' + uid + '-' + i));
    const html = [first.data.stringValue].concat((await Promise.all(rest)).map(f => f.data.stringValue)).join('');
    return html.indexOf('<html') !== -1 ? html : null;
  } catch (e) { return null; }
}
window.taEnsureExerciseHtml = taEnsureExerciseHtml;

/* ================= OLD EXERCISE FILES =================
   An exercise file never changes after it's made, so a file made before a
   fix keeps the old problem. The app checks the files it keeps (My
   Exercises) and the results students send (each carries when its file was
   made, builtAt), and warns the teacher to make a new copy (✏️ Use again).
   Add an entry here whenever a fix needs the teacher to recreate files:
   at = when the fix reached the site; types = which exercises it concerns
   (My Exercises type / a set round's label / a result's type); test(html) =
   true when a kept file shows the problem itself; minor = students can still
   do the exercise. */
const TA_FILE_FIXES = [
  { id: 'script', at: '2026-09-30T16:17:00Z', test: html => taFileScriptBroken(html),
    what: 'has an error and doesn\'t start — "Start" does nothing, and inside a Homework/Class set it asks for a code that doesn\'t exist' },
  { id: 'mic', at: '2026-09-30T18:52:00Z', types: /pronunciation/i,
    what: 'the microphone doesn\'t turn on on phones' },
  { id: 'dictation', at: '2026-09-30T07:06:00Z', types: /dictation/i, minor: true,
    what: 'students see too high a score when they type extra words (your Results show the right one)' },
  { id: 'flashtime', at: '2026-10-02T17:14:00Z', types: /flashcard|vocabulary journey/i,
    what: 'the result often says 0 seconds (the time is lost when the exercise ends), so Results show it wrong' },
  { id: 'sentencesend', at: '2026-10-02T17:14:00Z', types: /^sentences$|sentence writing/i, minor: true,
    what: 'when a student finishes, the start screen can come back instead of the certificate, with one extra warning' },
  // Each round showed its own ID screen and certificate for ~2 s inside the set (2026-10-27)
  { id: 'setflash', at: '2026-10-27T10:01:00Z', types: /^(homework|class)$/i, minor: true,
    what: 'each exercise shows its own ID screen and certificate for a moment, which confuses students' },
  // A round in full screen covered the set's "Next exercise" screen on phones: students saw the round's certificate (2026-10)
  { id: 'setfull', at: '2026-10-27T09:14:00Z', types: /^(homework|class)$/i,
    what: 'on phones, students see each exercise\'s certificate and can only move on with the phone\'s back button' },
  { id: 'setsave', at: '2026-10-01T17:30:00Z', types: /^(homework|class)$/i,
    what: 'if a student\'s answers fail to upload, the set still counts the exercise as done — you see "Completed" but no answers' },
  // Pressing Start read every points record (~430) and a set read every student's progress: the free daily read limit ran out (2026-10-05)
  { id: 'reads', at: '2026-10-05T08:19:00Z', types: /^(homework|class)$/i,
    what: 'each student who opens it uses hundreds of database reads (every round reads all the points records), which can use up the free daily limit — then results stop showing until the next day' },
  { id: 'readsone', at: '2026-10-05T08:19:00Z', types: /./, minor: true,
    what: 'pressing Start reads all the points records (hundreds of database reads each time) — recreate the ones students still use' }
];
const taScriptCheckCache = new Map();
// true when one of the file's own scripts can't even be read (so nothing on the page works)
function taFileScriptBroken(html) {
  if (typeof html !== 'string' || !html) return false;
  if (taScriptCheckCache.has(html)) return taScriptCheckCache.get(html);
  let broken = false;
  const re = /<script(\s[^>]*)?>([\s\S]*?)<\/script>/gi;
  let m;
  while (!broken && (m = re.exec(html))) {
    if (/\b(src|type)\s*=/i.test(m[1] || '')) continue;   // modules (Firebase) and outside files
    try { new Function(m[2]); } catch (e) { broken = e instanceof SyntaxError; }
  }
  taScriptCheckCache.set(html, broken);
  return broken;
}
// The fixes a My Exercises item was made before: [{ fix, where }] (where = a set round's label)
function taOldFileIssues(item) {
  if (!item || !item.date) return [];
  const out = [], seen = new Set();
  const add = (fix, where) => { if (!seen.has(fix.id)) { seen.add(fix.id); out.push({ fix: fix, where: where || '' }); } };
  const rounds = item.mergedItems && item.mergedItems.length ? item.mergedItems.map((r, i) => ({ label: r.typeLabel || r.title || '', html: () => setRoundHtml(item, i) })) : null;
  TA_FILE_FIXES.forEach(fix => {
    if (item.date >= fix.at) return;
    if (fix.test) {
      if (fix.test(getCachedExerciseHtml(item.uid))) return add(fix);
      if (rounds) rounds.forEach(r => { if (fix.test(r.html())) add(fix, r.label); });
      return;
    }
    if (fix.types.test(item.typeLabel || '')) return add(fix);
    if (rounds) rounds.forEach(r => { if (fix.types.test(r.label) || fix.types.test((String(r.html() || '').match(/<title>([^<]*)<\/title>/) || [])[1] || '')) add(fix, r.label); });
  });
  return out;
}
// The fixes the file that sent this result was made before
function taOldResultFixes(r) {
  if (!r || typeof r.builtAt !== 'string' || !r.builtAt || typeof r.type !== 'string') return [];
  return TA_FILE_FIXES.filter(f => f.types && f.types.test(r.type) && r.builtAt < f.at);
}
function taOldFileWhat(issues) {
  return issues.map(x => (x.where ? '“' + escapeForHtml(x.where) + '”: ' : '') + x.fix.what).join('; ');
}
// Results page: a note when students used a file made before a fix
function taOldFileBannerHtml(results) {
  const byFix = new Map();
  (results || []).forEach(r => taOldResultFixes(r).forEach(f => byFix.set(f, (byFix.get(f) || 0) + 1)));
  if (!byFix.size) return '';
  const lines = [...byFix].map(([f, n]) => '<li><b>' + n + '</b> result' + (n === 1 ? '' : 's') + ' came from a copy made before a fix — ' + f.what + '.</li>').join('');
  return '<div class="old-file-note" role="note"><b>⚠️ Old copy of this exercise</b><ul>' + lines + '</ul>' +
    'Make a new copy in My Exercises (✏️ Use again → create it), and send students the new file or link.</div>';
}
/* On entry: one note listing the exercises made before a fix, and those whose
   students are still sending results from an old copy (last 7 days). "Got it"
   stops it for those. */
const LS_OLD_FILE_ACK = 'ta_old_file_ack';
function taOldFileWarnCheck() {
  if (!window.__TA_USER) return;
  let ack = [];
  try { ack = JSON.parse(localStorage.getItem(LS_OLD_FILE_ACK) || '[]'); } catch (e) { ack = []; }
  const rows = [];
  getRecentExercises().forEach(item => {
    const issues = taOldFileIssues(item).filter(x => !x.fix.minor);
    const key = 'x:' + item.uid + ':' + issues.map(x => x.fix.id).join(',');
    if (issues.length && ack.indexOf(key) === -1) rows.push({ key: key, title: item.title, what: taOldFileWhat(issues) });
  });
  const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString();
  const byCode = new Map();
  (window.__allResults || []).forEach(r => {
    if (!r || !(r.date >= weekAgo)) return;
    taOldResultFixes(r).filter(f => !f.minor).forEach(f => {
      const key = 'r:' + r.code + ':' + f.id;
      if (ack.indexOf(key) === -1 && !byCode.has(key)) byCode.set(key, { key: key, title: r.title || r.code, what: 'students are still using an old copy — ' + f.what });
    });
  });
  byCode.forEach(v => { if (!rows.some(x => x.title === v.title)) rows.push(v); });
  let box = document.getElementById('taOldFileWarn');
  if (!rows.length) { if (box) box.classList.remove('show'); return; }
  if (!box) {
    box = document.createElement('div');
    box.id = 'taOldFileWarn';
    box.className = 'lesson-warn db-warn';
    box.setAttribute('role', 'status');
    taNoticeStack().appendChild(box);
  }
  box.innerHTML = '<div class="lesson-warn-head"><span>⚠️ Old exercise files</span><button type="button" class="lesson-warn-close" aria-label="Close">✕</button></div>' +
    '<div class="db-warn-text">These were made before a fix, so they still have the old problem. Make a new copy (My Exercises → ✏️ Use again) and share the new one.</div>' +
    rows.slice(0, 6).map(x => '<div class="lesson-warn-row"><div class="lesson-warn-main"><b translate="no">' + escapeForHtml(x.title) + '</b><small>' + x.what + '</small></div></div>').join('') +
    (rows.length > 6 ? '<div class="db-warn-text">…and ' + (rows.length - 6) + ' more.</div>' : '') +
    '<div class="done-warn-foot"><button type="button" class="done-warn-later">Got it</button><button type="button" class="done-warn-all">Open My Exercises</button></div>';
  box.querySelector('.lesson-warn-close').onclick = () => box.classList.remove('show');
  box.querySelector('.done-warn-later').onclick = () => {
    try { localStorage.setItem(LS_OLD_FILE_ACK, JSON.stringify(ack.concat(rows.map(x => x.key)).slice(-500))); } catch (e) { /* ignore */ }
    box.classList.remove('show');
  };
  box.querySelector('.done-warn-all').onclick = () => {
    box.classList.remove('show');
    if (typeof switchTo === 'function' && document.getElementById('panel-myexercises')) switchTo('myexercises'); else location.href = 'my-exercises.html';
  };
  void box.offsetWidth;
  box.classList.add('show');
}

/* ================= CLASS CODE + RESULTS STORAGE ================= */
const LS_ACTIVE_CODE = 'ta_active_code';
const LS_RESULTS = 'ta_results';
const LS_RESETS = 'ta_code_resets';
const RESET_KIND = 'ta-reset';

/* ---- Code expiry -------------------------------------------------------
   When you delete all results for a code, that moment is recorded as the
   code's "reset time". Every file this app builds carries the date/time it
   was built. A submission is only shown if it came from a file built AFTER
   the last reset — so an OLD file someone still has open can be opened and
   used, but its results never appear in your table again. */
function getLocalResets() {
  try { return JSON.parse(localStorage.getItem(LS_RESETS) || '{}'); } catch (e) { return {}; }
}
function setLocalReset(code, iso) {
  const map = getLocalResets();
  if (!map[code] || map[code] < iso) map[code] = iso;
  try { localStorage.setItem(LS_RESETS, JSON.stringify(map)); } catch (e) { /* ignore */ }
}
function isResetMarker(r) { return !!(r && r.kind === RESET_KIND); }

function resetCutoffFor(code) {
  let cutoff = getLocalResets()[code] || '';
  const scan = (list) => (list || []).forEach(r => {
    if (isResetMarker(r) && r.code === code && r.resetAt && r.resetAt > cutoff) cutoff = r.resetAt;
  });
  scan(window.__liveResults);
  scan(getStoredResults());
  return cutoff;
}

function isExpiredResult(r, cutoff) {
  if (!cutoff) return false;
  if (!r.builtAt) {
    // skill-course pages (skill.html) sent no builtAt before 2026-11-04: their own date tells
    if (/ course$/.test(String(r.type || '')) && r.date) return r.date <= cutoff;
    return true;   // built before this app stamped its files
  }
  return r.builtAt <= cutoff;
}

function collectResults(code) {
  const combined = getStoredResults().concat(window.__liveResults || []);
  const seen = new Set();
  const all = [];
  combined.forEach(r => {
    if (!r || isResetMarker(r)) return;
    const sig = resultSignature(r);
    if (seen.has(sig)) return;
    seen.add(sig);
    all.push(r);
  });
  const matches = code ? all.filter(r => r.code === code) : all;
  const cutoff = code ? resetCutoffFor(code) : '';
  const visible = [], expired = [];
  matches.forEach(r => { (isExpiredResult(r, cutoff) ? expired : visible).push(r); });
  return { visible: visible, expired: expired, cutoff: cutoff };
}

function generateClassCode() {
  return String(Math.floor(Math.random() * 1000000)).padStart(6, '0');
}

/* The violation code unlocks an exercise after a student leaves full screen.
   Keep it secret from students — you type it in for them. */
function validateClassCode(code) {
  return /^[0-9]{6}$/.test(code);
}

// Called right before every "Create" button builds its file, using the code the
// teacher typed in. Wipes results only if this is actually a different code than
// the currently active one — reusing the same code keeps existing results intact.
function setActiveClassCode(code) {
  const previous = getActiveCode();
  try {
    localStorage.setItem(LS_ACTIVE_CODE, code);
    if (code !== previous) {
      localStorage.setItem(LS_RESULTS, '[]');
    }
  } catch (e) { /* localStorage unavailable — code still works for this session */ }
  if (window.renderActiveCodeBox) window.renderActiveCodeBox();
  return code;
}

function getActiveCode() {
  try { return localStorage.getItem(LS_ACTIVE_CODE) || ''; } catch (e) { return ''; }
}

function getStoredResults() {
  try { return JSON.parse(localStorage.getItem(LS_RESULTS) || '[]'); } catch (e) { return []; }
}

function saveStoredResults(list) {
  try { localStorage.setItem(LS_RESULTS, JSON.stringify(list)); } catch (e) { /* ignore */ }
}

function escapeForHtml(str) {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/* Produces the *inside* of a double-quoted JS string literal — for
   substituting into templates that look like const X = "__PLACEHOLDER__";
   inside a <script> tag. Escapes backslash, double quote, and newlines via
   JSON.stringify, then also escapes "</script" so the value can never
   accidentally close the surrounding script tag. Does NOT include the
   surrounding quotes themselves, since the template already has those. */
/* An exercise title goes into the page's text and also into a "…" string in
   its script, so it must be safe in both: HTML-escaped, with double quotes,
   backslashes and line breaks made harmless too (a title like
   Review "Apex" used to break the exercise's script). */
function escapeForTemplateText(str) {
  return escapeForHtml(String(str)).replace(/"/g, '&quot;').replace(/\\/g, '&#92;').replace(/[\r\n]+/g, ' ');
}
function escapeForJsString(str) {
  return JSON.stringify(String(str)).slice(1, -1).split('</script').join('<\\/script');
}

/* Produces a single-quoted JS string literal safe to embed inside a
   double-quoted HTML onclick="..." attribute (escapes backslash, single
   quote, and double quote so it can never break out of either context). */
function jsAttr(v) {
  return "'" + String(v)
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/"/g, '&quot;') + "'";
}

function resultSignature(r) {
  return [r.code, r.name, r.date, r.type].join('|');
}
function fmtDate(iso) {
  try {
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) +
      ' ' + d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  } catch (e) { return iso || ''; }
}

const RESULT_AVATAR_COLORS = ['var(--category-blue)', 'var(--category-teal)', 'var(--category-violet)', 'var(--category-amber)', 'var(--category-rose)', 'var(--category-green)', 'var(--category-cyan)', 'var(--category-orange)'];
function initialsForName(name) {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  return (parts[0][0] + (parts[1] ? parts[1][0] : '')).toUpperCase();
}
function avatarColorForName(name) {
  let hash = 0;
  const s = name || '';
  for (let i = 0; i < s.length; i++) hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
  return RESULT_AVATAR_COLORS[hash % RESULT_AVATAR_COLORS.length];
}
function viewNotesResult(idx) {
  const r = (window.__lastResultsMatches || [])[idx];
  if (!r) return;
  const modal = document.getElementById('sentenceViewModal');
  const title = document.getElementById('sentenceViewTitle');
  const body = document.getElementById('sentenceViewBody');
  if (!modal || !title || !body) return;
  title.textContent = (r.name || 'Student') + ' — ' + (r.title || 'Bidirectional Language') + ' notes';
  body.innerHTML = '<div class="resource-card"><div class="resource-card-content" style="white-space:pre-wrap;">' + escapeForHtml(r.notes || '(no notes)') + '</div></div>';
  modal.classList.add('show');
}

/* ================= MAZE: EVERY TRY =================
   A Maze result is sent once, when the student ends the maze (found the light,
   stopped, or ran out of time), with each try in it: how far it got and the
   question that ended it. */
function taMazeTriesHtml(r) {
  const fmt = s => { s = Math.max(0, Math.round(s || 0)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
  const tries = Array.isArray(r.tries) ? r.tries : [];
  const won = tries.some(t => t.won);
  return '<div class="mz-tries-head">' +
      '<span class="dd-chip mistakes">' + tries.length + (tries.length === 1 ? ' attempt' : ' attempts') + '</span>' +
      '<span class="dd-chip ' + (won ? 'ok' : 'wrong') + '">' + (won ? '🏆 Found the light' : '🚪 Didn\'t reach the light') + '</span>' +
    '</div>' +
    '<ol class="mz-tries">' + tries.map(t => {
      const how = t.won ? '🏆 Found the light'
        : t.end === 'time' ? '⏰ Time ran out'
        : '💀 Game over at “' + escapeForHtml(t.q || '') + '” — chose <b>' + escapeForHtml(t.chose || '') + '</b> (right: <b>' + escapeForHtml(t.right || '') + '</b>)';
      return '<li class="' + (t.won ? 'won' : 'lost') + '"><span class="mz-try-n">Attempt ' + (t.n || '') + '</span>' +
        '<span class="mz-try-how">' + how + '</span>' +
        '<span class="mz-try-score">' + (t.correct || 0) + ' / ' + (t.total || 0) + ' · ' + fmt(t.seconds) + '</span></li>';
    }).join('') + '</ol>';
}
function viewMazeResult(idx) {
  const r = (window.__lastResultsMatches || [])[idx];
  if (!r) return;
  const modal = document.getElementById('sentenceViewModal');
  const title = document.getElementById('sentenceViewTitle');
  const body = document.getElementById('sentenceViewBody');
  if (!modal || !title || !body) return;
  title.textContent = (r.name || 'Student') + ' — ' + (r.title || 'Maze');
  body.innerHTML = taMazeTriesHtml(r);
  modal.classList.add('show');
}

/* ================= SKILLS COURSE: WRITING MARKS =================
   A writing's band comes from the AI's check (older writings: the band they were sent with); the teacher can give their own.
   ta_skills_marks = { "<code>|<studentId>": band } (synced, in the backup). The mark is the student's for
   that step + group (every try of it), so the results table and Results agree. */
const LS_SKILLS_MARKS = 'ta_skills_marks';
function skMarks() {
  try { const v = JSON.parse(localStorage.getItem(LS_SKILLS_MARKS) || 'null'); return v && typeof v === 'object' ? v : {}; } catch (e) { return {}; }
}
function skMarkKey(r) { return String(r.code || '') + '|' + String(r.studentId || r.name || '').trim(); }
/* a writing band is kept to 1–9 (a made-up result could send band 99) */
function skClampWritingBand(v) { return typeof v === 'number' && isFinite(v) ? Math.max(1, Math.min(9, v)) : null; }
function skTeacherMark(r) {
  return r ? skClampWritingBand(skMarks()[skMarkKey(r)]) : null;
}
/* The band a writing counts with (2026-11-12): the teacher's mark, else band 1 for a blank writing (nothing to check — the AI is
   never asked), else the AI's (from its saved feedback — worked out here from the scores), else the band an older writing was sent
   with — all kept to 1–9; null while it waits for the AI (⏳). */
function skWritingIsBlank(r) { return !!r && r.type === 'Writing course' && !String(r.text || '').trim(); }
function skWritingBandFor(r) {
  if (!r) return null;
  const m = skTeacherMark(r);
  if (m !== null) return m;
  if (skWritingIsBlank(r)) return 1;
  const ai = skAiFor(r);
  if (ai && ai.scores && typeof skWritingAiBand === 'function') {
    const words = typeof r.words === 'number' ? r.words : String(r.text || '').trim().split(/\s+/).filter(Boolean).length;
    return skClampWritingBand(skWritingAiBand(ai.scores, words, r.minWords || 0));
  }
  // the band the page sent (writings sent before 2026-11-09 keep theirs — the teacher can change it with Save band)
  return skClampWritingBand(r.band);
}
/* A writing with text, no mark, no AI feedback and no old band: it waits for the AI's check (⏳). */
function skWritingPending(r) {
  return !!r && r.type === 'Writing course' && !!String(r.text || '').trim() && skTeacherMark(r) === null && !skAiFor(r) && skClampWritingBand(r.band) === null;
}
window.skWritingPending = skWritingPending;
window.skWritingBandFor = skWritingBandFor;
/* The mistakes that count (skCountsAsMistake, js/skill-bands.js): not extra spaces, American spelling or names — also for
   results sent before that rule (2026-11-09). */
function skWritingMistakes(r) {
  let list = (Array.isArray(r && r.mistakeList) ? r.mistakeList : []).filter(m => m && typeof m === 'object');
  if (typeof skCountsAsMistake === 'function') list = list.filter(skCountsAsMistake);
  return list;
}
/* A spacing mistake ("student.I" → add a space) shown with the word before it, so it doesn't read "I → I" */
function skMistakeShown(text, m) {
  const bad = String(m.bad || ''), fix = String(m.fix || '');
  if (!fix || fix.trim() !== bad.trim() || typeof m.at !== 'number') return { bad, fix };
  let s = m.at;
  while (s > 0 && !/\s/.test(text[s - 1]) && m.at - s < 20) s--;
  return { bad: text.slice(s, m.at + bad.length), fix: text.slice(s, m.at) + fix };
}
window.skWritingMistakes = skWritingMistakes;
/* text for inside a "…" or '…' attribute (escapeForHtml leaves quotes alone) */
function taAttr(v) { return escapeForHtml(String(v == null ? '' : v)).replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
/* Where a mistake is in the text: its saved position (`at`, since 2026-11-09); for older results, the next place after `from`
   where it stands as a whole word ("i" is not the i inside "pencils"), or as it is for punctuation. -1 = not found. */
function skFindMistake(text, m, from) {
  const bad = String((m && m.bad) || '');
  if (!bad) return -1;
  if (typeof m.at === 'number' && m.at >= from && text.slice(m.at, m.at + bad.length) === bad) return m.at;
  if (/^[\p{L}\p{N}'’ -]+$/u.test(bad)) {
    const re = new RegExp('(^|[^\\p{L}\\p{N}])(' + bad.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')(?![\\p{L}\\p{N}])', 'gu');
    re.lastIndex = Math.max(0, from - 1);
    let hit;
    while ((hit = re.exec(text))) { const at = hit.index + hit[1].length; if (at >= from) return at; if (hit[0].length === 0) re.lastIndex++; }
    return -1;
  }
  return text.indexOf(bad, from);
}
function skWritingTextHtml(r) {
  const text = String(r.text || ''), esc = v => escapeForHtml(String(v == null ? '' : v));
  const found = skWritingMistakes(r).map(m => ({ m, bad: String(m.bad || '') })).filter(x => x.bad);
  // positions first (all of them), then marked in order without overlaps
  let from = 0;
  found.forEach(x => { x.at = skFindMistake(text, x.m, typeof x.m.at === 'number' ? 0 : from); if (x.at >= 0 && typeof x.m.at !== 'number') from = x.at + x.bad.length; });
  let html = '', pos = 0;
  found.filter(x => x.at >= 0).sort((a, b) => a.at - b.at).forEach(x => {
    if (x.at < pos) return;
    html += esc(text.slice(pos, x.at)) + '<mark title="' + taAttr(x.m.fix ? '→ ' + x.m.fix : (x.m.message || '')) + '">' + esc(x.bad) + '</mark>';
    pos = x.at + x.bad.length;
  });
  return html + esc(text.slice(pos));
}
/* The Writing Journey's AI feedback: an old result's own (r.ai, from when the page checked at Submit), else the helper's, kept in
   ta_skills_ai by the result's id (taWritingAiSync, "🤖 Check now"; synced, in the backup). */
const LS_SKILLS_AI = 'ta_skills_ai';
/* The store is read and parsed once and kept (2026-11-13): drawing the Course asks skAiFor several times per writing, and parsing a
   store of hundreds of feedbacks every time made it slow. The kept copy is dropped when Loom writes it (skAiSave), when another
   tab does (`storage` event) and when sync puts a copy from another device (js/sync.js setLocal → taStoreChanged). Don't change
   the returned object: write with skAiSave. */
let skAiMemo = null;
function skAiRead() { try { const v = JSON.parse(localStorage.getItem(LS_SKILLS_AI) || '{}'); return v && typeof v === 'object' ? v : {}; } catch (e) { return {}; } }
function skAiStore() { if (!skAiMemo) skAiMemo = skAiRead(); return skAiMemo; }
function skAiForget() { skAiMemo = null; }
/* adds feedbacks { <result id>: feedback } to the store: read fresh just before writing (another tab or sync may have added some
   meanwhile), merged, saved. → false when the browser's storage is full. */
function skAiSave(add) {
  const store = skAiRead();
  Object.assign(store, add);
  try { localStorage.setItem(LS_SKILLS_AI, JSON.stringify(store)); } catch (e) { skAiMemo = null; return false; }
  skAiMemo = store;
  return true;
}
let taStoreRefreshTimer = 0;
window.taStoreChanged = function (key) {
  if (key === LS_SKILLS_AI) skAiForget();
  if (/(^|::)(ta_agreements|ta_agree_keys)$/.test(String(key || '')) && typeof window.agStoreChanged === 'function') window.agStoreChanged();   // the Agreements page redraws
  if (/(^|::)(ta_points_roster|ta_student_groups)$/.test(String(key || ''))) {   // the class lists (Grammar, Skills Course) follow the roster
    // a little later, so the rest of a sync merge (ta_skills_links, ta_grammar_links, ta_dictation_links) lands first — one timer
    clearTimeout(taStoreRefreshTimer);
    taStoreRefreshTimer = setTimeout(() => {
      if (typeof window.grRefreshLists === 'function') window.grRefreshLists();
      if (typeof window.dcRefreshLists === 'function') window.dcRefreshLists();
      if (typeof window.skRefreshLists === 'function') window.skRefreshLists();
    }, window.__taStoreRefreshMs !== undefined ? window.__taStoreRefreshMs : 3000);
  }
};
window.addEventListener('storage', e => { if (!e.key || /(^|::)ta_skills_ai$/.test(e.key)) skAiForget(); });
/* the feedback of a writing: its own (old results), else kept by the result's database id, else under the old "<code>|<id>" key */
function skAiFor(r) {
  if (!r) return null;
  if (r.ai && r.ai.scores) return r.ai;
  const st = skAiStore();
  const a = (r.__id && st[r.__id]) || st[skMarkKey(r)];
  return a && a.scores ? a : null;
}
function skAiFeedbackHtml(r, ai) {
  const esc = v => escapeForHtml(String(v == null ? '' : v)), s = ai.scores || {};
  const asked = r.asked && (r.asked.used || r.asked.missing) ? r.asked : null;
  return '<div class="sk-wv-ai">' +
    '<div class="sk-wv-parts">🤖 Grammar ' + s.grammar + '/3 · Vocabulary ' + s.vocabulary + '/2 · Structure ' + s.structure + '/2 · Task ' + s.task + '/2' +
      (r.minWords && r.words < r.minWords ? ' · −0.5 (too short)' : '') + '</div>' +
    (ai.praise && ai.praise.length ? '<p class="sk-wv-sub">⭐ What you did well</p><ul class="sk-wv-praise">' + ai.praise.map(t => '<li>' + esc(t) + '</li>').join('') + '</ul>' : '') +
    (ai.mistakes && ai.mistakes.length ? '<p class="sk-wv-sub">✏️ Things to improve</p><ol class="sk-wv-mistakes">' + ai.mistakes.map(m => '<li><span class="sk-wv-bad">' + esc(m.wrong) + '</span> → <span class="sk-wv-fix">' + esc(m.right) + '</span>' + (m.why ? '<small>' + esc(m.why) + '</small>' : '') + '</li>').join('') + '</ol>' : '<p>No grammar mistakes found.</p>') +
    (ai.better && ai.better.length ? '<p class="sk-wv-sub">💡 Better words</p><ul class="sk-wv-better">' + ai.better.map(b => '<li><b>' + esc(b.word) + '</b> → ' + esc(b.instead) + (b.why ? ' <small>— ' + esc(b.why) + '</small>' : '') + '</li>').join('') + '</ul>' : '') +
    (asked ? '<p class="sk-wv-sub">📝 Asked words</p><p class="sk-wv-asked">' + (asked.used || []).map(w => '✅ ' + esc(w)).concat((asked.missing || []).map(w => '❌ ' + esc(w))).join(' · ') + '</p>' : '') +
    (ai.tips && ai.tips.length ? '<p class="sk-wv-sub">🚀 Tips</p><ol class="sk-wv-tips">' + ai.tips.map(t => '<li>' + esc(t) + '</li>').join('') + '</ol>' : '') +
    (ai.betterVersion ? '<p class="sk-wv-sub">✨ Better version</p><div class="sk-wv-betterv">' + esc(ai.betterVersion) + '</div>' : '') +
  '</div>';
}
/* What the helper said about waiting writings: { <id>: { tries, lastError } } (memory only — the window shows it) */
window.__taWritingWaiting = window.__taWritingWaiting || {};
/* "🤖 Check now" in a writing's window: asks the helper to check it right away (job check). The feedback is kept under the
   result's id; no mark is written — the AI's band is used as it is (skWritingBandFor). */
async function skCheckWritingNow(btn) {
  if (!skWvOpen) return;
  const r = skWvOpen.r;
  const url = typeof taAiUrl === 'function' ? taAiUrl() : '';
  if (!url) { showToast('The AI helper isn\'t connected yet.'); return; }
  if (!r.__id) { showToast('This writing can\'t be checked from here.'); return; }
  if (btn) { btn.disabled = true; btn.textContent = '🤖 Checking…'; }
  let data = null, ok = false;
  try {
    const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ job: 'check' }, skWritingJobBody(r))) });
    data = await res.json().catch(() => null);
    ok = res.ok && data && data.result && data.result.scores;
  } catch (e) { ok = false; }
  if (!ok) {
    showToast('🤖 The AI check didn\'t run' + (data && data.error ? ' (' + data.error + ')' : '') + '. Try again in a minute.');
    if (btn) { btn.disabled = false; btn.textContent = '🤖 Check now'; }
    return;
  }
  if (!skAiSave({ [r.__id]: data.result })) { showToast('⚠️ Couldn\'t save — the browser\'s storage is full.'); return; }
  delete window.__taWritingWaiting[r.__id];
  showToast('✅ Checked with AI: band ' + skWritingBandFor(r) + ' for ' + (r.name || 'the student') + '.', 'ok');
  if (skWvOpen) skWvOpen.modal.body.innerHTML = skWritingViewHtml(r);
  if (window.taCourseResultsChanged) window.taCourseResultsChanged();
}
window.skCheckWritingNow = skCheckWritingNow;

/* The helper's job body for a writing: its text, topic and instruction (from the course data when it is loaded, else the title),
   limits and asked words. */
function skWritingJobBody(r) {
  const st = typeof TA_SKILLS !== 'undefined' && TA_SKILLS && Array.isArray(TA_SKILLS.steps) ? TA_SKILLS.steps.find(x => x.id === r.step) : null;
  const w = st && st.writing ? st.writing : null;
  const words = r.asked && (r.asked.used || r.asked.missing) ? [].concat(r.asked.used || [], r.asked.missing || [])
    : (w && Array.isArray(w.words) ? w.words.map(x => x.w) : []);
  return { id: String(r.__id || ''), text: String(r.text || ''), topic: String((w && w.topic) || r.title || ''), instruction: String((w && w.instruction) || ''),
    minWords: r.minWords || 0, maxWords: r.maxWords || 0, words: words };
}

/* The safety net (2026-11-12): no writing stays unchecked. Every course writing Loom holds that has no AI feedback is asked
   about at the helper (job feedback, 60 at a time): done → kept in ta_skills_ai; waiting → remembered for the window; unknown → put
   on the helper's waiting list (job queue). Each writing is asked at most once per 10 minutes (memory only). */
window.__taWritingAsked = window.__taWritingAsked || {};
let taWritingSyncBusy = null, taWritingSyncTimer = null;
async function taWritingAiSync() {
  const out = { done: 0, queued: 0 };
  if (taWritingSyncBusy) return taWritingSyncBusy;
  taWritingSyncBusy = (async () => {
    try {
      const url = typeof taAiUrl === 'function' ? taAiUrl() : '';
      if (!url) return out;
      const now = Date.now(), asked = window.__taWritingAsked;
      const todo = (window.__allResults || []).filter(r => r && r.type === 'Writing course' && r.__id && String(r.text || '').trim() && !skAiFor(r) && !(asked[r.__id] > now - (window.__taWritingPollMs || 600000)));
      if (!todo.length) return out;
      const post = async body => {
        const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        return res.ok ? await res.json().catch(() => null) : null;
      };
      let changed = false;
      for (let i = 0; i < todo.length; i += 60) {
        const batch = todo.slice(i, i + 60);
        batch.forEach(r => { asked[r.__id] = Date.now(); });
        let data = null;
        try { data = await post({ job: 'feedback', ids: batch.map(r => r.__id) }); } catch (e) { data = null; }
        const states = data && data.states && typeof data.states === 'object' ? data.states : null;
        if (!states) continue;
        const got = {};
        for (const r of batch) {
          const st = states[r.__id];
          if (!st) continue;
          if (st.state === 'done' && st.result && st.result.scores) { got[r.__id] = st.result; delete window.__taWritingWaiting[r.__id]; out.done++; changed = true; }
          else if (st.state === 'waiting') window.__taWritingWaiting[r.__id] = { tries: st.tries || 0, lastError: st.lastError || '' };
          else if (st.state === 'unknown') {
            try { const q = await post(Object.assign({ job: 'queue' }, skWritingJobBody(r))); if (q && (q.queued || q.done)) out.queued++; } catch (e) { /* asked again later */ }
          }
        }
        if (Object.keys(got).length) skAiSave(got);   // read fresh and merged just before writing (the queue requests above took time)
      }
      if (changed || out.queued) { if (window.taCourseResultsChanged) window.taCourseResultsChanged(); }
    } catch (e) { /* never into the results pipeline */ }
    return out;
  })();
  try { return await taWritingSyncBusy; } finally { taWritingSyncBusy = null; }
}
function taWritingAiSyncSoon() {
  clearTimeout(taWritingSyncTimer);
  taWritingSyncTimer = setTimeout(() => { taWritingAiSync().catch(() => {}).then(taWritingPollArm); }, 5000);
}
/* While any course writing still waits (text, no feedback, no mark), ask again every 10 minutes (window.__taWritingPollMs in tests);
   the timer stops when none waits, and never runs over a run in progress. */
let taWritingPollTimer = null;
function taWritingAnyWaiting() {
  return (window.__allResults || []).some(r => r && r.type === 'Writing course' && r.__id && String(r.text || '').trim() && !skAiFor(r) && skTeacherMark(r) === null);
}
function taWritingPollArm() {
  clearTimeout(taWritingPollTimer);
  taWritingPollTimer = null;
  if (!taWritingAnyWaiting()) return;
  taWritingPollTimer = setTimeout(() => {
    taWritingPollTimer = null;
    if (taWritingSyncBusy) { taWritingPollArm(); return; }
    taWritingAiSync().catch(() => {}).then(taWritingPollArm);
  }, window.__taWritingPollMs || 600000);
}
window.taWritingAiSync = taWritingAiSync;
window.taWritingAiSyncSoon = taWritingAiSyncSoon;
/* a writing with no AI feedback yet: waiting on the helper's list, with what it said, and "🤖 Check now" */
function skWritingWaitHtml(r) {
  const w = (window.__taWritingWaiting || {})[r.__id];
  const why = w ? ' — tried ' + (w.tries || 0) + (w.tries === 1 ? ' time' : ' times') + (w.lastError ? ', last problem: ' + escapeForHtml(String(w.lastError)) : '') : '';
  return '<p class="sk-wv-wait">⏳ Waiting for the AI check' + why + '. It is checked by itself — or <button type="button" class="mini-btn" onclick="skCheckWritingNow(this)">🤖 Check now</button></p>';
}
function skWritingViewHtml(r) {
  const ai = skAiFor(r);
  const esc = v => escapeForHtml(String(v == null ? '' : v)), list = ai ? [] : skWritingMistakes(r);
  const mark = skTeacherMark(r), band = skWritingBandFor(r);
  const words = typeof r.words === 'number' ? r.words : String(r.text || '').trim().split(/\s+/).filter(Boolean).length;
  return '<div class="sk-wv">' +
    '<div class="sk-wv-who"><b translate="no">' + esc(r.name || 'Student') + '</b><span>' + esc(r.title || 'Writing') + '</span></div>' +
    '<div class="sk-wv-chips"><span class="dd-chip">📝 ' + words + ' words' + (r.minWords ? ' (' + r.minWords + '–' + (r.maxWords || r.minWords) + ' asked)' : '') + '</span>' +
      '<span class="dd-chip">⏱️ ' + esc(typeof taTimeText === 'function' ? taTimeText(r) : (r.timeDisplay || '—')) + '</span>' +
      (ai ? '<span class="dd-chip ' + ((ai.mistakes || []).length ? 'mistakes' : 'ok') + '">🤖 ' + (ai.mistakes || []).length + ((ai.mistakes || []).length === 1 ? ' mistake' : ' mistakes') + '</span>'
        : '<span class="dd-chip ' + (list.length ? 'mistakes' : 'ok') + '">' + (r.grammarChecked === false ? '⚠️ Grammar not checked' : list.length + (list.length === 1 ? ' mistake' : ' mistakes')) + '</span>') + '</div>' +
    '<div class="sk-wv-text">' + (String(r.text || '').trim() ? (ai ? escapeForHtml(String(r.text)) : skWritingTextHtml(r)) : '<i>(nothing written)</i>') + '</div>' +
    (ai ? skAiFeedbackHtml(r, ai) : '') +
    (!ai && String(r.text || '').trim() ? skWritingWaitHtml(r) : '') +
    (list.length ? '<ol class="sk-wv-mistakes">' + list.map(m => { const v = skMistakeShown(String(r.text || ''), m); return '<li><span class="sk-wv-bad">' + esc(v.bad) + '</span>' +
      (v.fix ? ' → <span class="sk-wv-fix">' + esc(v.fix) + '</span>' : '') + (m.message ? '<small>' + esc(m.message) + '</small>' : '') + '</li>'; }).join('') + '</ol>' : '') +
    '<div class="sk-wv-band"><label for="skWvBand">Band</label>' +
      '<input type="number" id="skWvBand" class="ta-input" min="1" max="9" step="0.5" value="' + (band !== null ? band : '') + '">' +
      '<span class="sk-wv-how">' + (mark !== null ? '(your mark)' : skWvBandSource(r, ai).how) + '</span>' +
      '<button type="button" class="mini-btn solid" onclick="skSaveWritingMark()">Save band</button>' +
      (mark !== null ? '<button type="button" class="mini-btn" onclick="skSaveWritingMark(true)">↩️ ' + skWvBandSource(r, ai).back + '</button>' : '') + '</div>' +
  '</div>';
}
/* where a writing's band comes from without the teacher's mark: words for the window (beside the band, the button that removes
   the mark, and its message) */
function skWvBandSource(r, ai) {
  if (skWritingIsBlank(r)) return { how: '(nothing written)', back: 'Use band 1 (nothing written)', toast: 'Back to band 1 (nothing written).' };
  if (ai) return { how: '(AI\'s band)', back: 'Use the AI\'s band', toast: 'Back to the AI\'s band.' };
  if (skClampWritingBand(r.band) !== null) return { how: '(old band)', back: 'Use the old band', toast: 'Back to the band it was sent with.' };
  return { how: '(waiting for the AI)', back: 'Remove my mark', toast: 'Mark removed — the AI\'s band shows once it is checked.' };
}
let skWvOpen = null;   // { r, modal }
function viewSkillWriting(idx) {
  const r = (window.__lastResultsMatches || [])[idx];
  if (!r) return;
  const modal = taModal('✍️ Writing', skWritingViewHtml(r), { wide: true, onClose: () => { skWvOpen = null; } });
  skWvOpen = { r: r, modal: modal };
}
function skSaveWritingMark(clear) {
  if (!skWvOpen) return;
  const r = skWvOpen.r, marks = skMarks(), key = skMarkKey(r);
  if (clear) delete marks[key];
  else {
    const input = skWvOpen.modal.body.querySelector('#skWvBand');
    const v = Number(input && input.value);
    if (!(v >= 1 && v <= 9) || Math.round(v * 2) !== v * 2) { showToast('Type a band from 1 to 9 (whole or half: 6, 6.5…).'); return; }
    marks[key] = v;
  }
  try { localStorage.setItem(LS_SKILLS_MARKS, JSON.stringify(marks)); } catch (e) { showToast('⚠️ Couldn\'t save — the browser\'s storage is full.'); return; }
  showToast(clear ? skWvBandSource(r, skAiFor(r)).toast : '✅ Band ' + marks[key] + ' saved for ' + (r.name || 'the student') + '.', 'ok');
  skWvOpen.modal.body.innerHTML = skWritingViewHtml(r);
  if (typeof window.renderResultsTable === 'function' && document.getElementById('res-code-input')) {
    try { window.onResultsCodeInput ? window.onResultsCodeInput() : window.renderResultsTable(); } catch (e) { /* ignore */ }
  }
  if (window.taCourseResultsChanged) window.taCourseResultsChanged();
}

/* ================= DICTATION ANSWERS, READABLE =================
   The original text with the student's mistakes marked on it: correct words
   plain, a wrong word shows the right word with what the student typed above
   it, missed words fade (a missed run is one phrase, not a tag per word), and
   extra words are listed once at the end. New results carry the student's
   own text; older ones are read back from their [missing: …] feedback. */
function taDictNorm(w) { return String(w).toLowerCase().replace(/[^\w']/g, ''); }
/* Lines the student's words up with the text for showing mistakes: a word typed
   in place of a similar one (Sara/Sarah, go/goes) is a wrong spelling of it;
   an unrelated word is an extra, and the one it replaced is missed. */
function taDictAlign(reference, studentText, norm) {
  const ref = String(reference || '').trim().split(/\s+/).filter(Boolean);
  const stu = String(studentText || '').trim().split(/\s+/).filter(Boolean);
  const a = ref.map(norm), b = stu.map(norm);
  const lev = (x, y) => {
    let prev = Array.from({ length: y.length + 1 }, (_, k) => k);
    for (let i = 1; i <= x.length; i++) {
      const cur = [i];
      for (let j = 1; j <= y.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[y.length];
  };
  // each pair of words is compared letter by letter only once (2026-10-04: the Dashboard spent
  // seconds comparing the same words again for every cell)
  const subSeen = new Map();
  const sub = (x, y) => {
    if (x === y) return 0;
    const key = x + '\u0001' + y;
    let v = subSeen.get(key);
    if (v === undefined) {
      const len = Math.max(x.length, y.length) || 1;
      v = (1 - lev(x, y) / len) >= 0.5 ? 0.9 : 2.2; // similar: one wrong word; else missed + extra
      subSeen.set(key, v);
    }
    return v;
  };
  const m = a.length, n = b.length, d = [];
  for (let i = 0; i <= m; i++) { d.push(new Array(n + 1).fill(0)); d[i][0] = i; }
  for (let j = 0; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + sub(a[i - 1], b[j - 1]));
  const ops = [];
  let i = m, j = n;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && d[i][j] === d[i - 1][j - 1] + sub(a[i - 1], b[j - 1])) {
      ops.push(a[i - 1] === b[j - 1] ? { type: 'ok', ref: ref[i - 1] } : { type: 'wrong', ref: ref[i - 1], student: stu[j - 1] });
      i--; j--;
    } else if (i > 0 && d[i][j] === d[i - 1][j] + 1) { ops.push({ type: 'missing', ref: ref[i - 1] }); i--; }
    else { ops.push({ type: 'extra', student: stu[j - 1] }); j--; }
  }
  return ops.reverse();
}
// The same texts always give the same answer: kept, so the Dashboard, Statistics and Results
// don't work out every dictation again each time they're drawn. Don't change the returned list.
const TA_DICT_DIFF_KEPT = new Map();
function taDictDiff(reference, studentText) {
  const key = String(reference) + '\u0000' + String(studentText);
  let ops = TA_DICT_DIFF_KEPT.get(key);
  if (!ops) {
    ops = taDictAlign(reference, studentText, taDictNorm);
    if (TA_DICT_DIFF_KEPT.size > 5000) TA_DICT_DIFF_KEPT.clear();
    TA_DICT_DIFF_KEPT.set(key, ops);
  }
  return ops;
}
// Older results only kept the feedback line: "word [missing: w] said -> right [extra: w] …"
function taDictParseFeedback(text) {
  const ops = [], re = /\[missing: ([^\]]*)\]|\[extra: ([^\]]*)\]|(\S+) (?:->|→) (\S+)|(\S+)/g;
  let m;
  while ((m = re.exec(String(text || '')))) {
    if (m[1] !== undefined) ops.push({ type: 'missing', ref: m[1] });
    else if (m[2] !== undefined) ops.push({ type: 'extra', student: m[2] });
    else if (m[3] !== undefined) ops.push({ type: 'wrong', student: m[3], ref: m[4] });
    else ops.push({ type: 'ok', ref: m[5] });
  }
  return ops;
}
// A dictation's word-by-word check (null for fill-in-the-blanks or no answer).
function taDictationOps(r) {
  const fb = String(r.dictationFeedback || '');
  if (typeof r.referenceText === 'string' && typeof r.studentText === 'string') return taDictDiff(r.referenceText, r.studentText);
  if (!fb || /^[✓✗] Blank \d+:/m.test(fb)) return null;
  // Older results: their feedback line was made with the old word pairing ("weeks -> Sarah").
  // It still holds both texts, so rebuild them and check them again the new way.
  const old = taDictParseFeedback(fb);
  const refText = old.filter(o => o.type !== 'extra').map(o => o.ref).join(' ');
  const stuText = old.filter(o => o.type !== 'missing').map(o => o.type === 'ok' ? o.ref : o.student).join(' ');
  return taDictDiff(refText, stuText);
}
/* A result's score. A dictation's is worked out again here so that extra words
   count as mistakes (correct words out of the text's words plus the extras):
   older exercise files only divided by the text's words, so a student who typed
   the text twice still got 100%. */
function taResultScore(r) {
  if (!r || r.type !== 'Dictation') return r ? r.score : undefined;
  const ops = taDictationOps(r);
  if (!ops) return r.score;
  const correct = ops.filter(o => o.type === 'ok').length;
  const total = ops.length; // every word of the text, plus every extra word
  return total ? Math.round(correct / total * 100) : (typeof r.score === 'number' ? r.score : 0);
}
window.taResultScore = taResultScore;
function taDictationAnswerHtml(r) {
  const esc = escapeForHtml;
  const fb = String(r.dictationFeedback || '');
  // Fill-in-the-blanks: one line per blank
  if (/^[✓✗] Blank \d+:/m.test(fb)) {
    return '<div class="dd-blanks">' + fb.split('\n').filter(Boolean).map(line => {
      const ok = line.charAt(0) === '✓';
      const m = line.match(/Blank (\d+): you wrote "(.*?)"(?: — correct answer: "(.*)")?$/);
      if (!m) return '<div class="dd-blank">' + esc(line) + '</div>';
      return '<div class="dd-blank ' + (ok ? 'ok' : 'bad') + '"><span class="dd-blank-n">' + m[1] + '</span>' +
        (ok ? '<span class="dd-ok-word">' + esc(m[2]) + '</span><span class="dd-tick">✓</span>'
            : '<span class="dd-said-inline">' + esc(m[2] || '(empty)') + '</span><span class="dd-arrow">→</span><span class="dd-right-inline">' + esc(m[3] || '') + '</span>') +
        '</div>';
    }).join('') + '</div>';
  }
  const ops = taDictationOps(r) || [];
  const count = t => ops.filter(o => o.type === t).length;
  const mistakes = count('wrong') + count('missing') + count('extra');
  let text = '', missedRun = [];
  const flush = () => { if (missedRun.length) { text += '<span class="dd-missing" title="Missed">' + esc(missedRun.join(' ')) + '</span> '; missedRun = []; } };
  ops.forEach(o => {
    if (o.type === 'missing') { missedRun.push(o.ref); return; }
    flush();
    if (o.type === 'ok') text += '<span class="dd-ok">' + esc(o.ref) + '</span> ';
    else if (o.type === 'wrong') text += '<ruby class="dd-wrong">' + esc(o.ref) + '<rt>' + esc(o.student) + '</rt></ruby> ';
    // an extra word stays exactly where the student typed it, crossed out
    else if (o.type === 'extra') text += '<span class="dd-extra-in" title="Extra word — counts as a mistake">' + esc(o.student) + '</span> ';
  });
  flush();
  return '<div class="dd-summary">' +
      '<span class="dd-chip ok">✓ ' + count('ok') + ' correct</span>' +
      '<span class="dd-chip wrong">✗ ' + count('wrong') + ' wrong</span>' +
      '<span class="dd-chip missing">○ ' + count('missing') + ' missed</span>' +
      '<span class="dd-chip extra">+ ' + count('extra') + ' extra</span>' +
      '<span class="dd-chip mistakes">' + mistakes + ' mistake' + (mistakes === 1 ? '' : 's') + ' · ' + taResultScore(r) + '%</span>' +
    '</div>' +
    '<div class="dd-legend"><ruby class="dd-wrong">right<rt>typed</rt></ruby> a wrong word · <span class="dd-missing">faded</span> missed words · <span class="dd-extra-in">crossed</span> extra words the student added (each one is a mistake)</div>' +
    '<div class="dd-text">' + text + '</div>' +
    (typeof r.studentText === 'string' ? '<details class="dd-typed"><summary>What the student typed</summary><div>' + esc(r.studentText || '(nothing)') + '</div></details>' : '');
}

function viewDictationResult(idx) {
  const r = (window.__lastResultsMatches || [])[idx];
  if (!r) return;
  const modal = document.getElementById('sentenceViewModal');
  const title = document.getElementById('sentenceViewTitle');
  const body = document.getElementById('sentenceViewBody');
  if (!modal || !title || !body) return;
  const score = taResultScore(r);
  title.textContent = (r.name || 'Student') + ' — ' + (r.title || 'Dictation') + ' (' + (typeof score === 'number' ? score + '%' : '—') + ')';
  body.innerHTML = r.dictationFeedback ? taDictationAnswerHtml(r) : '<div class="empty-results">(no details)</div>';
  modal.classList.add('show', 'wide');
}

/* ================= RATING STUDENTS' SENTENCES =================
   Sentences aren't checked automatically, so the teacher gives each
   student's sentences 1–5 stars (very bad … very good). The rating is what
   Top Active Students uses for that exercise. Saved per result and synced. */
const LS_SENTENCE_RATINGS = 'ta_sentence_ratings'; // { resultSignature: 1..5 }
const SENTENCE_RATING_WORDS = ['', 'Very bad', 'Bad', 'Average', 'Good', 'Very good'];
function getSentenceRatings() {
  try { return JSON.parse(localStorage.getItem(LS_SENTENCE_RATINGS) || '{}') || {}; } catch (e) { return {}; }
}
function sentenceRatingFor(r) { return getSentenceRatings()[resultSignature(r)] || 0; }
function taStarRatingHtml(r) {
  const key = resultSignature(r), n = sentenceRatingFor(r);
  let stars = '';
  for (let i = 1; i <= 5; i++) {
    stars += '<button type="button" class="star' + (i <= n ? ' on' : '') + '" title="' + SENTENCE_RATING_WORDS[i] + '" aria-label="' + i + ' of 5 — ' + SENTENCE_RATING_WORDS[i] + '" ' +
      'onclick="rateSentences(' + jsAttr(key) + ',' + i + ', this)">★</button>';
  }
  return '<div class="star-rating" data-key="' + escapeForHtml(key) + '">' +
    '<span class="star-rating-label">Rate these sentences</span>' +
    '<span class="stars">' + stars + '</span>' +
    '<span class="star-rating-word">' + (n ? n + '/5 — ' + SENTENCE_RATING_WORDS[n] : 'Not rated yet') + '</span>' +
  '</div>';
}
function rateSentences(key, n, btn) {
  const all = getSentenceRatings();
  if (all[key] === n) delete all[key]; else all[key] = n; // tapping the same star again clears it
  try { localStorage.setItem(LS_SENTENCE_RATINGS, JSON.stringify(all)); } catch (e) { /* ignore */ }
  const box = btn && btn.closest('.star-rating');
  const now = all[key] || 0;
  if (box) {
    box.querySelectorAll('.star').forEach((s, i) => s.classList.toggle('on', i < now));
    box.querySelector('.star-rating-word').textContent = now ? now + '/5 — ' + SENTENCE_RATING_WORDS[now] : 'Not rated yet';
  }
  document.querySelectorAll('.sentence-rate-chip[data-key="' + CSS.escape(key) + '"]').forEach(c => { c.textContent = now ? '★ ' + now + '/5' : '☆ Rate'; c.classList.toggle('rated', !!now); });
  if (window.renderDashboardStats) window.renderDashboardStats();
}
window.rateSentences = rateSentences;

function viewSentenceResult(idx) {
  const r = (window.__lastResultsMatches || [])[idx];
  if (!r || !Array.isArray(r.sentences)) return;
  const modal = document.getElementById('sentenceViewModal');
  const title = document.getElementById('sentenceViewTitle');
  const body = document.getElementById('sentenceViewBody');
  if (!modal || !title || !body) return;
  title.textContent = (r.name || 'Student') + ' — ' + (r.title || 'Sentences');
  body.innerHTML = taStarRatingHtml(r) + r.sentences.map((s, i) =>
    '<div class="resource-card">' +
      '<div class="resource-card-title">' + (i + 1) + (s.word ? ' — using "' + escapeForHtml(s.word) + '"' : '') + '</div>' +
      '<div class="resource-card-content">' + escapeForHtml(s.text || '(blank)') + '</div>' +
    '</div>'
  ).join('') || '<div class="empty-results">No sentences recorded.</div>';
  modal.classList.add('show');
}
function closeSentenceViewModal() {
  const modal = document.getElementById('sentenceViewModal');
  if (modal) modal.classList.remove('show', 'wide');
}

/* ================= MAIN DASHBOARD: weekly lesson schedule ================= */
const LS_WEEKLY_SCHEDULE = 'ta_weekly_schedule';
const SCHEDULE_DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SCHEDULE_DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const LESSON_PALETTE = [
  { color: 'var(--category-blue)', surface: 'rgba(79,126,227,0.14)' },
  { color: 'var(--category-green)', surface: 'rgba(69,175,110,0.14)' },
  { color: 'var(--category-coral)', surface: 'rgba(255,122,107,0.16)' },
  { color: 'var(--category-pink)', surface: 'rgba(240,107,168,0.16)' },
  { color: 'var(--category-orange)', surface: 'rgba(229,129,77,0.16)' }
];

function getWeeklySchedule() {
  try { return JSON.parse(localStorage.getItem(LS_WEEKLY_SCHEDULE) || '[]'); } catch (e) { return []; }
}
function saveWeeklySchedule(list) {
  try { localStorage.setItem(LS_WEEKLY_SCHEDULE, JSON.stringify(list)); } catch (e) { /* ignore */ }
}

/* ---- Lessons taught (all time) ----
   Every weekly lesson counts each time its day and start time have passed,
   starting from when it was added to the schedule (its id holds that
   moment). Lessons removed from the schedule keep what they had counted in
   LS_LESSONS_ARCHIVED, so the total never goes down. */
const LS_LESSONS_ARCHIVED = 'ta_lessons_archived';
function lessonAddedAt(entry) {
  const m = /^sch_(\d{12,})_/.exec(entry && entry.id || '');
  return m ? Number(m[1]) : Date.now();
}
function lessonsTaughtFor(entry, now) {
  now = now || Date.now();
  const added = new Date(lessonAddedAt(entry));
  const parts = String(entry.time || '00:00').split(':');
  const first = new Date(added);
  first.setHours(parseInt(parts[0], 10) || 0, parseInt(parts[1], 10) || 0, 0, 0);
  first.setDate(first.getDate() + ((Number(entry.day) - first.getDay() + 7) % 7));
  if (first < added) first.setDate(first.getDate() + 7);
  if (first.getTime() > now) return 0;
  // count by calendar days so summer/winter clock changes don't skip a week
  const days = Math.floor((Date.UTC(new Date(now).getFullYear(), new Date(now).getMonth(), new Date(now).getDate()) -
    Date.UTC(first.getFullYear(), first.getMonth(), first.getDate())) / 86400000);
  let count = Math.floor(days / 7) + 1;
  const lastDay = new Date(first); lastDay.setDate(first.getDate() + (count - 1) * 7);
  if (lastDay.getTime() > now) count--; // today's lesson hasn't started yet
  return Math.max(0, count);
}
function getLessonsArchived() {
  try { return Number(localStorage.getItem(LS_LESSONS_ARCHIVED)) || 0; } catch (e) { return 0; }
}
function archiveLessonsTaught(entry) {
  try { localStorage.setItem(LS_LESSONS_ARCHIVED, String(getLessonsArchived() + lessonsTaughtFor(entry))); } catch (e) { /* ignore */ }
}
function getLessonsTaughtTotal() {
  const now = Date.now();
  return getLessonsArchived() + getWeeklySchedule().reduce((sum, e) => sum + lessonsTaughtFor(e, now), 0);
}
function formatTimeDisplay(t) {
  if (!t) return '';
  const parts = t.split(':');
  const h = parseInt(parts[0], 10) || 0;
  const m = parseInt(parts[1], 10) || 0;
  const period = h >= 12 ? 'PM' : 'AM';
  let h12 = h % 12; if (h12 === 0) h12 = 12;
  return h12 + ':' + String(m).padStart(2, '0') + ' ' + period;
}
function lessonColorForId(id) {
  let hash = 0;
  const s = String(id || '');
  for (let i = 0; i < s.length; i++) hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
  return LESSON_PALETTE[hash % LESSON_PALETTE.length];
}

function getWeekStartMonday(d) {
  const date = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const day = date.getDay(); // 0=Sun..6=Sat
  const diff = (day === 0 ? -6 : 1 - day);
  date.setDate(date.getDate() + diff);
  return date;
}

function getNextOccurrenceForEntry(entry, now) {
  const parts = (entry.time || '00:00').split(':');
  const h = parseInt(parts[0], 10) || 0;
  const m = parseInt(parts[1], 10) || 0;
  for (let addDays = 0; addDays < 8; addDays++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + addDays, h, m, 0, 0);
    if (d.getDay() === entry.day && d.getTime() >= now.getTime() - 60000) return d;
  }
  return null;
}

/* ---- 24h reminders ---- */
function getUpcomingReminders() {
  const schedule = getWeeklySchedule();
  if (!schedule.length) return [];
  const now = new Date();
  const windowMs = 24 * 60 * 60 * 1000;
  const out = [];
  schedule.forEach(entry => {
    const d = getNextOccurrenceForEntry(entry, now);
    if (d && (d.getTime() - now.getTime()) <= windowMs) out.push({ entry: entry, date: d });
  });
  out.sort((a, b) => a.date - b.date);
  return out;
}
function formatTimeUntil(d) {
  const now = new Date();
  let diffMs = d.getTime() - now.getTime();
  if (diffMs < 0) diffMs = 0;
  const totalMin = Math.round(diffMs / 60000);
  const hrs = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  if (hrs <= 0) return mins <= 1 ? 'starting now' : ('in ' + mins + 'm');
  if (mins === 0) return 'in ' + hrs + 'h';
  return 'in ' + hrs + 'h ' + mins + 'm';
}
const LS_SHOWN_REMINDERS = 'ta_shown_reminders';
function getShownReminderKeys() {
  try { return JSON.parse(localStorage.getItem(LS_SHOWN_REMINDERS) || '[]'); } catch (e) { return []; }
}
function markReminderShown(key) {
  try {
    const list = getShownReminderKeys();
    if (list.indexOf(key) === -1) {
      list.push(key);
      localStorage.setItem(LS_SHOWN_REMINDERS, JSON.stringify(list.slice(-50)));
    }
  } catch (e) { /* ignore */ }
}
/* ---- Ready: the teacher marks each coming lesson as prepared ----
   (the lesson itself is planned elsewhere). Kept per lesson date, per
   account, and synced (ta_lessons_ready). */
const LS_LESSONS_READY = 'ta_lessons_ready';
const LS_READY_REMINDED = 'ta_ready_reminded_at'; // this device: when it last reminded
const TA_READY_EVERY_MS = 2 * 60 * 60 * 1000;
function taLessonKey(entry, date) { return entry.id + '_' + date.toISOString(); }
function getReadyLessons() {
  try { return JSON.parse(localStorage.getItem(LS_LESSONS_READY) || '[]'); } catch (e) { return []; }
}
function isLessonReady(entry, date) { return getReadyLessons().indexOf(taLessonKey(entry, date)) !== -1; }
function setLessonReady(key, on) {
  let list = getReadyLessons().filter(k => k !== key);
  if (on) list.push(key);
  // only keep the last few weeks
  const cutoff = Date.now() - 21 * 86400000;
  list = list.filter(k => { const t = Date.parse(k.slice(k.indexOf('_') + 1)); return !t || t > cutoff; });
  try { localStorage.setItem(LS_LESSONS_READY, JSON.stringify(list)); } catch (e) { /* ignore */ }
  if (window.renderNextLessons && document.getElementById('mainLessonsList')) window.renderNextLessons();
  const box = document.getElementById('taLessonWarn');
  if (box && box.classList.contains('show')) {
    box.querySelectorAll('.lesson-ready-btn').forEach(b => { if (b.dataset.key === key) { b.classList.toggle('on', on); b.textContent = on ? '✅ Ready' : 'Ready'; } });
  }
}
window.setLessonReady = setLessonReady;
function taReadyButtonHtml(entry, date) {
  const key = taLessonKey(entry, date), on = isLessonReady(entry, date);
  return '<button class="lesson-ready-btn' + (on ? ' on' : '') + '" type="button" data-key="' + escapeForHtml(key) + '"' +
    ' onclick="event.stopPropagation(); setLessonReady(this.dataset.key, !this.classList.contains(\'on\'))"' +
    ' title="' + (on ? 'Ready — tap to undo' : 'Tap when this lesson is prepared') + '">' + (on ? '✅ Ready' : 'Ready') + '</button>';
}
// Lessons in the next 24 hours that aren't marked ready yet.
function getUnreadyLessons() { return getUpcomingReminders().filter(r => !isLessonReady(r.entry, r.date)); }
/* Every 2 hours (checked every few minutes while the site is open), a lesson
   in the next 24 hours that isn't ready brings the warning back, and a
   system notification too when they're allowed. */
function taReadyReminderCheck() {
  if (!window.__TA_USER) return;
  const list = getUnreadyLessons();
  if (!list.length) return;
  let last = 0;
  try { last = +localStorage.getItem(LS_READY_REMINDED) || 0; } catch (e) { /* ignore */ }
  if (Date.now() - last < TA_READY_EVERY_MS) return;
  try { localStorage.setItem(LS_READY_REMINDED, String(Date.now())); } catch (e) { /* ignore */ }
  showLessonWarning(list, true);
  taSystemNotify('📋 ' + (list.length === 1 ? 'A lesson isn\'t' : list.length + ' lessons aren\'t') + ' ready yet',
    list.map(r => (r.entry.group || 'Lesson') + ' — ' + SCHEDULE_DAY_SHORT[r.date.getDay()] + ' ' + formatTimeDisplay(r.entry.time) + ' (' + formatTimeUntil(r.date) + ')').join('\n'));
}
window.taReadyReminderCheck = taReadyReminderCheck;
function taSystemNotify(title, body) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const opts = { body: body, icon: 'images/app/icon-ta-192.png', tag: 'ta-lessons-ready' };
  // phones only show notifications through the service worker
  if (navigator.serviceWorker && navigator.serviceWorker.ready) {
    navigator.serviceWorker.ready.then(reg => reg.showNotification(title, opts)).catch(() => { try { new Notification(title, opts); } catch (e) { /* ignore */ } });
  } else { try { new Notification(title, opts); } catch (e) { /* ignore */ } }
}
function taAskNotifications(btn) {
  if (!('Notification' in window)) { showToast('This browser can\'t show notifications.'); return; }
  Notification.requestPermission().then(p => {
    if (btn) btn.remove();
    showToast(p === 'granted' ? '🔔 Notifications on — you\'ll be reminded about lessons that aren\'t ready.' : 'Notifications stay off. You can allow them in the browser\'s site settings.', p === 'granted' ? 'ok' : undefined);
  });
}
window.taAskNotifications = taAskNotifications;

/* Opening the site warns about every lesson in the next 24 hours; while it
   stays open, a lesson that newly comes within 24 hours is warned about once.
   The warning sits in the top-right corner and goes away after 5 seconds. */
let taEnteredWarned = false;
function showReminderToastIfDue() {
  if (!window.__TA_USER) return; // not signed in yet: the login screen is showing
  const reminders = getUpcomingReminders();
  const key = r => r.entry.id + '_' + r.date.toISOString();
  let list;
  if (!taEnteredWarned) {
    taEnteredWarned = true;
    list = reminders;
  } else {
    const shown = getShownReminderKeys();
    list = reminders.filter(r => shown.indexOf(key(r)) === -1);
  }
  if (!list.length) return;
  list.forEach(r => markReminderShown(key(r)));
  showLessonWarning(list);
  // opening the site counts as a reminder: the next one about unready lessons comes 2 hours later
  if (getUnreadyLessons().length) { try { localStorage.setItem(LS_READY_REMINDED, String(Date.now())); } catch (e) { /* ignore */ } }
}
let taLessonWarnTimer = 0;
// notReady: the every-2-hours reminder about lessons not marked ready yet
function showLessonWarning(list, notReady) {
  let box = document.getElementById('taLessonWarn');
  if (!box) {
    box = document.createElement('div');
    box.id = 'taLessonWarn';
    box.className = 'lesson-warn';
    box.setAttribute('role', 'status');
    taNoticeStack().prepend(box);
  }
  const n = list.length;
  box.innerHTML = '<div class="lesson-warn-head"><span>' + (notReady
      ? '📋 ' + (n === 1 ? 'A lesson isn\'t' : n + ' lessons aren\'t') + ' ready yet'
      : '⏰ ' + (n === 1 ? 'A lesson' : n + ' lessons') + ' in the next 24 hours') + '</span>' +
      '<button type="button" class="lesson-warn-close" aria-label="Close">✕</button></div>' +
    list.map(r => {
      const palette = lessonColorForId(r.entry.id);
      return '<div class="lesson-warn-row">' +
        '<span class="lesson-warn-dot" style="background:' + palette.color + ';"></span>' +
        '<div class="lesson-warn-main"><b>' + escapeForHtml(r.entry.group || 'Lesson') + '</b>' +
          '<small>' + SCHEDULE_DAY_SHORT[r.date.getDay()] + ' ' + formatTimeDisplay(r.entry.time) + (r.entry.level ? ' · ' + escapeForHtml(r.entry.level) : '') + '</small></div>' +
        '<span class="lesson-warn-when">' + formatTimeUntil(r.date) + '</span>' +
        taReadyButtonHtml(r.entry, r.date) +
      '</div>';
    }).join('') +
    ('Notification' in window && Notification.permission === 'default' && list.some(r => !isLessonReady(r.entry, r.date))
      ? '<button type="button" class="lesson-warn-notify" onclick="taAskNotifications(this)">🔔 Also remind me with notifications</button>' : '') +
    '<div class="lesson-warn-bar"></div>';
  const hide = () => { box.classList.remove('show'); clearTimeout(taLessonWarnTimer); };
  box.querySelector('.lesson-warn-close').onclick = hide;
  box.classList.remove('show');
  void box.offsetWidth; // restart the slide-in and the 5-second bar
  box.classList.add('show');
  clearTimeout(taLessonWarnTimer);
  taLessonWarnTimer = setTimeout(hide, 5000);
}
window.showReminderToastIfDue = showReminderToastIfDue;

// The top-right corner holds the lesson warning and, under it, the finished-exercises one.
function taNoticeStack() {
  let el = document.getElementById('taNoticeStack');
  if (!el) {
    el = document.createElement('div');
    el.id = 'taNoticeStack';
    el.className = 'notice-stack';
    document.body.appendChild(el);
  }
  return el;
}

/* ---- Finished exercises: warned about until checked ----
   Opening the site lists the students (from the Students list) who finished
   an exercise in the last 7 days that the teacher hasn't marked as checked
   yet. "Checked" (per student, or all at once) stops the warning for those;
   closing it with ✕ only hides it until the next visit. Skills course results are left out (2026-11-12). New completions
   coming in while the site is open bring it back. The checked ones are kept
   per account and synced (ta_checked_completions). */
const LS_CHECKED_COMPLETIONS = 'ta_checked_completions';
const TA_COMPLETION_DAYS = 7;
function getCheckedCompletions() {
  try { return JSON.parse(localStorage.getItem(LS_CHECKED_COMPLETIONS) || '[]'); } catch (e) { return []; }
}
function markCompletionsChecked(keys) {
  const list = getCheckedCompletions();
  const have = new Set(list);
  keys.forEach(k => { if (!have.has(k)) { list.push(k); have.add(k); } });
  try { localStorage.setItem(LS_CHECKED_COMPLETIONS, JSON.stringify(list.slice(-3000))); } catch (e) { /* ignore */ }
}
function unmarkCompletionsChecked(keys) {
  const drop = new Set(keys);
  try { localStorage.setItem(LS_CHECKED_COMPLETIONS, JSON.stringify(getCheckedCompletions().filter(k => !drop.has(k)))); } catch (e) { /* ignore */ }
}
// Results: tick a student's answers as checked (or back to not checked). The
// same list stops the "finished exercises" warning, so both stay in step.
function taSetChecked(keys, on) {
  if (on) markCompletionsChecked(keys); else unmarkCompletionsChecked(keys);
  if (window.renderResultsTable && document.getElementById('resultsTableWrap')) window.renderResultsTable();
  if (window.renderHwcResultsList) window.renderHwcResultsList();
  const box = document.getElementById('taDoneWarn');
  if (box && box.classList.contains('show')) showCompletionsWarning(getUncheckedCompletions());
}
window.taSetChecked = taSetChecked;
function taIsChecked(r) { return getCheckedCompletions().indexOf(taCompletionKey(r)) !== -1; }
window.taIsChecked = taIsChecked;
// the ✓ Checked / ○ Not checked button shown next to a result
// just an icon: ✓ checked, ✕ not checked yet (label: what the tooltip adds, e.g. "2 to check")
function taCheckChipHtml(keys, checked, label) {
  const tip = checked ? 'Checked — tap to mark as not checked' : (label ? label + ' — tap when you have checked them' : 'Not checked yet — tap when you have checked it');
  return '<button type="button" class="check-chip' + (checked ? ' on' : '') + '" data-keys="' + escapeForHtml(JSON.stringify(keys)).replace(/"/g, '&quot;') + '"' +
    ' onclick="event.stopPropagation(); taSetChecked(JSON.parse(this.dataset.keys), ' + (!checked) + ')"' +
    ' title="' + escapeForHtml(tip) + '" aria-label="' + escapeForHtml(tip) + '">' + (checked ? '✓' : '✕') + '</button>';
}
window.taCheckChipHtml = taCheckChipHtml;
/* ---- Results: "Will be punished" ----
   The teacher marks a student for one exercise (or Homework/Class set); the
   student's row then stands out in red. Kept per account and synced
   (ta_punished), as "code|student id or name". */
const LS_PUNISHED = 'ta_punished';
function taGetPunished() {
  try { return JSON.parse(localStorage.getItem(LS_PUNISHED) || '[]'); } catch (e) { return []; }
}
function taPunishKey(code, student) { return String(code || '') + '|' + String(student || '').trim().toLowerCase(); }
function taIsPunished(key) { return taGetPunished().indexOf(key) !== -1; }
function taSetPunished(key, on) {
  const list = taGetPunished().filter(k => k !== key);
  if (on) list.push(key);
  try { localStorage.setItem(LS_PUNISHED, JSON.stringify(list.slice(-3000))); } catch (e) { /* ignore */ }
  if (window.renderResultsTable && document.getElementById('resultsTableWrap')) window.renderResultsTable();
  if (window.renderHwcResultsList) window.renderHwcResultsList();
}
function taPunishChipHtml(key) {
  const on = taIsPunished(key);
  return '<button type="button" class="punish-chip' + (on ? ' on' : '') + '" data-key="' + escapeForHtml(key) + '"' +
    ' onclick="event.stopPropagation(); taSetPunished(this.dataset.key, ' + (!on) + ')"' +
    ' title="' + (on ? 'Will be punished — tap to take the mark off' : 'Mark this student: will be punished') + '"' +
    ' aria-label="' + (on ? 'Will be punished' : 'Punish?') + '">' + (on ? '⚠️' : '⚖️') + '</button>';
}
window.taPunishKey = taPunishKey;
window.taIsPunished = taIsPunished;
window.taSetPunished = taSetPunished;
window.taPunishChipHtml = taPunishChipHtml;
function taCompletionKey(r) { return r.code + '|' + String(r.studentId || r.name || '').trim().toLowerCase() + '|' + (r.date || ''); }
// Unchecked completions from the last week, grouped by student, newest first.
function getUncheckedCompletions() {
  const since = Date.now() - TA_COMPLETION_DAYS * 86400000;
  const checked = new Set(getCheckedCompletions());
  const rosterIdx = taRosterIndex();
  // an exercise inside a Homework/Class set is shown with the set's name
  const setTitleForCode = {}, nameForCode = {};
  (getRecentExercises() || []).forEach(e => {
    if (e.mergedItems && e.mergedItems.length) e.mergedItems.forEach(it => { if (it && it.code) setTitleForCode[it.code] = { title: e.title, uid: e.uid }; });
    else if (e.code) nameForCode[e.code] = e.title;
  });
  const byStudent = {};
  (window.__allResults || []).forEach(r => {
    if (!r || !r.code || !r.date || !(new Date(r.date).getTime() >= since)) return;
    // the Skills course's results ("Listening course" …) aren't in this note (teacher, 2026-11-12: "delete this function")
    if (/ course$/.test(String(r.type || ''))) return;
    const student = rosterStudentForResult(r, rosterIdx);
    if (!student) return;
    const key = taCompletionKey(r);
    if (checked.has(key)) return;
    const sk = String(student.id);
    if (!byStudent[sk]) byStudent[sk] = { name: student.name, items: [], latest: 0 };
    const set = setTitleForCode[r.code];
    byStudent[sk].items.push({ key: key, title: nameForCode[r.code] || r.title || r.type || 'Exercise', set: set ? set.title : '', setUid: set ? set.uid : '', code: r.code });
    byStudent[sk].latest = Math.max(byStudent[sk].latest, new Date(r.date).getTime());
  });
  return Object.values(byStudent).sort((a, b) => b.latest - a.latest);
}
let taCompletionsShown = new Set(), taCompletionsTimer = 0, taCompletionsFirst = true;
// Called whenever the results feed changes (js/firebase.js); waits for it to settle.
function taCompletionsChanged() {
  clearTimeout(taCompletionsTimer);
  taCompletionsTimer = setTimeout(() => {
    if (!window.__TA_USER) return;
    const groups = getUncheckedCompletions();
    const keys = groups.flatMap(g => g.items.map(i => i.key));
    const isNew = keys.some(k => !taCompletionsShown.has(k));
    const box = document.getElementById('taDoneWarn');
    if (taCompletionsFirst || isNew || (box && box.classList.contains('show'))) showCompletionsWarning(groups);
    taCompletionsFirst = false;
    keys.forEach(k => taCompletionsShown.add(k));
  }, 1500);
}
window.taCompletionsChanged = taCompletionsChanged;
function showCompletionsWarning(groups) {
  let box = document.getElementById('taDoneWarn');
  if (!groups.length) { if (box) box.classList.remove('show'); return; }
  if (!box) {
    box = document.createElement('div');
    box.id = 'taDoneWarn';
    box.className = 'lesson-warn done-warn';
    box.setAttribute('role', 'status');
    taNoticeStack().appendChild(box);
  }
  const n = groups.length;
  box.innerHTML = '<div class="lesson-warn-head"><span>✅ ' + n + ' student' + (n === 1 ? '' : 's') + ' finished exercises</span>' +
      '<button type="button" class="lesson-warn-close" aria-label="Remind me next time">✕</button></div>' +
    '<div class="done-warn-list">' + groups.map((g, i) => {
      // one button per exercise (a set's exercises together under the set's name:
      // "Sep 28 · 5 exercises"), each opening that exercise's own results
      const targets = [], byKey = {};
      g.items.forEach(x => {
        const k = x.setUid ? 'set:' + x.setUid : 'code:' + x.code + '|' + x.title;
        if (!byKey[k]) { byKey[k] = { title: x.set || x.title, n: 0, code: x.code, setUid: x.setUid || '', set: !!x.setUid }; targets.push(byKey[k]); }
        byKey[k].n++;
      });
      const btns = targets.slice(0, 3).map(t =>
        '<button type="button" class="done-warn-ex" data-code="' + escapeForHtml(t.code || '') + '" data-set="' + escapeForHtml(t.setUid) + '" title="Open the results of this exercise">📊 <span translate="no">' +
          escapeForHtml(t.title) + '</span>' + (t.set ? ' · ' + t.n + ' exercise' + (t.n === 1 ? '' : 's') : '') + '</button>').join('') +
        (targets.length > 3 ? '<small>+' + (targets.length - 3) + ' more</small>' : '');
      return '<div class="lesson-warn-row">' +
        '<span class="res-avatar done-warn-avatar" style="background:' + avatarColorForName(g.name) + ';">' + escapeForHtml(initialsForName(g.name)) + '</span>' +
        '<div class="lesson-warn-main"><b translate="no">' + escapeForHtml(g.name) + '</b><div class="done-warn-exs">' + btns + '</div></div>' +
        '<button type="button" class="done-warn-check" data-i="' + i + '">✓ Checked</button>' +
      '</div>';
    }).join('') + '</div>' +
    '<div class="done-warn-foot"><button type="button" class="done-warn-results">All results</button>' +
      '<button type="button" class="done-warn-all">✓ All checked</button></div>';
  box.querySelector('.lesson-warn-close').onclick = () => box.classList.remove('show');
  box.querySelectorAll('.done-warn-check').forEach(btn => btn.onclick = () => {
    markCompletionsChecked(groups[+btn.dataset.i].items.map(x => x.key));
    showCompletionsWarning(getUncheckedCompletions());
  });
  box.querySelector('.done-warn-all').onclick = () => {
    markCompletionsChecked(groups.flatMap(g => g.items.map(x => x.key)));
    box.classList.remove('show');
  };
  box.querySelector('.done-warn-results').onclick = () => { box.classList.remove('show'); switchTo('results'); };
  // the note stays open, so the next student's exercise can be opened too
  box.querySelectorAll('.done-warn-ex').forEach(btn => btn.onclick = () => {
    box.querySelectorAll('.done-warn-ex.opened').forEach(b => b.classList.remove('opened'));
    btn.classList.add('opened');
    taOpenResultsFor(btn.dataset.code, btn.dataset.set);
  });
  if (!box.classList.contains('show')) { void box.offsetWidth; box.classList.add('show'); }
}

// Results of one exercise (or Homework/Class set, by its My Exercises uid), from any page
function taOpenResultsFor(code, setUid) {
  const list = getRecentExercises() || [];
  const item = setUid ? list.find(e => e.uid === setUid)
    : list.find(e => e.code === code && !(e.mergedItems && e.mergedItems.length));
  taRunOnPage('results.html', () => {
    if (item && window.showExerciseResults) { window.showExerciseResults(item.uid); return; }
    const input = document.getElementById('res-code-input');
    if (input && code) { input.value = code; if (window.onResultsCodeInput) window.onResultsCodeInput(); }
  });
}
window.taOpenResultsFor = taOpenResultsFor;

function renderLessonRow(o) {
  const palette = lessonColorForId(o.entry.id);
  const levelPill = o.entry.level
    ? '<span class="lesson-level-pill" style="background:' + palette.surface + '; color:' + palette.color + ';">' + escapeForHtml(o.entry.level) + '</span>'
    : '';
  const withinDay = (o.date.getTime() - Date.now()) <= (24 * 60 * 60 * 1000);
  const soonBadge = withinDay ? '<div class="lesson-soon-badge">⏰ ' + formatTimeUntil(o.date) + '</div>' : '';
  // lessons in the next 24 hours stand out: tinted in the group's colour, with a glowing edge
  return '<div class="lesson-row' + (withinDay ? ' lesson-soon' : '') + '"' + (withinDay ? ' style="--lesson-c:' + palette.color + ';"' : '') + '>' +
    '<div class="lesson-accent" style="background:' + palette.color + ';"></div>' +
    '<div class="lesson-time-col"><div class="lesson-time-val">' + formatTimeDisplay(o.entry.time) + '</div><div class="lesson-day-val">' + SCHEDULE_DAY_SHORT[o.date.getDay()] + '</div>' + soonBadge + '</div>' +
    '<button type="button" class="lesson-group-col lesson-plan-open" title="Lesson plan" onclick="openLessonPlanModal(' + jsAttr(o.entry.id) + ')"><span class="lesson-group-icon" aria-hidden="true">👥</span><b>' + escapeForHtml(o.entry.group || 'Untitled group') + '</b><span class="lesson-plan-hint">📝</span></button>' +
    '<div class="lesson-level-col">' + levelPill + '</div>' +
    taReadyButtonHtml(o.entry, o.date) +
  '</div>';
}

/* The next few lessons from the weekly schedule, however many weeks ahead they are. */
function getNextLessonOccurrences(limit) {
  const schedule = getWeeklySchedule();
  if (!schedule.length) return [];
  const now = new Date();
  const out = [];
  schedule.forEach(entry => {
    const parts = (entry.time || '00:00').split(':');
    const h = parseInt(parts[0], 10) || 0, m = parseInt(parts[1], 10) || 0;
    let found = 0;
    for (let addDays = 0; addDays < 7 * (limit + 1) && found < limit; addDays++) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + addDays, h, m, 0, 0);
      if (d.getDay() === entry.day && d.getTime() >= now.getTime() - 60000) { out.push({ entry: entry, date: d }); found++; }
    }
  });
  return out.sort((a, b) => a.date - b.date).slice(0, limit);
}

function lessonWeekLabel(weekIndex, weekStart) {
  const end = new Date(weekStart); end.setDate(end.getDate() + 6);
  const fmt = d => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const name = weekIndex === 0 ? 'This week' : weekIndex === 1 ? 'Next week' : 'In ' + weekIndex + ' weeks';
  return '<div class="lesson-week-heading">' + name + ' <span class="lesson-week-dates">' + fmt(weekStart) + ' – ' + fmt(end) + '</span></div>';
}

// Shows the next 5 lessons, under the week each one is in.
function renderNextLessons() {
  const wrap = document.getElementById('mainLessonsList');
  if (!wrap) return;
  const next = getNextLessonOccurrences(5);
  if (!next.length) {
    wrap.innerHTML = '<div class="empty-results">No lessons scheduled yet. <button class="mini-btn" type="button" style="margin-top:8px;" onclick="goToScheduleSettings()">➕ Add a group with its lesson days</button></div>';
    return;
  }
  const thisWeekStart = getWeekStartMonday(new Date());
  let html = '', shownWeek = -1;
  next.forEach(o => {
    const weekIndex = Math.round((getWeekStartMonday(o.date) - thisWeekStart) / (7 * 86400000));
    if (weekIndex !== shownWeek) {
      if (shownWeek === -1 && weekIndex > 0) html += lessonWeekLabel(0, thisWeekStart) + '<div class="lesson-week-empty">No more lessons this week.</div>';
      const ws = new Date(thisWeekStart); ws.setDate(ws.getDate() + 7 * weekIndex);
      html += lessonWeekLabel(weekIndex, ws);
      shownWeek = weekIndex;
    }
    html += renderLessonRow(o);
  });
  wrap.innerHTML = html;
  showReminderToastIfDue();
}
window.renderNextLessons = renderNextLessons;

/* ================= MAIN DASHBOARD: lesson plan modal ================= */
let lessonPlanCurrentId = null;
function openLessonPlanModal(id) {
  const entry = getWeeklySchedule().find(e => e.id === id);
  if (!entry) return;
  lessonPlanCurrentId = id;
  if (!entry.plan) entry.plan = { notes: '', exerciseUids: [], materialIds: [] };
  const titleEl = document.getElementById('lessonPlanModalTitle');
  if (titleEl) titleEl.textContent = '📝 Plan — ' + (entry.group || 'Lesson') + (entry.level ? ' (' + entry.level + ')' : '');
  renderLessonPlanModalBody(entry);
  const backdrop = document.getElementById('lessonPlanModalBackdrop');
  if (backdrop) backdrop.classList.add('show');
}
function closeLessonPlanModal() {
  const backdrop = document.getElementById('lessonPlanModalBackdrop');
  if (backdrop) backdrop.classList.remove('show');
  lessonPlanCurrentId = null;
}
window.openLessonPlanModal = openLessonPlanModal;
window.closeLessonPlanModal = closeLessonPlanModal;

function renderLessonPlanModalBody(entry) {
  const wrap = document.getElementById('lessonPlanModalBody');
  if (!wrap) return;
  const exercises = getRecentExercises().filter(e => !taIsSkillCourseItem(e));   // "… course" items are hidden (2026-11-05)
  const plan = entry.plan || { notes: '', exerciseUids: [], materialIds: [] };

  let html = '<div class="title-field"><label class="field-label">Notes — what will you cover?</label>' +
    '<textarea id="lp-notes" style="min-height:90px;" placeholder="Write your lesson plan here...">' + escapeForHtml(plan.notes || '') + '</textarea></div>';

  html += '<div class="title-field"><label class="field-label">📚 Add exercises to this plan</label>';
  if (!exercises.length) {
    html += '<div class="empty-results">No exercises created yet.</div>';
  } else {
    html += '<div style="display:flex; flex-direction:column; gap:8px; max-height:170px; overflow-y:auto; padding:2px;">';
    exercises.slice(0, 60).forEach(ex => {
      const checked = plan.exerciseUids.indexOf(ex.uid) !== -1;
      html += '<label style="display:flex; align-items:center; gap:8px; font-size:0.85rem; cursor:pointer;">' +
        '<input type="checkbox" class="lp-exercise-check" value="' + escapeForHtml(ex.uid) + '" ' + (checked ? 'checked' : '') + '>' +
        escapeForHtml(ex.title) + ' <span class="badge-type">' + escapeForHtml(ex.typeLabel) + '</span>' +
      '</label>';
    });
    html += '</div>';
  }
  html += '</div>';

  if (plan.exerciseUids.length) {
    const chips = plan.exerciseUids.map(uid => {
      const ex = exercises.find(e => e.uid === uid);
      if (!ex) return '';
      return '<button class="mini-btn" type="button" onclick="jumpToExerciseInMyExercises(' + jsAttr(uid) + ')">↗ ' + escapeForHtml(ex.title) + '</button>';
    }).join('');
    if (chips) {
      html += '<div class="title-field"><label class="field-label">Jump to an exercise in this plan</label>' +
        '<div style="display:flex; flex-wrap:wrap; gap:8px;">' + chips + '</div></div>';
    }
  }

  html += '<div style="display:flex; justify-content:flex-end; gap:10px; margin-top:6px;">' +
    '<button class="create-btn" type="button" style="width:auto; padding:12px 26px;" onclick="saveLessonPlan()">💾 Save Plan</button>' +
  '</div>';

  wrap.innerHTML = html;
}

function saveLessonPlan() {
  if (!lessonPlanCurrentId) return;
  const list = getWeeklySchedule();
  const entry = list.find(e => e.id === lessonPlanCurrentId);
  if (!entry) return;
  const notesEl = document.getElementById('lp-notes');
  const exerciseUids = Array.prototype.slice.call(document.querySelectorAll('.lp-exercise-check:checked')).map(el => el.value);
  entry.plan = { notes: notesEl ? notesEl.value : '', exerciseUids: exerciseUids, materialIds: (entry.plan && entry.plan.materialIds) || [] };
  saveWeeklySchedule(list);
  renderLessonPlanModalBody(entry);
  showToast('Lesson plan saved.', 'ok');
}
window.saveLessonPlan = saveLessonPlan;

// My Exercises is its own page; it highlights the row named in ?highlight=
function jumpToExerciseInMyExercises(uid) {
  closeLessonPlanModal();
  taNavigate('my-exercises.html?highlight=' + encodeURIComponent(uid));
}
window.jumpToExerciseInMyExercises = jumpToExerciseInMyExercises;

// Opens Settings and scrolls to the weekly schedule.
// Each group's lesson days and times are set on Students & Points (✏️ on the group).
function goToScheduleSettings() {
  taNavigate('students.html');
}

/* ================= LOTTIE ANIMATIONS ================= */

function initRobotHiAnim() {
  if (document.body.classList.contains('loom-studio')) return;   // no waving robot in the dark studio look (2026-11-07)
  const el = document.getElementById('robotHiAnim');
  if (!el || typeof lottie === 'undefined') return;
  try {
    el.innerHTML = '';
    lottie.loadAnimation({
      container: el,
      renderer: 'svg',
      loop: true,
      autoplay: true,
      animationData: ROBOT_SAYS_HI_ANIM
    });
  } catch (e) { /* animation is decorative — fail silently */ }
}
window.initRobotHiAnim = initRobotHiAnim;

function initWelcomeSplash() {
  const overlay = document.getElementById('welcomeSplashOverlay');
  const animEl = document.getElementById('welcomeSplashAnim');
  if (!overlay || !animEl) return;
  let anim = null;
  function dismiss() {
    overlay.classList.add('hide');
    document.body.style.overflow = '';
    setTimeout(function () {
      overlay.style.display = 'none';
      if (anim) { try { anim.destroy(); } catch (e) { /* ignore */ } }
    }, 450);
  }

  // Already signed in (this tab, or "keep me signed in"): go straight in.
  if (window.__TA_USER) {
    overlay.classList.add('signed-in');
    setTimeout(dismiss, 250);
    taRecheckAccount();
    taCloudCheck();
    return;
  }

  document.body.style.overflow = 'hidden';
  if (typeof lottie !== 'undefined') {
    try {
      animEl.innerHTML = '';
      anim = lottie.loadAnimation({ container: animEl, renderer: 'svg', loop: false, autoplay: true, animationData: WELCOME_ANIM });
    } catch (e) { /* keep the emoji fallback already in the markup */ }
    const loginAnimEl = document.getElementById('loginStageAnim');
    if (loginAnimEl) {
      try {
        loginAnimEl.innerHTML = '';
        lottie.loadAnimation({ container: loginAnimEl, renderer: 'svg', loop: true, autoplay: true, animationData: LOGIN_STAGE_ANIM });
      } catch (e) { /* keep the emoji fallback already in the markup */ }
    }
  }
  const userEl = document.getElementById('taLoginUser');
  const passEl = document.getElementById('taLoginPass');
  const last = window.taRaw.get('ta_last_login');
  if (userEl && last) userEl.value = last;
  setTimeout(function () { (userEl && !userEl.value ? userEl : passEl).focus(); }, 60);
}

async function taSubmitLogin(ev) {
  if (ev) ev.preventDefault();
  const userEl = document.getElementById('taLoginUser');
  const passEl = document.getElementById('taLoginPass');
  const errEl = document.getElementById('taLoginError');
  const btn = document.getElementById('taLoginBtn');
  const remember = document.getElementById('taLoginRemember');
  const login = (userEl.value || '').trim().toUpperCase();
  const pass = passEl.value || '';
  userEl.removeAttribute('aria-invalid'); passEl.removeAttribute('aria-invalid');
  errEl.textContent = '';
  if (!login) { errEl.textContent = 'Enter your login.'; userEl.setAttribute('aria-invalid', 'true'); userEl.focus(); return; }
  if (!pass) { errEl.textContent = 'Enter your password.'; passEl.setAttribute('aria-invalid', 'true'); passEl.focus(); return; }
  btn.disabled = true; btn.textContent = 'Checking…';
  let res;
  try { res = await taVerifyAccount(login, pass); } catch (e) { res = { ok: false, msg: 'Something went wrong. Try again.' }; }
  if (!res.ok) {
    btn.disabled = false; btn.textContent = 'Sign in';
    errEl.textContent = res.msg;
    passEl.setAttribute('aria-invalid', 'true');
    passEl.select();
    return;
  }
  btn.textContent = 'Signing in…';
  const sk = await taDeriveSyncKey(res.login, pass);
  // the database account (see "DATABASE SIGN-IN" in accounts.js); if it fails
  // here (offline…), the app asks for the password again next time
  const cloud = await taCloudSignIn(res.login, pass);
  const session = JSON.stringify({ login: res.login, name: res.name, hash: res.hash, sk: sk, ce: cloud.ok ? cloud.email : '', at: new Date().toISOString() });
  window.taRaw.sessionSet(TA_SESSION_KEY, session);
  if (remember && remember.checked) window.taRaw.set(TA_REMEMBER_KEY, session); else window.taRaw.remove(TA_REMEMBER_KEY);
  window.taRaw.set('ta_last_login', res.login);
  // Throw away anything the app wrote while nobody was signed in.
  try {
    const junk = [];
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf(TA_LOCKED_NS) === 0) junk.push(k); }
    junk.forEach(k => window.taRaw.remove(k));
  } catch (e) { /* ignore */ }
  btn.textContent = 'Welcome, ' + res.name + '!';
  document.getElementById('taLoginForm').classList.add('leaving');
  setTimeout(function () { location.reload(); }, 350);
}
window.taSubmitLogin = taSubmitLogin;

/* If the administrator turns an account off, deletes it or changes its
   password, the teacher is signed out the next time the app opens online. */
async function taRecheckAccount() {
  const u = window.__TA_USER;
  if (!u || String(u.login).toUpperCase() === TA_ADMIN_LOGIN) return;
  // Every sidebar section is its own page, so only re-check every 10 minutes.
  const last = Number(window.taRaw.sessionGet('ta_account_checked_at')) || 0;
  if (Date.now() - last < 10 * 60 * 1000) return;
  window.taRaw.sessionSet('ta_account_checked_at', String(Date.now()));
  const map = await taLoadAccounts();
  if (!map) return; // offline — keep working
  const rec = map[String(u.login).toUpperCase()];
  if (!rec || rec.status !== 'active' || rec.hash !== u.hash) {
    alert('Your account was changed by the administrator. Please sign in again.');
    taLogout(true);
  }
}
window.initWelcomeSplash = initWelcomeSplash;

/* The database only takes the teacher's own records (synced data, exercise
   links, points, deleting results) from a browser signed in to the teacher's
   database account. Browsers signed in before that existed — or whose sign-in
   was lost — are asked for the password once. */
async function taCloudCheck(force) {
  const u = window.__TA_USER;
  if (!u || !(await taWaitFor('taCloudSignInWith', 9000))) return;
  const current = await window.taCloudReady;
  const live = window.taCloudUser ? window.taCloudUser() : current;
  if (u.ce && live && live.email === String(u.ce).toLowerCase()) return;
  if (!force && window.taRaw.sessionGet('ta_cloud_later') === '1') return;
  taAskCloudPassword();
}
let taCloudRefusedShown = false;
window.taCloudRefused = function () {
  if (taCloudRefusedShown || !window.__TA_USER) return;
  taCloudRefusedShown = true;
  taCloudCheck(true);
};
function taAskCloudPassword() {
  if (document.getElementById('taCloudUnlock')) return;
  const u = window.__TA_USER;
  const wrap = document.createElement('div');
  wrap.id = 'taCloudUnlock';
  wrap.className = 'sync-unlock-back';
  wrap.innerHTML = '<form class="sync-unlock-card" novalidate>' +
    '<h3>🔐 Enter your password once</h3>' +
    '<p>The database is now locked, so only teachers can save and delete things. Enter your password so this device can save your data, exercise links and points.</p>' +
    '<input type="password" autocomplete="current-password" placeholder="Your password">' +
    '<div class="sync-unlock-err" role="alert"></div>' +
    '<div class="sync-unlock-btns"><button type="button" class="sync-unlock-cancel">Not now</button><button type="submit" class="sync-unlock-ok">Unlock</button></div>' +
    '</form>';
  document.body.appendChild(wrap);
  const form = wrap.querySelector('form'), input = wrap.querySelector('input'), err = wrap.querySelector('.sync-unlock-err'), ok = wrap.querySelector('.sync-unlock-ok');
  setTimeout(function () { input.focus(); }, 30);
  wrap.querySelector('.sync-unlock-cancel').onclick = function () { window.taRaw.sessionSet('ta_cloud_later', '1'); wrap.remove(); };
  form.onsubmit = async function (e) {
    e.preventDefault();
    if (taHashPassword(u.login, input.value) !== u.hash) { err.textContent = 'That password is incorrect.'; input.select(); return; }
    ok.disabled = true; ok.textContent = 'Checking…'; err.textContent = '';
    const r = await taCloudSignIn(u.login, input.value);
    if (!r.ok) {
      ok.disabled = false; ok.textContent = 'Continue';
      err.textContent = r.code === 'offline' || r.code === 'timeout' || /network/.test(r.code)
        ? 'Can\'t reach the database. Check your internet connection and try again.'
        : 'The database refused this sign-in (' + r.code + '). Please tell the administrator.';
      return;
    }
    u.ce = r.email;
    if (!u.sk) u.sk = await taDeriveSyncKey(u.login, input.value);
    taSaveSession(u);
    wrap.remove();
    showToast('🔐 Signed in to the database', 'ok');
  };
}
window.taCloudCheck = taCloudCheck;

/* ================= LOTTIE ANIMATIONS: toggle, brand, statistics ================= */



// The Dashboard's greeting card: a laptop with code on its screen (the teacher's
// "Programming Computer" lottie), loaded from the site only when the Dashboard is there.
function initHeroTaskAnim() {
  const el = document.getElementById('heroTaskAnim');
  if (!el || el.dataset.ready || typeof lottie === 'undefined') return;
  if (TA_PHONE_MQ.matches) return;   // hidden on phones: don't even download it
  el.dataset.ready = '1';
  try {
    lottie.loadAnimation({ container: el, renderer: 'svg', loop: true, autoplay: true, path: 'animations/welcome-computer.json',
      rendererSettings: { preserveAspectRatio: 'xMidYMid meet' } });
  } catch (e) { /* decorative — fail silently */ }
}

function initStatsIconAnim() {
  const el = document.getElementById('statsIconAnim');
  if (!el || typeof lottie === 'undefined') return;
  try {
    el.innerHTML = '';
    lottie.loadAnimation({
      container: el,
      renderer: 'svg',
      loop: true,
      autoplay: true,
      animationData: CHART_GROW_ANIM
    });
  } catch (e) { /* decorative — fail silently */ }
}
window.initStatsIconAnim = initStatsIconAnim;

function initCreateIconAnim() {
  const el = document.getElementById('createIconAnim');
  if (!el || typeof lottie === 'undefined') return;
  try {
    el.innerHTML = '';
    lottie.loadAnimation({
      container: el,
      renderer: 'svg',
      loop: true,
      autoplay: true,
      animationData: REPORT_GEN_ANIM
    });
  } catch (e) { /* decorative — fail silently */ }
}
window.initCreateIconAnim = initCreateIconAnim;

function initCreateHeadingAnim() {
  const el = document.getElementById('createHeadingAnim');
  if (!el || el.dataset.ready || typeof lottie === 'undefined') return;
  try {
    el.innerHTML = '';
    el.dataset.ready = '1';
    lottie.loadAnimation({
      container: el,
      renderer: 'svg',
      loop: true,
      autoplay: true,
      animationData: REPORT_GEN_ANIM
    });
  } catch (e) { /* decorative — fail silently */ }
}
window.initCreateHeadingAnim = initCreateHeadingAnim;

/* ================= AI ROBOT ASSISTANT (floating, draggable FAQ helper) ================= */
const AI_ROBOT_SEGMENTS = { idle: [0, 29], yes: [31, 105], no: [106, 180], alert: [181, 270], thinking: [271, 390], jump: [391, 479] };

const AI_ROBOT_CONTACT_ITEM = { q: 'Have another question?', a: "Didn't find your answer here? Type a word in the search box above (it looks through every answer), or message Toxirjon directly and he'll help you out: +998886660904" };
function aiFaq(items) { return items.concat([AI_ROBOT_CONTACT_ITEM]); }

/* Answers about every part of the app. Each section shows its own list; the
   search box at the top of the bubble looks through ALL of them, so a
   question about any feature can be answered from anywhere.
   When a new feature is added to the app, add a question about it here. */
const AI_ROBOT_FAQ_BY_TAB = {
  main: aiFaq([
    { q: 'What is the note about students who finished exercises?', a: 'When you open the app, a note lists your students who finished an exercise in the last 7 days that you haven\'t checked yet. Tap an exercise under a student\'s name (📊) to open that exercise\'s results. The note stays open, so you can open the next student\'s exercise too. Tap "Checked" for one student, or "All checked". Closing it with ✕ only hides it until next time.' },
    { q: 'How do I change the language?', a: 'Tap your picture at the top right, then your name. Under 🌐 Language pick English, Oʻzbekcha or Русский. Only the app\'s menus and buttons change — exercises for students stay in English.' },
    { q: 'How do I refresh the app on my phone?', a: 'Tap 🔄 at the top of the screen, next to 🔍. It saves anything still waiting and loads the newest version. On a computer press Ctrl+R (or F5).' }
  ]),
  createpicker: aiFaq([
    { q: 'Can I combine several exercises into one?', a: 'Yes — that\'s Homework & Class on this page. Choose Homework (students do it on their own) or Class (used together in a lesson), build round 1, tap "➕ Add Another Exercise" for the next round, then "Create ⬇".' },
    { q: 'What are Jungle and Bamboozle?', a: 'Two games for the classroom screen, played in teams. Jungle is a board game with dice; Bamboozle is a quiz with numbered cards. They use the same questions, so one can be turned into the other.' },
    { q: 'What about IELTS?', a: 'IELTS Listening (4 parts), Reading (3 parts) and Writing (Task 1 and 2, checked by AI) build IELTS-style tests. They don\'t affect Statistics or Points and have their own results. Speaking is still to be designed.' }
  ]),
  builder: aiFaq([
    { q: 'Where does my finished exercise go?', a: 'It downloads to your computer as a ready-to-use file, and a copy is saved under "My Exercises". To share it as a link, tap ⋯ → "🔗 Copy link" on its card.' },
    { q: 'How do I add many words or sentences at once?', a: 'Type or paste them into the box at the top of the list and press Enter. Words split by commas (or one per line) and sentences split at . ! ? each become their own row.' },
    { q: 'Can I use the same words in another exercise?', a: 'Yes — under the list there is a "↪ Use these words in…" bar. Tap another exercise type and it opens with your words already filled in.' },
    { q: 'What if I close the page before finishing?', a: 'Nothing is lost. Your work is saved as a draft while you type; open the same builder again and it offers to bring it back.' },
    { q: 'I pressed Reset All by mistake — can I get it back?', a: 'Yes — right after Reset All a message with "Undo" appears for a few seconds. Tap Undo (or press Ctrl+Z).' },
    { q: 'Why does a new exercise start with my old settings?', a: 'The app remembers your usual settings for each type (points, time limit, design…) from the last one you made. Only settings, never the words or title.' },
    { q: 'How do I choose which group an exercise is for?', a: 'Pick the group when you create it (or change it later in My Exercises: tap ⋯ on its card, then 👥). Results then show who in that group didn\'t do it.' },
    { q: 'How many points does an exercise give?', a: 'Choose "Points" in the builder. Students get them in Students & Points when they finish with their ID.' },
    { q: 'Can I edit an exercise after creating it?', a: 'Yes — in My Exercises tap "✏️ Use again". The builder opens filled in; change what you need and create a new version. Share the new one.' },
    { q: 'Do results here count toward Statistics and Points?', a: 'Yes — once students submit results, they flow into Results, Statistics and (if points are on) Students & Points automatically.' }
  ]),
  hwcbuilder: aiFaq([
    { q: 'How do I build a Homework & Class set?', a: 'Pick the exercise type for round 1 and fill it in. Tap "➕ Add Another Exercise" to add the next round, and "Create ⬇" when the set is complete. Give the set a title if you like.' },
    { q: 'Can the next round use the same words?', a: 'Yes — tap "↪ Next round with the same words" under the list. The next exercise type opens with the words already filled in.' },
    { q: 'How do code and points work in a set?', a: 'The set has one code and one points value, chosen in round 1. Students get the points once they finish the whole set.' },
    { q: 'How do students use it?', a: 'They open the set, enter their ID (and code) once, and work through every exercise in order. If they stop, they pick up where they left off. At the end they get a certificate.' },
    { q: 'Can a student skip an exercise in a set?', a: 'No. An exercise only counts as done when the student presses Submit (with every answer filled in) or its time limit runs out, and the set waits until the answers have reached you. If they can\'t be sent, the student sees "Try again" and the exercise isn\'t counted.' },
    { q: 'What happens when a student finishes the last exercise of a set?', a: 'Every exercise is sent to you as soon as it\'s finished, so you see their progress straight away. At the end they press "📤 Send my answers to my teacher": an animation plays while the set checks that you have every exercise\'s answers. Anything missing is sent again; if an exercise from an earlier visit never arrived, they\'re asked to do it again. Then "✅ All your answers have reached your teacher" and their certificate.' },
    { q: 'Can students look at their dictation mistakes in a set?', a: 'Yes. After a dictation, its page with the mistakes stays on screen as long as they like. They move on only when they press "Next exercise" (on the last exercise: "Send my answers to my teacher").' },
    { q: 'Where do I see the combined results?', a: 'In My Exercises tap "📊 View Results" on the set. You see each student\'s progress (e.g. 2/3), their total time, and can open their answers.' }
  ]),
  dashboard: aiFaq([
    { q: 'How does Statistics work?', a: 'Each exercise type has its own chart: how many times your students did it on each of the last 7 days. Next to the name you see today\'s number and whether it is more or fewer than yesterday. The dashed end of the line is today, because the day isn\'t over yet; the dotted line across is the 7-day average. Exercises inside Homework/Class sets are counted too.' },
    { q: 'Who is counted in Statistics?', a: 'Only students who entered with an ID from your Students list. Students who typed just a name are left out.' }
  ]),
  myexercises: aiFaq([
    { q: 'Can I get the link of an exercise?', a: 'Yes — tap ⋯ on its card, then "🔗 Copy link", and paste the link into your class chat (it also works on iPhones). The link works for 7 days from the first time you copy it; after that the app says "This link has expired". To share it again, tap ⋯ → "✏️ Use again" to make a new copy (it gets a new link), or "📥 Redownload" the file and send that.' },
    { q: 'How do I take one exercise out of a set?', a: 'On a Homework/Class set tap ⋯, then "📤 Get one exercise". Download one of its exercises, or add it to My Exercises on its own. The set stays as it is.' },
    { q: 'Why are my exercises under dates?', a: 'They are grouped by the day you made them — Today, Yesterday, then each earlier day — newest first. The 🔍 search and the type and group buttons still work across all days.' }
  ]),
  students: aiFaq([
    { q: 'What is the Students list for?', a: 'Give each student a unique ID — this is what they type into an exercise instead of a name. Only students on this list count in Statistics and "Didn\'t do it".' },
    { q: 'How do I add a whole class at once?', a: 'Tap "📋 Add many". Paste a class list (one student per line, "Name, ID", or copied straight from Excel/Google Sheets) or choose a CSV file. Students without an ID get the next free number.' },
    { q: 'How do I give or take points by hand?', a: 'Open the group and tap + or − next to the student\'s points, then type how many. It shows up as "Bonus: By Teacher <your name>" (to change it, tap your picture at the top right, then your name).' },
    { q: 'Do students need an account?', a: 'No — their ID is all they need to submit exercises and get points.' },
    { q: 'A student\'s results are missing — why?', a: 'Usually the student typed a wrong ID or just a name. Their results then show under "Entered with a name only" and are left out of Statistics.' }
  ]),
  results: aiFaq([
    { q: "Where do I see my students' results?", a: 'In My Exercises tap "📊 View Results" on the exercise\'s card. "← Back to My Exercises" takes you back. New results arrive by themselves.' },
    { q: 'What do ⚖️ and ⚠️ next to a student mean?', a: 'Tap ⚖️ next to a student to mark them "will be punished" — it turns into a red ⚠️ and their row turns red. Tap ⚠️ to take the mark off. It works in the results table, in a set\'s student list and in "Didn\'t do it". The mark is only for that exercise.' },
    { q: 'What do ✓ and ✕ next to a student mean?', a: '✕ means you haven\'t checked the student\'s answers yet; tap it after you have looked at them and it becomes ✓ (checked). Tap ✓ to change it back. Checked students stop appearing in the "finished exercises" note you get when you open the app.' },
    { q: 'Who is in "Didn\'t do it"?', a: 'Students in the exercise\'s group who have no result yet. It only shows for exercises made for a group.' },
    { q: 'What is "Entered with a name only"?', a: 'People who typed a name instead of an ID from your Students list. They are left out of Statistics.' },
    { q: 'How do I rate Sentences?', a: 'Tap "☆ Rate" next to a Sentences result and give 1–5 stars. The stars count in "Students\' overall results" on the Dashboard.' },
    { q: 'How do I see a student\'s answers?', a: 'Tap "👁 View" in their row. In a Homework/Class set, tap the student\'s row to open their rounds, then 👁 for each one.' },
    { q: 'How are dictations scored?', a: 'Each missing, wrong or extra word counts as a mistake. 👁 View shows the student\'s text with the mistakes marked where they were typed.' },
    { q: 'How are Homework & Class results different?', a: 'They are grouped by student across the whole set: how many exercises each student finished (e.g. 2/3), their total time (red if under 15 minutes) and their answers.' },
    { q: 'A student shows "Completed" but 👁 says "No result found" — why?', a: 'Their answers didn\'t reach the database (usually a bad connection) while the set still counted the exercise — a problem in sets made before 1 Oct 2026. New sets wait until the answers are saved. Make the set again with "✏️ Use again" in My Exercises and share the new one; ask the student to redo it.' },
    { q: 'Why does a Flashcard result say "not recorded" for time?', a: 'The student did finish — the result arrived with everything else. Only the clock reading was lost: Flashcard files made before 3 Oct 2026 sent 0 seconds. Inside a Homework/Class set, the set\'s own time is shown instead. Make the exercise again with "✏️ Use again" in My Exercises and share the new one.' },
    { q: 'Can I download the results?', a: 'Yes — "⬇ Download Results Report (.html)" for a printable report, or "📊 Download for Excel (.csv)" for a spreadsheet.' },
    { q: 'What does "Delete ALL results for this code" do?', a: 'It removes every result of that exercise. Old copies of the file stop counting; only students who use a newly made file appear. Keep a backup first (Settings → 💾 Backup).' },
    { q: 'Why does it say students used an old copy?', a: 'Those results came from a file made before a bug was fixed. Make a new copy with "✏️ Use again" in My Exercises and share that.' }
  ]),
  settings: aiFaq([
    { q: 'How do I make a backup?', a: 'Under 💾 Backup tap "⬇ Download backup". One file holds your students, groups, exercises, schedule and every result. Keep it somewhere safe (not only on this device). The app reminds you every week.' },
    { q: 'How do I bring back deleted results or data?', a: 'Under 💾 Backup tap "⬆ Restore from file" and choose a backup. You can bring back the app\'s data, and/or put back results that were deleted from the database.' },
    { q: 'How do I put the app on my phone or computer?', a: 'Under 📲 Install on this device tap Install (Chrome, Edge, Android). On iPhone/iPad open the app in Safari → Share → Add to Home Screen.' },
    { q: 'What is 🩺 Status?', a: 'It shows how the app is doing on this device: database, sign-in, results kept, sync, last backup, links space and storage. If something doesn\'t work, a ⚠️ here usually says why.' },
    { q: 'What is sync?', a: 'Your data is copied (encrypted) to the cloud so other devices show the same things. If your picture at the top right has a red dot, tap it: when it says "☁️ Sync is off", tap that and enter your password.' },
  ]),
  'ielts-listening': aiFaq([
    { q: 'How do IELTS Listening exercises work?', a: "Full IELTS-style listening tests (build any of the 4 parts; students do the ones you built, in order), tracked separately from your other exercises — they don't affect Statistics or Points." }
  ]),
  'ielts-writing': aiFaq([
    { q: 'How do IELTS Writing exercises work?', a: 'Write the Task 1 and Task 2 prompts (and minimum word counts, an optional time limit). Students write their answers, which are checked by AI once they submit. They don\'t affect Statistics or Points.' }
  ]),
  'ielts-reading': aiFaq([
    { q: 'How do IELTS Reading exercises work?', a: "Full IELTS-style reading tests: build any of the 3 parts — paste each passage (paragraphs split on blank lines) and add its questions. They don't affect Statistics or Points." }
  ]),
  default: aiFaq([
    { q: "Where do I see my students' results?", a: 'In My Exercises tap "📊 View Results" on the exercise\'s card. "← Back to My Exercises" takes you back. New results arrive by themselves.' }
  ])
};
/* One exercise type's own questions, shown above the general builder ones. */
const AI_ROBOT_TYPE_FAQ = {
  canknock: [
    { q: 'What is the Can Knockdown exercise?', a: 'A game in a real-looking room: cans stand on a table and the paper shows a word in Uzbek (the translation you wrote). Students type the English word and press Hit — a right answer throws a ball and knocks a can down. 6 cans make a round; a missed word comes back, so they reach the next round only when all 6 are found. Write two answers like "hi / hello" to accept either. Only the first try counts for the score.' }
  ],
  flashcard: [
    { q: 'How do Flashcards work?', a: 'Add words with their translations (the app can fill the translations in). Students flip through the cards for each group, then take a short multiple-choice check before the next group.' }
  ],
  wordorder: [
    { q: 'How does Word Order work?', a: 'Type sentences. Students drag the mixed-up words into the right order; each sentence must be finished before the exercise ends.' }
  ],
  makeaword: [
    { q: 'How does Make a Word work?', a: 'Type words. Students drag the mixed-up letters into slots to spell each word.' }
  ],
  spelling: [
    { q: 'How does Spelling work?', a: 'Type a word and three convincing misspellings are written for you. Students see all four, shuffled, and pick the right one; a voice can read the word aloud first.' }
  ],
  test: [
    { q: 'How does Test work?', a: 'Write the whole sentence, then click the word that should be hidden. The wrong options are written for you (grammatically wrong forms of the same word).' }
  ],
  sentences: [
    { q: 'How does Sentences work?', a: 'Students write their own sentences: give words to build sentences around, or just say how many sentences to write and about what. You can add a picture at the top for them to write about. Sentences aren\'t checked automatically — rate them with stars in Results.' }
  ],
  bilingual: [
    { q: 'How does Bidirectional Language work?', a: 'Paste an English text, choose a language and translate it (automatically or by hand). Students see both side by side; tapping a sentence highlights it in both, and tapping an English word looks it up. Their notes show in Results.' }
  ],
  engcontent: [
    { q: 'How does English Content work?', a: 'Paste a YouTube video link. Students watch it on one side and take notes on the other. You see their notes in Results ("👁 View Notes").' }
  ],
  dictation: [
    { q: 'How does Dictation work?', a: 'Add the audio (a file from your computer, or a YouTube link) and the text. Students listen and write what they hear — freely, or by filling blanks in the text. Missing, wrong and extra words count as mistakes.' },
    { q: 'Why is my dictation file big?', a: 'The audio is packed inside the exercise. The app makes it smaller first (about 0.4 MB per minute). Very long audio (30+ min) is best done on a computer.' }
  ],
  pronunciation: [
    { q: 'How does Pronunciation work?', a: 'Type only the words — the app works out the pronunciation. Students say each word into the microphone and see a percentage plus which sounds were right (green) and wrong (red). Works best in Chrome with the internet on.' },
    { q: 'The microphone doesn\'t work on phones — why?', a: 'Phones only allow the microphone on a web page, and not inside Telegram or Instagram. In My Exercises tap ⋯ → "🔗 Copy link", send students that link and tell them to open it in Chrome (or Safari).' }
  ],
  rocket: [
    { q: 'How does Rocket Game work?', a: 'Type the words — the pronunciation fills in by itself. For each word a red laser blocks the rocket: students hold 🎤 and say the word; said right, the laser switches off and the rocket flies on. They have 3 hearts — each wrong try costs one. Send the link and tell them to open it in Chrome.' }
  ],
  maze: [
    { q: 'How does Maze work?', a: 'Write questions, each with a right and a wrong answer. Students see the labyrinth from above, then walk it: at every turn the two answers point left and right. The right one leads on towards the light in the centre; the wrong one ends in GAME OVER, and they can try again with a new order. You get one result when they finish — 👁 in Results shows every attempt.' }
  ],
  presentation: [
    { q: 'How does Presentation work?', a: 'Each slide is its own section: add text blocks, drag them anywhere and colour each one. Download the deck to show in class.' }
  ],
  jungle: [
    { q: 'How does Jungle work?', a: 'A board game for the classroom screen. The class splits into 2–4 teams with tokens. A team rolls the dice, moves, and answers that square\'s question. Tap "🔁 Make it a Bamboozle" to use the same questions in Bamboozle.' }
  ],
  bamboozle: [
    { q: 'How does Bamboozle work?', a: 'A team quiz for the classroom screen, played with you (no student IDs). 2–4 teams pick numbered cards that hide your questions and their points. Tap "🔁 Make it a Jungle" to use the same questions in Jungle.' }
  ]
};
const AI_ROBOT_BUILDER_TABS = ['flashcard', 'wordorder', 'makeaword', 'spelling', 'canknock', 'cargame', 'sentences', 'bilingual', 'engcontent', 'dictation', 'jungle', 'bamboozle', 'presentation', 'pronunciation', 'rocket', 'maze', 'test'];
function getAiRobotFaqForTab(tab) {
  if (tab === 'hwcround') tab = 'hwcbuilder';
  if (AI_ROBOT_FAQ_BY_TAB[tab]) return AI_ROBOT_FAQ_BY_TAB[tab];
  if (AI_ROBOT_BUILDER_TABS.indexOf(tab) !== -1) return (AI_ROBOT_TYPE_FAQ[tab] || []).concat(AI_ROBOT_FAQ_BY_TAB.builder);
  return AI_ROBOT_FAQ_BY_TAB.default;
}
// a question and its answer in the app's language (js/i18n-strings.js, TA_ROBOT_I18N)
function aiRobotText(item) {
  const lang = window.taUiLang ? window.taUiLang() : 'en';
  const t = lang !== 'en' && window.TA_ROBOT_I18N && window.TA_ROBOT_I18N[item.q];
  if (!t) return { q: item.q, a: item.a, own: false };
  return lang === 'uz' ? { q: t[0], a: t[1], own: true } : { q: t[2], a: t[3], own: true };
}
// every question once, for the search box
function getAiRobotAllFaq() {
  const seen = new Set(), out = [];
  const add = list => list.forEach(it => { if (it !== AI_ROBOT_CONTACT_ITEM && !seen.has(it.q)) { seen.add(it.q); out.push(it); } });
  Object.keys(AI_ROBOT_TYPE_FAQ).forEach(k => add(AI_ROBOT_TYPE_FAQ[k]));
  Object.keys(AI_ROBOT_FAQ_BY_TAB).forEach(k => add(AI_ROBOT_FAQ_BY_TAB[k]));
  return out;
}

let aiRobotLottieAnim = null;
let aiRobotReturnToIdle = false;
function initAiRobotAnimPlayer() {
  if (document.body.classList.contains('loom-studio')) return;   // a round button with the bot icon since 2026-11-07
  const el = document.getElementById('aiRobotAnim');
  if (!el || typeof lottie === 'undefined' || aiRobotLottieAnim) return;
  try {
    el.innerHTML = '';
    aiRobotLottieAnim = lottie.loadAnimation({
      container: el, renderer: 'svg', loop: false, autoplay: false, animationData: AI_ROBOT_ANIM
    });
    aiRobotLottieAnim.addEventListener('DOMLoaded', function () {
      aiRobotLottieAnim.loop = true;
      aiRobotLottieAnim.playSegments(AI_ROBOT_SEGMENTS.idle, true);
    });
    aiRobotLottieAnim.addEventListener('complete', function () {
      if (aiRobotReturnToIdle) {
        aiRobotReturnToIdle = false;
        aiRobotLottieAnim.loop = true;
        aiRobotLottieAnim.playSegments(AI_ROBOT_SEGMENTS.idle, true);
      }
    });
  } catch (e) { /* decorative — fail silently */ }
}
function playAiRobotOnce(name) {
  if (!aiRobotLottieAnim) return;
  const seg = AI_ROBOT_SEGMENTS[name];
  if (!seg) return;
  try {
    aiRobotReturnToIdle = true;
    aiRobotLottieAnim.loop = false;
    aiRobotLottieAnim.playSegments(seg, true);
  } catch (e) { /* ignore */ }
}

/* ---- wandering ---- */
let aiRobotWanderTimer = null;
let aiRobotWanderPaused = false;
const AI_ROBOT_MARGIN = 10;
const TA_ROBOT_WANDERS = false;
function aiRobotBounds() {
  const widget = document.getElementById('aiRobotWidget');
  const w = widget ? widget.offsetWidth : 76;
  const h = widget ? widget.offsetHeight : 76;
  // the robot is drawn in the middle 48% of its square (css: .ai-robot-widget::before), so the
  // empty edge of the square may go off the screen and the robot itself sits close to the corner
  const ex = Math.round(w * 0.26) - AI_ROBOT_MARGIN, ey = Math.round(h * 0.26) - AI_ROBOT_MARGIN;
  return {
    minX: AI_ROBOT_MARGIN - ex, minY: AI_ROBOT_MARGIN - ey,
    maxX: Math.max(AI_ROBOT_MARGIN, window.innerWidth - w - AI_ROBOT_MARGIN + ex),
    maxY: Math.max(AI_ROBOT_MARGIN, window.innerHeight - h - AI_ROBOT_MARGIN + ey)
  };
}
function aiRobotScheduleWander() {
  clearTimeout(aiRobotWanderTimer);
  // It stays put in its corner (2026-10-28: walking around, it covered the page on computers;
  // on phones it moved with left/top, which re-laid out the page every frame). It can still be dragged.
  if (aiRobotWanderPaused || TA_LOW_POWER || !TA_ROBOT_WANDERS) return;
  const pause = 2500 + Math.random() * 5000;
  aiRobotWanderTimer = setTimeout(aiRobotWanderStep, pause);
}
function aiRobotWanderStep() {
  if (aiRobotWanderPaused) return;
  const widget = document.getElementById('aiRobotWidget');
  const anim = document.getElementById('aiRobotAnim');
  if (!widget) return;
  const b = aiRobotBounds();
  const curX = parseFloat(widget.style.left) || 0;
  const curY = parseFloat(widget.style.top) || 0;
  const nextX = b.minX + Math.random() * Math.max(1, (b.maxX - b.minX));
  const nextY = b.minY + Math.random() * Math.max(1, (b.maxY - b.minY));
  const dist = Math.hypot(nextX - curX, nextY - curY);
  const speed = 55 + Math.random() * 45;
  const duration = Math.max(1.4, Math.min(6, dist / speed));
  widget.classList.remove('no-transition');
  widget.style.transition = 'left ' + duration.toFixed(2) + 's linear, top ' + duration.toFixed(2) + 's linear';
  if (anim) anim.classList.toggle('flip', nextX < curX);
  widget.style.left = nextX + 'px';
  widget.style.top = nextY + 'px';
  aiRobotWanderTimer = setTimeout(aiRobotScheduleWander, duration * 1000);
}
function aiRobotFreezeInPlace() {
  // Clearing the wander timer only stops the *next* move — if the widget is mid-transition
  // (CSS animating toward its last wander target) it would keep gliding there on its own.
  // Snap it to wherever it actually is right now so it truly stops.
  const widget = document.getElementById('aiRobotWidget');
  if (!widget) return;
  const rect = widget.getBoundingClientRect();
  widget.classList.add('no-transition');
  widget.style.left = rect.left + 'px';
  widget.style.top = rect.top + 'px';
  // force reflow so the no-transition class takes effect before anything else touches left/top
  void widget.offsetWidth;
}
function aiRobotPauseWander() {
  aiRobotWanderPaused = true;
  clearTimeout(aiRobotWanderTimer);
  aiRobotFreezeInPlace();
}
function aiRobotResumeWander() {
  aiRobotWanderPaused = false;
  aiRobotScheduleWander();
}

/* ---- drag (pick up + carry) ---- */
let aiRobotDragState = null;
function aiRobotInitDrag() {
  const widget = document.getElementById('aiRobotWidget');
  if (!widget) return;
  widget.addEventListener('pointerdown', function (e) {
    if (e.target && e.target.closest && e.target.closest('.ai-robot-bubble')) return;
    aiRobotStopBowling(); // grabbing it mid-roll catches it
    const rect = widget.getBoundingClientRect();
    aiRobotDragState = { startX: e.clientX, startY: e.clientY, origLeft: rect.left, origTop: rect.top, moved: false, pointerId: e.pointerId };
    aiRobotPauseWander();
    widget.classList.add('no-transition');
    try { widget.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  });
  widget.addEventListener('pointermove', function (e) {
    if (!aiRobotDragState) return;
    const dx = e.clientX - aiRobotDragState.startX;
    const dy = e.clientY - aiRobotDragState.startY;
    if (!aiRobotDragState.moved && Math.hypot(dx, dy) > 6) {
      aiRobotDragState.moved = true;
      widget.classList.add('dragging');
      closeAiRobotBubble();
      playAiRobotOnce('alert');
    }
    if (aiRobotDragState.moved) {
      const b = aiRobotBounds();
      let nx = aiRobotDragState.origLeft + dx;
      let ny = aiRobotDragState.origTop + dy;
      nx = Math.max(b.minX, Math.min(b.maxX, nx));
      ny = Math.max(b.minY, Math.min(b.maxY, ny));
      widget.style.left = nx + 'px';
      widget.style.top = ny + 'px';
    }
  });
  widget.addEventListener('pointerup', function () {
    if (!aiRobotDragState) return;
    const wasDrag = aiRobotDragState.moved;
    widget.classList.remove('dragging');
    widget.classList.remove('no-transition');
    try { widget.releasePointerCapture(aiRobotDragState.pointerId); } catch (err) { /* ignore */ }
    aiRobotDragState = null;
    if (wasDrag) { aiRobotResumeWander(); return; }
    // One tap opens the questions; a second tap right after sends it rolling instead.
    if (aiRobotTapTimer) {
      clearTimeout(aiRobotTapTimer);
      aiRobotTapTimer = null;
      aiRobotBowl();
    } else {
      aiRobotTapTimer = setTimeout(function () { aiRobotTapTimer = null; toggleAiRobotBubble(); }, AI_ROBOT_DOUBLE_TAP_MS);
    }
  });
  widget.addEventListener('pointercancel', function () {
    aiRobotDragState = null;
    widget.classList.remove('dragging');
    widget.classList.remove('no-transition');
    aiRobotResumeWander();
  });
}

/* ---- double tap: roll away like a bowling ball ----
   It shoots off in a random direction, spinning as it rolls, bounces off the
   screen edges, slows down and stops somewhere new. */
const AI_ROBOT_DOUBLE_TAP_MS = 280;
let aiRobotTapTimer = null;
let aiRobotBowlFrame = null;
function aiRobotStopBowling() {
  if (!aiRobotBowlFrame) return;
  cancelAnimationFrame(aiRobotBowlFrame);
  aiRobotBowlFrame = null;
  const widget = document.getElementById('aiRobotWidget');
  if (widget) { widget.classList.remove('bowling'); widget.style.transform = ''; }
}
function aiRobotBowl() {
  const widget = document.getElementById('aiRobotWidget');
  if (!widget) return;
  aiRobotStopBowling();
  closeAiRobotBubble();
  aiRobotPauseWander();
  playAiRobotOnce('alert');
  const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const radius = widget.offsetWidth / 2;
  let x = parseFloat(widget.style.left) || 0;
  let y = parseFloat(widget.style.top) || 0;
  const angle = Math.random() * Math.PI * 2;
  const speed = 1500 + Math.random() * 700; // px per second at launch
  let vx = Math.cos(angle) * speed, vy = Math.sin(angle) * speed;
  let spin = 0; // degrees rolled so far
  let last = performance.now();
  widget.classList.add('no-transition', 'bowling');
  function step(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const b = aiRobotBounds();
    x += vx * dt; y += vy * dt;
    // bounce off the edges, losing a little speed each time
    if (x < b.minX) { x = b.minX; vx = Math.abs(vx) * 0.8; }
    if (x > b.maxX) { x = b.maxX; vx = -Math.abs(vx) * 0.8; }
    if (y < b.minY) { y = b.minY; vy = Math.abs(vy) * 0.8; }
    if (y > b.maxY) { y = b.maxY; vy = -Math.abs(vy) * 0.8; }
    const friction = Math.pow(0.28, dt); // slows smoothly, like a ball on a lane
    vx *= friction; vy *= friction;
    const v = Math.hypot(vx, vy);
    // a rolling ball turns one full circle for every 2πr it travels
    if (!reduced) spin += (v * dt / radius) * (180 / Math.PI) * (vx >= 0 ? 1 : -1);
    widget.style.left = x + 'px';
    widget.style.top = y + 'px';
    widget.style.transform = spin ? 'rotate(' + spin.toFixed(1) + 'deg)' : '';
    if (v > 25) { aiRobotBowlFrame = requestAnimationFrame(step); return; }
    // stopped: turn upright again and do a little jump
    aiRobotBowlFrame = null;
    const rest = ((spin % 360) + 540) % 360 - 180; // same angle, but the shortest way back to upright
    widget.style.transform = 'rotate(' + rest + 'deg)';
    void widget.offsetWidth;
    widget.classList.remove('no-transition', 'bowling');
    widget.classList.add('settling');
    widget.style.transform = 'rotate(0deg)';
    setTimeout(function () { widget.classList.remove('settling'); widget.style.transform = ''; }, 450);
    playAiRobotOnce('jump');
    aiRobotResumeWander();
  }
  aiRobotBowlFrame = requestAnimationFrame(step);
}

/* ---- the AI chat (2026-11-07, teacher: "AI robot should be AI completely… user should ask any question") ----
   The teacher types any question; it goes to Google Gemini (free plan, 2026-11-08; Claude before) through a small helper on Cloudflare (tools/ai-worker.js — it keeps the
   secret API key, so the key is never inside this public site). The robot's old questions + answers (AI_ROBOT_FAQ_BY_TAB,
   AI_ROBOT_TYPE_FAQ) are sent along as what the AI knows about Loom; two of this section's questions are offered as chips.
   Without a helper address yet (TA_AI_URL empty) or when it fails, the best matching saved answer is shown instead. */
const TA_AI_URL = 'https://loom-ai.toxiraxii010.workers.dev';   // the Cloudflare helper's address (it asks Google Gemini, free plan), e.g. 'https://loom-ai.<name>.workers.dev' — set once it exists
function taAiUrl() { try { return localStorage.getItem('ta_ai_url') || TA_AI_URL; } catch (e) { return TA_AI_URL; } }
let aiRobotBubbleOpen = false;
let aiRobotChat = [];        // [{role: 'user'|'assistant', text}] — this visit only
let aiRobotBusy = false;
function aiRobotUi(key) {
  const lang = window.taUiLang ? window.taUiLang() : 'en';
  const T = {
    hello: { en: 'Hi %! Ask me anything about Loom — or about teaching: a quick warm-up, gap-fill sentences, ideas for a lesson.', uz: 'Salom, %! Loom haqida yoki dars haqida istalgan savolni bering.', ru: 'Привет, %! Спросите что угодно о Loom или об уроке.' },
    ph: { en: 'Ask Loom AI assistant…', uz: 'Loom AI yordamchisidan soʻrang…', ru: 'Спросите ИИ-помощника Loom…' },
    send: { en: 'Send question', uz: 'Savolni yuborish', ru: 'Отправить вопрос' },
    think: { en: 'Thinking…', uz: 'Oʻylayapman…', ru: 'Думаю…' },
    off: { en: 'The AI isn’t connected yet, so here is the closest saved answer:', uz: 'AI hali ulanmagan, eng yaqin saqlangan javob:', ru: 'ИИ ещё не подключён, вот ближайший сохранённый ответ:' },
    fail: { en: 'The AI didn’t answer (no internet or it’s busy). The closest saved answer:', uz: 'AI javob bermadi. Eng yaqin saqlangan javob:', ru: 'ИИ не ответил. Ближайший сохранённый ответ:' },
    none: { en: 'I couldn’t find a saved answer for that. Try other words, or write to Toxirjon on Telegram.', uz: 'Saqlangan javob topilmadi. Boshqa soʻzlar bilan soʻrang.', ru: 'Сохранённого ответа нет. Попробуйте другими словами.' }
  };
  return (T[key] && (T[key][lang] || T[key].en)) || '';
}
// the saved answer that shares the most words with the question (used when the AI can't answer)
function aiRobotBestFaq(question) {
  const words = String(question || '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(w => w.length > 2);
  // rare words count more ("punish" beats "student"): each word weighs 1 / how many answers have it
  const all = getAiRobotAllFaq().map(it => { const x = aiRobotText(it); return { it, t: (x.q + ' ' + x.a + ' ' + it.q + ' ' + it.a).toLowerCase() }; });
  const weight = {};
  words.forEach(w => { const n = all.filter(e => e.t.indexOf(w) !== -1).length; weight[w] = n ? 1 / n : 0; });
  let best = null, bestScore = 0;
  all.forEach(e => {
    const score = words.reduce((n, w) => n + (e.t.indexOf(w) !== -1 ? weight[w] : 0), 0);
    if (score > bestScore) { best = e.it; bestScore = score; }
  });
  return best;
}
// what the AI is told about Loom: every saved question + answer, this section first
function aiRobotKnowledge() {
  const here = getAiRobotFaqForTab(currentActiveTab), seen = new Set();
  return here.concat(getAiRobotAllFaq()).filter(it => it !== AI_ROBOT_CONTACT_ITEM && !seen.has(it.q) && seen.add(it.q))
    .map(it => 'Q: ' + it.q + '\nA: ' + it.a).join('\n\n').slice(0, 30000);
}
function aiRobotMsgHtml(m) {
  const text = escapeForHtml(m.text).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
  return '<div class="ai-msg ai-msg-' + m.role + (m.note ? ' ai-msg-note' : '') + '">' + text + '</div>';
}
function renderAiRobotChat() {
  const body = document.getElementById('aiRobotBubbleBody');
  if (!body) return;
  const name = (getTeacherName() || 'Teacher').split(' ')[0];
  const chips = aiRobotChat.length ? [] : getAiRobotFaqForTab(currentActiveTab).filter(it => it !== AI_ROBOT_CONTACT_ITEM).slice(0, 2);
  body.innerHTML =
    '<div class="ai-chat-log" id="aiChatLog" aria-live="polite">' +
      aiRobotMsgHtml({ role: 'assistant', text: aiRobotUi('hello').replace('%', name) }) +
      aiRobotChat.map(aiRobotMsgHtml).join('') +
      (aiRobotBusy ? '<div class="ai-msg ai-msg-assistant ai-msg-busy"><span class="ai-dots"><i></i><i></i><i></i></span> ' + aiRobotUi('think') + '</div>' : '') +
    '</div>' +
    (chips.length ? '<div class="ai-chips">' + chips.map(it => { const x = aiRobotText(it);
      return '<button type="button" class="ai-chip" onclick="aiRobotAsk(this.textContent)"' + (x.own ? ' translate="no"' : '') + '>' + escapeForHtml(x.q) + '</button>'; }).join('') + '</div>' : '') +
    '<form class="ai-chat-form" onsubmit="event.preventDefault(); aiRobotAsk(document.getElementById(\'aiRobotInput\').value)">' +
      '<input type="text" class="ai-robot-search" id="aiRobotInput" autocomplete="off" maxlength="1000" placeholder="' + escapeForHtml(aiRobotUi('ph')) + '" aria-label="' + escapeForHtml(aiRobotUi('ph')) + '"' + (aiRobotBusy ? ' disabled' : '') + '>' +
      '<button type="submit" class="ai-send" id="aiRobotSend" aria-label="' + escapeForHtml(aiRobotUi('send')) + '" title="' + escapeForHtml(aiRobotUi('send')) + '"' + (aiRobotBusy ? ' disabled' : '') + '><i class="lc lc-send" aria-hidden="true"></i></button>' +
    '</form>';
  const log = document.getElementById('aiChatLog');
  if (log) log.scrollTop = log.scrollHeight;
}
async function aiRobotAsk(question) {
  question = String(question || '').trim();
  if (!question || aiRobotBusy) return;
  aiRobotChat.push({ role: 'user', text: question });
  aiRobotBusy = true;
  renderAiRobotChat();
  playAiRobotOnce('thinking');
  const url = taAiUrl();
  let answer = '', note = '', why = '';
  if (url) {
    try {
      const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), 60000);
      const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctrl.signal,
        body: JSON.stringify({ question, lang: window.taUiLang ? window.taUiLang() : 'en', section: currentActiveTab, teacher: getTeacherName() || '',
          history: aiRobotChat.slice(-9, -1).map(m => ({ role: m.role, text: m.text })), knowledge: aiRobotKnowledge() }) });
      clearTimeout(timer);
      let data = null;
      try { data = await res.json(); } catch (e) { data = null; }
      answer = res.ok && data && typeof data.answer === 'string' ? data.answer.trim() : '';
      if (!answer && data && data.error) why = String(data.error).slice(0, 220);   // the helper says why (shown, to send a screenshot)
    } catch (e) { answer = ''; why = e && e.name === 'AbortError' ? 'no answer in 60 s — the helper may still have the old code' : 'the helper could not be reached'; }
    if (!answer) note = aiRobotUi('fail') + (why ? '\n(' + why + ')' : '');
  } else note = aiRobotUi('off');
  if (!answer) {
    const best = aiRobotBestFaq(question);
    answer = best ? note + '\n\n**' + aiRobotText(best).q + '**\n' + aiRobotText(best).a : aiRobotUi('none');
  }
  aiRobotChat.push({ role: 'assistant', text: answer, note: !!note });
  aiRobotBusy = false;
  renderAiRobotChat();
  playAiRobotOnce('yes');
  const input = document.getElementById('aiRobotInput');
  if (input) input.focus();
}
window.aiRobotAsk = aiRobotAsk;
window.renderAiRobotChat = renderAiRobotChat;
// the language changed while the chat is open
function renderAiRobotQuestionList() { renderAiRobotChat(); }
window.renderAiRobotQuestionList = renderAiRobotQuestionList;
function positionAiRobotBubble() {
  const widget = document.getElementById('aiRobotWidget');
  const bubble = document.getElementById('aiRobotBubble');
  if (!widget || !bubble) return;
  const rect = widget.getBoundingClientRect();
  bubble.classList.remove('above', 'below', 'align-left', 'align-right');
  bubble.classList.add(rect.top > 340 ? 'above' : 'below');
  const bubbleWidth = 420;
  if (rect.left + rect.width / 2 - bubbleWidth / 2 < 8) bubble.classList.add('align-left');
  else if (rect.left + rect.width / 2 + bubbleWidth / 2 > window.innerWidth - 8) bubble.classList.add('align-right');
}
function toggleAiRobotBubble() {
  if (aiRobotBubbleOpen) closeAiRobotBubble(); else openAiRobotBubble();
}
function openAiRobotBubble() {
  const bubble = document.getElementById('aiRobotBubble');
  if (!bubble) return;
  renderAiRobotChat();
  positionAiRobotBubble();
  bubble.classList.add('show');
  setTimeout(() => { const i = document.getElementById('aiRobotInput'); if (i) i.focus(); }, 50);
  aiRobotBubbleOpen = true;
  aiRobotPauseWander();
  playAiRobotOnce('thinking');
}
function closeAiRobotBubble() {
  const bubble = document.getElementById('aiRobotBubble');
  if (!bubble) return;
  bubble.classList.remove('show');
  aiRobotBubbleOpen = false;
  aiRobotResumeWander();
}
window.closeAiRobotBubble = closeAiRobotBubble;
window.toggleAiRobotBubble = toggleAiRobotBubble;

window.addEventListener('resize', function () {
  const widget = document.getElementById('aiRobotWidget');
  if (!widget || !widget.style.left) return;
  const b = aiRobotBounds();
  const curX = parseFloat(widget.style.left) || 0;
  const curY = parseFloat(widget.style.top) || 0;
  widget.classList.add('no-transition');
  widget.style.left = Math.max(b.minX, Math.min(b.maxX, curX)) + 'px';
  widget.style.top = Math.max(b.minY, Math.min(b.maxY, curY)) + 'px';
  if (aiRobotBubbleOpen) positionAiRobotBubble();
});

function initAiRobotWidget() {
  const widget = document.getElementById('aiRobotWidget');
  if (!widget) return;
  const b = aiRobotBounds();
  widget.classList.add('no-transition');
  // park it in the bottom-right corner, out of the way of the content (on phones above the tab bar)
  widget.style.left = b.maxX + 'px';
  widget.style.top = (TA_LOW_POWER ? Math.max(b.minY, b.maxY - 70) : b.maxY) + 'px';
  initAiRobotAnimPlayer();
  aiRobotInitDrag();
  // the keyboard (Enter / Space on the robot button) opens the chat too; mouse and finger taps go through the drag code
  const btn = document.getElementById('aiRobotAnim');
  if (btn && !btn.dataset.kb) { btn.dataset.kb = '1'; btn.addEventListener('click', e => { if (e.detail === 0) toggleAiRobotBubble(); }); }
  aiRobotScheduleWander();
}
window.initAiRobotWidget = initAiRobotWidget;

/* ================= RESULTS PERCENTAGE STAT ANIMATIONS ================= */
function initPercentStatAnim(containerId) {
  const el = document.getElementById(containerId);
  if (!el || el.dataset.ready || typeof lottie === 'undefined') return;
  try {
    el.innerHTML = '';
    el.dataset.ready = '1';
    lottie.loadAnimation({
      container: el, renderer: 'svg', loop: true, autoplay: true, animationData: PERCENT_LOADING_ANIM
    });
  } catch (e) { /* decorative — fail silently */ }
}
function initPercentStatAnims() {
  initPercentStatAnim('avgScorePercentAnim');
  initPercentStatAnim('highScorePercentAnim');
}
window.initPercentStatAnims = initPercentStatAnims;


/* ================= INSTALL AS AN APP =================
   sw.js lets the app be installed (home screen / desktop) and open without
   a connection from what it has already loaded. Chrome, Edge and Android
   offer an install prompt, kept here for the Install button in Settings;
   iPhone and iPad install from Safari's Share menu instead. */
let taInstallPrompt = null;
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('sw.js').catch(function () { /* the app works the same without it */ });
  });
}
window.addEventListener('beforeinstallprompt', function (e) {
  e.preventDefault();
  taInstallPrompt = e;
  if (window.renderInstallSection) window.renderInstallSection();
});
window.addEventListener('appinstalled', function () {
  taInstallPrompt = null;
  if (window.renderInstallSection) window.renderInstallSection();
  showToast('📲 Installed! Open Loom from your home screen or apps.', 'ok');
});
function taIsInstalled() {
  return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
}
async function taInstallApp() {
  if (!taInstallPrompt) return false;
  const p = taInstallPrompt;
  taInstallPrompt = null;
  p.prompt();
  try { await p.userChoice; } catch (e) { /* ignore */ }
  if (window.renderInstallSection) window.renderInstallSection();
  return true;
}

/* ================= POP-UP WINDOW =================
   taModal(title, bodyHtml, { wide }) opens a pop-up built on the page's
   existing pop-up look, and returns { el, body, close }. Closes with ✕,
   Escape, or a tap outside it. */
function taModal(title, bodyHtml, opts) {
  opts = opts || {};
  const back = document.createElement('div');
  back.className = 'points-modal-backdrop show ta-modal';
  back.innerHTML = '<div class="points-modal" role="dialog" aria-modal="true"' + (opts.wide ? ' style="max-width:560px;"' : '') + '>' +
    '<button class="points-modal-close" type="button" aria-label="Close">✕</button>' +
    '<div class="points-modal-title"></div>' +
    '<div class="ta-modal-body"></div>' +
  '</div>';
  back.querySelector('.points-modal-title').textContent = title;
  const body = back.querySelector('.ta-modal-body');
  body.innerHTML = bodyHtml;
  const onKey = e => { if (e.key === 'Escape') close(); };
  function close() {
    back.remove();
    document.removeEventListener('keydown', onKey);
    if (opts.onClose) opts.onClose();
  }
  back.addEventListener('click', e => { if (e.target === back) close(); });
  back.querySelector('.points-modal-close').onclick = close;
  document.addEventListener('keydown', onKey);
  document.body.appendChild(back);
  return { el: back, body: body, close: close };
}

/* ================= ESC CLOSES THE FIXED POP-UPS =================
   Pop-ups made with taModal() close on Esc themselves. The ones written into
   the pages (lesson plan, answers viewer, points details, settings…) close
   with Esc here too, the same as their ✕ or Close button. */
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || e.defaultPrevented) return;
  if (document.querySelector('.ta-modal')) return; // the newest pop-up is on top and closes itself
  const open = Array.from(document.querySelectorAll('.points-modal-backdrop.show, .modal-backdrop.show, .wheel-winner-modal.show')).pop();
  if (!open) return;
  if (open.id === 'sentenceViewModal') { closeSentenceViewModal(); return; }
  const close = open.querySelector('.points-modal-close, .modal-close');
  if (close) close.click();
});

/* ================= QUICK SEARCH (Ctrl+K) =================
   One box to jump anywhere: a section, an exercise builder, a group, a
   student, or an exercise in My Exercises. Opens with Ctrl+K (⌘K on a Mac),
   "/" when not typing, or the 🔍 button in the top bar. */
const TA_TAB_LABELS = {
  main: ['🎓', 'Dashboard'], createpicker: ['➕', 'Create'], dashboard: ['📊', 'Statistics'],
  myexercises: ['📁', 'My Exercises'], students: ['👥', 'Students & Points'], results: ['📋', 'Results'],
  settings: ['⚙️', 'Settings'], course: ['🗺️', 'Course'], ieltsjourney: ['🎯', 'IELTS Journey'], grammarjourney: ['📚', 'Grammar Journey'],
  dictationjourney: ['✍️', 'Dictation Journey'],
  flashcard: ['🎴', 'Flashcard'], wordorder: ['🧩', 'Word Order'], makeaword: ['🧱', 'Make a Word'],
  spelling: ['🔤', 'Spelling'], canknock: ['🥫', 'Can Knockdown'], cargame: ['🚗', 'Car Game'], sentences: ['✍️', 'Sentences'], bilingual: ['📖', 'Bidirectional Language'],
  engcontent: ['🎬', 'English Content'], dictation: ['🎧', 'Dictation'], jungle: ['🌴', 'Jungle'], bamboozle: ['🎯', 'Bamboozle'], presentation: ['🖥️', 'Presentation'],
  pronunciation: ['🎙️', 'Pronunciation'], rocket: ['🚀', 'Rocket Game'], maze: ['🌀', 'Maze'], test: ['✅', 'Test'], 'ielts-listening': ['🎧', 'IELTS Listening'],
  'ielts-reading': ['📗', 'IELTS Reading'], 'ielts-writing': ['✍️', 'IELTS Writing']
};

function taQuickSearchItems() {
  const items = [];
  Object.keys(TA_PAGES).forEach(tab => {
    if (tab === 'results' || tab === 'agreements') return; // Results opens from My Exercises ("View Results"); Agreements from Settings
    const l = TA_TAB_LABELS[tab];
    if (!l) return;   // a section without a label must not break the search
    items.push({ icon: l[0], label: l[1], kind: 'Section', go: () => switchTo(tab) });
  });
  BUILDER_TABS.forEach(tab => {
    const l = TA_TAB_LABELS[tab];
    if (l) items.push({ icon: l[0], label: l[1], kind: 'New exercise', extra: 'create build make', go: () => switchTo(tab) });
  });
  items.push({ icon: '📚', label: 'Homework', kind: 'New set', go: () => taRunOnPage('create.html', () => openHwcBuilder('homework')) });
  items.push({ icon: '📚', label: 'Class', kind: 'New set', go: () => taRunOnPage('create.html', () => openHwcBuilder('class')) });
  items.push({ icon: '💾', label: 'Backup my data', kind: 'Settings', extra: 'download restore export import file', go: () => taNavigate('settings.html#backup') });
  items.push({ icon: '🌐', label: 'Language', kind: 'Profile', extra: 'til язык uzbek russian english oʻzbekcha русский name', go: () => taOpenProfile() });
  items.push({ icon: '📲', label: 'Install the app', kind: 'Settings', extra: 'home screen phone desktop offline pwa', go: () => taNavigate('settings.html#install') });
  items.push({ icon: '📅', label: 'Lesson schedule', kind: 'Students & Points', extra: 'lessons timetable weekly groups', go: () => taNavigate('students.html') });
  getStudentGroups().forEach(g => {
    items.push({ icon: '👥', label: g.name, kind: 'Group', mine: true, go: () => taRunOnPage('students.html', () => openStudentGroup(g.id)) });
  });
  getPointsRoster().forEach(s => {
    const gName = groupNameFor(s.group);
    items.push({ icon: '🧑‍🎓', label: s.name, mine: true, kind: 'Student · ID ' + s.id + (gName ? ' · ' + gName : ''), extra: taStudentIds(s).join(' '),
      go: () => taRunOnPage('students.html', () => {
        openStudentGroup(getRosterByGroup().some(b => b.id === s.group) ? s.group : '');
        const row = document.querySelector('.roster-row[data-student-id="' + CSS.escape(String(s.id)) + '"]');
        if (!row) return;
        row.scrollIntoView({ behavior: 'smooth', block: 'center' });
        row.classList.add('flash-highlight');
        setTimeout(() => row.classList.remove('flash-highlight'), 1600);
      }) });
  });
  getRecentExercises().filter(e => !taIsSkillCourseItem(e)).forEach(e => {
    const gName = groupNameFor(e.groupId);
    items.push({ icon: '📁', label: e.title, mine: true, kind: e.typeLabel + (gName ? ' · ' + gName : '') + (e.requiredCode ? ' · code ' + e.requiredCode : ''),
      extra: (e.requiredCode || '') + ' ' + (e.contentSummary || '').slice(0, 2000),
      go: () => taNavigate('my-exercises.html?highlight=' + encodeURIComponent(e.uid)) });
  });
  return items;
}

// Opens a section, then runs something that needs that section's script.
async function taRunOnPage(file, fn) {
  const tab = Object.keys(TA_PAGES).find(t => TA_PAGES[t] === file);
  if (document.getElementById('panel-' + tab)) switchTo(tab);
  else await taNavigate(file);
  try { fn(); } catch (e) { /* that section couldn't load: it's already showing */ }
}

function taScoreItem(item, words) {
  const shown = (!item.mine && window.taT) ? taT(item.label) : item.label;
  const label = shown.toLowerCase();
  const hay = label + ' ' + item.label.toLowerCase() + ' ' + item.kind.toLowerCase() + ' ' + (window.taT ? taT(item.kind).toLowerCase() : '') + ' ' + (item.extra || '').toLowerCase();
  let score = 0;
  for (const w of words) {
    if (hay.indexOf(w) === -1) return -1;
    score += label.indexOf(w) === 0 ? 3 : label.indexOf(w) !== -1 ? 2 : 1;
  }
  return score;
}

let taQuickSearchOpen = null;
function openQuickSearch() {
  if (taQuickSearchOpen) { taQuickSearchOpen.input.focus(); return; }
  const all = taQuickSearchItems();
  const m = taModal('🔍 Search', '<input type="search" class="qs-input" placeholder="Type a section, exercise, student or group…" autocomplete="off" spellcheck="false" aria-label="Search">' +
    '<div class="qs-list" role="listbox"></div><div class="qs-hint">↑ ↓ to move · Enter to open · Esc to close</div>',
    { wide: true, onClose: () => { taQuickSearchOpen = null; } });
  m.el.classList.add('qs-modal');
  const input = m.body.querySelector('.qs-input');
  const listEl = m.body.querySelector('.qs-list');
  let shown = [], sel = 0;
  const render = () => {
    const words = input.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) shown = all.filter(i => i.kind === 'Section' || i.kind === 'New exercise').slice(0, 30);
    else shown = all.map(i => ({ i: i, s: taScoreItem(i, words) })).filter(x => x.s >= 0)
      .sort((a, b) => b.s - a.s).slice(0, 40).map(x => x.i);
    sel = Math.min(sel, Math.max(0, shown.length - 1));
    listEl.innerHTML = shown.length
      ? shown.map((it, k) => '<button type="button" class="qs-item' + (k === sel ? ' sel' : '') + '" data-k="' + k + '" role="option">' +
          '<span class="qs-icon" aria-hidden="true">' + it.icon + '</span>' +
          '<span class="qs-label"' + (it.mine ? ' translate="no"' : '') + '>' + escapeForHtml(it.label) + '</span>' +
          '<span class="qs-kind">' + escapeForHtml(it.kind) + '</span></button>').join('')
      : '<div class="empty-results">Nothing found.</div>';
    const cur = listEl.querySelector('.qs-item.sel');
    if (cur) cur.scrollIntoView({ block: 'nearest' });
  };
  const choose = k => {
    const it = shown[k];
    if (!it) return;
    m.close();
    it.go();
  };
  input.addEventListener('input', () => { sel = 0; render(); });
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { sel = Math.min(sel + 1, shown.length - 1); render(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { sel = Math.max(sel - 1, 0); render(); e.preventDefault(); }
    else if (e.key === 'Enter') { choose(sel); e.preventDefault(); }
  });
  listEl.addEventListener('click', e => { const b = e.target.closest('.qs-item'); if (b) choose(+b.dataset.k); });
  render();
  setTimeout(() => input.focus(), 20);
  taQuickSearchOpen = { input: input };
}

document.addEventListener('keydown', function (e) {
  const tag = (e.target.tagName || '').toLowerCase();
  const typing = tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable;
  if (((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k') || (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey)) {
    if (!window.__TA_USER) return; // not signed in yet
    e.preventDefault();
    openQuickSearch();
  }
});

/* ================= TOP BAR (tab bar on phones) =================
   Fixed at the top, in the page's own colour: the logo; the 5 sections in the
   middle — the one you're in sits in a circle of the design's colour, which
   moves like a drop of liquid when you switch (taMoveTabBlob); and on the
   right search, design (which also picks day or night), Settings and the profile.
   Phones (860px and narrower): the 5 sections become a tab bar at the bottom. */
const TA_TOPBAR_TABS = [
  { tab: 'main', href: 'index.html', label: 'Dashboard', emoji: '🏠', color: '#FF6B6B', icon: 'house' },
  { tab: 'createpicker', href: 'create.html', label: 'Create', emoji: '✨', color: '#FFB020', icon: 'sparkles' },
  { tab: 'course', href: 'course.html', label: 'Course', emoji: '🗺️', color: '#22C3D6', icon: 'map' },
  { tab: 'myexercises', href: 'my-exercises.html', label: 'My Exercises', emoji: '📚', color: '#22C58B', icon: 'library' },
  { tab: 'dashboard', href: 'statistics.html', label: 'Statistics', emoji: '📊', color: '#3D8BFF', icon: 'chart-column' },
  { tab: 'students', href: 'students.html', label: 'Students', emoji: '🧑‍🎓', color: '#A25CF5', icon: 'graduation-cap' }
];
function taMountTopBar() {
  if (document.getElementById('taTopbar')) return;
  const mac = /Mac|iPhone|iPad/.test(navigator.platform || '');
  const bar = document.createElement('header');
  bar.className = 'ta-topbar';
  bar.id = 'taTopbar';
  bar.innerHTML =
    '<a class="tb-brand tb-link" href="index.html" title="Dashboard" aria-label="Loom — Dashboard"><span class="tb-logo" aria-hidden="true"><i class="lc lc-layers"></i></span>' +
      '<span class="brand-name" translate="no"><b>loom</b><small>Teacher Studio</small></span></a>' +
    '<nav class="tb-nav" id="taTabNav" aria-label="Sections">' +
      '<svg class="tb-blob-svg" aria-hidden="true"><path id="taTabBlob" class="tb-blob-path"/></svg>' +
      TA_TOPBAR_TABS.map(t => '<a class="tb-tab tb-link" href="' + t.href + '" data-tab="' + t.tab + '" title="' + t.label + '" aria-label="' + t.label + '">' +
        '<span class="tb-ic" aria-hidden="true" style="--tab-c:' + t.color + '"><i class="lc lc-' + t.icon + '"></i></span></a>').join('') +
    '</nav>' +
    '<div class="tb-tools">' +
      '<button class="tb-tool tb-refresh" id="taRefreshBtn" type="button" onclick="taRefreshApp(this)" title="Refresh" aria-label="Refresh">' +
        '<i class="lc lc-refresh-cw tb-emo" aria-hidden="true"></i></button>' +
      '<button class="tb-tool" id="quickSearchBtn" type="button" onclick="openQuickSearch()" title="Search" data-kbd="' + (mac ? '⌘ K' : 'Ctrl K') + '" aria-label="Search">' +
        '<i class="lc lc-search tb-emo" aria-hidden="true"></i></button>' +
      '<a class="tb-tool tb-link" href="settings.html" data-tab="settings" title="Settings" aria-label="Settings">' +
        '<i class="lc lc-settings tb-emo" aria-hidden="true"></i></a>' +
      '<div class="tb-profile-wrap">' +
        '<button class="tb-avatar avatar-btn" id="tbAvatarBtn" type="button" onclick="taToggleProfileMenu(event)" title="Your profile" aria-label="Your profile" aria-expanded="false">' +
          '<img class="avatar-img" style="display:none;" alt=""><div class="avatar-fallback" id="tbAvatarFallback">T</div></button>' +
        '<div class="tb-profile-menu" id="tbProfileMenu" hidden>' +
          '<button type="button" class="tb-menu-head" onclick="taOpenProfile()" title="Your name and language"><b id="tbProfileName" translate="no">Teacher</b><small id="tbProfileLogin" translate="no"></small></button>' +
          '<div class="tb-sync-slot" id="tbSyncSlot"></div>' +
          '<button type="button" class="tb-menu-item" onclick="taPickAvatar()"><i class="lc lc-image" aria-hidden="true"></i> Change profile picture</button>' +
          '<button type="button" class="tb-menu-item danger" onclick="taLogout()"><i class="lc lc-log-out" aria-hidden="true"></i> Log out</button>' +
        '</div>' +
      '</div>' +
    '</div>';
  document.body.prepend(bar);
  document.body.classList.add('has-topbar');
  const fb = document.getElementById('tbAvatarFallback');
  if (fb) fb.textContent = (getTeacherName() || 'T').trim().charAt(0).toUpperCase() || 'T';
  if (window.taMountSyncStatus) window.taMountSyncStatus();
  window.addEventListener('resize', () => taMoveTabBlob(false), { passive: true });
  if (TA_PHONE_MQ.addEventListener) TA_PHONE_MQ.addEventListener('change', () => taMoveTabBlob(false));
}
// 🔄 in the top bar (phones and the installed app have no Ctrl+R): saves what's waiting, then reloads
async function taRefreshApp(btn) {
  if (btn) btn.classList.add('spinning');
  try { if (window.taSync && window.taSync.flush) await Promise.race([window.taSync.flush(), new Promise(r => setTimeout(r, 2500))]); } catch (e) { /* reload anyway */ }
  location.reload();
}
window.taRefreshApp = taRefreshApp;
function taToggleProfileMenu(ev) {
  if (ev) ev.stopPropagation();
  const menu = document.getElementById('tbProfileMenu'), btn = document.getElementById('tbAvatarBtn');
  if (!menu) return;
  const open = menu.hasAttribute('hidden');
  if (open) menu.removeAttribute('hidden'); else menu.setAttribute('hidden', '');
  if (btn) btn.setAttribute('aria-expanded', String(open));
}
document.addEventListener('click', e => {
  const menu = document.getElementById('tbProfileMenu');
  if (menu && !menu.hasAttribute('hidden') && (!e.target.closest('.tb-profile-wrap') || e.target.closest('.tb-menu-item, .tb-menu-head'))) menu.setAttribute('hidden', '');
});
document.addEventListener('keydown', e => {
  const menu = document.getElementById('tbProfileMenu');
  if (e.key === 'Escape' && menu && !menu.hasAttribute('hidden')) menu.setAttribute('hidden', '');
});
window.taToggleProfileMenu = taToggleProfileMenu;

// Moves the coloured circle to the section you're in. Animated like a drop of liquid
// (as in the "Liquid Tab Bar" animation): the front races to the new section, the back
// follows a little later, joined by a narrowing neck — then it wobbles as it settles.
const TA_BLOB_R = 21;
let taTabBlobAt = null, taTabBlobRaf = 0;
function taBlobPath(x1, r1, x2, r2, y, rx, ry) {
  // one circle (an ellipse while it wobbles)
  if (Math.abs(x2 - x1) < 0.5) {
    rx = rx || r2; ry = ry || r2;
    return 'M' + (x2 - rx) + ',' + y + ' a' + rx + ',' + ry + ' 0 1,0 ' + (2 * rx) + ',0 a' + rx + ',' + ry + ' 0 1,0 ' + (-2 * rx) + ',0 Z';
  }
  // back circle (x1, r1) joined to the front circle (x2, r2) by a neck that narrows in the middle
  const dir = x2 > x1 ? 1 : 0, mx = (x1 + x2) / 2;
  const waist = Math.max(3, Math.min(r1, r2) * (1 - Math.min(1, Math.abs(x2 - x1) / 260) * 0.55));
  return 'M' + x1 + ',' + (y - r1) +
    ' Q' + mx + ',' + (y - waist) + ' ' + x2 + ',' + (y - r2) +
    ' A' + r2 + ',' + r2 + ' 0 1,' + dir + ' ' + x2 + ',' + (y + r2) +
    ' Q' + mx + ',' + (y + waist) + ' ' + x1 + ',' + (y + r1) +
    ' A' + r1 + ',' + r1 + ' 0 1,' + dir + ' ' + x1 + ',' + (y - r1) + ' Z';
}
function taMoveTabBlob(animate) {
  const nav = document.getElementById('taTabNav'), blob = document.getElementById('taTabBlob');
  if (!nav || !blob) return;
  cancelAnimationFrame(taTabBlobRaf);
  const active = nav.querySelector('.tb-tab.active');
  if (!active) { blob.setAttribute('d', ''); taTabBlobAt = null; return; }
  const ic = active.querySelector('.tb-ic');
  nav.style.setProperty('--blob-c', ic.style.getPropertyValue('--tab-c') || 'var(--brand)');   // each section has its own colour
  const nr = nav.getBoundingClientRect(), ir = ic.getBoundingClientRect();
  if (!ir.width) return; // not drawn yet
  const x = ir.left + ir.width / 2 - nr.left, y = ir.top + ir.height / 2 - nr.top;
  const from = taTabBlobAt;
  taTabBlobAt = { x: x, y: y };
  const R = TA_BLOB_R;
  const reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!animate || !from || reduce || Math.abs(from.x - x) < 1) { blob.setAttribute('d', taBlobPath(x, R, x, R, y)); return; }
  const x0 = from.x, dur = 700, t0 = performance.now();
  const clamp = v => Math.max(0, Math.min(1, v));
  const outCubic = v => 1 - Math.pow(1 - v, 3);
  const inOut = v => v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2;
  const step = now => {
    const t = clamp((now - t0) / dur);
    const head = x0 + (x - x0) * outCubic(clamp(t / 0.5));
    const tp = inOut(clamp((t - 0.1) / 0.55));
    const tail = x0 + (x - x0) * tp;
    let d;
    if (tp < 1) {
      const rTail = R * (1 - 0.55 * Math.sin(Math.PI * Math.min(1, tp * 1.1)));   // the back thins as it follows
      const rHead = R * (1 + 0.06 * Math.sin(Math.PI * clamp(t / 0.5)));
      d = taBlobPath(tail, Math.max(4, rTail), head, rHead, y);
    } else {
      // together again: a little wobble that fades out
      const w = clamp((t - 0.65) / 0.35), k = Math.sin(w * Math.PI * 3) * (1 - w) * 0.14;
      d = taBlobPath(x, R, x, R, y, R * (1 + k), R * (1 - k));
    }
    blob.setAttribute('d', d);
    if (t < 1) taTabBlobRaf = requestAnimationFrame(step);
    else blob.setAttribute('d', taBlobPath(x, R, x, R, y));
  };
  taTabBlobRaf = requestAnimationFrame(step);
  // the icon pops in its new circle
  if (ic.animate) ic.animate([{ transform: 'scale(0.6)' }, { transform: 'scale(1.15)', offset: 0.6 }, { transform: 'scale(1)' }], { duration: 420, delay: 220, easing: 'ease-out', fill: 'backwards' });
}
window.taMoveTabBlob = taMoveTabBlob;

/* ================= PAGE START =================
   Each page script calls this last, once all of its own functions exist. */
let taStarted = false;
function taStartPage(defaultTab) {
  // A section added later by taNavigate() only needs its own panels; the app
  // around it is already running.
  if (taStarted) return;
  taStarted = true;
  TA_LOADED_PAGES.add(taCurrentPageFile());
  TA_PAGE_TITLES[taCurrentPageFile()] = document.title;
  if (TA_CLEAN_URLS && /\.html$/.test(location.pathname)) {
    history.replaceState(null, '', taAddressFor(taCurrentPageFile(), location.search, location.hash));
  }
  taLoadBigFiles();
  taMountTopBar();
  applyTheme();
  updateSoundToggleUI();
  applyAvatar();
  document.getElementById('tbProfileName').textContent = getTeacherName();
  (function () { const el = document.getElementById('tbProfileLogin'); if (el && taCurrentLogin()) el.textContent = '@' + taCurrentLogin(); })();
  // create.html#flashcard opens the Flashcard builder directly, and so on.
  const hashTab = decodeURIComponent(location.hash.slice(1));
  switchTo(hashTab && document.getElementById('panel-' + hashTab) ? hashTab : defaultTab);
  initWelcomeSplash();
  initStatsIconAnim();
  initCreateIconAnim();
  taInitSectionAnims();
  initAiRobotWidget();

  setTimeout(showReminderToastIfDue, 900);
  setTimeout(taSweepPlayLinksIfDue, 8000);
  setTimeout(taBackupReminderIfDue, 9000);
  setTimeout(taOldFileWarnCheck, 12000);

  /* Re-check lesson reminders periodically so the reminder pop-ups and "starts
     soon" badges stay accurate even if the app is left open across the 24h boundary. */
  setInterval(function () {
    showReminderToastIfDue();
    taReadyReminderCheck();
    if (currentActiveTab === 'main') renderNextLessons();
  }, 5 * 60 * 1000);

  const idle = window.requestIdleCallback || function (fn) { setTimeout(fn, 1500); };
  idle(taPrefetchPages);
  taResumeLastPage();
}

/* ================= TOOLTIPS (2026-10-28) =================
   Buttons and links with a title show it in the app's own small label — after a
   moment under the mouse, at once when reached with the keyboard (Tab) — instead of
   the browser's slow one. A shortcut (data-kbd) shows as a key. The title is lent to
   the label while it shows and put back after (i18n.js translates titles). */
(function () {
  if (window.__taTipReady) return;
  window.__taTipReady = true;
  const SEL = 'button[title], a[title], [role="button"][title]';
  let tip = null, owner = null, timer = null;
  function box() {
    if (!tip) {
      tip = document.createElement('div');
      tip.id = 'taTip'; tip.className = 'ta-tip'; tip.setAttribute('role', 'tooltip');
      document.body.appendChild(tip);
    }
    return tip;
  }
  function show(t) {
    const text = t.getAttribute('title');
    if (!text) return;
    hide();
    owner = t;
    t.dataset.taTip = text;
    t.removeAttribute('title');
    if (!t.hasAttribute('aria-label') && !t.textContent.trim()) t.setAttribute('aria-label', text);
    const b = box();
    b.textContent = text;
    if (t.dataset.kbd) { const k = document.createElement('kbd'); k.textContent = t.dataset.kbd; b.appendChild(k); }
    b.classList.add('show');
    const r = t.getBoundingClientRect(), w = b.offsetWidth, h = b.offsetHeight;
    let top = r.bottom + 8;
    if (top + h > window.innerHeight - 8) top = r.top - h - 8;
    const left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left + r.width / 2 - w / 2));
    b.style.left = left + 'px';
    b.style.top = Math.max(8, top) + 'px';
  }
  function hide() {
    clearTimeout(timer);
    if (owner) {
      if (owner.dataset.taTip && !owner.hasAttribute('title')) owner.setAttribute('title', owner.dataset.taTip);
      delete owner.dataset.taTip;
      owner = null;
    }
    if (tip) tip.classList.remove('show');
  }
  document.addEventListener('pointerover', function (e) {
    if (e.pointerType !== 'mouse') return;
    if (owner && owner.contains(e.target)) return;
    const t = e.target.closest && e.target.closest(SEL);
    clearTimeout(timer);
    if (!t) { hide(); return; }
    timer = setTimeout(function () { if (t.isConnected) show(t); }, 300);
  });
  document.addEventListener('pointerout', function (e) {
    if (e.pointerType !== 'mouse') return;
    const to = e.relatedTarget;
    if (owner && to && owner.contains(to)) return;
    if (owner || timer) hide();
  });
  document.addEventListener('focusin', function (e) {
    const t = e.target.closest && e.target.closest(SEL);
    if (t && t.matches(':focus-visible')) show(t);
  });
  document.addEventListener('focusout', function () { if (owner) hide(); });
  document.addEventListener('pointerdown', hide, true);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && owner) hide(); });
  window.addEventListener('scroll', function () { if (owner) hide(); }, true);
})();
