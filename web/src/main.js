import QRCode from 'qrcode';
import { parseInput } from '../../core/parser/index.js';
import { detect, dedupe } from '../../core/detect.js';
import { draw } from '../../core/draw.js';
import { encodeLink } from '../../core/link.js';
import { commit } from '../../core/verify.js';
import { initAnalytics, trackDraw } from './analytics.js';
import { viewTools, bindTools, TOOLS } from './tools.js';
import { t, LANGS } from '../../core/i18n.js';
import { buildIcs, listGroups, getGroup, saveGroup, deleteGroup, STARTERS, parseStart } from '../../core/growth.js';
import { decodeList } from '../../core/handoff.js';
import { activeSeason } from './season-init.js';
import { SEASONS } from '../../core/season.js';
import { enter, countUp, burst, ringSvg, setRing, checkSvg } from './motion.js';
import { startGuide, offerGuide } from './guide.js';
import { festiveHtml } from './festive.js';
import { purgeExpired, clearAll } from '../../core/retention.js';
import { shareText, emailBody, mailLink, mailMergeCsv, mailSubject, composeUrl } from '../../core/messages.js';
import { openFeedback, initCoffee, openFromHash } from './support.js';
import { printSheetDoc } from './print-doc.js';

initAnalytics();
// Set VITE_BASE_URL at build time when the domain changes, so link origins stay correct.
const BASE_URL = (import.meta.env.VITE_BASE_URL || location.origin).replace(/\/$/, '');

const app = document.getElementById('app');
// localStorage may be blocked (private mode). Saved groups are simply switched off then.
const store = (() => { try { const ls = window.localStorage; ls.getItem('ssf-probe'); return ls; } catch { return null; } })();
// Saved groups and history expire on their own (see core/retention.js).
if (store) { try { purgeExpired(store); } catch { /* storage unavailable */ } }
if (new URLSearchParams(location.search).get('embed') === '1') document.body.classList.add('embed');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// The app is always the clean corporate look. Festive themes only style the reveal page (event setting).

// ---- state (memory only, never persisted) ----
const fresh = () => ({
  step: 1,
  t0: null, // when the list was first loaded, for the "list to links" timer
  mode: 'santa',
  tool: { id: 'order', opts: {}, title: '', scope: '', skip: false, result: null, error: '' },
  sheets: [],
  sheetIdx: 0,
  people: [],
  warnings: [],
  rules: { sameTeam: false, sameLocation: false, managerRule: false, pairs: [] },
  event: { name: '', sender: '', budget: 500, date: '', giftBy: '', notes: '', lang: 'en', theme: SEASONS[activeSeason()].reveal },
  hide: false,
  result: null,
  error: '',
});
let S = fresh();
const FIELDS = ['name', 'email', 'phone', 'team', 'location', 'manager', 'wishlist'];
const LABEL = { name: 'Name', email: 'Email', phone: 'WhatsApp no.', team: 'Team', location: 'Location', manager: 'Manager', wishlist: 'Wishlist' };

const STEPS_SANTA = ['Import', 'People', 'Rules and event', 'Share'];
const STEPS_TOOLS = ['Import', 'People', 'Tool'];
let lastBar = 0;
const stepper = () => {
  const steps = S.mode === 'tools' ? STEPS_TOOLS : STEPS_SANTA;
  const to = (S.step / steps.length) * 100;
  const from = lastBar;
  lastBar = to;
  return `<div class="stepline"><span>Step ${S.step} of ${steps.length}: <strong>${steps[S.step - 1]}</strong></span><div class="bar"><i style="--from:${from}%;--to:${to}%"></i></div></div>`;
};

function go(step) {
  S.step = step;
  S.error = '';
  if (step !== 2) S.info = '';
  if (step === 2 && !S.t0) S.t0 = Date.now();
  document.querySelector('.guide-offer')?.remove(); // never leave the tour offer covering the buttons below
  render();
  enter(app);
  window.scrollTo({ top: 0 });
}

// ---- people helpers ----
function loadRows(rows) {
  const { people } = detect(rows);
  const d = dedupe(people);
  S.people = d.people;
  S.warnings = d.warnings;
}
function fullPeople() {
  return S.people.filter((p) => p.name.trim()).map((p, i) => ({ ...p, id: String(i + 1), name: p.name.trim() }));
}

async function handleFile(file) {
  S.error = '';
  try {
    const buf = new Uint8Array(await file.arrayBuffer());
    let pdfjs;
    if (/\.pdf$/i.test(file.name)) {
      pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
      const worker = await import('pdfjs-dist/legacy/build/pdf.worker.min.mjs?url');
      pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
    }
    // OCR (images and scanned PDFs) is lazy-loaded inside the parser and runs from our own origin.
    const status = (msg) => {
      const el = document.getElementById('ocr-status');
      if (el) el.textContent = msg;
    };
    const ocr = {
      pdfjs,
      basePath: '/ocr',
      onPage: (p, n) => status(`Reading page ${p} of ${n}...`),
      onProgress: (m) => m.status === 'recognizing text' && status(`Reading text... ${Math.round((m.progress || 0) * 100)}%`),
    };
    if (/\.(png|jpe?g|webp|bmp|gif)$/i.test(file.name)) status('Loading text reader (first time takes a few seconds)...');
    const { sheets, warnings } = await parseInput({ name: file.name, data: buf, ocr });
    if (!sheets.length || !sheets.some((s) => s.rows.length)) throw new Error('No names found in that file. Try pasting your list instead.');
    S.sheets = sheets;
    S.sheetIdx = 0;
    S.importWarnings = warnings;
    loadRows(sheets[0].rows);
    go(2);
  } catch (e) {
    S.error = e.message || 'Could not read that file.';
    render();
  }
}

// ---- step 1 ----
function startersHtml() {
  return `<details class="more"><summary>Start from a template</summary><div class="starters">${STARTERS.map((x) => `<button class="starter" data-starter="${x.id}"><strong>${esc(x.name)}</strong><span class="muted">${esc(x.desc)}</span></button>`).join('')}</div></details>`;
}
function groupsHtml() {
  if (!store) return '';
  const g = listGroups(store);
  if (!g.length) return '';
  return `<section class="card"><h2>Your saved groups</h2><p class="muted">Saved only in this browser. Pick one to run any draw again in one click.</p>
    ${g.map((x) => `<div class="row" style="margin-bottom:6px"><span class="grow"><strong>${esc(x.name)}</strong> <span class="muted">${x.count} people</span></span><button class="small primary" data-group-use="${esc(x.name)}">Use</button><button class="small ghost danger" data-group-del="${esc(x.name)}" aria-label="Delete ${esc(x.name)}">&#10005;</button></div>`).join('')}</section>`;
}
function syncModeButtons() { document.querySelectorAll('[data-mode]').forEach((x) => x.classList.toggle('on', x.dataset.mode === S.mode)); }
function applyStarter(x) {
  S.mode = x.mode;
  if (x.theme) S.event.theme = x.theme;
  if (x.mode === 'santa') {
    S.rules = { ...S.rules, ...(x.rules || {}) };
    S.event = { ...S.event, ...(x.event || {}) };
  } else {
    S.tool = { id: x.tool, opts: { ...(x.opts || {}) }, title: x.title || '', scope: (x.title || '').toLowerCase(), skip: false, result: null, error: '' };
  }
  syncModeButtons();
  if (S.people.length >= (x.mode === 'tools' ? 2 : 3)) { go(2); return; }
  S.info = `Template "${x.name}" is ready. Add your people below.`;
  render();
}
function festiveBanner() {
  const se = SEASONS[activeSeason()];
  if (!se.decor) return '';
  const st = STARTERS.find((x) => x.id === se.starter);
  return festiveHtml({ decor: se.decor, greeting: se.greeting, tagline: se.tagline, cta: st ? { id: st.id, label: `Start: ${st.name}` } : null }, esc);
}
function viewImport() {
  return `
    ${festiveBanner()}
    <section class="hero">
      <h1>${S.mode === 'tools' ? 'Fair random picks for any team event' : 'Secret Santa for your team, in 60 seconds'}</h1>
      <p>${S.mode === 'tools' ? 'Upload your list once, then pick an order, split groups, pair people or run a raffle. Nothing leaves your browser.' : 'Upload your list. Everyone gets a private link. Free, no login, nothing leaves your browser.'}</p>
    </section>
    ${stepper()}
    ${S.info ? `<div class="notice ok">${esc(S.info)}</div>` : ''}${S.error ? `<div class="notice err">${esc(S.error)}</div>` : ''}
    <div class="grid2 even">
      <div class="card">
        <h2>Upload a file</h2>
        <label class="drop" id="drop" for="file">
          <strong>Drop your file here or tap to choose</strong>
          <span class="muted">Excel, CSV, Word, PDF, TXT or a photo/screenshot of a list</span><span class="muted" id="ocr-status" role="status"></span>
        </label>
        <input type="file" id="file" hidden accept=".xlsx,.xls,.xlsm,.csv,.tsv,.docx,.pdf,.txt,.png,.jpg,.jpeg,.webp,.bmp,.gif,image/*" />
        <p class="muted" style="margin-top:10px">Need a starting file? <a href="/secretsantafest-template.xlsx" download>Excel template</a> &middot; <a href="/secretsantafest-template.csv" download>CSV template</a></p>
      </div>
      <div class="card">
        <h2>Or paste names</h2>
        <div class="field"><textarea id="paste" placeholder="One name per line. You can also paste from Excel with columns: Name, Email, Team, Location."></textarea></div>
        <div class="actions"><button class="primary" id="paste-go">Use pasted list</button><button id="manual">Type names myself</button></div>
      </div>
    </div>
    ${startersHtml()}${groupsHtml()}
    ${landing()}`;
}
function bindImport() {
  app.querySelectorAll('[data-starter]').forEach((b) => b.addEventListener('click', () => applyStarter(STARTERS.find((x) => x.id === b.dataset.starter))));
  app.querySelectorAll('[data-group-use]').forEach((b) => b.addEventListener('click', () => {
    const people = getGroup(store, b.dataset.groupUse);
    if (!people) return;
    S.people = people.map((p) => ({ ...p }));
    S.sheets = [];
    S.warnings = [];
    S.importWarnings = [];
    S.info = '';
    go(2);
  }));
  app.querySelectorAll('[data-group-del]').forEach((b) => b.addEventListener('click', () => {
    if (confirm(`Delete the saved group "${b.dataset.groupDel}"?`)) { deleteGroup(store, b.dataset.groupDel); render(); }
  }));
  const drop = document.getElementById('drop');
  const file = document.getElementById('file');
  file.addEventListener('change', () => file.files[0] && handleFile(file.files[0]));
  ['dragover', 'dragenter'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', (e) => e.dataTransfer.files[0] && handleFile(e.dataTransfer.files[0]));
  document.getElementById('paste-go').addEventListener('click', async () => {
    const text = document.getElementById('paste').value;
    if (!text.trim()) { S.error = 'Paste at least a few names first.'; return render(); }
    const { sheets } = await parseInput({ data: text });
    S.sheets = sheets;
    S.importWarnings = [];
    loadRows(sheets[0].rows);
    go(2);
  });
  document.getElementById('manual').addEventListener('click', () => {
    S.people = [{ id: '1', name: '' }, { id: '2', name: '' }, { id: '3', name: '' }].map((p) => ({ email: '', phone: '', team: '', location: '', manager: '', wishlist: '', ...p }));
    S.sheets = [];
    S.warnings = [];
    S.importWarnings = [];
    go(2);
  });
}

const FAQ = [
  ['Is it really free?', 'Yes. No limits, no login, no ads for now.'],
  ['Where does my list go?', 'Nowhere. Your file is read inside your browser and never uploaded. You can check the Network tab in your browser tools.'],
  ['Which files can I upload?', 'Excel (.xlsx, .xls), CSV, Word (.docx), text PDFs, TXT, or just paste names. We detect name, email, team and location columns for you.'],
  ['How do people get their giftee?', 'Each person gets a private link. Send it on WhatsApp in one tap, copy it, show a QR code, or print chits. A link opens only that person\'s giftee.'],
  ['Can I stop couples or teammates matching?', 'Yes. Exclude same team, same location, manager and report, or add any pair manually. If the rules make a draw impossible, we tell you which rule is the blocker.'],
  ['Can I see who got whom?', 'By default the organizer can. Choose "Hide pairs from me" and the screen never shows pairs, you only send the links.'],
  ['How do I know the draw is fair?', 'The draw uses your browser\'s secure random generator. You also get a proof code you can post before the reveal and verify afterwards.'],
  ['What if someone loses their link?', 'Copy it again from the share screen or from the CSV you downloaded. Download the CSV before closing the tab, because nothing is stored.'],
  ['What is the minimum group size?', 'Three people.'],
];

function landing() {
  return `
    <section>
      <h2>How it works</h2>
      <div class="how">
        <div class="card"><div class="num-badge">1</div><h3>Upload your list</h3><p class="muted">Excel, CSV, Word, PDF, a photo of a list, or pasted names. We clean it up and find the columns.</p></div>
        <div class="card"><div class="num-badge">2</div><h3>Set rules and draw</h3><p class="muted">No self-match, skip same team, keep couples apart, set a rupee budget.</p></div>
        <div class="card"><div class="num-badge">3</div><h3>Share private links</h3><p class="muted">One tap on WhatsApp per person. Each link shows only their giftee.</p></div>
      </div>
      <div class="card trust"><h2>Your employee list never leaves your browser</h2><p style="margin:0">No server, no login, no storage. Open your browser's Network tab and see for yourself. <a href="/privacy/">Read how it works</a></p></div>
    </section>
    <section class="card faq"><h2>Questions</h2>${FAQ.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</section>`;
}

// ---- step 2 ----
function statsHtml() {
  const ppl = S.people.filter((p) => p.name.trim());
  const teams = new Set(ppl.map((p) => (p.team || '').trim().toLowerCase()).filter(Boolean)).size;
  const phones = ppl.filter((p) => String(p.phone || '').replace(/\D/g, '').length >= 10).length;
  const stat = (n, label, ok = true) => `<span class="stat ${ok ? 'ok' : ''}"><b data-count="${n}">0</b> ${label}</span>`;
  return `<div class="stats">${stat(ppl.length, 'people ready', ppl.length >= (S.mode === 'tools' ? 2 : 3))}${teams ? stat(teams, teams === 1 ? 'team detected' : 'teams detected') : ''}${phones ? stat(phones, 'WhatsApp-ready') : ''}</div>`;
}
function viewPeople() {
  const showManager = S.forceMgr || S.people.some((p) => p.manager);
  const cols = FIELDS.filter((f) => f !== 'manager' || showManager);
  const n = S.people.filter((p) => p.name.trim()).length;
  return `
    ${stepper()}
    <div class="card">
      <h2>Check your people</h2>
      ${statsHtml()}
      <p class="muted">We detected the columns for you. Edit any cell, add or remove rows. Minimum 3 people.</p>
      ${S.sheets.length > 1 ? `<div class="field"><label>Sheet</label><select id="sheet">${S.sheets.map((s, i) => `<option value="${i}" ${i === S.sheetIdx ? 'selected' : ''}>${esc(s.name)} (${s.rows.length} rows)</option>`).join('')}</select></div>` : ''}
      ${(S.importWarnings || []).filter((w) => !/several sheets/.test(w) || S.sheets.length > 1).map((w) => `<div class="notice">${esc(w)}</div>`).join('')}
      ${S.warnings.map((w) => `<div class="notice">${esc(w)}</div>`).join('')}
      ${S.info ? `<div class="notice ok">${esc(S.info)}</div>` : ''}${S.error ? `<div class="notice err">${esc(S.error)}</div>` : ''}
      <div class="tablewrap"><table class="people-table">
        <thead><tr><th>#</th>${cols.map((f) => `<th>${LABEL[f]}</th>`).join('')}<th></th></tr></thead>
        <tbody>${S.people.map((p, i) => `<tr><td class="num">${i + 1}</td>${cols.map((f) => `<td data-label="${LABEL[f]}"><input data-i="${i}" data-f="${f}" value="${esc(p[f])}" aria-label="${LABEL[f]} ${i + 1}"></td>`).join('')}<td class="del"><button class="small ghost danger" data-del="${i}" aria-label="Remove row ${i + 1}">&#10005;</button></td></tr>`).join('')}</tbody>
      </table></div>
      <div class="actions"><button id="add">+ Add person</button><button id="dedupe">Remove duplicates and blanks</button>${store ? '<button id="save-group">Save as group</button>' : ''}${showManager ? '' : '<button id="addmgr">+ Manager column</button>'}</div>
    </div>
    <div class="stickybar"><button id="back">&larr; Back</button><button class="primary" id="next">${S.mode === 'tools' ? 'Next: choose a tool' : 'Next: rules'} &rarr;</button></div>`;
}
function bindPeople() {
  document.getElementById('sheet')?.addEventListener('change', (e) => {
    S.sheetIdx = +e.target.value;
    loadRows(S.sheets[S.sheetIdx].rows);
    render();
  });
  app.querySelectorAll('input[data-i]').forEach((el) =>
    el.addEventListener('input', () => { S.people[+el.dataset.i][el.dataset.f] = el.value; }));
  app.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => { S.people.splice(+b.dataset.del, 1); render(); }));
  document.getElementById('add').addEventListener('click', () => {
    S.people.push({ id: '', name: '', email: '', phone: '', team: '', location: '', manager: '', wishlist: '' });
    render();
    const inputs = app.querySelectorAll('input[data-f="name"]');
    inputs[inputs.length - 1]?.focus();
    app.querySelector('tbody tr:last-child')?.classList.add('rowin');
  });
  document.getElementById('save-group')?.addEventListener('click', () => {
    const name = prompt('Name this group (for example "Platform team")', S.event.name || '');
    if (name === null) return;
    const r = saveGroup(store, name, fullPeople(), new Date(), S.event.date);
    S.error = r.ok ? '' : r.error;
    S.info = r.ok ? `Saved "${name.trim()}" (${r.count} people) in this browser only${S.event.date ? `, and removed automatically after ${S.event.date}` : ''}.` : '';
    render();
  });
  document.getElementById('dedupe').addEventListener('click', () => {
    const d = dedupe(S.people.filter((p) => p.name.trim()));
    S.people = d.people;
    S.warnings = d.warnings;
    render();
  });
  document.getElementById('addmgr')?.addEventListener('click', () => { S.forceMgr = true; render(); });
  document.getElementById('back').addEventListener('click', () => go(1));
  document.getElementById('next').addEventListener('click', () => {
    const d = fullPeople();
    const min = S.mode === 'tools' ? 2 : 3;
    if (d.length < min) { S.error = `Add at least ${min} people with names.`; return render(); }
    S.people = d;
    go(3);
  });
}

// ---- step 3 ----
// "Ready to draw" meter: four plain checks, no pressure on the optional rules.
function readyScore() {
  const items = [
    ['People added', fullPeople().length >= 3],
    ['Event name', !!S.event.name.trim()],
    ['Budget', Number(String(S.event.budget).trim()) > 0],
    ['Reveal date', !!S.event.date],
  ];
  return { items, done: items.filter((i) => i[1]).length, total: items.length };
}
function readyListHtml() {
  const { items, done, total } = readyScore();
  const next = items.find((i) => !i[1]);
  return `<ul class="checklist">${items.map(([label, ok]) => `<li class="${ok ? 'ok' : ''}"><i></i>${esc(label)}</li>`).join('')}</ul><p class="muted" style="margin:6px 0 0">${done === total ? 'All set. Press "Run the draw".' : `Next: add ${esc(next[0].toLowerCase())}. You can also draw without it.`}</p>`;
}
function updateReady() {
  const { done, total } = readyScore();
  const list = document.getElementById('ready-list');
  if (list) list.innerHTML = readyListHtml();
  const pct = document.getElementById('ready-pct');
  if (pct) pct.textContent = `${done}/${total}`;
  setRing(done / total);
  document.getElementById('draw')?.classList.toggle('pulse', done === total);
}
function viewRules() {
  const ppl = fullPeople();
  const hasTeam = ppl.some((p) => p.team);
  if (hasTeam && !S.teamRuleSet) { S.rules.sameTeam = true; S.teamRuleSet = true; } // cross-team by default
  const hasMgr = ppl.some((p) => p.manager);
  const budgets = [200, 500, 1000];
  const custom = !budgets.includes(Number(S.event.budget));
  const name = (id) => ppl.find((p) => p.id === id)?.name ?? id;
  return `
    ${stepper()}
    ${S.error ? `<div class="notice err">${esc(S.error)}</div>` : ''}
    <div class="card ready-card"><div class="ring-wrap">${ringSvg()}<span id="ready-pct" class="ring-pct"></span></div><div><h3 style="margin:0 0 4px">Ready to draw</h3><div id="ready-list">${readyListHtml()}</div></div></div>
    <div class="grid2 even">
      <div class="card">
        <h2>Rules</h2>
        <p class="muted">Nobody gets themselves. Add more rules if you need them.</p>
        <label class="check"><input type="checkbox" id="r-team" ${S.rules.sameTeam ? 'checked' : ''} ${hasTeam ? '' : 'disabled'}> Match only across teams (nobody gets a teammate) ${hasTeam ? '' : '<span class="muted">(no team column)</span>'}</label>
        <label class="check"><input type="checkbox" id="r-mgr" ${S.rules.managerRule ? 'checked' : ''} ${hasMgr ? '' : 'disabled'}> Don't match a manager with their direct reports ${hasMgr ? '' : '<span class="muted">(no manager column)</span>'}</label>
        <h3 style="margin-top:14px">Couples and other pairs to keep apart</h3>
        <div class="row"><select id="pa" class="grow">${ppl.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select><select id="pb" class="grow">${ppl.map((p, i) => `<option value="${p.id}" ${i === 1 ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}</select><button id="addpair">Add</button></div>
        <div style="margin-top:8px">${S.rules.pairs.map(([a, b], i) => `<span class="tag">${esc(name(a))} &harr; ${esc(name(b))}<button class="small ghost" data-rp="${i}" aria-label="Remove pair">&#10005;</button></span>`).join('') || '<span class="muted">None added.</span>'}</div>
      </div>
      <div class="card">
        <h2>Event</h2>
        <div class="field"><label for="ev-sender">Your name (signs the emails)</label><input id="ev-sender" value="${esc(S.event.sender)}" placeholder="Priya Menon, HR"></div>
        <div class="field"><label for="ev-name">Event name</label><input id="ev-name" value="${esc(S.event.name)}" placeholder="Office Secret Santa 2026"></div>
        <div class="field"><label>Budget (&#8377;)</label>
          <div class="chips">${budgets.map((b) => `<span class="chip ${Number(S.event.budget) === b ? 'on' : ''}" data-b="${b}" role="button" tabindex="0">&#8377;${b}</span>`).join('')}<span class="chip ${custom ? 'on' : ''}" data-b="custom" role="button" tabindex="0">Custom</span></div>
          ${custom ? `<input id="ev-budget" type="number" min="0" style="margin-top:8px" value="${esc(S.event.budget)}" placeholder="Amount in &#8377;">` : ''}
        </div>
        <div class="row"><div class="field grow"><label for="ev-date">Reveal date</label><input id="ev-date" type="date" value="${esc(S.event.date)}"></div>
          <div class="field grow"><label for="ev-giftby">Buy gift by</label><input id="ev-giftby" type="date" value="${esc(S.event.giftBy)}"></div></div>
        <div class="field"><label for="ev-theme">Reveal page style</label><select id="ev-theme">${[['corporate', 'Corporate'], ['christmas', 'Christmas'], ['diwali', 'Diwali'], ['newyear', 'New Year']].map(([k, n]) => `<option value="${k}" ${S.event.theme === k ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
        <div class="field"><label for="ev-lang">Language for reveal page and messages</label><select id="ev-lang">${Object.entries(LANGS).map(([k, n]) => `<option value="${k}" ${S.event.lang === k ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
        <div class="field"><label for="ev-notes">Notes for everyone</label><textarea id="ev-notes" placeholder="Gift exchange at 4pm on the 24th, wrapped please.">${esc(S.event.notes)}</textarea></div>
        <label class="check"><input type="checkbox" id="hide" ${S.hide ? 'checked' : ''}> Hide pairs from me (I only send the links)</label>
        <p class="muted">Without this the organizer can see all pairs. With it, the screen never shows who got whom, but anyone holding a link can open it.</p>
      </div>
    </div>
    <div class="stickybar"><button id="back">&larr; Back</button><button class="primary ${readyScore().done === readyScore().total ? 'pulse' : ''}" id="draw">Run the draw</button></div>`;
}
function bindRules() {
  const ppl = fullPeople();
  const sync = () => {
    S.rules.sameTeam = document.getElementById('r-team').checked;
    S.rules.managerRule = document.getElementById('r-mgr').checked;
    S.event.name = document.getElementById('ev-name').value;
    S.event.date = document.getElementById('ev-date').value;
    S.event.giftBy = document.getElementById('ev-giftby').value;
    S.event.sender = document.getElementById('ev-sender').value;
    S.event.lang = document.getElementById('ev-lang').value;
    S.event.theme = document.getElementById('ev-theme').value;
    S.event.notes = document.getElementById('ev-notes').value;
    const b = document.getElementById('ev-budget');
    if (b) S.event.budget = b.value;
    S.hide = document.getElementById('hide').checked;
  };
  app.querySelectorAll('input,textarea,select').forEach((el) => el.addEventListener('change', () => { sync(); updateReady(); }));
  app.querySelectorAll('input[type=text],input:not([type]),textarea,input[type=number]').forEach((el) => el.addEventListener('input', () => { sync(); updateReady(); }));
  requestAnimationFrame(updateReady);
  app.querySelectorAll('[data-b]').forEach((c) => c.addEventListener('click', () => {
    sync();
    S.event.budget = c.dataset.b === 'custom' ? '' : Number(c.dataset.b);
    if (c.dataset.b === 'custom') S.event.budget = ' ';
    render();
    if (c.dataset.b === 'custom') document.getElementById('ev-budget')?.focus();
  }));
  document.getElementById('addpair').addEventListener('click', () => {
    sync();
    const a = document.getElementById('pa').value;
    const b = document.getElementById('pb').value;
    if (a !== b && !S.rules.pairs.some(([x, y]) => (x === a && y === b) || (x === b && y === a))) S.rules.pairs.push([a, b]);
    render();
  });
  app.querySelectorAll('[data-rp]').forEach((b) => b.addEventListener('click', () => { sync(); S.rules.pairs.splice(+b.dataset.rp, 1); render(); }));
  document.getElementById('back').addEventListener('click', () => { sync(); go(2); });
  document.getElementById('draw').addEventListener('click', async () => {
    sync();
    await runDraw(ppl);
  });
}

async function runDraw(ppl = fullPeople()) {
  const r = draw(ppl, S.rules);
  if (!r.ok) { S.error = r.error; return render(); }
  const ev = { theme: S.event.theme || 'corporate', event: S.event.name.trim(), budget: String(S.event.budget).trim(), date: S.event.date, notes: S.event.notes.trim(), lang: S.event.lang || 'en' };
  const base = BASE_URL;
  const links = await Promise.all(r.pairs.map((p) => encodeLink({ giver: p.giver.name, giftee: p.giftee.name, wishlist: p.giftee.wishlist || '', ...ev }, base)));
  const proof = await commit(r.pairs);
  S.result = { pairs: r.pairs, links, ...proof, showSalt: false, qr: {}, sent: new Set(), justDone: true, seconds: S.t0 ? Math.round((Date.now() - S.t0) / 1000) : null };
  trackDraw(r.pairs.length);
  go(4);
}

// ---- step 4 ----
const digits = (s) => String(s || '').replace(/\D/g, '');
function waLink(p, link) {
  const lang = S.event.lang || 'en';
  const ev = S.event.name.trim();
  const budget = String(S.event.budget).trim();
  const text = shareText(lang, { name: p.name, event: ev, budget, link });
  const num = digits(p.phone);
  return `https://wa.me/${num.length === 10 ? '91' + num : num}?text=${encodeURIComponent(text)}`;
}
function viewShare() {
  const R = S.result;
  return `
    ${stepper()}
    <div class="success ${R.justDone ? 'pop' : ''}"><span class="success-ic">${checkSvg()}</span><div><strong>Draw complete for ${R.pairs.length} people</strong><div class="muted">${R.seconds != null && R.seconds < 3600 ? `From list to links in ${Math.floor(R.seconds / 60)}:${String(R.seconds % 60).padStart(2, '0')}. ` : ''}${S.hide ? 'Pairs are hidden on this screen.' : 'You can see all pairs below (organizer view).'}</div></div></div>
    <div class="card tracker"><div class="row"><strong class="grow">Delivery progress</strong><span><b id="sent-n">${R.sent.size}</b> of ${R.pairs.length} sent</span></div><div class="meter"><i id="sent-bar" style="width:${(R.sent.size / R.pairs.length) * 100}%"></i></div><p class="muted" id="sent-msg" style="margin:6px 0 0">${R.sent.size === R.pairs.length ? 'All links delivered.' : 'Sending a WhatsApp message or copying a link marks that person as sent.'}</p></div>
    <div class="card">
      <div class="row"><h2 class="grow" style="margin:0">Send each person their link</h2>
        <button class="primary" id="sendseq">Send emails one by one</button><button id="csv">Download links (CSV)</button><button id="mailmerge" title="One row per person with a ready subject and message, for Outlook or Gmail mail merge">Mail-merge file</button><button id="print">Print chits</button><button id="ics">Add dates to calendar</button></div>
      <p class="muted">Each link opens only that person's giftee. Treat links like secrets. Email opens your own mail app with the message ready. For a whole team at once, use the mail-merge file.</p>
      <div id="sender"></div>
      <div class="tablewrap"><table class="share-table">
        <thead><tr><th>#</th><th>Person</th>${S.hide ? '' : '<th>Gifts to</th>'}<th>Share</th></tr></thead>
        <tbody>${R.pairs.map((p, i) => `<tr data-row="${i}" class="${R.sent.has(i) ? 'sent' : ''}"><td class="num">${i + 1}</td><td>${esc(p.giver.name)} <span class="sent-tag" data-tag="${i}">${R.sent.has(i) ? 'Sent' : ''}</span></td>${S.hide ? '' : `<td data-label="Gifts to">${esc(p.giftee.name)}</td>`}<td><div class="row">
          <a class="btn small wa" data-wa-send="${i}" target="_blank" rel="noopener noreferrer" href="${esc(waLink(p.giver, R.links[i]))}">WhatsApp</a>
          <a class="btn small" data-mail-send="${i}" href="${esc(mailLink(S.event.lang || 'en', p.giver, R.links[i], { event: S.event.name, budget: S.event.budget, date: S.event.date, giftBy: S.event.giftBy, sender: S.event.sender }))}">Email</a>
          <button class="small" data-copy="${i}">Copy link</button>
          <button class="small" data-qr="${i}">QR</button><button class="small ghost" data-mark="${i}">${R.sent.has(i) ? 'Undo' : 'Mark sent'}</button></div>
          <div id="qr-${i}">${R.qr[i] ? `<img class="qr" alt="QR for ${esc(p.giver.name)}" src="${R.qr[i]}">` : ''}</div></td></tr>`).join('')}</tbody>
      </table></div>
    </div>
    <div class="grid2 even">
      <div class="card">
        <h3>Fairness proof</h3>
        <p class="muted">This code locks in the draw. Post it in your group now, share the secret salt after the reveal, and anyone can check nothing was changed.</p>
        <div class="hash" id="hash">${R.hash}</div>
        <div class="actions"><button id="copyhash">Copy code</button><button id="salt">${R.showSalt ? 'Hide salt' : 'Show salt'}</button></div>
        ${R.showSalt ? `<div class="hash" style="margin-top:8px">${R.salt}</div>` : ''}
      </div>
      <div class="card">
        <h3>Need to start over?</h3>
        <p class="muted">A re-draw creates all-new links. Old links stop being valid for the event.</p>
        <div class="actions"><button id="redraw">Re-draw</button><button class="danger" id="wipe">Wipe everything now</button></div>
      </div>
    </div>
    <div class="card nudge">
      <h3>Run a draw for another team?</h3>
      <p class="muted">Your list stays private. Start a fresh draw, or tell a colleague about SecretSantaFest.</p>
      <div class="actions"><button class="primary" id="nudge-new">New draw for another team</button><button id="fb-share">How did it go? Give feedback</button><a class="btn wa" id="nudge-share" target="_blank" rel="noopener noreferrer" href="https://wa.me/?text=${encodeURIComponent('We ran our Secret Santa on SecretSantaFest. Free, no login, and our list never left the browser: ' + BASE_URL)}">Share on WhatsApp</a></div>
    </div>
    <div id="print-area"></div>
    <div class="stickybar"><button id="back">&larr; Back to rules</button><span class="muted">Closing this tab clears everything. Download the CSV first.</span></div>`;
}
function bindShare() {
  const R = S.result;
  const total = R.pairs.length;
  const paint = () => {
    document.getElementById('sent-n').textContent = R.sent.size;
    document.getElementById('sent-bar').style.width = `${(R.sent.size / total) * 100}%`;
    document.getElementById('sent-msg').textContent = R.sent.size === total ? 'All links delivered.' : `${total - R.sent.size} to go. Sending a WhatsApp message or copying a link marks that person as sent.`;
    app.querySelectorAll('[data-row]').forEach((tr) => {
      const i = +tr.dataset.row;
      const on = R.sent.has(i);
      tr.classList.toggle('sent', on);
      tr.querySelector('[data-tag]').textContent = on ? 'Sent' : '';
      const m = tr.querySelector('[data-mark]');
      if (m) m.textContent = on ? 'Undo' : 'Mark sent';
    });
  };
  const markSent = (i, on = true) => {
    const was = R.sent.size === total;
    if (on) R.sent.add(i); else R.sent.delete(i);
    paint();
    if (on && !was && R.sent.size === total) burst();
  };
  app.querySelectorAll('[data-wa-send]').forEach((a) => a.addEventListener('click', () => markSent(+a.dataset.waSend)));
  app.querySelectorAll('[data-mail-send]').forEach((a) => a.addEventListener('click', () => markSent(+a.dataset.mailSend)));
  app.querySelectorAll('[data-mark]').forEach((b) => b.addEventListener('click', () => markSent(+b.dataset.mark, !R.sent.has(+b.dataset.mark))));
  if (R.justDone) { R.justDone = false; burst(); }
  document.getElementById('fb-share')?.addEventListener('click', openFeedback);
  // ---- guided email sender: one person at a time, you review and press Send in your own mail ----
  const box = document.getElementById('sender');
  let savedKind = 'gmail';
  try { savedKind = localStorage.getItem('ssf-mailkind') || 'gmail'; } catch { /* ignore */ }
  const SEND = { idx: 0, kind: savedKind, opened: false };
  const nextUnsent = (from) => { for (let k = 1; k <= total; k++) { const j = (from + k) % total; if (!R.sent.has(j)) return j; } return -1; };
  const draft = (i) => {
    const lang = S.event.lang || 'en';
    const p = R.pairs[i].giver;
    return { to: p.email || '', subject: mailSubject(lang, S.event.name), body: emailBody(lang, { name: p.name, event: S.event.name, budget: S.event.budget, date: S.event.date, giftBy: S.event.giftBy, link: R.links[i], sender: S.event.sender }) };
  };
  const paintSender = () => {
    if (SEND.closed) { box.innerHTML = ''; return; }
    if (R.sent.size === total) {
      box.innerHTML = '<div class="sender done"><strong>All ' + total + ' emails are marked as sent.</strong> <button id="sq-close" class="small">Close</button></div>';
      box.querySelector('#sq-close').onclick = () => { SEND.closed = true; paintSender(); };
      return;
    }
    const i = SEND.idx;
    const p = R.pairs[i].giver;
    const d = draft(i);
    box.innerHTML = `<div class="sender"><div class="row"><strong class="grow">Email ${i + 1} of ${total}: ${esc(p.name)}</strong><span class="muted">${R.sent.size} sent</span><button class="small ghost" id="sq-close" aria-label="Close">&#10005;</button></div>
      <div class="meter"><i style="width:${(R.sent.size / total) * 100}%"></i></div>
      <div class="field"><label for="sq-kind">Open with</label><select id="sq-kind"><option value="gmail">Gmail in the browser</option><option value="outlook">Outlook on the web</option><option value="default">My computer's mail app (needs one set up)</option></select></div>
      <p class="muted" style="margin:6px 0">From: your own mail account. To: <strong>${d.to ? esc(d.to) : 'no email on file'}</strong></p>
      ${d.to ? '' : '<div class="notice err">There is no email address for this person. Add it in the people step, or skip.</div>'}
      ${SEND.kind === 'default' ? '<p class="muted">Your browser may ask "Open Outlook?" (or your mail app). Choose Open. If nothing happens, use Copy text and paste it into a new email, or pick Gmail or Outlook on the web above.</p>' : '<p class="muted">A new tab opens. Sign in to your mail there if asked.</p>'}
      <div class="field"><label for="sq-sub">Subject</label><input id="sq-sub" value="${esc(d.subject)}"></div>
      <div class="field"><label for="sq-body">Message (you can edit it)</label><textarea id="sq-body" rows="4">${esc(d.body)}</textarea></div>
      <div class="actions"><button class="primary" id="sq-open" ${d.to ? '' : 'disabled'}>${SEND.opened ? 'Open again' : 'Open email'}</button><button id="sq-sent" class="${SEND.opened ? 'primary' : ''}">Sent, next &rarr;</button><button id="sq-copy" class="ghost">Copy text</button><button id="sq-skip" class="ghost">Skip</button><button id="sq-prev" class="ghost">Back</button></div></div>`;
    document.getElementById('sq-kind').value = SEND.kind;
    document.getElementById('sq-kind').onchange = (e) => { SEND.kind = e.target.value; try { localStorage.setItem('ssf-mailkind', SEND.kind); } catch { /* ignore */ } paintSender(); };
    document.getElementById('sq-close').onclick = () => { SEND.closed = true; paintSender(); };
    document.getElementById('sq-open').onclick = () => {
      const url = composeUrl(SEND.kind, d.to, document.getElementById('sq-sub').value, document.getElementById('sq-body').value);
      if (SEND.kind === 'default') { const a = Object.assign(document.createElement('a'), { href: url }); document.body.appendChild(a); a.click(); a.remove(); } else window.open(url, '_blank', 'noopener');
      SEND.opened = true;
      paintSender();
    };
    document.getElementById('sq-sent').onclick = () => { markSent(i); SEND.opened = false; const n = nextUnsent(i); if (n >= 0) SEND.idx = n; paintSender(); };
    document.getElementById('sq-copy').onclick = async (e) => {
      await navigator.clipboard?.writeText(`To: ${d.to}\nSubject: ${document.getElementById('sq-sub').value}\n\n${document.getElementById('sq-body').value}`);
      e.target.textContent = 'Copied';
    };
    document.getElementById('sq-skip').onclick = () => { SEND.opened = false; SEND.idx = (i + 1) % total; paintSender(); };
    document.getElementById('sq-prev').onclick = () => { SEND.opened = false; SEND.idx = (i - 1 + total) % total; paintSender(); };
  };
  document.getElementById('sendseq').addEventListener('click', () => {
    SEND.closed = false;
    SEND.idx = R.sent.has(0) ? Math.max(nextUnsent(0), 0) : 0;
    paintSender();
    box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });
  app.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', async () => {
    await navigator.clipboard?.writeText(R.links[+b.dataset.copy]);
    markSent(+b.dataset.copy);
    b.textContent = 'Copied ✓';
    setTimeout(() => (b.textContent = 'Copy link'), 1500);
  }));
  app.querySelectorAll('[data-qr]').forEach((b) => b.addEventListener('click', async () => {
    const i = +b.dataset.qr;
    R.qr[i] = R.qr[i] ? '' : await QRCode.toDataURL(R.links[i], { margin: 1, width: 280 });
    document.getElementById(`qr-${i}`).innerHTML = R.qr[i] ? `<img class="qr" alt="QR code" src="${R.qr[i]}">` : '';
  }));
  document.getElementById('csv').addEventListener('click', () => {
    const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const head = ['Name', 'Email', 'WhatsApp', ...(S.hide ? [] : ['Gifts to']), 'Link'];
    const lines = R.pairs.map((p, i) => [p.giver.name, p.giver.email, p.giver.phone, ...(S.hide ? [] : [p.giftee.name]), R.links[i]].map(q).join(','));
    download('secretsantafest-links.csv', `\ufeff${[head.map(q).join(','), ...lines].join('\r\n')}`, 'text/csv'); // BOM so Excel shows Indian scripts correctly
  });
  document.getElementById('mailmerge').addEventListener('click', () => {
    download('secret-santa-mail-merge.csv', `\ufeff${mailMergeCsv(R.pairs, R.links, { lang: S.event.lang || 'en', event: S.event.name, budget: S.event.budget, date: S.event.date, giftBy: S.event.giftBy, sender: S.event.sender, hide: S.hide })}`, 'text/csv');
  });
  document.getElementById('print').addEventListener('click', async () => {
    const imgs = await Promise.all(R.links.map((l) => QRCode.toDataURL(l, { margin: 1, width: 300 })));
    const html = R.pairs.map((p, i) => `<div class="chit"><h3>${esc(p.giver.name)}</h3><p>${esc(S.event.name || 'Secret Santa')}</p><img alt="QR" src="${imgs[i]}"><p>Scan to see who you gift.<br>Keep it secret!</p></div>`).join('');
    printSheetDoc({ html, pageCss: 'size: A4 portrait; margin: 14mm 10mm', cls: 'chits', title: 'Reveal chits', label: 'Reveal chits' });
  });
  document.getElementById('ics').addEventListener('click', () => {
    const name = S.event.name.trim() || 'Secret Santa';
    const ev = [];
    if (S.event.date) ev.push({ title: `${name}: reveal day`, date: S.event.date, description: 'Open your private reveal link to see who you are gifting.', remindDaysBefore: 1 });
    if (S.event.giftBy) ev.push({ title: `${name}: gift deadline`, date: S.event.giftBy, remindDaysBefore: 2 });
    const r = buildIcs(ev);
    if (!r.ok) { alert('Set a reveal date or a "buy gift by" date in the event settings first.'); return; }
    download('secret-santa.ics', r.text, 'text/calendar');
  });
  document.getElementById('nudge-new').addEventListener('click', () => {
    if (confirm('Start a new draw? Download the CSV first if you still need these links.')) {
      const mode = S.mode;
      S = { ...fresh(), mode, event: { ...S.event, date: '', giftBy: '' } };
      render();
    }
  });
  document.getElementById('copyhash').addEventListener('click', () => navigator.clipboard?.writeText(R.hash));
  document.getElementById('salt').addEventListener('click', () => { R.showSalt = !R.showSalt; render(); });
  document.getElementById('redraw').addEventListener('click', async () => {
    if (confirm('Re-draw will create new links. All old links will stop matching the new draw. Continue?')) await runDraw();
  });
  document.getElementById('wipe').addEventListener('click', () => {
    if (confirm('Clear all names, pairs and links from this page?')) { S = { ...fresh(), mode: S.mode }; render(); }
  });
  document.getElementById('back').addEventListener('click', () => go(3));
}

function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ---- render ----
function render() {
  const toolCtx = { S, esc, render, go, download, fullPeople, stepper };
  const views = { 1: [viewImport, bindImport], 2: [viewPeople, bindPeople], 3: S.mode === 'tools' ? [() => viewTools(toolCtx), () => bindTools(toolCtx)] : [viewRules, bindRules], 4: [viewShare, bindShare] };
  const [v, b] = views[S.step];
  app.innerHTML = v();
  b();
  app.querySelectorAll('[data-count]').forEach((el) => countUp(el, +el.dataset.count));
}
// Names handed over from the browser extension arrive in the URL fragment (#list=...).
// They are loaded straight into the people step and the fragment is removed from the address bar.
const handed = decodeList(location.hash);
if (handed) {
  S.people = handed.map((name, i) => ({ id: String(i + 1), name, email: '', phone: '', team: '', location: '', manager: '', wishlist: '' }));
  S.importWarnings = [];
  S.step = 2;
  history.replaceState(null, '', location.pathname + location.search);
}
// Quick links: /#start=santa, /#start=raffle, /#start=<template id>
const start = parseStart(location.hash);
if (start) {
  const tpl = STARTERS.find((x) => x.id === start);
  if (tpl) applyStarter(tpl);
  else if (start === 'santa') S.mode = 'santa';
  else if (TOOLS.some((x) => x.id === start)) {
    S.mode = 'tools';
    S.tool = { id: start, opts: {}, title: '', scope: '', skip: false, result: null, error: '' };
  }
  history.replaceState(null, '', location.pathname + location.search);
}
syncModeButtons();
window.addEventListener('season-change', () => {
  if (S.step === 1) S.event.theme = SEASONS[activeSeason()].reveal;
  render();
});
render();
document.getElementById('help-btn')?.addEventListener('click', () => startGuide(S));
const fbLink = document.getElementById('feedback-link');
if (fbLink) { fbLink.hidden = false; fbLink.addEventListener('click', (e) => { e.preventDefault(); openFeedback(); }); }
document.getElementById('feedback-top')?.addEventListener('click', openFeedback);
initCoffee();
openFromHash();
document.getElementById('clear-data')?.addEventListener('click', (e) => {
  e.preventDefault();
  if (!store) return;
  if (confirm('Delete everything this site saved in your browser (saved groups, history, preferences)?')) {
    const n = clearAll(store);
    S.info = n ? 'Saved data deleted from this browser.' : 'Nothing was saved in this browser.';
    render();
  }
});
if (!document.body.classList.contains('embed') && S.step === 1 && !start) setTimeout(() => offerGuide(() => startGuide(S)), 900);
if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
window.addEventListener('beforeunload', (e) => {
  if (S.result) { e.preventDefault(); e.returnValue = ''; }
});

// ---- mode switch (Secret Santa / Event tools) ----
document.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => {
  if (S.mode === b.dataset.mode) return;
  if (S.result && !confirm('Switching clears your current draw links. Continue?')) return;
  const people = S.people;
  S = { ...fresh(), mode: b.dataset.mode, people, sheets: S.sheets, step: people.length ? Math.min(S.step, 2) : 1 };
  document.querySelectorAll('[data-mode]').forEach((x) => x.classList.toggle('on', x.dataset.mode === S.mode));
  render();
}));
