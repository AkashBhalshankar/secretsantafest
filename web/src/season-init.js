// Applies the month's festival look to the page: html[data-season] plus the accent CSS variables.
// Imported by every page. Order of precedence: ?season=holi in the URL (for previews), the visitor's
// own on/off switch (off = the plain red look with the cap), then today's date. Colors live in core/season.js (single source).
import { seasonFor, isSeason, SEASONS } from '../../core/season.js';

const pref = () => { try { return localStorage.getItem('ssf-season-look'); } catch { return null; } };
const VARS = { primary: '--primary', accent: '--accent', bg: '--bg', line: '--line' };

export function activeSeason() {
  const q = new URLSearchParams(location.search).get('season');
  if (isSeason(q)) return q;
  if (pref() === 'off') return 'corporate';
  return seasonFor(new Date());
}

export function applySeason() {
  const key = activeSeason();
  const root = document.documentElement;
  root.dataset.season = key;
  const tokens = SEASONS[key].tokens;
  for (const [k, v] of Object.entries(VARS)) {
    if (tokens) root.style.setProperty(v, tokens[k]);
    else root.style.removeProperty(v);
  }
  const label = document.getElementById('season-name');
  if (label) label.textContent = tokens ? ` (${SEASONS[key].name})` : '';
}

applySeason();

const toggle = document.getElementById('season-toggle');
if (toggle) {
  toggle.checked = pref() !== 'off';
  toggle.addEventListener('change', () => {
    try { localStorage.setItem('ssf-season-look', toggle.checked ? 'on' : 'off'); } catch { /* blocked storage: still applies for this visit */ }
    applySeason();
    window.dispatchEvent(new Event('season-change'));
  });
}
