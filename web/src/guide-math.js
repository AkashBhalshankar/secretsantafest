// Pure logic for the navigation guide, kept free of the DOM so it can be unit tested.

/** Which tour belongs to the screen the user is on. */
export function guideKey(step, mode) {
  if (step === 1) return 'import';
  if (step === 2) return 'people';
  if (step === 3) return mode === 'tools' ? 'tools' : 'rules';
  return 'share';
}

const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), Math.max(lo, hi));

/** Grow a rect by p pixels on every side (the highlight halo). */
export const padRect = (r, p = 6) => ({ left: r.left - p, top: r.top - p, width: r.width + p * 2, height: r.height + p * 2 });

/**
 * Where to put the tooltip: below the target when it fits (or has more room than above), else above.
 * Always kept fully inside the viewport. With no target it is centred.
 * rect/tip: {left?, top?, width, height}; vp: {w, h}. Returns {left, top, side, arrowLeft}.
 */
export function placeTip(rect, tip, vp, gap = 12, pad = 12) {
  if (!rect) {
    return { left: Math.round((vp.w - tip.width) / 2), top: Math.round((vp.h - tip.height) / 2), side: 'center', arrowLeft: 0 };
  }
  const below = vp.h - (rect.top + rect.height) - gap - pad;
  const above = rect.top - gap - pad;
  const side = below >= tip.height || below >= above ? 'below' : 'above';
  const rawTop = side === 'below' ? rect.top + rect.height + gap : rect.top - gap - tip.height;
  const top = clamp(rawTop, pad, vp.h - tip.height - pad);
  const left = clamp(rect.left + rect.width / 2 - tip.width / 2, pad, vp.w - tip.width - pad);
  const arrowLeft = clamp(rect.left + rect.width / 2 - left, 18, tip.width - 18);
  return { left: Math.round(left), top: Math.round(top), side, arrowLeft: Math.round(arrowLeft) };
}
