// Micro-animation helpers. Everything respects "reduce motion" and stays subtle (corporate-friendly).
export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Replay the page-enter animation on a container (used when the step changes). */
export function enter(el) {
  el.classList.remove('enter');
  void el.offsetWidth; // restart the CSS animation
  el.classList.add('enter');
}

/** Count a number up from 0 for a quick, satisfying tick. */
export function countUp(el, to, ms = 650) {
  if (reduced() || !(to > 0)) { el.textContent = to; return; }
  const t0 = performance.now();
  const frame = (now) => {
    const k = Math.min((now - t0) / ms, 1);
    el.textContent = Math.round(to * (1 - (1 - k) ** 3));
    if (k < 1) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

/** One small confetti burst in the page's accent color. */
export async function burst() {
  if (reduced()) return;
  const confetti = (await import('canvas-confetti')).default;
  const primary = getComputedStyle(document.documentElement).getPropertyValue('--primary').trim() || '#1f4fd8';
  confetti({ particleCount: 55, spread: 55, startVelocity: 26, gravity: 1.1, scalar: 0.8, ticks: 120, origin: { y: 0.3 }, colors: [primary, '#f5b731', '#ffffff'] });
}

export const RING_C = 2 * Math.PI * 18;
/** Progress ring. Starts empty; call setRing() to animate it to a value. */
export const ringSvg = () => `<svg class="ring" viewBox="0 0 44 44" aria-hidden="true"><circle class="ring-bg" cx="22" cy="22" r="18"/><circle class="ring-fg" id="ring-fg" cx="22" cy="22" r="18" style="stroke-dasharray:${RING_C};stroke-dashoffset:${RING_C}"/></svg>`;
export function setRing(pct) {
  const el = document.getElementById('ring-fg');
  if (el) el.style.strokeDashoffset = String(RING_C * (1 - pct));
}

/** Animated tick (draws itself). */
export const checkSvg = () => '<svg class="check-svg" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11"/><path d="M7 12.5l3.2 3.2L17 9"/></svg>';
