// Festive banner art for the home page. Pure HTML/CSS/SVG strings (no images, no network).
// One decoration style per festival; the colors come from the active season tokens in CSS.
// Everything is decorative (aria-hidden), light, and switched off by "reduce motion".
const n = (count, fn) => Array.from({ length: count }, (_, i) => fn(i)).join('');

export const DECORS = {
  snow: () => n(44, (i) => `<i class="flake" style="--x:${(i * 2.3) % 100}%;--d:${4 + (i % 5)}s;--s:${3 + (i % 4) * 1.5}px;--l:${((i * 0.29) % 5).toFixed(2)}s"></i>`),

  lights: () => {
    const bulbs = n(17, (i) => {
      const x = i * 25;
      const y = 8 + 16 * Math.sin((Math.PI * (x % 100)) / 100);
      return `<circle class="bulb" cx="${x}" cy="${y.toFixed(1)}" r="4.2" style="--l:${((i * 0.23) % 2).toFixed(2)}s;fill:${['#ffd54f', '#ff8a65', '#fff59d', '#ffffff'][i % 4]}"/>`;
    });
    return `<svg class="art-lights" viewBox="0 0 400 44" preserveAspectRatio="none"><path d="M0 8 Q50 40 100 8 T200 8 T300 8 T400 8" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.4"/>${bulbs}</svg>`
      + n(3, (i) => `<span class="diya" style="--i:${i}"><b></b></span>`);
  },

  fireworks: () => n(3, (i) => `<span class="burst" style="--x:${[78, 90, 64][i]}%;--y:${[38, 62, 70][i]}%;--c:${['#ffd54f', '#ffffff', '#80deea'][i]};--d:${i * 0.7}s">${n(12, (k) => `<i style="--a:${k * 30}deg"></i>`)}</span>`)
    + n(10, (i) => `<i class="spark" style="--x:${55 + ((i * 7) % 42)}%;--y:${10 + ((i * 17) % 75)}%;--l:${(i * 0.3).toFixed(1)}s"></i>`),

  kites: () => n(4, (i) => `<span class="kite" style="--x:${[58, 70, 82, 92][i]}%;--y:${[18, 46, 12, 52][i]}%;--c:${['#ffd54f', '#ffffff', '#ff8a65', '#aed581'][i]};--d:${3 + i}s"></span>`),

  tricolor: () => '<span class="ribbon"><i></i><i></i><i></i></span><span class="chakra"></span>',

  hearts: () => n(10, (i) => `<svg class="heart" viewBox="0 0 24 24" style="--x:${50 + ((i * 11) % 48)}%;--d:${5 + (i % 4)}s;--l:${((i * 0.6) % 4).toFixed(1)}s;--s:${14 + ((i * 5) % 14)}px"><path d="M12 21s-7-4.5-9.5-9C.8 8.8 2.5 5 6 5c2 0 3.400 1.100 4 2.200C10.600 6.100 12 5 14 5c3.500 0 5.200 3.800 3.500 7C19 16.500 12 21 12 21z"/></svg>`),

  powder: () => n(6, (i) => `<span class="blob" style="--x:${[60, 72, 84, 66, 90, 78][i]}%;--y:${[30, 70, 35, 85, 75, 8][i]}%;--c:${['#ff4081', '#ffeb3b', '#00e5ff', '#76ff03', '#e040fb', '#ff9100'][i]};--d:${4 + i}s"></span>`),

  garland: () => n(20, (i) => `<span class="bloom" style="--x:${i * 5.2}%;--y:${6 + 14 * Math.abs(Math.sin((i / 20) * Math.PI * 4))}px;--c:${i % 2 ? '#ffb300' : '#ff7043'};--l:${((i * 0.19) % 2).toFixed(2)}s"></span>`),

  sun: () => '<span class="sun"><i></i></span><span class="wave"></span>',

  rain: () => n(26, (i) => `<i class="raindrop" style="--x:${(i * 3.9) % 100}%;--d:${0.8 + (i % 4) * 0.15}s;--l:${((i * 0.13) % 1.4).toFixed(2)}s"></i>`),
};

/** The banner shown at the top of the home page. cta = { id, label } or null. */
export function festiveHtml({ decor, greeting, tagline, cta }, esc) {
  const art = DECORS[decor]?.() ?? '';
  return `<section class="festive" data-decor="${esc(decor)}" aria-label="${esc(greeting)}">
    <div class="festive-art" aria-hidden="true">${art}</div>
    <div class="festive-text"><h2>${esc(greeting)}</h2><p>${esc(tagline)}</p>${cta ? `<button class="festive-cta" data-starter="${esc(cta.id)}">${esc(cta.label)}</button>` : ''}</div>
  </section>`;
}
