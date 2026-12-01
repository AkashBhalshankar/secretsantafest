// Which festival the site should wear today, for every month of the year (India-first).
// Pure date logic, no DOM. Movable festivals are matched by MONTH (their usual month); only Diwali
// has an exact-date table because it swings between October and November.
//
//   tokens  : accent colors applied to the app (primary must keep 4.5:1 contrast with white text)
//   greeting/decor : headline and animated art style of the home-page banner (see web/src/festive.js)
//   starter : id of a template in core/growth.js STARTERS to feature on the home page
//   reveal  : reveal-page style used by default for new draws (christmas | diwali | newyear | corporate)
export const DIWALI = { 2025: '2025-10-20', 2026: '2026-11-08', 2027: '2027-10-29', 2028: '2028-10-17', 2029: '2029-11-05', 2030: '2030-10-26' };

const T = (primary, accent, bg, line) => ({ primary, accent, bg, line });

export const SEASONS = {
  newyear: { greeting: "Happy New Year", decor: 'fireworks', name: 'New Year', tagline: 'Start the year with a team celebration', tokens: T('#5b34b8', '#0e7490', '#f7f5fc', '#ddd6ef'), starter: 'weekly-presenter', reveal: 'newyear' },
  harvest: { greeting: "Happy Sankranti and Pongal", decor: 'kites', name: 'Sankranti and Pongal', tagline: 'Harvest festival team lunch', tokens: T('#b45309', '#15803d', '#fdf8f0', '#eedfc8'), starter: 'lucky-draw', reveal: 'corporate' },
  republic: { greeting: "Happy Republic Day", decor: 'tricolor', name: 'Republic Day', tagline: 'Team games and a flag-hoisting draw', tokens: T('#0f6b3a', '#c2620a', '#f6faf6', '#d6e4d8'), starter: 'team-games', reveal: 'corporate' },
  valentine: { greeting: "Spread some appreciation", decor: 'hearts', name: "Valentine's and appreciation", tagline: 'Say thanks with a secret appreciation draw', tokens: T('#be185d', '#9a3412', '#fdf6f8', '#f0dbe3'), starter: 'buddy-pairs', reveal: 'corporate' },
  holi: { greeting: "Happy Holi", decor: 'powder', name: 'Holi', tagline: 'Colourful team games and lucky draws', tokens: T('#a21caf', '#c2620a', '#fcf6fd', '#e9d6ee'), starter: 'team-games', reveal: 'corporate' },
  ugadi: { greeting: "Happy Ugadi, Gudi Padwa and Baisakhi", decor: 'garland', name: 'Ugadi, Gudi Padwa and Baisakhi', tagline: 'Welcome the season with a team event', tokens: T('#15803d', '#b45309', '#f5faf6', '#d3e5d8'), starter: 'lucky-draw', reveal: 'corporate' },
  summer: { greeting: "Summer team time", decor: 'sun', name: 'Summer', tagline: 'Offsites, quizzes and team lunches', tokens: T('#0e7490', '#b45309', '#f3f9fb', '#d3e5ea'), starter: 'hackathon-teams', reveal: 'corporate' },
  monsoon: { greeting: "Monsoon mood", decor: 'rain', name: 'Monsoon', tagline: 'Indoor games and team lunches', tokens: T('#0f766e', '#4338ca', '#f2f9f8', '#d1e5e2'), starter: 'team-games', reveal: 'corporate' },
  independence: { greeting: "Happy Independence Day", decor: 'tricolor', name: 'Independence Day', tagline: 'Team games and a lucky draw', tokens: T('#0f6b3a', '#c2620a', '#f6faf6', '#d6e4d8'), starter: 'team-games', reveal: 'corporate' },
  ganesh: { greeting: "Happy Ganesh Chaturthi and Onam", decor: 'garland', name: 'Ganesh Chaturthi and Onam', tagline: 'Ganesh Chaturthi, Onam and Teachers\' Day', tokens: T('#c2410c', '#15803d', '#fdf7f1', '#efddcc'), starter: 'lucky-draw', reveal: 'corporate' },
  navratri: { greeting: "Happy Navratri and Dussehra", decor: 'garland', name: 'Navratri and Dussehra', tagline: 'Team dandiya and a lucky draw', tokens: T('#b91c1c', '#a16207', '#fdf6f4', '#efd9d4'), starter: 'lucky-draw', reveal: 'corporate' },
  diwali: { greeting: "Happy Diwali", decor: 'lights', name: 'Diwali', tagline: 'Organise your team gift swap', tokens: T('#c2410c', '#a16207', '#fdf8f1', '#efe2cf'), starter: 'diwali-swap', reveal: 'diwali' },
  yearend: { greeting: "Year-end season", decor: 'snow', name: 'Year-end', tagline: 'Plan your year-end Secret Santa before the rush', tokens: T('#b3261e', '#a16207', '#fbf7f4', '#eadfd8'), starter: 'office-santa', reveal: 'christmas' },
  christmas: { greeting: "Merry Christmas", decor: 'snow', name: 'Christmas', tagline: 'Plan your office Secret Santa', tokens: T('#b3261e', '#a16207', '#fbf7f4', '#eadfd8'), starter: 'office-santa', reveal: 'christmas' },
  corporate: { name: 'Standard', tagline: '', tokens: null, starter: null, reveal: 'corporate' },
};
export const isSeason = (s) => Object.prototype.hasOwnProperty.call(SEASONS, s);

const DAY = 86400000;

// [month, lastDay, season] in order; the first row whose month matches and day <= lastDay wins.
const CALENDAR = [
  [1, 6, 'newyear'], [1, 20, 'harvest'], [1, 31, 'republic'],
  [2, 31, 'valentine'],
  [3, 31, 'holi'],
  [4, 30, 'ugadi'],
  [5, 31, 'summer'],
  [6, 30, 'summer'],
  [7, 31, 'monsoon'],
  [8, 31, 'independence'],
  [9, 30, 'ganesh'],
  [10, 31, 'navratri'],
  [11, 30, 'yearend'],
  [12, 25, 'christmas'], [12, 31, 'newyear'],
];

/** Diwali wins inside its window (14 days before to 3 days after); otherwise the month decides. */
export function seasonFor(now = new Date()) {
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  for (const yr of [now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1]) {
    const d = DIWALI[yr];
    if (!d) continue;
    const diff = (today - Date.parse(`${d}T00:00:00Z`)) / DAY;
    if (diff >= -14 && diff <= 3) return 'diwali';
  }
  const m = now.getMonth() + 1;
  const day = now.getDate();
  const row = CALENDAR.find(([mm, last]) => mm === m && day <= last);
  return row ? row[2] : 'corporate';
}

/** WCAG contrast ratio of a hex color against white (used by tests to keep text readable). */
export function contrastOnWhite(hex) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  const L = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  return 1.05 / (L + 0.05);
}
