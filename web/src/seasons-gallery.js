// Preview of every festive look in the yearly calendar. Open /seasons/ to see them live.
import { SEASONS, seasonFor } from '../../core/season.js';
import { STARTERS } from '../../core/growth.js';
import { festiveHtml } from './festive.js';

document.documentElement.dataset.season = 'preview'; // keeps banners visible without applying a theme

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// When each look appears (the Diwali date moves each year, so its window is described, not fixed).
const WHEN = {
  newyear: '1-6 Jan and 26-31 Dec',
  harvest: '7-20 Jan',
  republic: '21-31 Jan',
  valentine: 'February',
  holi: 'March',
  ugadi: 'April',
  summer: 'May and June',
  monsoon: 'July',
  independence: 'August',
  ganesh: 'September',
  navratri: 'October',
  diwali: '14 days before to 3 days after Diwali (Oct or Nov)',
  yearend: 'November',
  christmas: '1-25 December',
};
const ORDER = ['newyear', 'harvest', 'republic', 'valentine', 'holi', 'ugadi', 'summer', 'monsoon', 'independence', 'ganesh', 'navratri', 'diwali', 'yearend', 'christmas'];
const today = seasonFor(new Date());
const KEY = 'ssf-season-review';
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const save = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* ignore */ } };

const tile = (key) => {
  const se = SEASONS[key];
  const t = se.tokens;
  const st = STARTERS.find((x) => x.id === se.starter);
  return `<article class="tile" style="--primary:${t.primary};--accent:${t.accent};--bg:${t.bg};--line:${t.line}">
    <header class="tile-head"><div><h3>${esc(se.name)}</h3><span class="muted">${esc(WHEN[key])}</span></div>${key === today ? '<b class="now">Showing today</b>' : ''}</header>
    ${festiveHtml({ decor: se.decor, greeting: se.greeting, tagline: se.tagline, cta: st ? { id: st.id, label: `Start: ${st.name}` } : null }, esc)}
    <div class="sample">
      <button class="primary small" type="button">Run the draw</button>
      <span class="stat ok"><b>24</b> people ready</span>
      <span class="chip-sample" style="background:${t.accent}"></span>
      <a class="small" href="/?season=${key}">Open the app in this look &rarr;</a>
      <label class="review"><input type="checkbox" data-ok="${key}"> Checked and approved</label>
    </div>
  </article>`;
};

document.getElementById('gallery').innerHTML = `
  <section class="hero" style="padding-bottom:6px">
    <h1>Festive calendar</h1>
    <p>The app picks one of these looks automatically from the visitor's own date, and shows that festival's greeting. Nothing to switch by hand. Today the site would show: <strong>${esc(SEASONS[today].name)}</strong>.</p>
  </section>
  <div class="tiles">${ORDER.map(tile).join('')}</div>
  <p class="muted" style="margin:18px 0 30px">Visitors can turn the festive look off with the "Festive look" switch in the footer, which gives the plain red look with the Santa cap. Preview any look in the real app by adding <code>?season=holi</code> (or any festival key) to the address.</p>`;

const review = load();
const bar = document.createElement('div');
bar.className = 'review-bar';
bar.innerHTML = '<strong id="rv-count"></strong><button type="button" id="rv-copy">Copy list of what is left</button><button type="button" id="rv-reset">Clear ticks</button>';
document.getElementById('gallery').prepend(bar);
const boxes = [...document.querySelectorAll('[data-ok]')];
const refresh = () => {
  const done = boxes.filter((b) => b.checked).length;
  document.getElementById('rv-count').textContent = done === boxes.length ? 'All ' + boxes.length + ' looks approved. Ready to finalise.' : done + ' of ' + boxes.length + ' looks approved';
  boxes.forEach((b) => b.closest('.tile').classList.toggle('approved', b.checked));
};
boxes.forEach((b) => { b.checked = !!review[b.dataset.ok]; b.addEventListener('change', () => { review[b.dataset.ok] = b.checked; save(review); refresh(); }); });
document.getElementById('rv-reset').onclick = () => { boxes.forEach((b) => { b.checked = false; delete review[b.dataset.ok]; }); save(review); refresh(); };
document.getElementById('rv-copy').onclick = async (e) => {
  const left = boxes.filter((b) => !b.checked).map((b) => SEASONS[b.dataset.ok].name).join(', ') || 'none';
  try { await navigator.clipboard.writeText('Not yet approved: ' + left); e.target.textContent = 'Copied'; } catch { e.target.textContent = left; }
};
refresh();
