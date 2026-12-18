// The parents' agreement lock. The parents' page locks an answer with the teacher's public key (agLock);
// only the teacher's app, holding the private key, opens it (agUnlock). Web Crypto only.
const AG_RSA = { name: 'RSA-OAEP', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' };

function agToB64(buf) {
  const bytes = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

function agFromB64(b64) {
  const s = atob(b64);
  const bytes = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i);
  return bytes;
}

// First 8 hex characters of the SHA-256 of the key's modulus (`n`, as written in the JWK).
async function agKeyId(pub) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(pub.n));
  return Array.from(new Uint8Array(hash).subarray(0, 4), b => b.toString(16).padStart(2, '0')).join('');
}

async function agMakeKeys() {
  const pair = await crypto.subtle.generateKey(AG_RSA, true, ['encrypt', 'decrypt']);
  const pub = await crypto.subtle.exportKey('jwk', pair.publicKey);
  const priv = await crypto.subtle.exportKey('jwk', pair.privateKey);
  return { v: 1, kid: await agKeyId(pub), pub, priv, at: new Date().toISOString() };
}

// Returns a JSON string { v, kid, k, iv, ct }: the answer encrypted with a fresh AES key, that key encrypted with the public key.
async function agLock(pub, kid, obj) {
  const aes = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt']);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aes, new TextEncoder().encode(JSON.stringify(obj)));
  const rsa = await crypto.subtle.importKey('jwk', pub, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['encrypt']);
  const k = await crypto.subtle.encrypt({ name: 'RSA-OAEP' }, rsa, await crypto.subtle.exportKey('raw', aes));
  return JSON.stringify({ v: 1, kid, k: agToB64(k), iv: agToB64(iv), ct: agToB64(ct) });
}

// The imported private keys, one per key pair, kept for the life of the page (importing is the slow part of opening many answers).
const agPrivCache = new Map();
function agPrivKey(keys) {
  const ck = keys.kid + '|' + (keys.priv && keys.priv.d);
  if (!agPrivCache.has(ck)) {
    const p = crypto.subtle.importKey('jwk', keys.priv, { name: 'RSA-OAEP', hash: 'SHA-256' }, false, ['decrypt']);
    p.catch(() => agPrivCache.delete(ck));
    agPrivCache.set(ck, p);
  }
  return agPrivCache.get(ck);
}

// keys = { kid, priv }. Rejects Error('other-key') for a box made for another key, Error('broken') for anything else wrong.
async function agUnlock(keys, box) {
  let b;
  try { b = JSON.parse(box); } catch (e) { throw new Error('broken'); }
  if (!b || typeof b !== 'object') throw new Error('broken');
  if (b.kid !== keys.kid) throw new Error('other-key');
  try {
    const rsa = await agPrivKey(keys);
    const raw = await crypto.subtle.decrypt({ name: 'RSA-OAEP' }, rsa, agFromB64(b.k));
    const aes = await crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['decrypt']);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: agFromB64(b.iv) }, aes, agFromB64(b.ct));
    return JSON.parse(new TextDecoder().decode(plain));
  } catch (e) { throw new Error('broken'); }
}

// Filters for what comes out of a box (it could be forged): only a drawn line or a JPEG photo gets through.
function agSafePath(d) {
  return typeof d === 'string' && d.length <= 20000 && /^(?:[ML]\d{1,4} \d{1,4})+$/.test(d) ? d : '';
}

function agSafePhoto(u) {
  return typeof u === 'string' && u.length <= 200000 && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(u) ? u : '';
}
