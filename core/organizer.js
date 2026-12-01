// Event organizer helpers (section 7d): agenda timeline, message templates, QR payloads, summary.
const fail = (error) => ({ ok: false, error });

const hm = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const toMin = (t) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(t).trim());
  return m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : null;
};

/** Agenda text: one session per line, "Title - 15" or "Title 15" or "Title, 15" (minutes at the end). */
export function parseAgenda(text, start = '10:00') {
  const s0 = toMin(start);
  if (s0 === null) return fail('Enter a start time like 10:00.');
  const sessions = [];
  const bad = [];
  for (const raw of String(text ?? '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const m = /^(.*?)[\s,:\-–]*(\d{1,3})\s*(?:min|mins|minutes|m)?$/i.exec(line);
    if (!m || !m[1].trim() || +m[2] < 1) { bad.push(line); continue; }
    sessions.push({ title: m[1].trim(), minutes: +m[2] });
  }
  if (bad.length) return fail(`Could not read minutes in: ${bad.join(' | ')}. Write each line like "Welcome 10".`);
  if (!sessions.length) return fail('Add at least one session.');
  let t = s0;
  const rows = sessions.map((s, i) => {
    const row = { n: i + 1, title: s.title, minutes: s.minutes, start: hm(t), end: hm(t + s.minutes) };
    t += s.minutes;
    return row;
  });
  return { ok: true, rows, totalMinutes: t - s0, endTime: hm(t) };
}

export const QR_PREFIX = 'SSF1';
export const qrPayload = (id, name) => `${QR_PREFIX}|${id}|${String(name).replace(/\|/g, ' ')}`;
export function parseQrPayload(text) {
  const parts = String(text ?? '').split('|');
  return parts[0] === QR_PREFIX && parts[1] ? { id: parts[1], name: parts.slice(2).join('|') } : null;
}

export const TEMPLATES = {
  invite: {
    name: 'Invite',
    body: 'Hi {name}! You are invited to {event} on {date} at {time}, {venue}. {extra}Please confirm here: {rsvp}',
  },
  reminder: {
    name: 'Reminder',
    body: 'Reminder: {event} is {when} at {time}, {venue}. {extra}See you there!',
  },
  thanks: {
    name: 'Thank you',
    body: 'Thank you for being part of {event}, {name}! {extra}We would love your feedback: {feedback}',
  },
  santa: {
    name: 'Secret Santa nudge',
    body: 'Hi {name}, gift exchange for {event} is on {date}. Budget: Rs {budget}. {extra}Please keep your gift wrapped and anonymous!',
  },
};

/** Fill {placeholders}. Unknown or empty ones are removed, and spacing is tidied. */
export function renderTemplate(key, vars = {}) {
  const t = TEMPLATES[key];
  if (!t) return fail('Unknown template.');
  const out = t.body
    .replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? '').trim())
    .replace(/[ \t]+/g, ' ')
    .replace(/\s+([.,!?])/g, '$1')
    .replace(/,\s*,/g, ',')
    .replace(/(?:\s*[,.]\s*)+(?=[.!?]|$)/g, (m) => (m.includes('.') ? '.' : ''))
    .trim();
  return { ok: true, text: out };
}

export const whatsappUrl = (text, phone = '') => {
  const d = String(phone).replace(/\D/g, '');
  const num = d.length === 10 ? `91${d}` : d;
  return `https://wa.me/${num}?text=${encodeURIComponent(text)}`;
};
export const mailtoUrl = (to, subject, body) => `mailto:${encodeURIComponent(to || '').replace(/%40/g, '@')}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

/** Post-event summary numbers from the people list, check-ins and winners. */
export function summarize({ people = [], checked = {}, winners = [] } = {}) {
  const total = people.length;
  const attended = people.filter((p) => checked[p.id]);
  const absent = people.filter((p) => !checked[p.id]);
  const byTeam = {};
  for (const p of people) {
    const k = (p.team || '').trim() || '(no team)';
    byTeam[k] ??= { total: 0, attended: 0 };
    byTeam[k].total++;
    if (checked[p.id]) byTeam[k].attended++;
  }
  return {
    total,
    attended: attended.length,
    absent: absent.length,
    rate: total ? Math.round((attended.length / total) * 100) : 0,
    byTeam: Object.entries(byTeam).map(([team, v]) => ({ team, ...v })),
    absentNames: absent.map((p) => p.name),
    winners: [...new Set(winners)],
  };
}

/** Replace {name} (and {team}) in certificate text. */
export const fillCertificate = (text, person) =>
  String(text ?? '').replace(/\{name\}/gi, person.name).replace(/\{team\}/gi, person.team || '');
