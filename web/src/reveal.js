import { decodeLink } from '../../core/link.js';
import { suggestGifts } from '../../core/gifts.js';
import { t, isLang } from '../../core/i18n.js';

const root = document.getElementById('reveal');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const THEMES = {
  christmas: { scene: '\u{1F385}', svg: true, closed: '\u{1F381}', open: '', title: 'Merry Christmas!', colors: ['#c62828', '#d9a520', '#1b5e3b', '#ffffff'], bg: '#fff8f1' },
  diwali: { scene: '\u{1FA94}', closed: '\u{1F381}', open: '✨', title: 'Happy Diwali!', colors: ['#e65100', '#ffb300', '#6a1b9a', '#fff3e0'], bg: '#fff6e6' },
  newyear: { scene: '\u{1F386}', closed: '\u{1F381}', open: '\u{1F973}', title: 'Happy New Year!', colors: ['#5e35b1', '#ffd54f', '#00acc1', '#ffffff'], bg: '#f3f0ff' },
  corporate: { scene: '\u{1F91D}', closed: '\u{1F381}', open: '\u{1F31F}', title: 'Team Secret Santa', colors: ['#1f4fd8', '#0e7490', '#14532d', '#ffffff'], bg: '#f4f6fa' },
};

function fmtDate(d) {
  if (!d) return '';
  const dt = new Date(d);
  return isNaN(dt) ? d : dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function showError() {
  const guess = (navigator.language || 'en').slice(0, 2);
  const lang = isLang(guess) ? guess : 'en';
  root.innerHTML = `
    <div class="card">
      <div class="gift">&#128565;</div>
      <h2>${esc(t(lang, 'brokenTitle'))}</h2>
      <p class="muted">${esc(t(lang, 'brokenText'))}</p>
    </div>`;
}

async function shareCard(theme, eventName, lang) {
  const T = THEMES[theme];
  const c = document.createElement('canvas');
  c.width = c.height = 1080;
  const g = c.getContext('2d');
  g.fillStyle = T.bg;
  g.fillRect(0, 0, 1080, 1080);
  g.fillStyle = T.colors[0];
  g.fillRect(0, 0, 1080, 28);
  g.fillRect(0, 1052, 1080, 28);
  g.textAlign = 'center';
  g.font = '300px serif';
  g.fillText(T.closed, 540, 470);
  g.fillStyle = '#2a1b1b';
  g.font = '800 82px system-ui, sans-serif';
  g.fillText(t(lang, 'cardTitle'), 540, 660);
  g.font = '500 48px system-ui, sans-serif';
  g.fillStyle = '#6b5a5a';
  g.fillText(eventName || T.title, 540, 740);
  g.fillText(t(lang, 'cardSub'), 540, 810);
  g.font = '600 38px system-ui, sans-serif';
  g.fillStyle = T.colors[0];
  g.fillText('Made with SecretSantaFest', 540, 990);
  const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
  const file = new File([blob], 'secret-santa.png', { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], text: `${t(lang, 'cardTitle')} \u{1F381}` }); return; } catch { /* cancelled, fall back to download */ }
  }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'secret-santa.png' });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function bindGuide(data, lang) {
  const box = document.getElementById('guide');
  box.innerHTML = `<button id="g-open">&#127775; ${esc(t(lang, 'aiBtn'))}</button>`;
  document.getElementById('g-open').addEventListener('click', () => {
    box.innerHTML = `
      <div class="field"><label for="g-text">What does ${esc(data.giftee)} like? (1 to 3 lines)</label>
        <textarea id="g-text" maxlength="300" placeholder="Loves trekking, filter coffee and sci-fi books."></textarea></div>
      <p class="muted">Ideas are picked on your device from a built-in list. Nothing you type is sent anywhere.</p>
      <button class="primary" id="g-go">Get 5 ideas</button><div id="g-out"></div>`;
    document.getElementById('g-go').addEventListener('click', async () => {
      const out = document.getElementById('g-out');
      const interest = document.getElementById('g-text').value.trim();
      if (interest.length < 3) { out.innerHTML = '<p class="muted">Add a few words about their interests.</p>'; return; }
      const ideas = suggestGifts(interest, data.budget);
      out.innerHTML = `<ul class="ideas">${ideas.map((i) => `<li><strong>${esc(i.title)}</strong> <span class="muted">~₹${i.price}</span><br><span class="muted">${esc(i.why)}</span><br><a href="${esc(i.amazon)}" target="_blank" rel="noopener noreferrer">Amazon.in</a> &middot; <a href="${esc(i.flipkart)}" target="_blank" rel="noopener noreferrer">Flipkart</a></li>`).join('')}</ul>`;
    });
  });
}

async function init() {
  let data;
  try {
    data = await decodeLink(location.hash.slice(1));
  } catch {
    return showError();
  }
  const theme = THEMES[data.theme] ? data.theme : 'christmas';
  const T = THEMES[theme];
  const lang = isLang(data.lang) ? data.lang : 'en';
  document.documentElement.lang = lang;
  document.documentElement.dataset.theme = theme === 'newyear' ? 'newyear' : theme;
  root.innerHTML = `
    <div class="card">
      <div class="scene" aria-hidden="true">${T.scene}</div>
      <p class="muted">${esc(t(lang, data.event ? 'greetEvent' : 'greet', { name: data.giver, event: data.event }))}</p>
      <div class="gift" id="gift" role="button" tabindex="0" aria-label="Open your gift">${T.closed}</div>
      <p class="muted" id="hint">${esc(t(lang, 'tap'))}</p>
      <div id="result"></div>
    </div>
    <p class="muted">${esc(t(lang, 'secret'))} Made with <a href="/">SecretSantaFest</a>.</p>`;
  const gift = document.getElementById('gift');
  const FALL = { christmas: '#cfe2f6', diwali: '#f5b942', newyear: '#c9b6f0' }[theme];
  if (FALL && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const layer = document.createElement('div');
    layer.className = 'fall';
    layer.setAttribute('aria-hidden', 'true');
    layer.innerHTML = Array.from({ length: 22 }, () => {
      const size = 4 + Math.random() * 7;
      return `<i style="left:${(Math.random() * 100).toFixed(1)}%;width:${size.toFixed(1)}px;height:${size.toFixed(1)}px;animation-duration:${(6 + Math.random() * 7).toFixed(1)}s;animation-delay:-${(Math.random() * 12).toFixed(1)}s;background:${FALL}"></i>`;
    }).join('');
    document.querySelector('.reveal .card').prepend(layer);
    const page = document.createElement('div');
    page.className = 'fall page-fall';
    page.setAttribute('aria-hidden', 'true');
    const PAGE = { christmas: '#ffffff', diwali: '#f5b942', newyear: '#ffffff' }[theme];
    page.innerHTML = Array.from({ length: 36 }, () => {
      const size = 5 + Math.random() * 9;
      return `<i style="left:${(Math.random() * 100).toFixed(1)}%;width:${size.toFixed(1)}px;height:${size.toFixed(1)}px;animation-duration:${(8 + Math.random() * 9).toFixed(1)}s;animation-delay:-${(Math.random() * 16).toFixed(1)}s;background:${PAGE}"></i>`;
    }).join('');
    document.body.prepend(page);
  }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const open = () => {
    if (gift.dataset.done) return;
    gift.dataset.done = '1';
    gift.classList.add('shake');
    document.querySelector('.scene')?.classList.add('hop');
    document.getElementById('hint').textContent = t(lang, 'drum');
    setTimeout(async () => {
      if (T.svg) gift.classList.add('opened'); else gift.textContent = T.open;
      document.getElementById('hint').remove();
      const rows = [];
      if (data.budget) rows.push([esc(t(lang, 'budget')), `₹${esc(data.budget)}`]);
      if (data.date) rows.push([esc(t(lang, 'date')), esc(fmtDate(data.date))]);
      if (data.notes) rows.push([esc(t(lang, 'notes')), esc(data.notes)]);
      if (data.wishlist) rows.push([esc(t(lang, 'wishlist', { name: data.giftee })), esc(data.wishlist)]);
      document.getElementById('result').innerHTML = `
        <p class="muted">${esc(t(lang, 'youAre'))}</p>
        <div class="giftee" id="giftee" aria-label="${esc(data.giftee)}">${esc(reduce ? data.giftee : '')}</div>
        <div id="after" class="after" hidden>
          <p class="shh">${esc(t(lang, 'shh'))}</p>
          ${rows.length ? `<dl class="kv">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>` : ''}
          <div class="actions" style="justify-content:center"><button id="share">${esc(t(lang, 'share'))}</button></div>
          <div id="guide" style="margin-top:14px"></div>
        </div>`;
      const finish = async () => {
        document.getElementById('giftee').textContent = data.giftee;
        const after = document.getElementById('after');
        after.hidden = false;
        document.getElementById('share').addEventListener('click', () => shareCard(theme, data.event, lang));
        bindGuide(data, lang);
        if (!reduce) {
          const confetti = (await import('canvas-confetti')).default;
          const burst = (o) => confetti({ colors: T.colors, particleCount: 80, spread: 70, ...o });
          burst({ origin: { x: 0.2, y: 0.7 }, angle: 60 });
          burst({ origin: { x: 0.8, y: 0.7 }, angle: 120 });
          setTimeout(() => burst({ origin: { x: 0.5, y: 0.5 }, spread: 120, particleCount: 120 }), 300);
        }
      };
      if (reduce) { await finish(); return; }
      // Letters spin and settle one by one, left to right.
      const el = document.getElementById('giftee');
      const name = [...data.giftee];
      const L = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
      const start = performance.now();
      const total = 1300;
      const tick = () => {
        const p = (performance.now() - start) / total;
        if (p >= 1) { finish(); return; }
        const settled = Math.floor(p * name.length);
        el.textContent = name.map((c, k) => (k <= settled - 1 || c === ' ' ? c : L[Math.floor(Math.random() * 26)])).join('');
        requestAnimationFrame(tick);
      };
      tick();
    }, reduce ? 0 : 1100);
  };
  gift.addEventListener('click', open);
  gift.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') open(); });
}
init();
if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
