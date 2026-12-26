/* ================= THE CLOTH (2026-12-26) =================
   Loom's own picture, made of nothing but a name. Atlas, the Uzbek ikat silk, gets its feathered
   edges because the threads are dyed in bundles before they are woven, and the bundles never line
   up exactly again. This file does the same: it dyes thread after thread from one design, lets each
   bundle slip a little, and the edges feather by themselves. The design (motif, colours, size) comes
   from the text it is given, so a group always gets the same cloth and other groups very likely another.

     taCloth('Apex')              → a data: address, for a background picture (tiles both ways)
     taClothStyle('Apex')         → 'background-image:url(…)' for a style attribute
     <span data-cloth="Apex">     → gets its cloth by itself (now or when it is added later)

   No other file is needed; the students' pages use it too. */
(function () {
  // dyes: s silk, i ink (plum black), w wine, y saffron, g emerald, p rose, b blue, m madder
  const DYE = { s: '#F6F1EC', i: '#2B1527', w: '#7E1540', y: '#F6B52B', g: '#0F7355', p: '#EE5C8E', b: '#1F4F9E', m: '#D23A2A' };
  // from the outside of the figure to its middle; the first is the ground
  const WAYS = ['wsiyg', 'ysiws', 'gsiyp', 'isygs', 'pswys', 'bsiym', 'msigy', 'siwyg', 'wyisg', 'gyiws', 'ygsip', 'bysip', 'ipsyg', 'psigy'];

  function hash(str) {
    let h = 2166136261;
    const s = String(str || 'loom').trim().toLowerCase();
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13;
    return h >>> 0;
  }
  function rng(a) {
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  // how far a point is from the figure's middle (0) to outside (≥ 1); u and v run 0…1 from the middle
  const FIGURES = [
    (u, v) => u * 0.95 + v * 1.0,                                               // lozenge
    (u, v) => Math.hypot(u / (0.92 - 0.42 * v), v) * 0.98,                      // almond
    (u, v) => Math.pow(Math.pow(u * 1.04, 0.72) + Math.pow(v * 0.94, 0.72), 1.18) * 0.72,  // star
    (u, v) => Math.hypot(u, v) + 0.1 * Math.cos(Math.atan2(v, u) * 8),          // sun
    (u, v) => Math.abs(u - 0.28 - 0.3 * Math.sin(v * 3.1)) * 1.5 + v * 0.42     // horns
  ];

  const kept = {};
  function draw(name, w, h) {
    const r = rng(hash(name));
    const way = WAYS[Math.floor(r() * WAYS.length)];
    const big = FIGURES[Math.floor(r() * FIGURES.length)];
    const small = FIGURES[Math.floor(r() * 2)];
    const cut = [0.86 + r() * 0.12, 0.72 + r() * 0.06, 0.6 + r() * 0.05, 0.26 + r() * 0.12];
    const offset = r() < 0.72;                      // a second, smaller figure between the big ones
    const smallSize = 0.42 + r() * 0.2;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d');
    const T = 2, BUNDLE = 3 + Math.floor(r() * 3);   // a thread is 2 px; bundles are tied together
    const slip = [];
    const cols = w / T;
    for (let i = 0; i < cols; i++) {
      const b = Math.floor(Math.min(i, cols - 1 - i) / BUNDLE);   // both halves tied as one, so it mirrors
      if (slip[b] === undefined) slip[b] = (r() - 0.5) * h * 0.085;
      const dy = slip[b] + (r() - 0.5) * h * 0.03;
      const u = Math.abs((i + 0.5) / cols * 2 - 1);
      let from = 0, last = null;
      for (let y = 0; y <= h; y += 2) {
        let col = null;
        if (y < h) {
          const p = (((y + dy) / h) % 1 + 1) % 1;
          const v = Math.abs(p * 2 - 1);
          let f = big(u, v), k = 0;
          while (k < 4 && f < cut[k]) k++;
          if (k === 0 && offset) {
            f = small((1 - u) / smallSize, (1 - v) / smallSize);
            k = f < 0.42 ? 3 : f < 0.7 ? 1 : f < 0.9 ? 2 : 0;
          }
          col = DYE[way[k]];
        }
        if (col !== last) {
          if (last) { x.fillStyle = last; x.fillRect(i * T, from, T, y - from); }
          from = y; last = col;
        }
      }
    }
    // the weft: a fine rib across the silk
    x.fillStyle = 'rgba(30,10,25,0.07)';
    for (let y = 0; y < h; y += 4) x.fillRect(0, y, w, 1);
    return c;
  }
  function taCloth(name, size) {
    const w = size || 120, h = Math.round(w * 1.5 / 4) * 4, key = hash(name) + '|' + w;
    if (!kept[key]) {
      try { kept[key] = draw(name, w, h).toDataURL('image/png'); } catch (e) { kept[key] = 'data:,'; }
    }
    return kept[key];
  }
  function taClothStyle(name, size) { return 'background-image:url(' + taCloth(name, size) + ')'; }

  // another name: the new cloth comes in from the left, row after row, like a shuttle carrying it across
  function weave(el) {
    if (!el.animate || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
    el.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 650, easing: 'cubic-bezier(.2, .7, .2, 1)' });
  }

  function dress(root) {
    const els = root.querySelectorAll ? [...root.querySelectorAll('[data-cloth]')] : [];
    if (root.matches && root.matches('[data-cloth]')) els.push(root);
    els.forEach(el => {
      const name = el.getAttribute('data-cloth'), size = Number(el.getAttribute('data-cloth-size')) || 0;
      if (el.__cloth === name + size) return;
      el.__cloth = name + size;
      const again = !!el.style.backgroundImage;
      el.style.backgroundImage = 'url(' + taCloth(name, size) + ')';
      if (again) weave(el);
    });
  }
  function start() {
    dress(document);
    new MutationObserver(list => list.forEach(m => {
      if (m.type === 'attributes') dress(m.target);
      else m.addedNodes.forEach(n => { if (n.nodeType === 1) dress(n); });
    })).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-cloth'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();

  window.taCloth = taCloth;
  window.taClothStyle = taClothStyle;
})();
