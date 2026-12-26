/* ================= MAIN DASHBOARD: greeting ================= */
function renderMainGreeting() {
  const nameEl = document.getElementById('mainGreetingName');
  const titleEl = document.getElementById('mainGreetingTitle');
  const name = getTeacherName();
  if (nameEl) nameEl.textContent = name;
  const hour = new Date().getHours();
  let greeting;
  if (hour < 5) { greeting = 'Good night'; }
  else if (hour < 12) { greeting = 'Good morning'; }
  else if (hour < 18) { greeting = 'Good afternoon'; }
  else { greeting = 'Good evening'; }
  if (titleEl) {
    const firstChild = titleEl.firstChild;
    if (firstChild && firstChild.nodeType === 3) firstChild.textContent = greeting + ', ';
  }
  // the date under the greeting
  const eb = document.getElementById('heroEyebrow');
  if (eb) eb.textContent = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  renderHeroNext();
}
/* The cloth beside the greeting is the next lesson's group's own (js/cloth.js), with a label sewn on it: when, and which group.
   No lessons in the schedule: the teacher's own cloth, without a label. */
function renderHeroNext() {
  const el = document.getElementById('heroNext');
  if (!el || typeof getNextLessonOccurrences !== 'function') return;
  const o = getNextLessonOccurrences(1)[0];
  const cloth = el.closest('.hero-cloth');
  if (cloth) { cloth.setAttribute('data-cloth-size', '180'); cloth.setAttribute('data-cloth', o ? (o.entry.group || 'Lesson') : getTeacherName()); }
  if (!o) { el.hidden = true; return; }
  const day = o.date.toDateString() === new Date().toDateString() ? '' : SCHEDULE_DAY_SHORT[o.date.getDay()] + ' ';
  el.innerHTML = '<small>Next class on schedule</small><b>' + escapeForHtml(day + formatTimeDisplay(o.entry.time)) + '</b>' +
    '<b translate="no">' + escapeForHtml(o.entry.group || 'Lesson') + '</b>';
  el.hidden = false;
}
window.renderHeroNext = renderHeroNext;
window.renderMainGreeting = renderMainGreeting;

/* ================= MAIN DASHBOARD: top active students =================
   Students are ranked by how well they did, not by how many exercises they
   finished. Each result becomes a 0–100 score that is fair for its type:
   - Dictation (and Test, Word Order, Spelling, Make a Word, Pronunciation…):
     the result's own score.
   - Flashcard: speed, compared only with the other students on the same
     flashcard set (a hard set takes everyone longer).
   - Bidirectional Language / English Content: notes written and time spent,
     compared only with the others on the same exercise (more is better).
   - Sentences: the teacher's 1–5 star rating (not counted until rated).
   - IELTS tests are separate and never count.
   A student's rating is the average over the exercises given to their group
   (an exercise's group, chosen when it was made or in My Exercises): one
   score per exercise (their best try), and an exercise they haven't done
   counts as 0 — so doing one exercise well doesn't beat doing four.
   Exercises they did that weren't given to their group count too.
   A Homework/Class set counts each of its rounds. Exercises without results
   of their own (Jungle, Bamboozle) and IELTS don't count; a Sentences answer
   that isn't rated yet is left out until it is. */
function getAllScoredResultsCombined() {
  const combined = getStoredResults().concat(window.__liveResults || [], window.__allResults || []);
  const seen = new Set();
  const out = [];
  combined.forEach(r => {
    if (!r || isResetMarker(r)) return;
    const sig = resultSignature(r);
    if (seen.has(sig)) return;
    seen.add(sig);
    out.push(r);
  });
  return out;
}

// Among the results for one exercise: best = 100, worst = 50, alone = 75.
function relativeScores(list, valueOf, higherIsBetter) {
  const vals = list.map(valueOf);
  const n = list.length;
  return vals.map(v => {
    if (n < 2) return 75;
    const better = vals.filter(x => higherIsBetter ? x > v : x < v).length;
    const same = vals.filter(x => x === v).length - 1;
    return 100 - 50 * (better + same / 2) / (n - 1);
  });
}
function notesWordCount(r) {
  if (typeof r.notesWordCount === 'number') return r.notesWordCount;
  return String(r.notes || '').trim().split(/\s+/).filter(Boolean).length;
}

// Every result that counts, as { r, score 0–100 }.
function performanceScores(results) {
  const out = [];
  const byCode = {};
  const ratings = getSentenceRatings();
  results.forEach(r => {
    const type = String(r.type || '');
    if (/^IELTS/i.test(type)) return;
    if (type === 'Flashcard' || type === 'BilingualReader' || type === 'EnglishContent') {
      (byCode[type + '|' + r.code] = byCode[type + '|' + r.code] || []).push(r);
    } else if (type === 'Sentences') {
      const stars = ratings[resultSignature(r)] || 0;
      if (stars) out.push({ r: r, score: stars * 20 });
    } else {
      const sc = taResultScore(r);
      if (typeof sc === 'number') out.push({ r: r, score: Math.max(0, Math.min(100, sc)) });
    }
  });
  Object.keys(byCode).forEach(k => {
    const list = byCode[k];
    if (k.indexOf('Flashcard|') === 0) {
      const withTime = list.filter(r => typeof r.timeSeconds === 'number' && r.timeSeconds > 0);
      relativeScores(withTime, r => r.timeSeconds, false).forEach((sc, i) => out.push({ r: withTime[i], score: sc }));
    } else {
      const notes = relativeScores(list, notesWordCount, true);
      const time = relativeScores(list, r => r.timeSeconds || 0, true);
      list.forEach((r, i) => out.push({ r: r, score: (notes[i] + time[i]) / 2 }));
    }
  });
  return out;
}

/* ================= DASHBOARD: stat tiles ================= */
function renderDashboardStats() {
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  set('dashStatStudents', String(getPointsRoster().length));
  // Every lesson taught so far, since each weekly lesson was added to the schedule.
  set('dashStatLessons', String(getLessonsTaughtTotal()));
  set('dashStatExercises', String(getRecentExercises().filter(e => !taIsSkillCourseItem(e)).length));
  // Average score of results from students on the Students list.
  const rosterIdx = taRosterIndex();
  const scores = performanceScores(getAllScoredResultsCombined())
    .filter(x => rosterStudentForResult(x.r, rosterIdx))
    .map(x => x.score);
  set('dashStatResults', scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) + '%' : '—');
  renderLooms();
}
window.renderDashboardStats = renderDashboardStats;

/* ================= DASHBOARD: "Who has done what" (2026-12-26) =================
   One loom per group. A column is a student, a row is an exercise given to the group (the newest on top). Where an answer has
   arrived the group's cloth shows; where it hasn't, only the bare threads do — so the whole pattern appears when everybody has
   done everything. Exercises come from My Exercises (with the group set) and the IELTS Journey's links sent to the group; a
   Homework/Class set is done when every exercise in it is. */
const WV_ROWS = 8, WV_ROWS_PHONE = 6;
const WV_NO_RESULTS = /^(Jungle|Bamboozle|Presentation)$/;
const wvKept = {};   // group id → { students, rows } as drawn, for the line under the loom
function wvRowsFor(g, items, links) {
  const rows = [];
  items.forEach(e => {
    if (!e || e.groupId !== g.id || taIsSkillCourseItem(e) || WV_NO_RESULTS.test(String(e.typeLabel || ''))) return;
    const inSet = e.mergedItems && e.mergedItems.length;
    const codes = inSet ? e.mergedItems.map(m => [m && m.code].filter(Boolean)) : [[e.code]];
    if (!codes.length || codes.some(c => !c[0])) return;
    rows.push({ title: e.title || e.typeLabel || 'Exercise', at: new Date(e.createdAt || e.date || 0).getTime() || 0, codes: codes, href: 'results.html?exercise=' + encodeURIComponent(e.uid || '') });
  });
  const names = { listening: 'Listening', reading: 'Reading', writing: 'Writing' };
  Object.keys(links).forEach(k => {
    const [gid, skill, step] = k.split('|'), v = links[k];
    if (gid !== g.id || !names[skill] || !v || !v.sentAt) return;
    const codes = taSkillsEntryCodes(v), m = /^([be])(\d+)$/.exec(step || '');
    if (!codes.length || !m) return;
    const no = Number(m[2]) + (m[1] === 'e' ? 10 : 0);
    rows.push({ title: 'Step ' + no + ' · ' + names[skill], at: new Date(v.sentAt).getTime() || 0, codes: [codes], href: 'ieltsjourney.html?group=' + encodeURIComponent(g.id) });
  });
  return rows.sort((a, b) => b.at - a.at).slice(0, TA_PHONE_MQ.matches ? WV_ROWS_PHONE : WV_ROWS);
}
// code → { student's ID → best score (null: done, nothing to score) }
function wvDone(codes) {
  const want = new Set(codes), out = {}, idx = taRosterIndex(), cut = Object.assign({}, getLocalResets());
  const all = getStoredResults().concat(window.__allResults || []);
  all.forEach(r => { if (r && want.has(r.code) && isResetMarker(r) && r.resetAt && r.resetAt > (cut[r.code] || '')) cut[r.code] = r.resetAt; });
  all.forEach(r => {
    if (!r || !want.has(r.code) || isResetMarker(r) || isExpiredResult(r, cut[r.code])) return;
    const st = rosterStudentForResult(r, idx);
    if (!st) return;
    const box = out[r.code] = out[r.code] || {}, sc = taResultScore(r), was = box[st.id];
    const now = typeof sc === 'number' && r.type !== 'Writing course' ? Math.round(sc) : null;
    if (was === undefined || (now !== null && (was === null || now > was))) box[st.id] = now;
  });
  return out;
}
function renderLooms() {
  const wrap = document.getElementById('dashLooms');
  if (!wrap) return;
  const groups = getStudentGroups();
  if (!groups.length) {
    wrap.innerHTML = '<div class="wv-empty">Add a group and its students, and their cloth grows here with every exercise they finish. <br><button class="mini-btn" type="button" style="margin-top:12px;" onclick="taNavigate(\'students.html\')">➕ Add a group</button></div>';
    return;
  }
  const items = getRecentExercises(), links = taSkillsLinks(), roster = getPointsRoster();
  const plan = groups.map(g => ({ g: g, students: roster.filter(s => s.group === g.id), rows: wvRowsFor(g, items, links) }));
  const done = wvDone(plan.flatMap(p => p.rows.flatMap(r => r.codes.flat())));
  const html = plan.map(p => {
    const g = p.g, st = p.students;
    let n = 0;
    p.rows.forEach(row => {
      row.cells = st.map(s => {
        const best = row.codes.map(alts => { const hit = alts.map(c => (done[c] || {})[s.id]).filter(v => v !== undefined); return hit.length ? Math.max(...hit.map(v => v === null ? -1 : v)) : undefined; });
        if (best.some(v => v === undefined)) return undefined;
        n++;
        const scored = best.filter(v => v >= 0);
        return scored.length ? Math.round(scored.reduce((a, b) => a + b, 0) / scored.length) : null;
      });
    });
    wvKept[g.id] = p;
    const total = st.length * p.rows.length;
    const head = '<div class="wv-head"><a class="wv-name" href="students.html" onclick="return wvGo(event, this)" translate="no">' + escapeForHtml(g.name) + '</a>' +
      (total ? '<span class="wv-sum">' + n + ' of ' + total + ' done</span>' : '') + '</div>';
    if (!st.length) return '<section class="wv">' + head + '<div class="wv-empty">No students in this group yet.</div></section>';
    if (!p.rows.length) return '<section class="wv">' + head + '<div class="wv-empty">Nothing sent to this group yet.</div></section>';
    return '<section class="wv" data-group="' + escapeForHtml(g.id) + '">' + head +
      '<div class="wv-table" role="table" aria-label="' + escapeForHtml(g.name) + '"><div class="wv-cloth" data-cloth="' + escapeForHtml(g.name) + '" aria-hidden="true"></div>' +
      p.rows.map((row, i) => '<div class="wv-row" role="row"><a class="wv-label" role="rowheader" href="' + escapeForHtml(row.href) + '" onclick="return wvGo(event, this)"><span>' + escapeForHtml(row.title) + '</span></a>' +
        '<div class="wv-line" role="presentation">' + row.cells.map((c, j) => '<div class="wv-cell' + (c === undefined ? ' no' : '') + '" role="cell" data-r="' + i + '" data-s="' + j + '" aria-label="' + escapeForHtml(st[j].name + ', ' + wvSay(c)) + '"></div>').join('') + '</div></div>').join('') +
      '</div><p class="wv-cap">' + wvRestHtml(p) + '</p></section>';
  }).join('');
  if (wrap.__html === html) return;
  wrap.__html = html; wrap.innerHTML = html;
}
function wvSay(c) { return c === undefined ? 'not done' : c === null ? 'done' : c + '%'; }
// the line under a loom when nothing is pointed at: who has most to catch up on
function wvRestHtml(p) {
  const miss = p.students.map((s, j) => ({ name: s.name, n: p.rows.filter(r => r.cells[j] === undefined).length })).filter(x => x.n).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
  if (!miss.length) return 'Everyone has finished';
  return '<span>Most to catch up:</span> <span translate="no">' + miss.slice(0, 3).map(x => '<b>' + escapeForHtml(x.name) + '</b> ' + x.n).join(', ') + '</span>';
}
function wvPoint(e) {
  const cell = e.target.closest ? e.target.closest('.wv-cell') : null, box = e.target.closest ? e.target.closest('.wv') : null;
  document.querySelectorAll('#dashLooms .wv-cell.on').forEach(x => x.classList.remove('on'));
  document.querySelectorAll('#dashLooms .wv.pointed').forEach(w => { if (w !== box || !cell) { w.classList.remove('pointed'); const p = wvKept[w.dataset.group], cap = w.querySelector('.wv-cap'); if (p && cap) cap.innerHTML = wvRestHtml(p); } });
  if (!cell || !box) return;
  const p = wvKept[box.dataset.group], row = p && p.rows[+cell.dataset.r], st = p && p.students[+cell.dataset.s];
  if (!row || !st) return;
  cell.classList.add('on'); box.classList.add('pointed');
  box.querySelector('.wv-cap').innerHTML = '<b translate="no">' + escapeForHtml(st.name) + '</b> <span translate="no">' + escapeForHtml(row.title) + '</span>: <span>' + wvSay(row.cells[+cell.dataset.s]) + '</span>';
}
function wvGo(e, a) {
  if (e.ctrlKey || e.metaKey || e.shiftKey || e.button > 0) return true;
  e.preventDefault(); taNavigate(a.getAttribute('href')); return false;
}
document.addEventListener('pointerover', e => { if (document.getElementById('dashLooms') && e.pointerType !== 'touch') wvPoint(e); });
document.addEventListener('click', e => { if (e.target.closest && e.target.closest('#dashLooms .wv-cell')) wvPoint(e); });
if (TA_PHONE_MQ.addEventListener) TA_PHONE_MQ.addEventListener('change', renderLooms);
Object.assign(window, { renderLooms, wvGo });

/* ================= PAGE START ================= */
taOnTab('main', function () {
  renderMainGreeting();
  renderDashboardStats();
  renderNextLessons();
});
taStartPage('main');
