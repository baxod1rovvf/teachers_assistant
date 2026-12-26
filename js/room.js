/* ================= THE CLASSROOM'S PARTS (2026-12-26) =================
   What every page of the "classroom" look shares (DESIGN.md). No other file is needed; the students' pages use it too.

   1. A colour for every group, the same everywhere. On the teacher's pages two groups never share one while there are enough colours.
        taGroupColour('Apex')       → '#23609F'
        <div data-tint="Apex">      → gets that colour as its --g by itself (now, or when it is added later)

   2. The blackboard: writes a word in chalk, as large as fits (css: .chalkboard).
        <div class="chalkboard" data-board="Apex">   → writes itself, and again when the word or the size changes

   3. Books on a desk: a book is a finished exercise; an exercise has the same colour on every desk.
        taBooksSvg([0, 2, 3], seed) → an <svg> with three books, the first at the bottom; taBookColour(2) → its colour */
(function () {
  // all of them are read with white words on top (--on-board)
  const COLOURS = ['#23609F', '#A92C17', '#6A4C93', '#17694A', '#A04D10', '#0D6E78', '#A83768', '#4F5F1E'];
  function hash(str) {
    let h = 2166136261;
    const s = String(str || '').trim().toLowerCase();
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13;
    return h >>> 0;
  }
  function taGroupColour(name) {
    const n = COLOURS.length, key = s => String(s || '').trim().toLowerCase();
    let groups = [];
    try { if (typeof getStudentGroups === 'function') groups = getStudentGroups().map(g => key(g.name)); } catch (e) { groups = []; }
    const at = groups.indexOf(key(name));
    if (at === -1) return COLOURS[hash(name) % n];
    const taken = new Set();   // older groups keep theirs; a newer one takes the next free colour
    for (let i = 0; i <= at; i++) {
      let c = hash(groups[i]) % n;
      if (taken.size >= n) taken.clear();
      while (taken.has(c)) c = (c + 1) % n;
      taken.add(c);
      if (i === at) return COLOURS[c];
    }
  }

  const BOOKS = ['#D9482B', '#F1B82D', '#2B6CB0', '#F7F2E6', '#2F8F6B', '#E88FA2', '#6A4C93', '#EF7F2E'];
  const BOOK_H = 10, BOOKS_W = 96;
  function taBookColour(i) { return BOOKS[i % BOOKS.length]; }
  function taBooksSvg(list, seed) {
    const H = list.length * BOOK_H;
    let r = hash('desk' + seed);
    const next = n => { r = Math.imul(r ^ (r >>> 13), 1540483477) >>> 0; return r % n; };
    return '<svg class="desk-books" viewBox="0 0 ' + BOOKS_W + ' ' + Math.max(H, 1) + '" style="height:' + H / 16 + 'em" aria-hidden="true">' + list.map((b, k) => {
      const w = 66 + next(18), x = (BOOKS_W - w) / 2 + next(11) - 5, y = H - (k + 1) * BOOK_H;
      return '<g class="book"><rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + BOOK_H + '" rx="1.5" fill="' + taBookColour(b) + '"/><rect x="' + (x + w - 11) + '" y="' + (y + 2.5) + '" width="11" height="5" fill="#FFFFFF" opacity=".85"/><path d="M' + x + ' ' + (y + BOOK_H - .5) + 'h' + w + '" stroke="#17323A" stroke-opacity=".28"/></g>';
    }).join('') + '</svg>';
  }

  /* The student's own desk, shown when they finish: a book for every course exercise finished on this device with this ID.
     Only for the student's eyes, kept on the phone (ta_skill_desk); the teacher's desks are drawn from the real results. */
  function taDeskHtml(who) {
    const esc = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    let all = {};
    try { all = JSON.parse(localStorage.getItem('ta_skill_desk') || '{}') || {}; } catch (e) { all = {}; }
    const key = String(who.id || ''), codes = Array.isArray(all[key]) ? all[key].slice() : [];
    if (codes.indexOf(who.code) === -1) codes.push(who.code);
    if (!who.preview && key) { all[key] = codes.slice(-60); try { localStorage.setItem('ta_skill_desk', JSON.stringify(all)); } catch (e) { /* no room: only this time */ } }
    const n = codes.length, shown = codes.slice(-12).map((c, i) => n - Math.min(n, 12) + i).reverse();   // the newest on top
    return '<div class="sk-desk"><div class="desk" aria-hidden="true">' + taBooksSvg(shown, key) + '<span class="desk-top"></span><span class="desk-plate" translate="no">' + esc(who.name || who.id || 'Your desk') + '</span></div>' +
      '<p>' + (n === 1 ? 'Your first book on the desk' : n + ' books on your desk') + '</p></div>';
  }

  /* Writes the word and makes it as large as the board allows. */
  function draw(el) {
    const word = el.getAttribute('data-board') || '';
    let s = el.firstElementChild;
    if (!s || !s.classList.contains('chalk')) { el.textContent = ''; s = document.createElement('span'); s.className = 'chalk'; s.setAttribute('translate', 'no'); el.appendChild(s); }
    if (s.textContent !== word) s.textContent = word;
    const W = el.clientWidth, H = el.clientHeight;
    if (!W || !H) return;
    s.style.fontSize = '100px';
    const w = s.offsetWidth || 1;
    s.style.fontSize = Math.max(14, Math.min(H * .62, 100 * W * .84 / w)).toFixed(1) + 'px';
  }
  const seen = new WeakSet();
  const sizes = window.ResizeObserver ? new ResizeObserver(list => list.forEach(e => draw(e.target))) : null;
  function dress(root) {
    const all = sel => (root.matches && root.matches(sel) ? [root] : []).concat(root.querySelectorAll ? [...root.querySelectorAll(sel)] : []);
    all('[data-tint]').forEach(el => el.style.setProperty('--g', taGroupColour(el.getAttribute('data-tint'))));
    all('[data-board]').forEach(el => { if (sizes && !seen.has(el)) { seen.add(el); sizes.observe(el); } draw(el); });
  }
  function start() {
    dress(document.body);
    new MutationObserver(list => list.forEach(m => {
      if (m.type === 'attributes') dress(m.target);
      else m.addedNodes.forEach(n => { if (n.nodeType === 1 && !n.classList.contains('chalk')) dress(n); });
    })).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-tint', 'data-board'] });
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  window.taGroupColour = taGroupColour;
  window.taBooksSvg = taBooksSvg;
  window.taDeskHtml = taDeskHtml;
  window.taBookColour = taBookColour;
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => document.querySelectorAll('[data-board]').forEach(draw));
})();
