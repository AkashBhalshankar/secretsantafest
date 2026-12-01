const HEADERS = {
  name: ['name', 'full name', 'fullname', 'employee name', 'employee', 'person', 'participant'],
  email: ['email', 'e-mail', 'mail', 'email id', 'emailid', 'email address'],
  team: ['team', 'department', 'dept', 'group', 'function', 'squad'],
  location: ['location', 'city', 'office', 'site', 'branch'],
  manager: ['manager', 'reporting manager', 'reports to', 'supervisor', 'lead'],
  phone: ['phone', 'mobile', 'whatsapp', 'contact', 'phone number'],
  wishlist: ['wishlist', 'wish list', 'interests', 'likes', 'gift ideas'],
};
// Looser match for headers like "WhatsApp no.", "Mobile Number" or "Official Email ID".
const LOOSE = {
  phone: ['whatsapp', 'mobile', 'phone', 'cell'],
  email: ['email', 'mail'],
  team: ['team', 'department', 'dept'],
  location: ['location', 'city', 'office', 'branch'],
  manager: ['manager', 'supervisor'],
  wishlist: ['wishlist', 'interests'],
};
const headerWords = (h) => h.replace(/[^a-z0-9]+/g, ' ').split(' ').filter(Boolean);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TITLES = /^(mr|mrs|ms|miss|dr|prof|shri|smt|sri)\.?\s+/i;

const clean = (s) => String(s ?? '').trim();
const key = (s) => clean(s).toLowerCase().replace(/[_-]+/g, ' ');

export function cleanName(s) {
  return clean(s).replace(TITLES, '').replace(/\s+/g, ' ');
}

/** rows: array of arrays (first row may be a header). Returns { people, mapping, hasHeader }. */
export function detect(rows) {
  rows = rows.filter((r) => r.some((c) => clean(c)));
  if (!rows.length) return { people: [], mapping: {}, hasHeader: false };
  const first = rows[0].map(key);
  const mapping = {};
  for (const [field, names] of Object.entries(HEADERS)) {
    const i = first.findIndex((h) => names.includes(h));
    if (i >= 0) mapping[field] = i;
  }
  for (const [field, words] of Object.entries(LOOSE)) {
    if (mapping[field] !== undefined) continue;
    const i = first.findIndex((h, c) => !Object.values(mapping).includes(c) && headerWords(h).some((w) => words.includes(w)) && (field === 'manager' || !/manager|reports|supervisor/.test(h)));
    if (i >= 0) mapping[field] = i;
  }
  const hasHeader = mapping.name !== undefined || Object.keys(mapping).length >= 2;
  const body = hasHeader ? rows.slice(1) : rows;
  const width = Math.max(...rows.map((r) => r.length));
  if (!hasHeader) {
    // Headerless: email column by content, name = first other non-empty column.
    for (let c = 0; c < width; c++) {
      const vals = body.map((r) => clean(r[c])).filter(Boolean);
      if (vals.length && vals.filter((v) => EMAIL_RE.test(v)).length / vals.length > 0.6) {
        mapping.email = c;
        break;
      }
    }
    for (let c = 0; c < width; c++) {
      if (c === mapping.email) continue;
      if (body.some((r) => clean(r[c]))) {
        mapping.name = c;
        break;
      }
    }
    if (mapping.name !== undefined) {
      const extras = [...Array(width).keys()].filter((c) => c !== mapping.name && c !== mapping.email);
      if (extras[0] !== undefined) mapping.team = extras[0];
      if (extras[1] !== undefined) mapping.location = extras[1];
    }
  } else if (mapping.name === undefined) {
    mapping.name = [...Array(width).keys()].find((c) => c !== mapping.email) ?? 0;
  }
  const get = (r, f) => (mapping[f] === undefined ? '' : clean(r[mapping[f]]));
  const people = body
    .map((r, i) => ({
      id: String(i + 1),
      name: cleanName(get(r, 'name')),
      email: get(r, 'email'),
      team: get(r, 'team'),
      location: get(r, 'location'),
      manager: get(r, 'manager'),
      phone: get(r, 'phone'),
      wishlist: get(r, 'wishlist'),
    }))
    .filter((p) => p.name);
  return { people, mapping, hasHeader };
}

/** Remove exact duplicates (same name + email); warn on same name with different emails. */
export function dedupe(people) {
  const seen = new Set();
  const out = [];
  const counts = new Map();
  for (const p of people) {
    const k = `${p.name.toLowerCase()}|${p.email.toLowerCase()}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(p);
    const nk = p.name.toLowerCase();
    counts.set(nk, (counts.get(nk) || 0) + 1);
  }
  const warnings = [...counts]
    .filter(([, c]) => c > 1)
    .map(([n]) => `"${n}" appears more than once with different emails`);
  return { people: out.map((p, i) => ({ ...p, id: String(i + 1) })), warnings };
}
