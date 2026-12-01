// Pure helpers for the extension (no chrome.* calls), so they can be unit tested in Node.
import { cleanName } from '../core/detect.js';

const BULLET = /^\s*(?:[-*•●◦]|\d{1,3}[.)])\s+/;

/** Split pasted/selected text into unique, cleaned names (newline, comma, semicolon, tab). */
export function parseNames(text) {
  const seen = new Set();
  const out = [];
  for (const raw of String(text ?? '').split(/[\r\n;\t]+|,(?=\s*\S)/)) {
    const name = cleanName(raw.replace(BULLET, ''));
    const k = name.toLowerCase();
    if (!name || name.length > 80 || /@|https?:\/\//i.test(name) || seen.has(k)) continue;
    seen.add(k);
    out.push(name);
  }
  return out;
}

export function mergeNames(existing, incoming) {
  return parseNames([...existing, ...incoming].join('\n'));
}

const ymd = (s) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s ?? ''));
  return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : null;
};

/** Whole days from today (local date) to a YYYY-MM-DD date. Negative = in the past, null = no date. */
export function daysLeft(dateStr, now = new Date()) {
  const t = ymd(dateStr);
  if (t === null) return null;
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((t - today) / 86400000);
}

/** Short text for the toolbar badge (Chrome shows about 4 characters). */
export function badgeText(days, count = 0) {
  if (days !== null && days >= 0) return days === 0 ? 'NOW' : `${Math.min(days, 99)}d`;
  return count > 0 ? String(Math.min(count, 999)) : '';
}

const weekday = (dateStr) => new Date(`${dateStr}T00:00:00Z`).toLocaleDateString('en-IN', { weekday: 'long', timeZone: 'UTC' });

/**
 * The reminder due today, if any. `id` is stable per event day so the caller can
 * remember it and never notify twice.
 */
export function reminderFor(event, now = new Date()) {
  if (!event?.remind) return null;
  const name = event.name?.trim() || 'Secret Santa';
  const gift = daysLeft(event.giftBy, now);
  if (gift === 2) return { id: `gift2-${event.giftBy}`, title: 'Buy your gift', message: `Buy your Secret Santa gift by ${weekday(event.giftBy)}.` };
  if (gift === 0) return { id: `gift0-${event.giftBy}`, title: 'Gift deadline today', message: `Today is the gift deadline for ${name}.` };
  const reveal = daysLeft(event.date, now);
  if (reveal === 1) return { id: `reveal1-${event.date}`, title: name, message: `${name} reveal is tomorrow. Wrap your gift!` };
  if (reveal === 0) return { id: `reveal0-${event.date}`, title: name, message: `${name} reveal is today. Have fun!` };
  return null;
}
