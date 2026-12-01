// Generates the static SEO landing pages in web/<slug>/index.html. Run: node scripts/make-seo-pages.mjs
// __BASE_URL__ is replaced at build time by the Vite plugin in web/vite.config.js.
import { mkdirSync, writeFileSync } from 'node:fs';

const PAGES = [
  {
    slug: 'secret-santa-generator-india',
    title: 'Secret Santa Generator for Indian Offices (Free, Private)',
    h1: 'Secret Santa generator for Indian offices',
    desc: 'Run a fair Secret Santa for your office in 60 seconds. Upload your Excel list, set a rupee budget, share private links on WhatsApp. Free, no login, nothing uploaded.',
    cta: ['Start your Secret Santa', '/#start=office-santa'],
    intro: 'Organising Secret Santa for a team should not take an afternoon of chits and spreadsheets. Upload your employee list, set a budget in rupees, and every person gets a private link that shows only their giftee. It works for Christmas, Diwali swaps and New Year parties.',
    points: [
      'Upload Excel, CSV, Word, PDF, a photo of a list, or paste names. Name, team and location columns are detected for you.',
      'Rules that match offices: nobody gets themselves, skip the same team or location, keep couples apart, and skip manager and direct report.',
      'One-tap WhatsApp message for each person, in English, Hindi or Telugu. Or copy links, print chits with QR codes, or download a CSV.',
      'Rupee budget presets of 200, 500 and 1000, a reveal date, and a calendar file for the gift deadline.',
      'Private by design: your list is processed in your browser and never uploaded. Reveal links keep each person\'s giftee after the # so it never reaches a server.',
    ],
    faq: [
      ['Is this Secret Santa generator free?', 'Yes. There is no limit on people or draws, and you do not need an account.'],
      ['Does my employee list get uploaded?', 'No. Parsing, the draw and link creation all happen in your browser. You can check the Network tab in your browser tools.'],
      ['Can I use it for Diwali or other festivals?', 'Yes. Pick the Diwali theme and the reveal page and messages follow it.'],
      ['How do people get their match?', 'Each person receives a private link, usually through WhatsApp. It shows only their own giftee, the budget and your notes.'],
    ],
  },
  {
    slug: 'random-team-generator',
    title: 'Random Team Generator: Split Any List Into Fair Groups',
    h1: 'Random team generator',
    desc: 'Split a list into random teams or groups of any size. Mix departments or locations, export to CSV or PDF. Free, runs in your browser, nothing uploaded.',
    cta: ['Make random teams', '/#start=groups'],
    intro: 'Paste or upload a list, choose the number of teams or the size of each team, and get balanced groups in one click. Useful for hackathons, classroom projects, sports days and workshops.',
    points: [
      'Split into N groups or into groups of N people. Sizes never differ by more than one person.',
      'Balance by team or location so colleagues from the same department are spread across groups.',
      'Upload Excel or CSV, or paste names. Export the result to CSV or save it as a PDF.',
      'Every result comes with a fairness code you can post before using it and verify afterwards.',
      'Free and private: your list stays in your browser.',
    ],
    faq: [
      ['How are teams chosen?', 'With your browser\'s secure random generator, so every valid split is possible and nothing is hand-picked.'],
      ['Can I keep colleagues from the same department apart?', 'Yes. Choose to mix teams or locations and people who share a value are spread across the groups.'],
      ['Is there a limit on the list size?', 'No fixed limit. It stays fast for hundreds of names.'],
    ],
  },
  {
    slug: 'random-name-picker',
    title: 'Random Name Picker and Lucky Draw Wheel (Free)',
    h1: 'Random name picker',
    desc: 'Pick a random name or run a lucky draw with no repeats. Spin a decision wheel, use a big-screen mode for events. Free, private, no signup.',
    cta: ['Pick a random name', '/#start=raffle'],
    intro: 'Need to pick a winner, a presenter or who pays for lunch? Add names, press a button, and get a fair result. There is a big-screen mode with a countdown for office events and a spinning wheel for quick decisions.',
    points: [
      'Pick one or many winners with no repeats, and skip people who already won.',
      'Big-screen mode with a 3-2-1 countdown and confetti for live events.',
      'Decision wheel for options like "where do we eat?" or "who pays?". Share the result in one tap.',
      'Fairness code for every draw so the result can be verified later.',
      'Works offline once loaded, and your names never leave your browser.',
    ],
    faq: [
      ['Is the pick truly random?', 'Yes. It uses the secure random generator built into your browser, not a predictable formula.'],
      ['Can I avoid picking the same person twice?', 'Yes. Mark winners as done and tick "skip people who already went" next time. This is saved only in your browser.'],
      ['Can I use it on a projector?', 'Yes. Use the big-screen mode for a full-screen countdown and winner reveal.'],
    ],
  },
  {
    slug: 'excel-secret-santa',
    title: 'Excel Secret Santa: Draw From Your Spreadsheet',
    h1: 'Secret Santa from an Excel sheet',
    desc: 'Upload your Excel or CSV list and run a Secret Santa draw. No formulas, no macros. Private links per person, free, nothing uploaded.',
    cta: ['Upload your Excel list', '/#start=santa'],
    intro: 'Skip the RAND() formulas and the risk of seeing everyone\'s match. Upload the sheet you already have, and the draw, the private links and the exports are handled for you. The file is read in your browser and never uploaded.',
    points: [
      'Works with .xlsx, .xls and .csv. Multiple sheets are fine: you choose which one to use.',
      'Columns for name, email, team, location, phone and wishlist are detected automatically. Blank rows and duplicates are cleaned up.',
      'Download the Excel or CSV template if you want a starting file.',
      'Download all links as a CSV when you are done, or send them straight to WhatsApp.',
      'The organizer can choose to never see who got whom.',
    ],
    faq: [
      ['Which Excel formats are supported?', 'Both .xlsx and the older .xls, plus CSV. Merged cells and missing header rows are handled.'],
      ['Do I need to keep a header row?', 'No. If there is no header, the name and email columns are found from the content.'],
      ['Is my spreadsheet uploaded anywhere?', 'No. It is parsed in your browser, so the file never leaves your device.'],
    ],
  },
];

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

for (const p of PAGES) {
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: p.faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })),
  };
  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="referrer" content="no-referrer" />
    <title>${esc(p.title)}</title>
    <meta name="description" content="${esc(p.desc)}" />
    <link rel="canonical" href="__BASE_URL__/${p.slug}/" />
    <meta property="og:title" content="${esc(p.title)}" />
    <meta property="og:description" content="${esc(p.desc)}" />
    <meta property="og:url" content="__BASE_URL__/${p.slug}/" />
    <meta property="og:type" content="website" />
    <meta property="og:image" content="__BASE_URL__/og-image.png" />
    <meta name="twitter:card" content="summary_large_image" />
    <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
    <link rel="icon" href="/favicon-32.png" sizes="32x32" type="image/png" />
    <link rel="icon" href="/favicon.ico" sizes="any" />
    <link rel="manifest" href="/manifest.webmanifest" />
    <meta name="theme-color" content="#b3261e" />
    <link rel="stylesheet" href="/src/styles.css" />
    <script type="module" src="/src/season-init.js"></script>
    <script type="application/ld+json">${JSON.stringify(ld)}</script>
  </head>
  <body>
    <header class="top"><div class="wrap top-in"><a class="brand" href="/">&#127873; SecretSantaFest</a><a href="/">Open the app</a></div></header>
    <main class="wrap prose">
      <h1>${esc(p.h1)}</h1>
      <p class="lead">${esc(p.intro)}</p>
      <p><a class="btn primary" href="${p.cta[1]}">${esc(p.cta[0])}</a></p>
      <div class="card"><h2>What you get</h2><ul>${p.points.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
      <div class="card trust"><h2>&#128274; Your list never leaves your browser</h2><p style="margin:0">There is no server to receive it. <a href="/privacy/">See how it works</a>.</p></div>
      <div class="card faq"><h2>Questions</h2>${p.faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div>
      <p><a class="btn primary" href="${p.cta[1]}">${esc(p.cta[0])}</a></p>
      <p class="muted">More tools: ${PAGES.filter((x) => x.slug !== p.slug).map((x) => `<a href="/${x.slug}/">${esc(x.h1)}</a>`).join(' &middot; ')}</p>
    </main>
    <footer class="foot site-foot"><div class="wrap"><div class="foot-links"><a href="/">Home</a><a href="/privacy/">Privacy</a><a href="/terms/">Terms</a><a href="/licenses/">Licenses</a><a href="mailto:akashbhalshankar07@gmail.com">Contact</a></div><div class="foot-bottom"><span>&copy; 2026 SecretSantaFest</span><span class="credit">Made in India by Akash Bhalshankar</span></div></div></footer>
  </body>
</html>
`;
  mkdirSync(`web/${p.slug}`, { recursive: true });
  writeFileSync(`web/${p.slug}/index.html`, html);
}
console.log(`wrote ${PAGES.length} pages: ${PAGES.map((p) => p.slug).join(', ')}`);
writeFileSync('web/seo-pages.json', JSON.stringify(PAGES.map((p) => p.slug)));
