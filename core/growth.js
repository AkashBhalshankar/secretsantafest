// Growth features (section 7c): calendar files, saved groups, starter templates, embeds.
import { rotation } from './tools.js';

// ---------- .ics calendar files ----------
const DAYS = { 0: 'SU', 1: 'MO', 2: 'TU', 3: 'WE', 4: 'TH', 5: 'FR', 6: 'SA' };
const esc = (s) => String(s ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const ymd = (s) => String(s).replace(/-/g, '');
const stampOf = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

/** RFC 5545 line folding: max 75 octets per line, continuation lines start with a space. */
export function foldLine(line) {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const out = [];
  let cur = '';
  let bytes = 0;
  let limit = 75;
  for (const ch of line) {
    const b = enc.encode(ch).length;
    if (bytes + b > limit) {
      out.push(cur);
      cur = '';
      bytes = 0;
      limit = 74; // the leading space counts toward 75
    }
    cur += ch;
    bytes += b;
  }
  out.push(cur);
  return out.join('\r\n ');
}

const addDays = (date, n) => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/**
 * events: [{ title, date:'YYYY-MM-DD', time?:'HH:MM', minutes?:60, description?, location?,
 *            remindDaysBefore?:number, weekly?:{ weekday:0-6, count:n } }]
 * All-day unless `time` is given. Times are floating (shown in the viewer's own timezone setting).
 */
export function buildIcs(events, { now = new Date(), name = 'SecretSantaFest' } = {}) {
  const list = events.filter((e) => e.title && /^\d{4}-\d{2}-\d{2}$/.test(e.date || ''));
  if (!list.length) return { ok: false, error: 'Add at least one event with a date.' };
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', `PRODID:-//${name}//EN`, 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  list.forEach((e, i) => {
    L.push('BEGIN:VEVENT', `UID:${i}-${ymd(e.date)}-${(e.title || '').length}@secretsantafest`, `DTSTAMP:${stampOf(now)}`);
    if (e.time && /^\d{1,2}:\d{2}$/.test(e.time)) {
      const [h, m] = e.time.split(':').map(Number);
      const hh = String(h).padStart(2, '0');
      const mm = String(m).padStart(2, '0');
      L.push(`DTSTART:${ymd(e.date)}T${hh}${mm}00`, `DURATION:PT${Math.max(1, Math.trunc(e.minutes) || 60)}M`);
    } else {
      L.push(`DTSTART;VALUE=DATE:${ymd(e.date)}`, `DTEND;VALUE=DATE:${ymd(addDays(e.date, 1))}`);
    }
    L.push(`SUMMARY:${esc(e.title)}`);
    if (e.description) L.push(`DESCRIPTION:${esc(e.description)}`);
    if (e.location) L.push(`LOCATION:${esc(e.location)}`);
    if (e.weekly) L.push(`RRULE:FREQ=WEEKLY;BYDAY=${DAYS[e.weekly.weekday]};COUNT=${Math.max(1, Math.trunc(e.weekly.count) || 1)}`);
    if (Number.isFinite(+e.remindDaysBefore) && e.remindDaysBefore !== '' && e.remindDaysBefore !== null && e.remindDaysBefore !== undefined) {
      L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(e.title)}`, `TRIGGER:-P${Math.max(0, Math.trunc(e.remindDaysBefore))}D`, 'END:VALARM');
    }
    L.push('END:VEVENT');
  });
  L.push('END:VCALENDAR');
  return { ok: true, text: `${L.map(foldLine).join('\r\n')}\r\n` };
}

/** First date on or after startDate that falls on `weekday` (0=Sun..6=Sat), UTC safe. */
export function firstWeekday(startDate, weekday) {
  const d = new Date(`${startDate}T00:00:00Z`);
  if (isNaN(d)) return null;
  while (d.getUTCDay() !== weekday) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/**
 * "Every Monday pick a facilitator": a fair rotation of people over weekly dates, as a roster and an
 * .ics where each date has the facilitator in its title.
 */
export function recurringPlan(people, { title = 'Facilitator', weekday = 1, startDate, count = 8, time = '', minutes = 30 } = {}) {
  if (!startDate) return { ok: false, error: 'Choose a start date.' };
  const first = firstWeekday(startDate, Math.trunc(+weekday));
  const r = rotation(people, { slots: count, perSlot: 1, startDate: first, stepDays: 7 });
  if (!r.ok) return r;
  const events = r.rows.map((row) => ({
    title: `${title}: ${row.people[0].name}`,
    date: row.date,
    time: time || undefined,
    minutes,
    remindDaysBefore: 1,
  }));
  const ics = buildIcs(events);
  return { ok: true, rows: r.rows, ics: ics.text, canonical: r.canonical };
}

// ---------- saved groups (injectable storage, so it can be tested without a browser) ----------
const KEY = 'ssf-groups';
const FIELDS = ['name', 'email', 'phone', 'team', 'location', 'manager', 'wishlist'];

function readAll(store) {
  try {
    const v = JSON.parse(store.getItem(KEY) || '{}');
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch {
    return {};
  }
}

export function listGroups(store) {
  return Object.entries(readAll(store))
    .map(([name, g]) => ({ name, count: g.people?.length ?? 0, updated: g.updated || '' }))
    .sort((a, b) => (a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1));
}

export function getGroup(store, name) {
  const g = readAll(store)[name];
  return g?.people ? g.people.map((p, i) => ({ id: String(i + 1), ...p })) : null;
}

export function saveGroup(store, name, people, now = new Date(), clearAfter = '') {
  const n = String(name ?? '').trim().slice(0, 60);
  if (!n) return { ok: false, error: 'Give the group a name.' };
  const clean = people
    .filter((p) => String(p.name ?? '').trim())
    .map((p) => Object.fromEntries(FIELDS.map((f) => [f, String(p[f] ?? '').trim()])));
  if (!clean.length) return { ok: false, error: 'Add some people first.' };
  const all = readAll(store);
  if (!(n in all) && Object.keys(all).length >= 50) return { ok: false, error: 'You can save up to 50 groups. Delete one first.' };
  all[n] = { people: clean, updated: now.toISOString(), ...(/^\d{4}-\d{2}-\d{2}$/.test(String(clearAfter)) ? { clearAfter: String(clearAfter) } : {}) };
  try {
    store.setItem(KEY, JSON.stringify(all));
  } catch {
    return { ok: false, error: 'This browser would not save the group (storage is blocked or full).' };
  }
  return { ok: true, count: clean.length };
}

export function deleteGroup(store, name) {
  const all = readAll(store);
  delete all[name];
  store.setItem(KEY, JSON.stringify(all));
}
export const wipeGroups = (store) => store.removeItem(KEY);

// ---------- one-click starter templates ----------
export const STARTERS = [
  { id: 'office-santa', icon: '\u{1F385}', name: 'Office Secret Santa', desc: 'Skip teammates, rupee budget, Christmas theme.', mode: 'santa', theme: 'christmas', rules: { sameTeam: true }, event: { name: 'Office Secret Santa', budget: 500 } },
  { id: 'diwali-swap', icon: '\u{1FA94}', name: 'Diwali gift swap', desc: 'Secret gift exchange with a Diwali reveal.', mode: 'santa', theme: 'diwali', rules: {}, event: { name: 'Diwali Gift Swap', budget: 500 } },
  { id: 'standup-order', icon: '\u{1F5E3}\uFE0F', name: 'Standup order', desc: 'Random speaking order for the daily standup.', mode: 'tools', tool: 'order', title: 'Daily standup' },
  { id: 'weekly-presenter', icon: '\u{1F4C5}', name: 'Weekly presenter', desc: 'Fair weekly rotation, nobody repeats until all have gone.', mode: 'tools', tool: 'rotation', title: 'Weekly presenter', opts: { slots: 12, perSlot: 1, stepDays: 7 } },
  { id: 'hackathon-teams', icon: '\u{1F4BB}', name: 'Hackathon teams', desc: 'Teams of 4 mixing departments.', mode: 'tools', tool: 'groups', title: 'Hackathon teams', opts: { mode: 'size', value: 4, balanceBy: 'team' } },
  { id: 'classroom-groups', icon: '\u{1F393}', name: 'Classroom groups', desc: 'Split a class into balanced groups.', mode: 'tools', tool: 'groups', title: 'Class groups', opts: { mode: 'count', value: 5 } },
  { id: 'team-games', icon: '🎯', name: 'Team games', desc: 'Split everyone into balanced teams for games and contests.', mode: 'tools', tool: 'groups', title: 'Team games', opts: { mode: 'count', value: 4, balanceBy: 'team' } },
  { id: 'white-elephant', icon: '\u{1F418}', name: 'White elephant', desc: 'Random turn order and the steal rules for a gift swap.', mode: 'tools', tool: 'whiteelephant', title: 'White elephant', opts: { maxSteals: 3 } },
  { id: 'lucky-draw', icon: '\u{1F39F}\uFE0F', name: 'Lucky draw', desc: 'Pick winners live on a big screen.', mode: 'tools', tool: 'raffle', title: 'Lucky draw', opts: { winners: 3 } },
  { id: 'buddy-pairs', icon: '\u{1F91D}', name: 'Buddy pairs', desc: 'Pair people across teams.', mode: 'tools', tool: 'pairs', title: 'Buddy pairs', opts: { kind: 'buddy', mixBy: 'team' } },
];

// ---------- embed and quick links ----------
export function quickLink(base, tool) {
  return `${String(base).replace(/\/$/, '')}/#start=${encodeURIComponent(tool)}`;
}

export function embedCode(base, tool, { height = 720 } = {}) {
  const b = String(base).replace(/\/$/, '');
  const h = Math.min(Math.max(Math.trunc(+height) || 720, 400), 1600);
  return `<iframe src="${b}/?embed=1#start=${encodeURIComponent(tool)}" title="SecretSantaFest" width="100%" height="${h}" style="border:1px solid #ecdcd0;border-radius:12px" loading="lazy" referrerpolicy="no-referrer"></iframe>`;
}

/** Parse "#start=santa|order|..." from a hash. Returns the id or null. */
export function parseStart(hash) {
  const m = /(?:^#?|&)start=([\w-]+)/.exec(String(hash ?? ''));
  return m ? m[1] : null;
}
