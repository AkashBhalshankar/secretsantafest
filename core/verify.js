// Fairness proof: commit to the pairing with SHA-256(salt:canonical pairs).
// Publish the hash before the reveal, show the salt after, anyone can re-check.
// This proves the pairing was not changed after the draw (not that it was random).
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

export function makeSalt() {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return hex(b);
}

// Pairs sorted so the string does not depend on array order.
export function canonical(pairs) {
  return pairs
    .map((p) => `${p.giver.id}>${p.giftee.id}`)
    .sort()
    .join('|');
}

// Commit to any canonical string (used by the event tools for orders, groups, winners...).
export async function commitString(str, salt = makeSalt()) {
  const data = new TextEncoder().encode(`${salt}:${str}`);
  return { salt, hash: hex(await crypto.subtle.digest('SHA-256', data)) };
}

export async function verifyString(str, salt, hash) {
  return (await commitString(str, salt)).hash === hash;
}

export async function commit(pairs, salt = makeSalt()) {
  return commitString(canonical(pairs), salt);
}

export async function verify(pairs, salt, hash) {
  return (await commit(pairs, salt)).hash === hash;
}
