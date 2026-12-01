// Feedback link from build-time config. No backend and no page data is ever added to it.
// url   : an https:// link to your form (Google Forms, Typeform, ...), used as-is.
// email : used only when no url is set, opens the visitor's mail app with a short template.
export function feedbackHref({ url = '', email = '' } = {}) {
  const u = String(url).trim();
  if (/^https:\/\/[^\s]+$/i.test(u)) return u;
  const e = String(email).trim();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) {
    const subject = 'SecretSantaFest feedback';
    const body = 'What worked well?\n\nWhat was confusing?\n\nGroup size and event type (optional):\n';
    return `mailto:${e}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }
  return null;
}
