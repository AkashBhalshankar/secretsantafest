import QRCode from 'qrcode';
import { printSheetDoc } from './print-doc.js';
import { recurringPlan, quickLink, embedCode } from '../../core/growth.js';
import { parseAgenda, qrPayload, parseQrPayload, renderTemplate, TEMPLATES, whatsappUrl, mailtoUrl, summarize, fillCertificate } from '../../core/organizer.js';

export const HELPERS = [
  { id: 'badges', icon: '\u{1F4DB}', name: 'Badges and tent cards', desc: 'Printable name badges or folded table cards (save as PDF).' },
  { id: 'certs', icon: '\u{1F3C5}', name: 'Certificates', desc: 'One certificate per person, ready to print or save as PDF.' },
  { id: 'checkin', icon: '✅', name: 'Check-in and headcount', desc: 'Search, tick people off or scan QR badges. Live counter.' },
  { id: 'runshow', icon: '⏱️', name: 'Run-of-show timer', desc: 'Agenda with a live big-screen countdown per session.' },
  { id: 'announce', icon: '\u{1F4E3}', name: 'Announcement templates', desc: 'Invite, reminder and thank-you for WhatsApp and email.' },
  { id: 'recurring', icon: '\u{1F501}', name: 'Recurring events', desc: 'Every Monday pick a facilitator, with a calendar file.' },
  { id: 'embed', icon: '\u{1F517}', name: 'Embed and quick links', desc: 'A copy-paste widget or short link for blogs, Notion and chats.' },
  { id: 'summary', icon: '\u{1F4C4}', name: 'Post-event summary', desc: 'One page with attendance, winners and a feedback link.' },
];
export const isHelper = (id) => HELPERS.some((h) => h.id === id);

const ids = HELPERS.map((h) => h.id);
const hs = (S) => (S.hs ??= { checked: {}, winners: [], badges: {}, cert: {}, agenda: {}, announce: {}, summary: {} });
const val = (id) => document.getElementById(id)?.value ?? '';

/** Put HTML into #print-area with a page size, then open the print dialog (Save as PDF works there). */
function printSheet(html, pageCss, cls, label = '') {
  printSheetDoc({ html, pageCss, cls: `sheet ${cls}`, label, frame: cls !== 'certs' });
}

export function viewHelper(ctx) {
  const { S, esc, fullPeople } = ctx;
  const id = S.tool.id;
  const H = hs(S);
  const ppl = fullPeople();
  const meta = HELPERS.find((h) => h.id === id);
  const head = `<h2>${esc(meta.name)}</h2><p class="muted">${esc(meta.desc)} Everything stays in your browser.</p>`;
  const f = (label, input) => `<div class="field"><label>${label}</label>${input}</div>`;

  if (id === 'badges') {
    const b = H.badges;
    return `<div class="card">${head}<div class="grid2 even"><div>
      ${f('Type', `<select id="b-type"><option value="badge" ${b.type !== 'tent' ? 'selected' : ''}>Name badges (2 x 4 per page)</option><option value="tent" ${b.type === 'tent' ? 'selected' : ''}>Tent cards (fold in the middle)</option></select>`)}
      ${f('Event name', `<input id="b-event" value="${esc(b.event ?? '')}" placeholder="Annual Day 2026">`)}
      <label class="check"><input type="checkbox" id="b-team" ${b.team !== false ? 'checked' : ''}> Show team</label>
      <label class="check"><input type="checkbox" id="b-qr" ${b.qr ? 'checked' : ''}> Add a QR code for scanning at check-in</label>
      <button class="primary" id="b-print">Print / Save as PDF (${ppl.length})</button></div>
      <div><p class="muted">Preview</p><div id="b-prev"></div></div></div></div>`;
  }
  if (id === 'certs') {
    const c = H.cert;
    return `<div class="card">${head}<div class="grid2 even"><div>
      ${f('Certificate title', `<input id="c-title" value="${esc(c.title ?? 'Certificate of Appreciation')}">`)}
      ${f('Text (use {name} and {team})', `<textarea id="c-body">${esc(c.body ?? 'This certificate is proudly presented to {name} for outstanding contribution and participation.')}</textarea>`)}
      ${f('Event / occasion', `<input id="c-event" value="${esc(c.event ?? '')}" placeholder="Annual Day 2026">`)}
      ${f('Date', `<input id="c-date" type="date" value="${esc(c.date ?? '')}">`)}
      ${f('Signed by', `<input id="c-sign" value="${esc(c.sign ?? '')}" placeholder="Name, designation">`)}
      <button class="primary" id="c-print">Print / Save as PDF (${ppl.length})</button></div>
      <div><p class="muted">Preview (first person)</p><div id="c-prev"></div></div></div></div>`;
  }
  if (id === 'checkin') {
    const done = ppl.filter((p) => H.checked[p.id]).length;
    return `<div class="card">${head}
      <div class="row"><div class="grow"><input id="ci-q" placeholder="Search name or team" aria-label="Search"></div>
        <button id="ci-scan">&#128247; Scan QR</button><button id="ci-add">+ Walk-in</button><button id="ci-csv">Download CSV</button></div>
      <video id="ci-video" playsinline muted style="display:none;max-width:320px;border-radius:10px;margin-top:10px"></video>
      <p id="ci-msg" class="muted" role="status"></p>
      <div class="bigcount"><span id="ci-n">${done}</span> / <span id="ci-t">${ppl.length}</span> checked in <span class="muted" id="ci-rate"></span></div>
      <div class="tablewrap"><table style="min-width:0"><thead><tr><th>In</th><th>Name</th><th>Team</th></tr></thead>
      <tbody id="ci-body">${ppl.map((p) => `<tr data-id="${esc(p.id)}" data-s="${esc((p.name + ' ' + (p.team || '')).toLowerCase())}"><td><input type="checkbox" data-ci="${esc(p.id)}" ${H.checked[p.id] ? 'checked' : ''} aria-label="Check in ${esc(p.name)}" style="width:22px;height:22px"></td><td>${esc(p.name)}</td><td>${esc(p.team || '')}</td></tr>`).join('')}</tbody></table></div>
      <p class="muted">Not stored anywhere. Download the CSV before closing the tab.</p></div>`;
  }
  if (id === 'runshow') {
    const a = H.agenda;
    const parsed = parseAgenda(a.text ?? DEFAULT_AGENDA, a.start ?? '10:00');
    return `<div class="card">${head}<div class="grid2 even"><div>
      ${f('Start time', `<input id="a-start" type="time" value="${esc(a.start ?? '10:00')}">`)}
      ${f('Sessions (one per line, minutes at the end)', `<textarea id="a-text" style="min-height:170px">${esc(a.text ?? DEFAULT_AGENDA)}</textarea>`)}
      <button class="primary" id="a-go" ${parsed.ok ? '' : 'disabled'}>&#9654; Start big-screen timer</button></div>
      <div>${parsed.ok ? `<div class="tablewrap"><table style="min-width:0"><thead><tr><th>#</th><th>Session</th><th>Time</th><th>Min</th></tr></thead><tbody>${parsed.rows.map((r) => `<tr><td class="num">${r.n}</td><td>${esc(r.title)}</td><td>${r.start}&ndash;${r.end}</td><td>${r.minutes}</td></tr>`).join('')}</tbody></table></div><p class="muted">Total ${parsed.totalMinutes} min, ends ${parsed.endTime}.</p>` : `<div class="notice err">${esc(parsed.error)}</div>`}</div></div></div>`;
  }
  if (id === 'announce') {
    const a = H.announce;
    const key = a.key ?? 'invite';
    const need = (v, label) => (String(v ?? '').trim() ? v : `[${label}]`); // keep the sentence readable until the details are typed
    const vars = { event: need(a.event, 'event'), date: need(a.date, 'date'), time: need(a.time, 'time'), venue: a.venue, rsvp: a.rsvp, feedback: a.feedback, budget: a.budget, when: a.when ?? 'tomorrow', extra: a.extra ? `${a.extra.trim().replace(/[.!]*$/, '')}. ` : '' };
    const msg = renderTemplate(key, { ...vars, name: '{name}' }).text;
    return `<div class="card">${head}<div class="grid2 even"><div>
      ${f('Template', `<select id="n-key">${Object.entries(TEMPLATES).map(([k, t]) => `<option value="${k}" ${k === key ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select>`)}
      ${f('Event', `<input id="n-event" value="${esc(a.event ?? '')}" placeholder="Diwali Mela">`)}
      <div class="row"><div class="grow">${f('Date', `<input id="n-date" value="${esc(a.date ?? '')}" placeholder="5 Nov">`)}</div><div class="grow">${f('Time', `<input id="n-time" value="${esc(a.time ?? '')}" placeholder="4 PM">`)}</div></div>
      ${f('Venue', `<input id="n-venue" value="${esc(a.venue ?? '')}" placeholder="Cafeteria, 2nd floor">`)}
      ${f('RSVP link (optional)', `<input id="n-rsvp" value="${esc(a.rsvp ?? '')}">`)}
      ${f('Feedback link (thank-you)', `<input id="n-feedback" value="${esc(a.feedback ?? '')}">`)}
      ${f('Budget in rupees (Secret Santa)', `<input id="n-budget" value="${esc(a.budget ?? '')}">`)}
      ${f('Reminder "when" (reminder)', `<input id="n-when" value="${esc(a.when ?? 'tomorrow')}">`)}
      ${f('Extra line (optional)', `<input id="n-extra" value="${esc(a.extra ?? '')}" placeholder="Wear traditional.">`)}</div>
      <div><p class="muted">Message ({name} is replaced per person)</p><textarea id="n-msg" style="min-height:140px">${esc(a.msg ?? msg)}</textarea>
      <div class="actions"><button id="n-copy">Copy</button><button id="n-reset">Reset text</button><a class="btn small wa" id="n-wa" target="_blank" rel="noopener noreferrer" href="#">WhatsApp (pick contact)</a><a class="btn" id="n-mail" href="#">Email</a></div>
      <h3 style="margin-top:14px">Send one by one</h3>
      <div class="tablewrap" style="max-height:260px;overflow:auto"><table style="min-width:0"><tbody>${ppl.map((p, i) => `<tr><td>${esc(p.name)}</td><td><a class="btn small wa" data-wa="${i}" target="_blank" rel="noopener noreferrer" href="#">WhatsApp</a></td></tr>`).join('')}</tbody></table></div></div></div></div>`;
  }
  if (id === 'recurring') {
    const r = (H.recurring ??= {});
    const plan = r.startDate ? recurringPlan(ppl, { title: r.title || 'Facilitator', weekday: +(r.weekday ?? 1), startDate: r.startDate, count: +(r.count ?? 8), time: r.time || '', minutes: 30 }) : null;
    const days = [['1', 'Monday'], ['2', 'Tuesday'], ['3', 'Wednesday'], ['4', 'Thursday'], ['5', 'Friday'], ['6', 'Saturday'], ['0', 'Sunday']];
    return `<div class="card">${head}<div class="grid2 even"><div>
      ${f('What is picked each time?', `<input id="rc-title" value="${esc(r.title ?? 'Facilitator')}" placeholder="Facilitator">`)}
      ${f('Repeats every', `<select id="rc-day">${days.map(([v, n]) => `<option value="${v}" ${String(r.weekday ?? 1) === v ? 'selected' : ''}>${n}</option>`).join('')}</select>`)}
      ${f('Starting from', `<input id="rc-start" type="date" value="${esc(r.startDate ?? '')}">`)}
      ${f('Time (optional)', `<input id="rc-time" type="time" value="${esc(r.time ?? '')}">`)}
      ${f('How many weeks', `<input id="rc-count" type="number" min="1" max="104" value="${esc(r.count ?? 8)}">`)}
      <button class="primary" id="rc-ics" ${plan?.ok ? '' : 'disabled'}>Download calendar file (.ics)</button>
      <p class="muted">Open the file in Google Calendar, Outlook or Apple Calendar. Each week has a reminder one day before.</p></div>
      <div>${plan ? (plan.ok ? `<div class="tablewrap"><table style="min-width:0"><thead><tr><th>Date</th><th>${esc(r.title || 'Facilitator')}</th></tr></thead><tbody>${plan.rows.map((x) => `<tr><td>${x.date}</td><td>${esc(x.people[0].name)}</td></tr>`).join('')}</tbody></table></div><p class="muted">Everyone goes once before anyone repeats.</p>` : `<div class="notice err">${esc(plan.error)}</div>`) : '<p class="muted">Pick a start date to see the plan.</p>'}</div></div></div>`;
  }
  if (id === 'embed') {
    const e = (H.embed ??= {});
    const tool = e.tool ?? 'santa';
    const base = (import.meta.env.VITE_BASE_URL || location.origin).replace(/\/$/, '');
    const opts = [['santa', 'Secret Santa'], ...(ctx.TOOLS || []).filter((t) => t.group !== 'helpers').map((t) => [t.id, t.name])];
    return `<div class="card">${head}<div class="grid2 even"><div>
      ${f('Which tool?', `<select id="em-tool">${opts.map(([v, n]) => `<option value="${v}" ${tool === v ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>`)}
      ${f('Quick link (share in chats)', `<input id="em-link" readonly value="${esc(quickLink(base, tool))}">`)}
      <button id="em-copy-link">Copy link</button></div>
      <div>${f('Embed code (blogs, Notion, intranet)', `<textarea id="em-code" readonly style="min-height:150px">${esc(embedCode(base, tool))}</textarea>`)}
      <button id="em-copy-code">Copy embed code</button>
      <p class="muted">The embedded tool runs entirely in the visitor's browser. Nothing is sent to us or to your site.</p></div></div></div>`;
  }
  // summary
  const s = H.summary;
  const sum = summarize({ people: ppl, checked: H.checked, winners: H.winners });
  const noCheckin = !Object.keys(H.checked).length;
  return `<div class="card">${head}<div class="grid2 even"><div>
    ${f('Event name', `<input id="s-event" value="${esc(s.event ?? '')}">`)}
    ${f('Date', `<input id="s-date" type="date" value="${esc(s.date ?? '')}">`)}
    ${f('Feedback link', `<input id="s-fb" value="${esc(s.fb ?? '')}">`)}
    ${f('Highlights / notes', `<textarea id="s-notes">${esc(s.notes ?? '')}</textarea>`)}
    ${noCheckin ? '<div class="notice">No check-ins recorded yet. Use "Check-in and headcount" during the event and attendance will appear here.</div>' : ''}
    <button class="primary" id="s-print">Print / Save as PDF</button></div>
    <div><div class="bigcount">${sum.attended} / ${sum.total} attended <span class="muted">(${sum.rate}%)</span></div>
      <table style="min-width:0"><tbody>${sum.byTeam.map((t) => `<tr><td>${esc(t.team)}</td><td>${t.attended} / ${t.total}</td></tr>`).join('')}</tbody></table>
      ${sum.winners.length ? `<h3 style="margin-top:12px">Winners</h3><p>${sum.winners.map(esc).join(', ')}</p>` : '<p class="muted">Raffle winners from this session show up here.</p>'}</div></div></div>`;
}

const DEFAULT_AGENDA = 'Welcome 10\nKeynote 30\nTea break 15\nPanel discussion 45\nAwards and closing 20';

function badgeHtml(p, o, qr) {
  const esc = escHtml;
  if (o.type === 'tent') {
    const inner = `<div class="t-name">${esc(p.name)}</div>${o.team !== false && p.team ? `<div class="t-sub">${esc(p.team)}</div>` : ''}${o.event ? `<div class="t-ev">${esc(o.event)}</div>` : ''}`;
    return `<div class="tent"><div class="tent-top">${inner}</div><div class="tent-bot">${inner}</div></div>`;
  }
  return `<div class="badge"><div class="b-ev">${esc(o.event || '')}</div><div class="b-name">${esc(p.name)}</div>${o.team !== false && p.team ? `<div class="b-team">${esc(p.team)}</div>` : ''}${qr ? `<img alt="" src="${qr}">` : ''}</div>`;
}
const escHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function certHtml(p, c) {
  const e = escHtml;
  const d = c.date ? new Date(`${c.date}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : '';
  return `<div class="cert"><div class="cert-in"><div class="cert-title">${e(c.title ?? 'Certificate of Appreciation')}</div>
    <div class="cert-name">${e(p.name)}</div><div class="cert-body">${e(fillCertificate(c.body ?? '', p)).replace(/\n/g, '<br>')}</div>
    ${c.event ? `<div class="cert-event">${e(c.event)}</div>` : ''}
    <div class="cert-foot"><span>${e(d)}</span><span class="sign">${e(c.sign || '')}</span></div></div></div>`;
}

function agendaOverlay(rows) {
  const ov = document.createElement('div');
  ov.className = 'bigscreen';
  ov.innerHTML = '<button class="bs-close" aria-label="Close">&#10005;</button><small id="r-now"></small><h1 id="r-title"></h1><div class="bs-main count" id="r-clock" style="min-height:0"></div><p id="r-next" style="opacity:.8;font-size:clamp(1rem,2.5vw,1.6rem)"></p><div class="actions" style="justify-content:center"><button id="r-prev">&larr; Prev</button><button id="r-pause">Pause</button><button id="r-add">+1 min</button><button id="r-nextb">Next &rarr;</button></div>';
  document.body.append(ov);
  let i = 0;
  let left = rows[0].minutes * 60;
  let paused = false;
  const mm = (s) => `${String(Math.floor(Math.abs(s) / 60)).padStart(2, '0')}:${String(Math.abs(s) % 60).padStart(2, '0')}`;
  const paint = () => {
    ov.querySelector('#r-now').textContent = `Session ${i + 1} of ${rows.length} · ${rows[i].start}-${rows[i].end}`;
    ov.querySelector('#r-title').textContent = rows[i].title;
    const clock = ov.querySelector('#r-clock');
    clock.textContent = (left < 0 ? '+' : '') + mm(left);
    clock.style.color = left < 0 ? '#ff8a80' : left <= 60 ? '#ffd54f' : '#fff';
    ov.querySelector('#r-next').textContent = rows[i + 1] ? `Next: ${rows[i + 1].title} (${rows[i + 1].minutes} min)` : 'Last session';
    ov.querySelector('#r-pause').textContent = paused ? 'Resume' : 'Pause';
  };
  const go = (n) => { i = Math.max(0, Math.min(rows.length - 1, n)); left = rows[i].minutes * 60; paint(); };
  const timer = setInterval(() => { if (!paused) { left--; paint(); } }, 1000);
  const close = () => { clearInterval(timer); document.removeEventListener('keydown', onKey); ov.remove(); };
  const onKey = (e) => {
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowRight') go(i + 1);
    if (e.key === 'ArrowLeft') go(i - 1);
    if (e.key === ' ') { e.preventDefault(); paused = !paused; paint(); }
  };
  document.addEventListener('keydown', onKey);
  ov.querySelector('.bs-close').addEventListener('click', close);
  ov.querySelector('#r-prev').addEventListener('click', () => go(i - 1));
  ov.querySelector('#r-nextb').addEventListener('click', () => go(i + 1));
  ov.querySelector('#r-pause').addEventListener('click', () => { paused = !paused; paint(); });
  ov.querySelector('#r-add').addEventListener('click', () => { left += 60; paint(); });
  ov.requestFullscreen?.().catch(() => {});
  paint();
}

// Print previews are drawn at real paper size (mm). Scale them down to fit the box they sit in,
// so a certificate or tent card never pushes the page sideways.
let fitHandler = null;
function fitPreview(id) {
  const box = document.querySelector(`#${id} .sheet-prev`);
  const el = box?.firstElementChild;
  if (!box || !el) return;
  el.style.transform = '';
  box.style.height = '';
  const k = Math.min(1, (box.clientWidth - 20) / el.offsetWidth);
  el.style.transformOrigin = 'top left';
  el.style.transform = `scale(${k})`;
  box.style.height = `${Math.ceil(el.offsetHeight * k + 20)}px`;
}
function watchFit(id) {
  if (fitHandler) window.removeEventListener('resize', fitHandler);
  fitHandler = () => fitPreview(id);
  window.addEventListener('resize', fitHandler);
}

export function bindHelper(ctx) {
  const { S, render, download, fullPeople } = ctx;
  const id = S.tool.id;
  const H = hs(S);
  const ppl = fullPeople();

  if (id === 'badges') {
    const read = () => { H.badges = { type: val('b-type'), event: val('b-event'), team: document.getElementById('b-team').checked, qr: document.getElementById('b-qr').checked }; };
    const qrFor = async (p) => (H.badges.qr ? QRCode.toDataURL(qrPayload(p.id, p.name), { margin: 1, width: 200 }) : '');
    const prev = async () => { read(); document.getElementById('b-prev').innerHTML = `<div class="sheet-prev">${badgeHtml(ppl[0], H.badges, await qrFor(ppl[0]))}</div>`; fitPreview('b-prev'); };
    watchFit('b-prev');
    ['b-type', 'b-event', 'b-team', 'b-qr'].forEach((x) => document.getElementById(x).addEventListener('input', prev));
    prev();
    document.getElementById('b-print').addEventListener('click', async () => {
      read();
      const cards = await Promise.all(ppl.map(async (p) => badgeHtml(p, H.badges, await qrFor(p))));
      printSheet(cards.join(''), H.badges.type === 'tent' ? 'size: A4 portrait; margin: 14mm 8mm' : 'size: A4 portrait; margin: 14mm 10mm', H.badges.type === 'tent' ? 'tents' : 'badges', H.badges.type === 'tent' ? 'Table cards' : 'Name badges');
    });
  }
  if (id === 'certs') {
    const read = () => { H.cert = { title: val('c-title'), body: val('c-body'), event: val('c-event'), date: val('c-date'), sign: val('c-sign') }; };
    const prev = () => { read(); document.getElementById('c-prev').innerHTML = `<div class="sheet-prev">${certHtml(ppl[0], H.cert)}</div>`; fitPreview('c-prev'); };
    watchFit('c-prev');
    ['c-title', 'c-body', 'c-event', 'c-date', 'c-sign'].forEach((x) => document.getElementById(x).addEventListener('input', prev));
    prev();
    document.getElementById('c-print').addEventListener('click', () => { read(); printSheet(ppl.map((p) => certHtml(p, H.cert)).join(''), 'size: A4 landscape; margin: 0', 'certs'); });
  }
  if (id === 'checkin') {
    const total = () => ppl.length;
    const paint = () => {
      const n = ppl.filter((p) => H.checked[p.id]).length;
      document.getElementById('ci-n').textContent = n;
      document.getElementById('ci-t').textContent = total();
      document.getElementById('ci-rate').textContent = total() ? `(${Math.round((n / total()) * 100)}%)` : '';
    };
    const msg = (t) => { document.getElementById('ci-msg').textContent = t; };
    const mark = (pid, on) => {
      if (on) H.checked[pid] = new Date().toISOString(); else delete H.checked[pid];
      const cb = document.querySelector(`[data-ci="${CSS.escape(pid)}"]`);
      if (cb) cb.checked = on;
      paint();
    };
    document.querySelectorAll('[data-ci]').forEach((cb) => cb.addEventListener('change', () => mark(cb.dataset.ci, cb.checked)));
    document.getElementById('ci-q').addEventListener('input', (e) => {
      const q = e.target.value.trim().toLowerCase();
      document.querySelectorAll('#ci-body tr').forEach((tr) => { tr.style.display = !q || tr.dataset.s.includes(q) ? '' : 'none'; });
    });
    paint();
    document.getElementById('ci-add').addEventListener('click', () => {
      const name = prompt('Walk-in guest name?');
      if (!name?.trim()) return;
      const pid = `w${Date.now()}`;
      S.people.push({ id: pid, name: name.trim(), email: '', phone: '', team: 'Walk-in', location: '', manager: '', wishlist: '' });
      H.checked[pid] = new Date().toISOString();
      render();
    });
    document.getElementById('ci-csv').addEventListener('click', () => {
      const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
      const rows = [['Name', 'Team', 'Status', 'Checked in at'], ...ppl.map((p) => [p.name, p.team || '', H.checked[p.id] ? 'Present' : 'Absent', H.checked[p.id] || ''])];
      download('attendance.csv', rows.map((r) => r.map(q).join(',')).join('\n'), 'text/csv');
    });
    const scanBtn = document.getElementById('ci-scan');
    if (!('BarcodeDetector' in window)) { scanBtn.disabled = true; scanBtn.title = 'QR scanning is not supported in this browser. Use search instead.'; }
    let stream = null;
    scanBtn.addEventListener('click', async () => {
      const video = document.getElementById('ci-video');
      if (stream) { stream.getTracks().forEach((t) => t.stop()); stream = null; video.style.display = 'none'; scanBtn.textContent = '\u{1F4F7} Scan QR'; return; }
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      } catch { msg('Could not open the camera. Allow camera access or use search.'); return; }
      video.srcObject = stream;
      video.style.display = 'block';
      await video.play();
      scanBtn.textContent = 'Stop scanning';
      const det = new BarcodeDetector({ formats: ['qr_code'] });
      let last = '';
      const loop = async () => {
        if (!stream) return;
        try {
          const codes = await det.detect(video);
          for (const c of codes) {
            const p = parseQrPayload(c.rawValue);
            if (!p || p.id === last) continue;
            last = p.id;
            const person = ppl.find((x) => x.id === p.id);
            if (person) { const already = !!H.checked[p.id]; mark(p.id, true); msg(already ? `${person.name} was already checked in.` : `✓ ${person.name} checked in.`); }
            else msg('That QR code is not on this list.');
            setTimeout(() => { last = ''; }, 2500);
          }
        } catch { /* frame not ready */ }
        setTimeout(loop, 300);
      };
      loop();
    });
  }
  if (id === 'runshow') {
    const read = () => { H.agenda = { start: val('a-start'), text: val('a-text') }; };
    ['a-start', 'a-text'].forEach((x) => document.getElementById(x).addEventListener('change', () => { read(); render(); }));
    document.getElementById('a-go')?.addEventListener('click', () => {
      read();
      const p = parseAgenda(H.agenda.text, H.agenda.start || '10:00');
      if (p.ok) agendaOverlay(p.rows);
    });
  }
  if (id === 'announce') {
    const read = () => {
      const a = H.announce;
      const next = { key: val('n-key'), event: val('n-event'), date: val('n-date'), time: val('n-time'), venue: val('n-venue'), rsvp: val('n-rsvp'), feedback: val('n-feedback'), budget: val('n-budget'), when: val('n-when'), extra: val('n-extra') };
      const changed = Object.keys(next).some((k) => next[k] !== (a[k] ?? ''));
      H.announce = { ...next, msg: changed ? undefined : val('n-msg') };
    };
    ['n-key', 'n-event', 'n-date', 'n-time', 'n-venue', 'n-rsvp', 'n-feedback', 'n-budget', 'n-when', 'n-extra'].forEach((x) => document.getElementById(x).addEventListener('change', () => { read(); render(); }));
    const text = (name = '') => val('n-msg').replace(/\{name\}/g, name).replace(/\s+([.,!?])/g, '$1').replace(/Hi ,/, 'Hi,');
    const wire = () => {
      document.getElementById('n-wa').href = whatsappUrl(text('everyone'));
      document.getElementById('n-mail').href = mailtoUrl('', H.announce.event || 'Announcement', text('team'));
      document.querySelectorAll('[data-wa]').forEach((a) => { const p = ppl[+a.dataset.wa]; a.href = whatsappUrl(text(p.name.split(' ')[0]), p.phone); });
    };
    wire();
    document.getElementById('n-msg').addEventListener('input', () => { H.announce.msg = val('n-msg'); wire(); });
    document.getElementById('n-copy').addEventListener('click', () => navigator.clipboard?.writeText(text('team')));
    document.getElementById('n-reset').addEventListener('click', () => { H.announce.msg = undefined; render(); });
  }
  if (id === 'recurring') {
    const r = (H.recurring ??= {});
    const read = () => { H.recurring = { title: val('rc-title'), weekday: val('rc-day'), startDate: val('rc-start'), time: val('rc-time'), count: val('rc-count') }; };
    ['rc-title', 'rc-day', 'rc-start', 'rc-time', 'rc-count'].forEach((x) => document.getElementById(x).addEventListener('change', () => { read(); render(); }));
    document.getElementById('rc-ics')?.addEventListener('click', () => {
      read();
      const p = recurringPlan(ppl, { title: H.recurring.title || 'Facilitator', weekday: +H.recurring.weekday, startDate: H.recurring.startDate, count: +H.recurring.count, time: H.recurring.time || '', minutes: 30 });
      if (p.ok) download('recurring-events.ics', p.ics, 'text/calendar');
    });
    void r;
  }
  if (id === 'embed') {
    document.getElementById('em-tool').addEventListener('change', (e) => { (H.embed ??= {}).tool = e.target.value; render(); });
    document.getElementById('em-copy-link').addEventListener('click', () => navigator.clipboard?.writeText(val('em-link')));
    document.getElementById('em-copy-code').addEventListener('click', () => navigator.clipboard?.writeText(val('em-code')));
  }
  if (id === 'summary') {
    const read = () => { H.summary = { event: val('s-event'), date: val('s-date'), fb: val('s-fb'), notes: val('s-notes') }; };
    ['s-event', 's-date', 's-fb', 's-notes'].forEach((x) => document.getElementById(x).addEventListener('change', read));
    document.getElementById('s-print').addEventListener('click', () => {
      read();
      const s = H.summary;
      const sum = summarize({ people: ppl, checked: H.checked, winners: H.winners });
      const d = s.date ? new Date(`${s.date}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : '';
      const e = escHtml;
      printSheet(`<div class="summary"><h1>${e(s.event || 'Event summary')}</h1><p>${e(d)}</p>
        <h2>Attendance</h2><p class="big">${sum.attended} of ${sum.total} attended (${sum.rate}%)</p>
        <table><thead><tr><th>Team</th><th>Attended</th></tr></thead><tbody>${sum.byTeam.map((t) => `<tr><td>${e(t.team)}</td><td>${t.attended} / ${t.total}</td></tr>`).join('')}</tbody></table>
        ${sum.winners.length ? `<h2>Winners</h2><p>${sum.winners.map(e).join(', ')}</p>` : ''}
        ${s.notes ? `<h2>Highlights</h2><p>${e(s.notes).replace(/\n/g, '<br>')}</p>` : ''}
        ${s.fb ? `<h2>Share your feedback</h2><p>${e(s.fb)}</p>` : ''}</div>`, 'size: A4 portrait; margin: 18mm 16mm', 'report', 'Event summary');
    });
  }
}

export const HELPER_IDS = ids;
