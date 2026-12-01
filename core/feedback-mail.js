// Feedback form helpers shared by the browser form and the server function (kept pure so they are unit-tested).
export const MAX_MESSAGE = 1500;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Validate and clean what the form sent. Returns { rating, message, email, page } or { error }. */
export function cleanFeedback(body) {
  const b = body && typeof body === 'object' ? body : {};
  const message = String(b.message ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, ' ').trim();
  if (message.length < 3) return { error: 'Please write a few words.' };
  if (message.length > MAX_MESSAGE) return { error: `Please keep it under ${MAX_MESSAGE} characters.` };
  const r = Math.round(Number(b.rating));
  const rating = r >= 1 && r <= 5 ? r : 0;
  const e = String(b.email ?? '').trim();
  if (e && (!EMAIL_RE.test(e) || e.length > 200)) return { error: 'That email address does not look right.' };
  const page = typeof b.page === 'string' && /^\/[A-Za-z0-9\-_/]{0,80}$/.test(b.page) ? b.page : '/';
  return { rating, message, email: e, page };
}

/** The Resend API payload for one feedback message (plain text only, so nothing can be injected). */
export function buildResendPayload({ from, to, feedback }) {
  const { rating, message, email, page } = feedback;
  return {
    from,
    to: [to],
    ...(email ? { reply_to: email } : {}),
    subject: `SecretSantaFest feedback${rating ? ` (${rating}/5)` : ''}`,
    text: [`Rating: ${rating ? rating + '/5' : 'not given'}`, `From: ${email || 'anonymous'}`, `Page: ${page}`, '', message].join('\n'),
  };
}
