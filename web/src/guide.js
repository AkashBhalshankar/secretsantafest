// Navigation guide: a short, skippable tour of the screen the user is on.
// Highlights the real controls (steps whose control is not on screen are skipped automatically).
import { guideKey, padRect, placeTip } from './guide-math.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// sel = what to highlight, closest = highlight an ancestor instead (for tiny checkboxes)
const TOURS = {
  import: [
    { sel: '#drop', title: 'Start with your list', text: 'Drop an Excel, CSV, Word or PDF file here, or even a photo of a list. We find the names for you.' },
    { sel: '#paste', title: 'Or paste names', text: 'Type or paste one name per line. You can also paste columns straight from Excel.' },
    { sel: '.more summary', title: 'Templates', text: 'Want a head start? Pick a ready-made setup like Office Secret Santa or Hackathon teams.' },
    { sel: '.modes', title: 'Two tools in one', text: 'Switch to Event tools for random order, groups, pairs, raffles, seating plans and more.' },
  ],
  people: [
    { sel: '.stats', title: 'Quick check', text: 'This is what we found in your file. You need at least 3 people for Secret Santa.' },
    { sel: '.tablewrap', title: 'Fix anything', text: 'Every cell is editable. Correct names, add emails or WhatsApp numbers, or remove rows with the cross.' },
    { sel: '#dedupe', title: 'Clean up', text: 'Removes blank rows and exact duplicates in one click.' },
    { sel: '#save-group', title: 'Save for next time', text: 'Save this list in your browser so you can run another draw in one click. It never leaves your device.' },
    { sel: '#next', title: 'Continue', text: 'When the list looks right, move on to the rules.' },
  ],
  rules: [
    { sel: '.ready-card', title: 'Ready to draw', text: 'A quick checklist. Fill in the event details and the ring completes. Nothing here blocks you.' },
    { sel: '.grid2 .card:first-child', title: 'Rules', text: 'Keep teammates, locations or couples from matching. If the rules make a draw impossible, we tell you which one is the problem.' },
    { sel: '.grid2 .card:nth-child(2)', title: 'Event details', text: 'Set the name, rupee budget, dates, language and how the reveal page should look.' },
    { sel: '#hide', closest: 'label', title: 'Stay surprised', text: 'Tick this if you are taking part yourself. The screen will never show who got whom.' },
    { sel: '#draw', title: 'Run the draw', text: 'Creates a private link for every person. It takes a second.' },
  ],
  share: [
    { sel: '.success', title: 'Done', text: 'Your draw is complete. Each person has their own private link.' },
    { sel: '.tracker', title: 'Track delivery', text: 'Sending a WhatsApp message or copying a link marks that person as sent, so you always know who is left.' },
    { sel: '[data-wa-send]', title: 'Send on WhatsApp', text: 'One tap opens WhatsApp with the message ready, in the language you chose.' },
    { sel: '#csv', title: 'Keep a backup', text: 'Download all links before you close this tab. Nothing is stored on a server, so this is your recovery copy.' },
    { sel: '#hash', title: 'Fairness proof', text: 'Post this code in your group now and share the salt after the reveal. Anyone can verify nothing was changed.' },
  ],
  tools: [
    { sel: '#tool-pick', title: 'Pick a tool', text: 'Order, groups, pairs, raffle, wheel, rosters, certificates and more. All grouped in this list.' },
    { sel: '#t-title', title: 'Name it', text: 'The title appears on your exports and PDFs, and is how "already went" history is remembered.' },
    { sel: '#t-run', title: 'Run it', text: 'Gets a fair random result in one click. Every result comes with a fairness code and can be exported.' },
  ],
};

const SEEN = 'ssf-guide';
const seen = () => { try { return localStorage.getItem(SEEN) === '1'; } catch { return false; } };
export function markGuideSeen() { try { localStorage.setItem(SEEN, '1'); } catch { /* storage blocked */ } }

let active = null;

function close() {
  if (!active) return;
  active.cleanup();
  active = null;
}

/** Start the tour for the current screen. S needs { step, mode }. */
export function startGuide(S) {
  close();
  document.querySelector('.guide-offer')?.remove();
  markGuideSeen();
  const key = guideKey(S.step, S.mode);
  const steps = TOURS[key].map((s) => ({ ...s, el: (() => { const e = document.querySelector(s.sel); return e && s.closest ? e.closest(s.closest) || e : e; })() })).filter((s) => s.el);
  if (!steps.length) return;

  const prevFocus = document.activeElement;
  const block = Object.assign(document.createElement('div'), { className: 'guide-block' });
  const spot = Object.assign(document.createElement('div'), { className: 'guide-spot' });
  const tip = Object.assign(document.createElement('div'), { className: 'guide-tip' });
  tip.setAttribute('role', 'dialog');
  tip.setAttribute('aria-modal', 'true');
  tip.setAttribute('aria-labelledby', 'guide-title');
  document.body.append(block, spot, tip);

  let i = 0;
  const place = () => {
    const el = steps[i].el;
    if (!el.isConnected) return;
    const r = el.getBoundingClientRect();
    const pr = padRect({ left: r.left, top: r.top, width: r.width, height: r.height }, 6);
    Object.assign(spot.style, { left: `${pr.left}px`, top: `${pr.top}px`, width: `${pr.width}px`, height: `${pr.height}px` });
    const t = tip.getBoundingClientRect();
    const p = placeTip(pr, { width: t.width, height: t.height }, { w: innerWidth, h: innerHeight });
    Object.assign(tip.style, { left: `${p.left}px`, top: `${p.top}px` });
    tip.dataset.side = p.side;
    tip.style.setProperty('--arrow', `${p.arrowLeft}px`);
  };
  let raf = 0;
  const schedule = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(place); };

  const show = (n) => {
    i = Math.max(0, Math.min(steps.length - 1, n));
    const s = steps[i];
    const last = i === steps.length - 1;
    tip.innerHTML = `<div class="guide-count">${i + 1} of ${steps.length}</div><h3 id="guide-title">${esc(s.title)}</h3><p>${esc(s.text)}</p>
      <div class="guide-dots">${steps.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</div>
      <div class="guide-actions"><button class="small ghost" data-g="skip">Skip</button><span class="grow"></span>${i ? '<button class="small" data-g="back">Back</button>' : ''}<button class="small primary" data-g="next">${last ? 'Done' : 'Next'}</button></div>`;
    s.el.scrollIntoView({ block: 'center', behavior: reduced() ? 'auto' : 'smooth' });
    place();
    setTimeout(schedule, reduced() ? 0 : 380); // re-measure once smooth scrolling settles
    tip.querySelector('[data-g="next"]').focus({ preventScroll: true });
  };

  tip.addEventListener('click', (e) => {
    const a = e.target.closest('[data-g]')?.dataset.g;
    if (a === 'next') (i === steps.length - 1 ? close() : show(i + 1));
    else if (a === 'back') show(i - 1);
    else if (a === 'skip') close();
  });
  const onKey = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); i === steps.length - 1 ? close() : show(i + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); show(i - 1); }
    else if (e.key === 'Tab') { // keep focus inside the dialog
      const f = [...tip.querySelectorAll('button')];
      const idx = f.indexOf(document.activeElement);
      e.preventDefault();
      f[(idx + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus({ preventScroll: true });
    }
  };
  document.addEventListener('keydown', onKey, true);
  window.addEventListener('resize', schedule);
  window.addEventListener('scroll', schedule, true);

  active = {
    cleanup() {
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('resize', schedule);
      window.removeEventListener('scroll', schedule, true);
      cancelAnimationFrame(raf);
      block.remove(); spot.remove(); tip.remove();
      prevFocus?.focus?.({ preventScroll: true });
    },
  };
  show(0);
}

/** A small, dismissible first-visit offer. Never auto-starts the tour. */
export function offerGuide(onStart) {
  if (seen() || document.querySelector('.guide-offer')) return;
  const box = document.createElement('div');
  box.className = 'guide-offer';
  box.setAttribute('role', 'region');
  box.setAttribute('aria-label', 'Guide');
  box.innerHTML = '<strong>New here?</strong><span>Take a 30-second tour of how it works.</span><div class="guide-actions"><button class="small ghost" data-o="no">Not now</button><button class="small primary" data-o="go">Show me</button></div>';
  box.addEventListener('click', (e) => {
    const a = e.target.closest('[data-o]')?.dataset.o;
    if (!a) return;
    box.remove();
    if (a === 'go') onStart(); else markGuideSeen();
  });
  document.body.append(box);
}
