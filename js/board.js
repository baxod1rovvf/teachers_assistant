/* ================= GROUP COLOURS AND THE BOARD (2026-12-26) =================
   The "Dark studio" look has two moving parts, both made here:

   1. A colour for every group. The same group has the same colour everywhere (Dashboard, Students, My Exercises, Course,
      the students' page). On the teacher's pages two groups never share one while there are enough colours.
        taGroupColour('Apex')       → '#C6F36B'
        <div data-tint="Apex">      → gets that colour as its --g by itself (now, or when it is added later)

   2. The board: rows of small squares that light up to spell a word (the sign-in page spells the login as it is typed,
      the students' page spells the group). Letters are 5 × 7 squares.
        <div data-board="Apex">     → draws itself and changes when the word changes
        taBoardCells('Apex')        → [[column, row], …] of the lit squares, for drawing it elsewhere (the results picture)

   No other file is needed; the students' pages use it too. */
(function () {
  // all of them are read with dark words on top (--on-lime)
  const COLOURS = ['#C6F36B', '#7FB8FF', '#FFB27A', '#C9A6FF', '#6FE3C1', '#FFDB5C', '#FF9CC2', '#8FE0F2'];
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

  // 7 rows of 5 squares, a number per row
  const FONT = {
    A: [14, 17, 17, 31, 17, 17, 17], B: [30, 17, 17, 30, 17, 17, 30], C: [14, 17, 16, 16, 16, 17, 14], D: [30, 17, 17, 17, 17, 17, 30],
    E: [31, 16, 16, 30, 16, 16, 31], F: [31, 16, 16, 30, 16, 16, 16], G: [14, 17, 16, 23, 17, 17, 14], H: [17, 17, 17, 31, 17, 17, 17],
    I: [14, 4, 4, 4, 4, 4, 14], J: [7, 2, 2, 2, 2, 18, 12], K: [17, 18, 20, 24, 20, 18, 17], L: [16, 16, 16, 16, 16, 16, 31],
    M: [17, 27, 21, 21, 17, 17, 17], N: [17, 25, 21, 19, 17, 17, 17], O: [14, 17, 17, 17, 17, 17, 14], P: [30, 17, 17, 30, 16, 16, 16],
    Q: [14, 17, 17, 17, 21, 18, 13], R: [30, 17, 17, 30, 20, 18, 17], S: [15, 16, 16, 14, 1, 1, 30], T: [31, 4, 4, 4, 4, 4, 4],
    U: [17, 17, 17, 17, 17, 17, 14], V: [17, 17, 17, 17, 17, 10, 4], W: [17, 17, 17, 21, 21, 27, 17], X: [17, 17, 10, 4, 10, 17, 17],
    Y: [17, 17, 10, 4, 4, 4, 4], Z: [31, 1, 2, 4, 8, 16, 31],
    0: [14, 17, 19, 21, 25, 17, 14], 1: [4, 12, 4, 4, 4, 4, 14], 2: [14, 17, 1, 6, 8, 16, 31], 3: [30, 1, 1, 14, 1, 1, 30], 4: [2, 6, 10, 18, 31, 2, 2],
    5: [31, 16, 30, 1, 1, 17, 14], 6: [6, 8, 16, 30, 17, 17, 14], 7: [31, 1, 2, 4, 8, 8, 8], 8: [14, 17, 17, 14, 17, 17, 14], 9: [14, 17, 17, 15, 1, 2, 12],
    '-': [0, 0, 0, 14, 0, 0, 0], '.': [0, 0, 0, 0, 0, 0, 4], '_': [0, 0, 0, 0, 0, 0, 31], '+': [0, 4, 4, 31, 4, 4, 0], ':': [0, 4, 0, 0, 0, 4, 0], ' ': [0, 0, 0, 0, 0, 0, 0],
    // Cyrillic letters that aren't drawn like a Latin one
    Б: [31, 16, 16, 30, 17, 17, 30], Г: [31, 16, 16, 16, 16, 16, 16], Д: [6, 10, 10, 10, 10, 31, 17], Ж: [21, 21, 14, 4, 14, 21, 21], З: [30, 1, 1, 14, 1, 1, 30],
    И: [17, 17, 19, 21, 25, 17, 17], Й: [21, 17, 19, 21, 25, 17, 17], Л: [7, 9, 9, 9, 9, 9, 17], П: [31, 17, 17, 17, 17, 17, 17], У: [17, 17, 17, 15, 1, 1, 14],
    Ф: [4, 14, 21, 21, 21, 14, 4], Ц: [18, 18, 18, 18, 18, 31, 1], Ч: [17, 17, 17, 15, 1, 1, 1], Ш: [21, 21, 21, 21, 21, 21, 31], Щ: [21, 21, 21, 21, 21, 31, 1],
    Ъ: [24, 8, 8, 14, 9, 9, 14], Ы: [17, 17, 17, 29, 21, 21, 29], Ь: [16, 16, 16, 30, 17, 17, 30], Э: [30, 1, 1, 15, 1, 1, 30], Ю: [18, 21, 21, 29, 21, 21, 18], Я: [15, 17, 17, 15, 5, 9, 17]
  };
  const LIKE = { А: 'A', В: 'B', Е: 'E', Ё: 'E', К: 'K', М: 'M', Н: 'H', О: 'O', Р: 'P', С: 'C', Т: 'T', Х: 'X', Қ: 'K', Ҳ: 'X', Ғ: 'Г', Ў: 'У' };
  function letters(word) {
    return [...String(word || '').toUpperCase().normalize('NFD').replace(/[\u0300-\u0305\u0307-\u036f'’‘ʻʼ`]/g, '')]
      .map(c => FONT[c] || FONT[LIKE[c]]).filter(Boolean);
  }
  function taBoardCells(word) {
    const out = [];
    letters(word).forEach((rows, i) => rows.forEach((bits, r) => { for (let c = 0; c < 5; c++) if (bits & (16 >> c)) out.push([i * 6 + c, r, i]); }));
    return out;
  }
  const NS = 'http://www.w3.org/2000/svg';
  /* Draws `word` on el: as many rows as data-board-rows says, or (data-board-cols) so many columns that the word fits.
     Squares that stay lit don't blink; new ones light up letter by letter. */
  function draw(el) {
    const W = el.clientWidth, H = el.clientHeight;
    if (!W || !H) return;
    const word = el.getAttribute('data-board') || '', cells = taBoardCells(word), n = letters(word).length;
    const rowsWanted = +el.getAttribute('data-board-rows') || 0, len = Math.max(0, n * 6 - 1);
    let size = rowsWanted ? H / rowsWanted : W / Math.max(+el.getAttribute('data-board-cols') || 39, len + 4);
    if (rowsWanted && (len + 2) * size > W) size = W / (len + 2);   // a long group name on a phone
    const cols = Math.ceil(W / size), rows = Math.ceil(H / size);
    const x0 = Math.round((W / size - len) / 2), y0 = Math.max(0, Math.round((H / size - 7) / 2));
    let svg = el.querySelector('svg');
    if (!svg) { svg = document.createElementNS(NS, 'svg'); svg.setAttribute('aria-hidden', 'true'); el.textContent = ''; el.appendChild(svg); }
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    const lit = new Map(cells.map(c => [(c[0] + x0) + ',' + (c[1] + y0), c[2]]));
    const key = [cols, rows, size.toFixed(3)].join();
    const g = size * 0.1, side = (size - 2 * g).toFixed(2), rx = (size * 0.2).toFixed(2);
    if (svg.dataset.key !== key) {
      svg.dataset.key = key;
      let html = '';
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) html += '<rect x="' + (c * size + g).toFixed(2) + '" y="' + (r * size + g).toFixed(2) + '" width="' + side + '" height="' + side + '" rx="' + rx + '"/>';
      svg.innerHTML = html;
    }
    const kids = svg.children;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const k = kids[r * cols + c], at = lit.get(c + ',' + r), on = at !== undefined;
      if (k.classList.contains('on') !== on) { k.style.transitionDelay = on && el.dataset.drawn ? ((c - x0) * 12 + r * 14) + 'ms' : '0ms'; k.classList.toggle('on', on); }
    }
    el.dataset.drawn = '1';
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
      else m.addedNodes.forEach(n => { if (n.nodeType === 1 && n.namespaceURI !== NS) dress(n); });
    })).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-tint', 'data-board'] });
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
  window.taGroupColour = taGroupColour;
  window.taBoardCells = taBoardCells;
})();
