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
}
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
  renderRoom();
}
window.renderDashboardStats = renderDashboardStats;

/* ================= DASHBOARD: THE CLASSROOM (2026-12-26) =================
   One group's room at a time (the next lesson's group first; the paper on the right changes it). A desk is a student, a book on
   it is an exercise given to the group that they have done; the same exercise has the same colour on every desk. Exercises come
   from My Exercises (with the group set) and the IELTS Journey's links sent to the group; a Homework/Class set is done when
   every exercise in it is. The newest ROOM_BOOKS exercises count. */
const ROOM_BOOKS = 8;
const WV_NO_RESULTS = /^(Jungle|Bamboozle|Presentation)$/;
let roomGroupId = '';       // the room that is open
let roomShown = null;       // { g, students, rows } as drawn, for a desk's window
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
  return rows.sort((a, b) => b.at - a.at).slice(0, ROOM_BOOKS);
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
// row.cells[i] = undefined (not done), null (done, nothing to score) or the score, for each student
function roomFill(p) {
  const done = wvDone(p.rows.flatMap(r => r.codes.flat()));
  p.rows.forEach(row => {
    row.cells = p.students.map(s => {
      const best = row.codes.map(alts => { const hit = alts.map(c => (done[c] || {})[s.id]).filter(v => v !== undefined); return hit.length ? Math.max(...hit.map(v => v === null ? -1 : v)) : undefined; });
      if (best.some(v => v === undefined)) return undefined;
      const scored = best.filter(v => v >= 0);
      return scored.length ? Math.round(scored.reduce((a, b) => a + b, 0) / scored.length) : null;
    });
  });
  return p;
}
function roomDayHtml(o) {
  const today = o.date.toDateString() === new Date().toDateString();
  return '<span>' + (today ? 'Today' : SCHEDULE_DAY_SHORT[o.date.getDay()]) + '</span> <span translate="no">' + escapeForHtml(formatTimeDisplay(o.entry.time)) + '</span>';
}
function renderRoom() {
  const desks = document.getElementById('roomDesks');
  if (!desks) return;
  const put = (id, html) => { const el = document.getElementById(id); if (el && el.__html !== html) { el.__html = html; el.innerHTML = html; } };
  const groups = getStudentGroups(), coming = typeof getNextLessonOccurrences === 'function' ? getNextLessonOccurrences(6) : [];
  const same = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
  const g = groups.find(x => x.id === roomGroupId) || (coming.length && coming.map(o => groups.find(x => same(x.name, o.entry.group))).find(Boolean)) || groups[0];

  put('roomNext', '<h2>Next lessons</h2>' + (coming.length
    ? '<ul>' + coming.slice(0, 4).map(o => '<li>' + roomDayHtml(o) + ' <b translate="no">' + escapeForHtml(o.entry.group || 'Lesson') + '</b></li>').join('') + '</ul>'
    : '<p>No lessons scheduled yet.</p>'));
  put('roomGroups', '<h2>Groups</h2>' + groups.map(x => '<button type="button" class="room-door' + (g && x.id === g.id ? ' on' : '') + '" aria-pressed="' + !!(g && x.id === g.id) + '" onclick="roomOpen(\'' + escapeForHtml(x.id) + '\')" translate="no">' + escapeForHtml(x.name) + '</button>').join('') +
    '<a class="room-add" href="students.html" onclick="return roomGo(event, this)">' + (groups.length ? 'Students and groups' : 'Add a group') + '</a>');
  if (!g) {
    roomShown = null;
    put('roomBoard', '<h1>Your classroom is empty</h1><p>Add a group and its students. Everyone gets a desk, and every exercise they finish puts a book on it.</p><a class="room-main" href="students.html" onclick="return roomGo(event, this)">Add a group</a>');
    put('roomDesks', '');
    return;
  }
  const p = roomShown = roomFill({ g: g, students: getPointsRoster().filter(s => s.group === g.id), rows: wvRowsFor(g, getRecentExercises(), taSkillsLinks()) });
  const lesson = coming.find(o => same(o.entry.group, g.name));
  const left = p.students.map((s, j) => ({ name: s.name, n: p.rows.filter(r => r.cells[j] === undefined).length })).filter(x => x.n).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
  const behind = left.filter(x => x.n * 2 > p.rows.length);
  let say;
  if (!p.students.length) say = '<p>No students in this group yet.</p>';
  else if (!p.rows.length) say = '<p>Nothing sent to this group yet.</p>';
  else {
    say = '<p>A book on a desk is a finished exercise.</p>' + (!left.length ? '<p>Everyone has finished.</p>' : behind.length
      ? '<p><span>Almost empty desks:</span> <span translate="no">' + escapeForHtml(behind.slice(0, 4).map(x => x.name).join(', ')) + (behind.length > 4 ? ' +' + (behind.length - 4) : '') + '</span></p>'
      : '<p>Nobody is far behind.</p>');
  }
  put('roomBoard', '<h1><span translate="no">' + escapeForHtml(g.name) + '</span>' + (lesson ? ' <span class="when">' + roomDayHtml(lesson) + '</span>' : '') + '</h1>' + say +
    '<a class="room-main" href="ieltsjourney.html?group=' + encodeURIComponent(g.id) + '" onclick="return roomGo(event, this)">Teach this group</a>');
  const cols = TA_PHONE_MQ.matches ? (p.students.length > 12 ? 3 : 2) : p.students.length > 18 ? 7 : p.students.length > 10 ? 6 : 5, lines = Math.ceil(p.students.length / cols);
  put('roomDesks', p.students.map((s, j) => {
    const books = p.rows.map((r, i) => r.cells[j] === undefined ? -1 : i).filter(i => i >= 0).reverse();   // the oldest at the bottom
    const line = Math.floor(j / cols), near = lines > 1 ? line / (lines - 1) : 1;                           // desks at the front are a little larger
    return '<button type="button" class="desk" style="--near:' + near.toFixed(2) + '" onclick="roomDesk(' + j + ')" aria-label="' + escapeForHtml(s.name + ', ' + books.length + ' / ' + p.rows.length) + '">' +
      taBooksSvg(books, s.id) + '<span class="desk-top"></span><span class="desk-plate" translate="no">' + escapeForHtml(s.name) + '</span></button>';
  }).join(''));
  desks.toggleAttribute('data-many', cols === 3);
  desks.style.setProperty('--cols', cols);
  desks.style.setProperty('--tall', Math.max(3, p.rows.length));
}
function roomOpen(id) { roomGroupId = id; renderRoom(); }
// a desk's window: what this student has done and what is missing
function roomDesk(j) {
  const p = roomShown, st = p && p.students[j];
  if (!st) return;
  const n = p.rows.filter(r => r.cells[j] !== undefined).length;
  taModal(st.name, p.rows.length ? '<p class="desk-sum"><b>' + n + ' / ' + p.rows.length + '</b> <span>exercises done</span></p><ul class="desk-list">' + p.rows.map((r, i) => {
    const c = r.cells[j];
    return '<li class="' + (c === undefined ? 'no' : '') + '"><i style="background:' + taBookColour(i) + '" aria-hidden="true"></i><a href="' + escapeForHtml(r.href) + '" onclick="this.closest(\'.ta-modal\').remove(); return roomGo(event, this)" translate="no">' + escapeForHtml(r.title) + '</a><span>' + (c === undefined ? 'not done' : c === null ? 'done' : c + '%') + '</span></li>';
  }).join('') + '</ul>' : '<p>Nothing sent to this group yet.</p>');
}
function roomGo(e, a) {
  if (e.ctrlKey || e.metaKey || e.shiftKey || e.button > 0) return true;
  e.preventDefault(); taNavigate(a.getAttribute('href')); return false;
}
if (TA_PHONE_MQ.addEventListener) TA_PHONE_MQ.addEventListener('change', renderRoom);
Object.assign(window, { renderRoom, roomOpen, roomDesk, roomGo });

/* ================= PAGE START ================= */
taOnTab('main', function () {
  renderMainGreeting();
  renderDashboardStats();
  renderNextLessons();
});
taStartPage('main');
