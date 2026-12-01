// Privacy-first analytics (Plausible). Off unless VITE_PLAUSIBLE_DOMAIN is set at build time.
// Rules: never loaded on the reveal page, only the main page. We send counts only:
// one "Draw" event with a group-size bucket. No names, emails, links or fragments.
const domain = import.meta.env.VITE_PLAUSIBLE_DOMAIN;
const host = import.meta.env.VITE_PLAUSIBLE_HOST || 'https://plausible.io';

export function initAnalytics() {
  if (!domain || navigator.doNotTrack === '1') return;
  window.plausible = window.plausible || function (...a) { (window.plausible.q = window.plausible.q || []).push(a); };
  const s = document.createElement('script');
  s.defer = true;
  s.dataset.domain = domain;
  s.src = `${host}/js/script.tagged-events.js`;
  document.head.append(s);
}

const bucket = (n) => (n < 10 ? '3-9' : n < 25 ? '10-24' : n < 100 ? '25-99' : '100+');

export function trackDraw(size) {
  if (!domain || navigator.doNotTrack === '1') return;
  window.plausible?.('Draw', { props: { size: bucket(size) } });
}
