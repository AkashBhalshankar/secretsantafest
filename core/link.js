// Reveal links: each link carries ONLY one person's data, encrypted with a fresh
// AES-GCM key. Key, iv and ciphertext all live in the URL fragment (never sent to
// a server). The link itself is the secret; encryption keeps it unreadable in
// logs or history snippets and detects tampering.
const b64u = {
  enc(bytes) {
    let s = '';
    for (const b of bytes) s += String.fromCharCode(b);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  },
  dec(str) {
    const pad = '='.repeat((4 - (str.length % 4)) % 4);
    const s = atob(str.replace(/-/g, '+').replace(/_/g, '/') + pad);
    return Uint8Array.from(s, (c) => c.charCodeAt(0));
  },
};
const VERSION = 1;

export async function encodeLink(data, baseUrl = '') {
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 128 }, true, ['encrypt']);
  const raw = new Uint8Array(await crypto.subtle.exportKey('raw', key));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plain = new TextEncoder().encode(JSON.stringify(data));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plain));
  const out = new Uint8Array(1 + 16 + 12 + ct.length);
  out[0] = VERSION;
  out.set(raw, 1);
  out.set(iv, 17);
  out.set(ct, 29);
  return `${baseUrl}/r#${b64u.enc(out)}`;
}

export async function decodeLink(urlOrPayload) {
  const payload = urlOrPayload.includes('#') ? urlOrPayload.split('#')[1] : urlOrPayload;
  const bytes = b64u.dec(payload);
  if (bytes[0] !== VERSION) throw new Error('Unsupported link version');
  const key = await crypto.subtle.importKey('raw', bytes.slice(1, 17), 'AES-GCM', false, ['decrypt']);
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(17, 29) }, key, bytes.slice(29));
  return JSON.parse(new TextDecoder().decode(pt));
}
