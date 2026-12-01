// Hand a list of names from the extension to the web app inside the URL fragment (#list=...).
// Fragments are never sent to a server, so the names stay on the device.
const b64u = {
  enc(bytes) {
    let s = '';
    for (const b of bytes) s += String.fromCharCode(b);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  },
  dec(str) {
    const pad = '='.repeat((4 - (str.length % 4)) % 4);
    return Uint8Array.from(atob(str.replace(/-/g, '+').replace(/_/g, '/') + pad), (c) => c.charCodeAt(0));
  },
};

export function encodeList(names) {
  return b64u.enc(new TextEncoder().encode(JSON.stringify(names.map(String))));
}

/** Returns an array of non-empty strings, or null when the fragment has no valid list. */
export function decodeList(hash) {
  const m = /(?:^#?|&)list=([\w-]+)/.exec(String(hash ?? ''));
  if (!m) return null;
  try {
    const arr = JSON.parse(new TextDecoder().decode(b64u.dec(m[1])));
    if (!Array.isArray(arr)) return null;
    const out = arr.map((x) => String(x).trim()).filter(Boolean).slice(0, 5000);
    return out.length ? out : null;
  } catch {
    return null;
  }
}
