// Uzbek Latin → Cyrillic for the parents' page. Texts are written in Latin; this turns them into Cyrillic.
// Words that already hold a Cyrillic letter, e-mail/@names and web addresses (also without https://, like t.me/teacher_uz or
// ustoz.uz) are left as they are.
function uzLatinToCyr(text) {
  if (typeof text !== 'string') return '';
  return text.split(/(\s+)/).map(uzTokenToCyr).join('');
}

function uzTokenToCyr(tok) {
  if (!tok || /\s/.test(tok[0])) return tok;
  if (tok.includes('@') || tok.includes('://') || tok.includes('www.') || /[\u0400-\u04FF]/.test(tok)) return tok;
  if (/[a-z0-9-]+\.[a-z]{2,}(?:\/|[),.;:!?]*$)/i.test(tok)) return tok;   // a domain: name.uz, t.me/…, instagram.com/…
  const low = tok.toLowerCase().length === tok.length ? tok.toLowerCase() : tok;
  const isApos = c => !!c && "'ʻʼ‘’`".includes(c);
  const SINGLE = { a: 'а', b: 'б', c: 'ц', d: 'д', f: 'ф', g: 'г', h: 'ҳ', i: 'и', j: 'ж', k: 'к', l: 'л', m: 'м', n: 'н',
    o: 'о', p: 'п', q: 'қ', r: 'р', s: 'с', t: 'т', u: 'у', v: 'в', x: 'х', y: 'й', z: 'з' };
  let out = '';
  let i = 0;
  while (i < tok.length) {
    const c = low[i], c1 = low[i + 1], c2 = low[i + 2];
    let cyr = null, used = 1;
    if (c === 'o' && isApos(c1)) { cyr = 'ў'; used = 2; }
    else if (c === 'g' && isApos(c1)) { cyr = 'ғ'; used = 2; }
    else if (c === 'y' && c1 === 'o' && isApos(c2)) { cyr = 'й'; }
    else if ((c === 's' || c === 'c') && c1 === 'h') { cyr = c === 's' ? 'ш' : 'ч'; used = 2; }
    else if (c === 'y' && c1 === 'o') { cyr = 'ё'; used = 2; }
    else if (c === 'y' && c1 === 'u') { cyr = 'ю'; used = 2; }
    else if (c === 'y' && c1 === 'a') { cyr = 'я'; used = 2; }
    else if (c === 'y' && c1 === 'e') { cyr = 'е'; used = 2; }
    else if (c === 'e') {
      const atStart = !/[A-Za-z]/.test(tok.slice(0, i));
      const afterVowel = /[aeiou]/i.test(tok[i - 1] || '') || out.slice(-1).toLowerCase() === 'ў';
      cyr = atStart || afterVowel ? 'э' : 'е';
    }
    else if (isApos(c) && i > 0 && /\p{L}/u.test(tok[i - 1])) cyr = 'ъ';
    else if (SINGLE[c]) cyr = SINGLE[c];
    if (cyr === null) { out += tok[i]; i += 1; continue; }
    out += tok[i] !== low[i] ? cyr.toUpperCase() : cyr;
    i += used;
  }
  return out;
}
