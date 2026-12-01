// Feedback form and the optional "buy me a coffee" pop-up.
import QRCode from 'qrcode';
import { DEFAULT_UPI } from './site-config.js';

const REAL_UPI = (import.meta.env.VITE_UPI_ID || DEFAULT_UPI).trim();
const PREVIEW = import.meta.env.DEV && !REAL_UPI; // npm run dev without a UPI ID: show a marked preview
const UPI = REAL_UPI || (PREVIEW ? 'your-upi-id@bank' : '');
const COFFEE_URL = (import.meta.env.VITE_COFFEE_URL || '').trim();
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const CUP = '<svg viewBox="0 0 48 48" width="36" height="36" aria-hidden="true"><g class="steam" fill="none" stroke="#c8830a" stroke-width="2" stroke-linecap="round"><path d="M16 12c-2-3 2-4 0-8"/><path d="M24 12c-2-3 2-4 0-8"/><path d="M32 12c-2-3 2-4 0-8"/></g><path d="M8 18h28v10a12 12 0 0 1-12 12h-4A12 12 0 0 1 8 28z" fill="#fff" stroke="#8a5a1a" stroke-width="2.4"/><path d="M36 21h3a5 5 0 0 1 0 10h-4" fill="none" stroke="#8a5a1a" stroke-width="2.4"/><path d="M12 22h20v6a8 8 0 0 1-8 8h-4a8 8 0 0 1-8-8z" fill="#c8830a"/></svg>';

function overlay(html, onClose) {
  const o = document.createElement('div');
  o.className = 'dlg-back';
  o.innerHTML = `<div class="dlg" role="dialog" aria-modal="true">${html}</div>`;
  const close = () => { o.remove(); document.removeEventListener('keydown', key); onClose?.(); };
  const key = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', key);
  o.addEventListener('click', (e) => { if (e.target === o) close(); });
  document.body.appendChild(o);
  o.querySelector('[data-close]')?.addEventListener('click', close);
  return { o, close };
}

// ---------------- feedback form ----------------
export function openFeedback() {
  if (document.querySelector('.dlg-back')) return;
  const { o, close } = overlay(`
    <button class="dlg-x ghost" data-close aria-label="Close">&#10005;</button>
    <h2>Tell us what you think</h2>
    <p class="muted">What worked, what was confusing, what is missing? It goes straight to the maker.</p>
    <form id="fb-form" novalidate>
      <div class="field"><label id="fb-r-l">How was it?</label>
        <div class="rate" role="radiogroup" aria-labelledby="fb-r-l">${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="rate-b" data-r="${n}" role="radio" aria-checked="false" aria-label="${n} out of 5">${n}</button>`).join('')}</div></div>
      <div class="field"><label for="fb-msg">Your feedback</label><textarea id="fb-msg" maxlength="1500" rows="4" placeholder="What should we improve?"></textarea></div>
      <div class="field"><label for="fb-mail">Your email (optional, only if you want a reply)</label><input id="fb-mail" type="email" autocomplete="email" placeholder="you@company.com"></div>
      <div class="hp" aria-hidden="true"><label>Website<input id="fb-hp" tabindex="-1" autocomplete="off"></label></div>
      <div id="fb-out" role="status"></div>
      <div class="actions"><button class="primary" id="fb-send" type="submit">Send feedback</button><button type="button" class="ghost" data-close>Cancel</button></div>
      <p class="muted" style="margin-top:10px">Only what you type here is sent. Never your list or your links.</p>
    </form>`);
  let rating = 0;
  o.querySelectorAll('.rate-b').forEach((b) => b.addEventListener('click', () => {
    rating = +b.dataset.r;
    o.querySelectorAll('.rate-b').forEach((x) => { const on = +x.dataset.r <= rating; x.classList.toggle('on', on); x.setAttribute('aria-checked', String(+x.dataset.r === rating)); });
  }));
  const out = o.querySelector('#fb-out');
  o.querySelector('#fb-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const message = o.querySelector('#fb-msg').value.trim();
    if (message.length < 3) { out.innerHTML = '<div class="notice err">Please write a few words.</div>'; return; }
    const btn = o.querySelector('#fb-send');
    btn.disabled = true;
    out.innerHTML = '<p class="muted">Sending...</p>';
    try {
      const r = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        referrerPolicy: 'no-referrer',
        body: JSON.stringify({ rating, message, email: o.querySelector('#fb-mail').value.trim(), website: o.querySelector('#fb-hp').value, page: location.pathname }),
      });
      const j = await r.json().catch(() => null);
      if (!r.ok || !j?.ok) throw new Error(j?.error || 'We could not send that just now. Please try again later.');
      o.querySelector('.dlg').innerHTML = '<h2>Thank you</h2><p>Your feedback was sent. It really helps.</p><div class="actions"><button class="primary" data-close2>Close</button></div>';
      o.querySelector('[data-close2]').addEventListener('click', close);
    } catch (err) {
      out.innerHTML = `<div class="notice err">${esc(err.message)}</div>`;
      btn.disabled = false;
    }
  });
  o.querySelector('#fb-msg').focus();
}

// ---------------- buy me a coffee ----------------
const upiLink = (amount) => `upi://pay?pa=${encodeURIComponent(UPI)}&pn=${encodeURIComponent('Akash Bhalshankar')}&cu=INR&tn=${encodeURIComponent('SecretSantaFest coffee')}${amount ? `&am=${amount}` : ''}`;

export function openCoffee() {
  if (COFFEE_URL && !UPI) { window.open(COFFEE_URL, '_blank', 'noopener'); return; }
  const { o } = overlay(`
    <button class="dlg-x ghost" data-close aria-label="Close">&#10005;</button>
    <div class="coffee-head">${CUP}<h2>Buy me a coffee</h2></div>
    <p>SecretSantaFest is free for everyone. If it saved you time, a coffee helps keep it going. No pressure at all.</p>
    <div class="chips" id="cf-amt">${[50, 100, 200].map((n) => `<span class="chip" data-a="${n}" role="button" tabindex="0">&#8377;${n}</span>`).join('')}<span class="chip on" data-a="0" role="button" tabindex="0">Any amount</span></div>
    <div class="qr-box"><img id="cf-qr" alt="UPI QR code" width="200" height="200"></div>
    <p class="muted" style="text-align:center">Scan with any UPI app, or on a phone:</p>
    <div class="actions" style="justify-content:center"><a class="btn primary" id="cf-pay" href="#">Pay with a UPI app</a></div>
    <p class="muted" style="text-align:center;margin-top:8px">UPI ID: <strong>${esc(UPI)}</strong></p>${PREVIEW ? '<div class="notice">Preview only. Set VITE_UPI_ID in your .env file to show your real UPI ID.</div>' : ''}`);
  const paint = async (a) => {
    const link = upiLink(a);
    o.querySelector('#cf-pay').href = link;
    o.querySelector('#cf-qr').src = await QRCode.toDataURL(link, { margin: 1, width: 400 });
  };
  o.querySelectorAll('#cf-amt .chip').forEach((c) => {
    const pick = () => { o.querySelectorAll('#cf-amt .chip').forEach((x) => x.classList.toggle('on', x === c)); paint(+c.dataset.a); };
    c.addEventListener('click', pick);
    c.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
  });
  paint(0);
}

function showBubble() {
  if (document.querySelector('.coffee-pop')) return;
  const el = document.createElement('div');
  el.className = 'coffee-pop';
  el.innerHTML = `<button class="coffee-main" type="button" aria-label="Buy me a coffee">${CUP}<span><strong>Enjoying this?</strong><br>Buy me a coffee</span></button>`;
  el.querySelector('.coffee-main').addEventListener('click', openCoffee);
  document.body.appendChild(el);
}

/** The coffee card sits at the bottom right on every page of the app, all the time (never on reveal pages or embeds). */
export function initCoffee() {
  if (!UPI && !COFFEE_URL) return;
  if (document.body.classList.contains('embed')) return;
  setTimeout(showBubble, 800);
}

/** Links like /#feedback and /#coffee (used by the browser extension) open the form or the coffee sheet. */
export function openFromHash() {
  const h = location.hash;
  if (h !== '#feedback' && h !== '#coffee') return;
  history.replaceState(null, '', location.pathname + location.search);
  setTimeout(() => (h === '#feedback' ? openFeedback() : openCoffee()), 400);
}
