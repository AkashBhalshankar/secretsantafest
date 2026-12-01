// The text people receive, built in one place so WhatsApp, email and the mail-merge file all agree.
import { t } from './i18n.js';
import { mailtoUrl } from './organizer.js';

/** The private-link message (WhatsApp text and email body), in the event's language. */
export function shareText(lang, { name, event = '', budget = '', link }) {
  const ev = String(event).trim();
  const b = String(budget).trim();
  return [t(lang, ev ? 'waMsgEvent' : 'waMsg', { name, event: ev, link }), b ? t(lang, 'waBudget', { budget: b }) : ''].filter(Boolean).join(' ');
}

export function mailSubject(lang, event = '') {
  const ev = String(event).trim();
  return t(lang, ev ? 'mailSubjectEvent' : 'mailSubject', { event: ev });
}

const fmtDay = (iso) => {
  const d = new Date(String(iso) + 'T00:00:00Z');
  return Number.isNaN(d.getTime()) ? String(iso) : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
};

/** The email body: greeting, the private link on its own line, a short details list and an optional sign-off. */
export function emailBody(lang, { name, event = '', budget = '', date = '', giftBy = '', link, sender = '' }) {
  const ev = String(event).trim();
  const first = String(name || '').trim().split(/\s+/)[0];
  const details = [
    String(budget).trim() ? t(lang, 'mBudget', { budget: String(budget).trim() }) : '',
    date ? t(lang, 'mDate', { date: fmtDay(date) }) : '',
    giftBy ? t(lang, 'mGiftBy', { date: fmtDay(giftBy) }) : '',
  ].filter(Boolean);
  const who = String(sender).trim();
  return [
    t(lang, 'mHi', { name: first }),
    '',
    t(lang, ev ? 'mReadyEvent' : 'mReady', { event: ev }),
    '',
    t(lang, 'mOpen'),
    link,
    ...(details.length ? ['', t(lang, 'mDetails'), ...details.map((d) => '- ' + d)] : []),
    '',
    t(lang, 'mKeep'),
    ...(who ? ['', t(lang, 'mThanks'), who] : []),
  ].join('\n');
}

/** mailto: link that opens the organizer's own mail app, addressed to the person if we know their email. */
export function mailLink(lang, person, link, { event = '', budget = '', date = '', giftBy = '', sender = '' } = {}) {
  return mailtoUrl(person.email || '', mailSubject(lang, event), emailBody(lang, { name: person.name, event, budget, date, giftBy, link, sender }));
}

const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;

/**
 * Mail-merge CSV (Outlook, Gmail add-ons, Excel): one row per person with ready-made Subject and Message
 * columns. When hide is true the giftee column is left out so the organizer never sees pairs.
 */
export function mailMergeCsv(pairs, links, { lang = 'en', event = '', budget = '', date = '', giftBy = '', sender = '', hide = false } = {}) {
  const head = ['Name', 'Email', 'WhatsApp', ...(hide ? [] : ['Gifts to']), 'Subject', 'Message', 'Link'];
  const rows = pairs.map((p, i) => [
    p.giver.name,
    p.giver.email,
    p.giver.phone,
    ...(hide ? [] : [p.giftee.name]),
    mailSubject(lang, event),
    emailBody(lang, { name: p.giver.name, event, budget, date, giftBy, link: links[i], sender }),
    links[i],
  ]);
  return [head, ...rows].map((r) => r.map(q).join(',')).join('\r\n');
}

/** Compose link for the chosen mail service. 'default' opens the computer's mail app; 'gmail' and 'outlook' open the web composer. */
export function composeUrl(kind, to, subject, body) {
  const e = encodeURIComponent;
  if (kind === 'gmail') return `https://mail.google.com/mail/?view=cm&fs=1&to=${e(to || '')}&su=${e(subject)}&body=${e(body)}`;
  if (kind === 'outlook') return `https://outlook.office.com/mail/deeplink/compose?to=${e(to || '')}&subject=${e(subject)}&body=${e(body)}`;
  return mailtoUrl(to, subject, body);
}
