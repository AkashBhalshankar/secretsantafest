import { randomOrder, randomNumbers, splitGroups, pairUp, assignRoles, raffle, rotation, remaining } from '../../core/tools.js';
import { whiteElephant, spinWheel, seatingPlan, dutyRoster, pickCaptains, snakeTurn, interviewSlots, multiRoundPairs, assignTasks, icebreakers } from '../../core/tools2.js';
import { commitString } from '../../core/verify.js';
import { buildIcs } from '../../core/growth.js';
import { reduced } from './motion.js';
import { readHistory, writeHistory } from '../../core/retention.js';
import { HELPERS, isHelper, viewHelper, bindHelper } from './helpers.js';
import { printReport } from './print-doc.js';

export const TOOLS = [
  { id: 'order', group: 'core', icon: '\u{1F522}', name: 'Random order', desc: 'Presenters, speakers or turns as a numbered list.' },
  { id: 'numbers', group: 'core', icon: '\u{1F3AB}', name: 'Random numbers', desc: 'Seat, roll, batch or auction numbers and ranks.' },
  { id: 'groups', group: 'core', icon: '\u{1F465}', name: 'Group splitter', desc: 'Teams of N or N groups, mixing teams or locations.' },
  { id: 'pairs', group: 'core', icon: '\u{1F91D}', name: 'Pairing', desc: 'Buddy, mentor-mentee, code-review and kudos pairs.' },
  { id: 'roles', group: 'core', icon: '\u{1F3AD}', name: 'Role assignment', desc: 'Host, timekeeper, note-taker, game roles.' },
  { id: 'raffle', group: 'core', icon: '\u{1F39F}️', name: 'Raffle / lucky draw', desc: 'Pick winners with no repeats. Has a big-screen mode.' },
  { id: 'rotation', group: 'core', icon: '\u{1F4C5}', name: 'Rotation planner', desc: 'Weekly rotation, no repeat until everyone has gone.' },
  { id: 'whiteelephant', group: 'office', icon: '\u{1F418}', name: 'White elephant', desc: 'Random turn order plus the steal rules for a gift swap.' },
  { id: 'wheel', group: 'office', icon: '\u{1F3A1}', name: 'Decision wheel', desc: 'Where do we eat? Who pays? Spin to decide.' },
  { id: 'seating', group: 'office', icon: '\u{1FA91}', name: 'Seating planner', desc: 'Tables with keep-apart and keep-together rules.' },
  { id: 'duty', group: 'office', icon: '\u{1F6E1}️', name: 'Duty roster', desc: 'Weekend duty, on-call or cleaning, fair rotation.' },
  { id: 'captains', group: 'office', icon: '\u{1F3CF}', name: 'Captain picker', desc: 'Pick captains, then a snake draft of players.' },
  { id: 'slots', group: 'office', icon: '⏰', name: 'Interview / exam slots', desc: 'Random order and time slots, with breaks.' },
  { id: 'mock', group: 'office', icon: '\u{1F4AC}', name: 'Mock interview rounds', desc: 'Practice pairs that change every round.' },
  { id: 'tasks', group: 'office', icon: '\u{1F4CB}', name: 'Volunteer tasks', desc: 'Registration, food, stage... with headcounts.' },
  { id: 'icebreaker', group: 'office', icon: '\u{1F9CA}', name: 'Icebreakers', desc: 'Random questions and two-truths prompts.' },
];
TOOLS.push(...HELPERS.map((h) => ({ ...h, group: 'helpers' })));
const NO_PEOPLE = ['icebreaker'];

const HIST = (id, scope) => `ssf-history:${id}:${scope || 'default'}`;
function readHist(id, scope) {
  try { return readHistory(localStorage, HIST(id, scope)); } catch { return []; }
}
function writeHist(id, scope, list) {
  try { writeHistory(localStorage, HIST(id, scope), list); return true; } catch { return false; }
}
function clearHist(id, scope) {
  try { localStorage.removeItem(HIST(id, scope)); } catch { /* ignore */ }
}

const gn = (p) => p.name;
const join = (l) => l.map(gn).join(', ');
const dayName = (d) => (d ? new Date(`${d}T00:00:00Z`).toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'UTC' }) : '');
const lines = (s) => String(s ?? '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean);

function draftTeams(T) {
  const d = T.draft;
  return d ? d.captains.map((c, i) => ({ captain: c, members: d.teams[i] })) : [];
}

/** Normalise any tool result into a table so one renderer handles screen, CSV and print. */
function toTable(T) {
  const id = T.id;
  const r = T.result;
  switch (id) {
    case 'order': return { head: ['#', 'Name', 'Team'], body: r.order.map((p, i) => [i + 1, p.name, p.team || '']) };
    case 'numbers': return { head: ['Number', 'Name', 'Team'], body: r.rows.map((x) => [x.number, x.person.name, x.person.team || '']) };
    case 'groups': return { head: ['Group', 'Name', 'Team', 'Location'], body: r.groups.flatMap((g, i) => g.map((p) => [`Group ${i + 1}`, p.name, p.team || '', p.location || ''])) };
    case 'pairs': return r.kind === 'directed'
      ? { head: ['#', 'Giver', 'Receiver'], body: r.pairs.map(([a, b], i) => [i + 1, a.name, b.name]) }
      : { head: ['Pair', 'Person 1', 'Person 2', 'Person 3'], body: r.pairs.map((g, i) => [i + 1, ...g.map(gn), ...(g.length < 3 ? [''] : [])]) };
    case 'roles': return { head: ['Role', 'Person'], body: r.rows.map((x) => [x.role, x.person ? x.person.name : '(vacant)']) };
    case 'raffle': return { head: ['#', 'Winner', 'Team'], body: r.winners.map((p, i) => [i + 1, p.name, p.team || '']) };
    case 'rotation': return { head: ['Slot', 'Date', 'People'], body: r.rows.map((x) => [x.slot, x.date, join(x.people)]) };
    case 'whiteelephant': return { head: ['Turn', 'Name', 'Team'], body: r.order.map((x) => [x.turn, x.person.name, x.person.team || '']) };
    case 'wheel': return { head: ['Option', 'Result'], body: r.options.map((o, i) => [o, i === r.index ? 'WINNER' : '']) };
    case 'seating': return { head: ['Table', 'Name', 'Team', 'Location'], body: r.tables.flatMap((t, i) => t.map((p) => [`Table ${i + 1}`, p.name, p.team || '', p.location || ''])) };
    case 'duty': return { head: ['Date', 'Day', 'On duty'], body: r.rows.map((x) => [x.date, dayName(x.date), join(x.people)]) };
    case 'captains': return { head: ['Team', 'Captain', 'Players'], body: draftTeams(T).map((t, i) => [`Team ${i + 1}`, t.captain.name, join(t.members)]) };
    case 'slots': return { head: ['#', 'Name', 'Date', 'Start', 'End'], body: r.rows.map((x) => [x.order, x.person.name, x.date, x.start, x.end]) };
    case 'mock': return { head: ['Round', 'Interviewer', 'Interviewee', 'Sits out'], body: r.rounds.flatMap((rd) => rd.pairs.map(([a, b], i) => [rd.round, a.name, b.name, i === 0 && rd.bye ? rd.bye.name : ''])) };
    case 'tasks': return { head: ['Task', 'People'], body: r.rows.map((x) => [x.task, x.people.length ? join(x.people) : '(unfilled)']) };
    case 'icebreaker': return { head: ['#', 'Question'], body: r.questions.map((q, i) => [i + 1, q]) };
    default: return { head: [], body: [] };
  }
}

/** People in a result, used for "mark as gone". */
function resultPeople(id, r) {
  if (id === 'order') return r.order;
  if (id === 'raffle') return r.winners;
  if (id === 'roles') return r.rows.map((x) => x.person).filter(Boolean);
  if (id === 'rotation') return r.rows.flatMap((x) => x.people);
  return [];
}
const HISTORY_TOOLS = ['order', 'raffle', 'roles', 'rotation'];

function optionsHtml(T, esc, ppl) {
  const o = T.opts;
  const hasTeam = ppl.some((p) => p.team);
  const hasLoc = ppl.some((p) => p.location);
  const by = (cur, name) => `<select data-o="${name}"><option value="">Don't mix</option>${hasTeam ? `<option value="team" ${cur === 'team' ? 'selected' : ''}>Mix teams</option>` : ''}${hasLoc ? `<option value="location" ${cur === 'location' ? 'selected' : ''}>Mix locations</option>` : ''}</select>`;
  const num = (name, label, def, extra = '') => `<div class="field"><label>${label}</label><input type="number" ${extra} data-o="${name}" value="${esc(o[name] ?? def)}"></div>`;
  switch (T.id) {
    case 'numbers': return num('start', 'Start from', 1);
    case 'groups': return `<div class="field"><label>Split by</label><select data-o="mode"><option value="count" ${o.mode !== 'size' ? 'selected' : ''}>Number of groups</option><option value="size" ${o.mode === 'size' ? 'selected' : ''}>People per group</option></select></div>
      ${num('value', o.mode === 'size' ? 'People per group' : 'Number of groups', 3, 'min="1"')}
      <div class="field"><label>Balance</label>${by(o.balanceBy, 'balanceBy')}</div>`;
    case 'pairs': return `<div class="field"><label>Pair type</label><select data-o="kind"><option value="buddy" ${o.kind !== 'directed' ? 'selected' : ''}>Buddies (A and B)</option><option value="directed" ${o.kind === 'directed' ? 'selected' : ''}>Directed: mentor to mentee, reviewer to author, kudos</option></select></div>
      <div class="field"><label>Mix</label>${by(o.mixBy, 'mixBy')}</div>`;
    case 'roles': return `<div class="field"><label>Roles (one per line)</label><textarea data-o="roles">${esc(o.roles ?? 'Host\nTimekeeper\nNote-taker')}</textarea></div>`;
    case 'raffle': return num('winners', 'Number of winners', 1, 'min="1"');
    case 'rotation': return `${num('slots', 'Number of slots', 8, 'min="1" max="260"')}${num('perSlot', 'People per slot', 1, 'min="1"')}
      <div class="field"><label>Start date (optional)</label><input type="date" data-o="startDate" value="${esc(o.startDate ?? '')}"></div>${num('stepDays', 'Days between slots', 7, 'min="1"')}`;
    case 'whiteelephant': return `${num('maxSteals', 'Times one gift can be stolen', 3, 'min="1" max="5"')}
      <div class="field"><label>No immediate steal-back</label><select data-o="noStealBack"><option value="yes" ${o.noStealBack !== 'no' ? 'selected' : ''}>Yes</option><option value="no" ${o.noStealBack === 'no' ? 'selected' : ''}>No</option></select></div>
      <div class="field"><label>Turn 1 gets a final swap</label><select data-o="firstSwap"><option value="yes" ${o.firstSwap !== 'no' ? 'selected' : ''}>Yes</option><option value="no" ${o.firstSwap === 'no' ? 'selected' : ''}>No</option></select></div>`;
    case 'wheel': return `<div class="field"><label>Options (one per line)</label><textarea data-o="options" placeholder="Biryani&#10;Pizza&#10;South Indian thali">${esc(o.options ?? '')}</textarea></div>
      <label class="check"><input type="checkbox" id="w-people" ${o.useNames ? 'checked' : ''}> Use my people list as the options (for "who pays?")</label>`;
    case 'seating': return `${num('tables', 'Number of tables', 3, 'min="1"')}${num('seats', 'Seats per table (0 = balanced)', 0, 'min="0"')}
      <div class="field"><label>Mix</label>${by(o.mixBy, 'mixBy')}</div>
      <div class="field"><label>Keep apart (one pair per line: Name1, Name2)</label><textarea data-o="apart" placeholder="Asha, Ravi">${esc(o.apart ?? '')}</textarea></div>
      <div class="field"><label>Keep together (one pair per line)</label><textarea data-o="together" placeholder="Meera, Dev">${esc(o.together ?? '')}</textarea></div>`;
    case 'duty': {
      const wd = (o.weekdays ?? '6,0').split(',');
      const days = [['1', 'Mon'], ['2', 'Tue'], ['3', 'Wed'], ['4', 'Thu'], ['5', 'Fri'], ['6', 'Sat'], ['0', 'Sun']];
      return `<div class="field"><label>Start date</label><input type="date" data-o="startDate" value="${esc(o.startDate ?? '')}"></div>
        <div class="field"><label>Duty days</label><div class="chips">${days.map(([v, n]) => `<span class="chip ${wd.includes(v) ? 'on' : ''}" data-wd="${v}" role="button" tabindex="0">${n}</span>`).join('')}</div></div>
        ${num('slots', 'Number of duty days', 8, 'min="1" max="260"')}${num('perSlot', 'People per day', 1, 'min="1"')}`;
    }
    case 'captains': return num('captains', 'Number of captains', 2, 'min="2"');
    case 'slots': return `<div class="field"><label>Date (optional)</label><input type="date" data-o="date" value="${esc(o.date ?? '')}"></div>
      <div class="field"><label>Start time</label><input type="time" data-o="start" value="${esc(o.start ?? '10:00')}"></div>
      ${num('minutes', 'Minutes per person', 20, 'min="1"')}${num('breakEvery', 'Break after every N people (0 = none)', 0, 'min="0"')}${num('breakMinutes', 'Break length (minutes)', 15, 'min="0"')}`;
    case 'mock': return num('rounds', 'Rounds', 2, 'min="1" max="20"');
    case 'tasks': return `<div class="field"><label>Tasks with headcount (one per line, like <code>Registration x3</code>)</label><textarea data-o="tasks">${esc(o.tasks ?? 'Registration x3\nFood x2\nStage x2')}</textarea></div>`;
    case 'icebreaker': return `<div class="field"><label>Type</label><select data-o="category">${[['all', 'Mix of all'], ['fun', 'Fun'], ['work', 'Work'], ['twoTruths', 'Two truths and a lie']].map(([v, n]) => `<option value="${v}" ${o.category === v ? 'selected' : ''}>${n}</option>`).join('')}</select></div>${num('count', 'How many', 5, 'min="1" max="15"')}`;
    default: return '<p class="muted">No options. Just run it.</p>';
  }
}

function resultHtml(T, esc) {
  if (T.id === 'captains' && T.draft) {
    const d = T.draft;
    const turn = d.pool.length ? snakeTurn(d.captains.length, d.pick) : -1;
    const teams = draftTeams(T);
    return `${turn >= 0 ? `<div class="notice ok"><strong>${esc(d.captains[turn].name)}</strong>'s turn (pick ${d.pick + 1}). Tap a player to pick them.</div>
      <div class="chips" style="margin-bottom:12px">${d.pool.map((p, i) => `<span class="chip" data-pick="${i}" role="button" tabindex="0">${esc(p.name)}</span>`).join('')}</div>` : '<div class="notice ok">Draft complete.</div>'}
      <div class="grid2 even">${teams.map((t, i) => `<div class="card" style="margin:0;padding:12px"><h3>Team ${i + 1}</h3><p><strong>${esc(t.captain.name)}</strong> (captain)</p>${t.members.map((m) => `<p style="margin:0">${esc(m.name)}</p>`).join('')}</div>`).join('')}</div>
      ${d.pick ? '<div class="actions"><button id="t-undo">Undo last pick</button></div>' : ''}`;
  }
  if (T.id === 'wheel') {
    return `<div style="text-align:center"><canvas id="wheel" width="340" height="340" style="max-width:100%"></canvas>
      <div class="giftee" id="w-out" style="visibility:hidden">${esc(T.result.winner)}</div></div>`;
  }
  const table = toTable(T);
  const rules = T.id === 'whiteelephant' ? `<h3 style="margin-top:14px">Rules</h3><ol class="rules">${T.result.rules.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>` : '';
  return `<div class="tablewrap"><table style="min-width:0"><thead><tr>${table.head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead>
    <tbody>${table.body.map((r, ri) => `<tr${T.fresh ? ` class="stag" style="--i:${Math.min(ri, 14)}"` : ''}>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${rules}`;
}

export function viewTools(ctx) {
  const { S, esc, fullPeople } = ctx;
  const T = S.tool;
  const ppl = fullPeople();
  const tool = TOOLS.find((t) => t.id === T.id);
  const hist = readHist(T.id, T.scope);
  const canHist = HISTORY_TOOLS.includes(T.id);
  const GROUPS = [['core', 'Everyday picks'], ['office', 'Office and event tools'], ['helpers', 'Event organizer helpers']];
  const picker = `<div class="field picker"><label for="tool-pick">Tool</label><select id="tool-pick">${GROUPS.map(([g, title]) => `<optgroup label="${esc(title)}">${TOOLS.filter((t) => t.group === g).map((t) => `<option value="${t.id}" ${t.id === T.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</optgroup>`).join('')}</select></div>`;
  return `
    ${ctx.stepper()}
    ${picker}
    ${isHelper(T.id) ? viewHelper({ ...ctx, TOOLS }) : `<div class="grid2 even">
      <div class="card">
        <h2>${esc(tool.name)}</h2>
        <p class="muted">${esc(tool.desc)} ${NO_PEOPLE.includes(T.id) ? '' : `Using ${ppl.length} people.`}</p>
        ${T.error ? `<div class="notice err">${esc(T.error)}</div>` : ''}
        <div class="field"><label for="t-title">Title (for exports)</label><input id="t-title" data-title value="${esc(T.title)}" placeholder="Weekly stand-up"></div>
        ${optionsHtml(T, esc, ppl)}
        ${canHist ? `<div class="field"><label class="check"><input type="checkbox" id="t-skip" ${T.skip ? 'checked' : ''}> Skip people who already went <span class="muted">(${hist.length} saved in this browser)</span></label>
          ${hist.length ? '<button class="small ghost danger" id="t-clearhist">Clear history</button>' : ''}</div>` : ''}
        <button class="primary${T.busy ? ' busy' : ''}" id="t-run" ${T.busy ? 'disabled' : ''}>${T.result ? (T.id === 'wheel' ? 'Spin again' : 'Run again') : (T.id === 'wheel' ? 'Spin' : 'Run')}</button>
      </div>
      <div class="card">
        <h2>Result</h2>
        ${T.busy ? '<div class="shimmer-list" aria-label="Shuffling"><i></i><i></i><i></i><i></i></div>' : T.result ? `
          ${T.result.warning ? `<div class="notice">${esc(T.result.warning)}</div>` : ''}
          ${T.notice ? `<div class="notice ok">${esc(T.notice)}</div>` : ''}
          ${resultHtml(T, esc)}
          <div class="actions"><button id="t-csv">Download CSV</button><button id="t-print">Print / Save as PDF</button>${T.id === 'raffle' ? '<button id="t-big">&#128250; Big screen</button>' : ''}${T.id === 'wheel' ? '<button id="t-share">Share result</button>' : ''}${(T.id === 'duty' || (T.id === 'rotation' && T.result.rows.some((x) => x.date))) ? '<button id="t-ics">Add to calendar</button>' : ''}${canHist ? '<button id="t-save">Remember these as gone</button>' : ''}</div>
          <h3 style="margin-top:14px">Fairness proof</h3>
          <p class="muted">Post this code before using the result. Share the salt later so anyone can verify it was not changed.</p>
          <div class="hash">${T.proof.hash}</div>
          <div class="actions"><button id="t-copyhash">Copy code</button><button id="t-salt">${T.showSalt ? 'Hide salt' : 'Show salt'}</button></div>
          ${T.showSalt ? `<div class="hash" style="margin-top:8px">${T.proof.salt}</div>` : ''}`
          : '<p class="muted">Pick a tool, set options and press the button.</p>'}
      </div>
    </div>`}
    <div id="print-area" class="report"></div>
    <div class="stickybar"><button id="back">&larr; Back to people</button><span class="muted">Everything runs in your browser.</span></div>`;
}

function readOpts(ctx) {
  const { S } = ctx;
  const T = S.tool;
  document.querySelectorAll('[data-o]').forEach((el) => { T.opts[el.dataset.o] = el.value; });
  T.title = document.querySelector('[data-title]')?.value ?? T.title;
  T.scope = T.title.trim().toLowerCase();
  const skip = document.getElementById('t-skip');
  if (skip) T.skip = skip.checked;
  const wp = document.getElementById('w-people');
  if (wp) T.opts.useNames = wp.checked;
}

/** Turn "Name1, Name2" lines into [idA, idB] pairs; reports unknown names. */
function pairsFromText(text, people) {
  const byName = new Map(people.map((p) => [p.name.toLowerCase(), p.id]));
  const out = [];
  const unknown = [];
  for (const l of lines(text)) {
    const [a, b] = l.split(/[,;&]|\band\b/i).map((s) => s.trim().toLowerCase());
    const x = byName.get(a);
    const y = byName.get(b);
    if (x && y) out.push([x, y]);
    else unknown.push(l);
  }
  return { pairs: out, unknown };
}

async function run(ctx) {
  const { S, fullPeople, render } = ctx;
  const T = S.tool;
  readOpts(ctx);
  let people = fullPeople();
  T.error = '';
  T.notice = '';
  T.draft = null;
  if (T.skip && HISTORY_TOOLS.includes(T.id)) {
    const { eligible, skipped } = remaining(people, readHist(T.id, T.scope));
    if (skipped.length) T.notice = `Skipped ${skipped.length} ${skipped.length === 1 ? 'person' : 'people'} who already went.`;
    if (!eligible.length) { T.error = 'Everyone has already gone. Clear the history to start a new round.'; T.result = null; return render(); }
    people = eligible;
  }
  const o = T.opts;
  let r;
  switch (T.id) {
    case 'order': r = randomOrder(people); break;
    case 'numbers': r = randomNumbers(people, { start: o.start }); break;
    case 'groups': r = splitGroups(people, { mode: o.mode, value: o.value ?? 3, balanceBy: o.balanceBy || null }); break;
    case 'pairs': r = pairUp(people, { kind: o.kind, mixBy: o.mixBy || null }); break;
    case 'roles': r = assignRoles(people, lines(o.roles ?? 'Host\nTimekeeper\nNote-taker')); break;
    case 'raffle': r = raffle(people, { winners: o.winners ?? 1 }); break;
    case 'rotation': r = rotation(people, { slots: o.slots ?? 8, perSlot: o.perSlot ?? 1, startDate: o.startDate, stepDays: o.stepDays ?? 7 }); break;
    case 'whiteelephant': r = whiteElephant(people, { maxSteals: o.maxSteals ?? 3, firstSwap: o.firstSwap !== 'no', noStealBack: o.noStealBack !== 'no' }); break;
    case 'wheel': r = spinWheel(o.useNames ? people.map(gn) : lines(o.options)); T.animate = true; break;
    case 'seating': {
      const a = pairsFromText(o.apart, people);
      const t = pairsFromText(o.together, people);
      if (a.unknown.length || t.unknown.length) { T.error = `Could not match these lines to people: ${[...a.unknown, ...t.unknown].join(' | ')}. Use "Name1, Name2" with names exactly as in your list.`; T.result = null; return render(); }
      r = seatingPlan(people, { tables: o.tables ?? 3, seats: o.seats ?? 0, keepApart: a.pairs, keepTogether: t.pairs, mixBy: o.mixBy || null });
      break;
    }
    case 'duty': r = dutyRoster(people, { startDate: o.startDate, slots: o.slots ?? 8, perSlot: o.perSlot ?? 1, weekdays: (o.weekdays ?? '6,0').split(',').filter(Boolean).map(Number) }); break;
    case 'captains':
      r = pickCaptains(people, { captains: o.captains ?? 2 });
      if (r.ok) T.draft = { captains: r.captains, pool: r.pool.slice(), teams: r.captains.map(() => []), pick: 0, log: [] };
      break;
    case 'slots': r = interviewSlots(people, { date: o.date, start: o.start ?? '10:00', minutes: o.minutes ?? 20, breakEvery: o.breakEvery ?? 0, breakMinutes: o.breakMinutes ?? 15 }); break;
    case 'mock': r = multiRoundPairs(people, { rounds: o.rounds ?? 2 }); break;
    case 'tasks': {
      const tasks = lines(o.tasks ?? 'Registration x3\nFood x2\nStage x2').map((l) => {
        const m = /^(.*?)\s*(?:x|×)\s*(\d+)$/i.exec(l);
        return m ? { name: m[1], count: +m[2] } : { name: l, count: 1 };
      });
      r = assignTasks(people, tasks);
      break;
    }
    case 'icebreaker': r = icebreakers({ count: o.count ?? 5, category: o.category || 'all', exclude: T.seenQ || [] }); if (r.ok) T.seenQ = [...(T.seenQ || []), ...r.questions]; break;
    default: r = { ok: false, error: 'Unknown tool.' };
  }
  if (!r.ok) {
    T.error = r.error;
    T.result = null;
    if (T.id === 'icebreaker' && T.seenQ?.length) { T.error += ' (Press the button again to start over.)'; T.seenQ = []; }
    return render();
  }
  if (!reduced() && !['wheel', 'captains'].includes(T.id)) {
    // a short shuffle moment so the result feels earned
    T.busy = true;
    T.result = null;
    render();
    await new Promise((res) => setTimeout(res, 420));
    T.busy = false;
  }
  T.fresh = true;
  T.result = r;
  if (T.id === 'raffle') (S.hs ??= { checked: {}, winners: [], badges: {}, cert: {}, agenda: {}, announce: {}, summary: {} }).winners.push(...r.winners.map((p) => p.name));
  T.proof = await commitString(r.canonical);
  T.showSalt = false;
  render();
}

const WHEEL_COLORS = ['#c62828', '#d9a520', '#1b5e3b', '#1f4fd8', '#8e24aa', '#e65100', '#00838f', '#5d4037'];
function drawWheel(canvas, options, angle) {
  const g = canvas.getContext('2d');
  const n = options.length;
  const c = canvas.width / 2;
  g.clearRect(0, 0, canvas.width, canvas.height);
  g.save();
  g.translate(c, c);
  g.rotate(angle);
  options.forEach((o, i) => {
    const a0 = (i * 2 * Math.PI) / n;
    const a1 = ((i + 1) * 2 * Math.PI) / n;
    g.beginPath();
    g.moveTo(0, 0);
    g.arc(0, 0, c - 14, a0, a1);
    g.fillStyle = WHEEL_COLORS[i % WHEEL_COLORS.length];
    g.fill();
    g.strokeStyle = '#fff';
    g.lineWidth = 2;
    g.stroke();
    g.save();
    g.rotate((a0 + a1) / 2);
    g.fillStyle = '#fff';
    g.font = `600 ${n > 10 ? 12 : 16}px system-ui, sans-serif`;
    g.textAlign = 'right';
    g.textBaseline = 'middle';
    g.fillText(o.length > 18 ? `${o.slice(0, 17)}…` : o, c - 26, 0);
    g.restore();
  });
  g.restore();
  g.fillStyle = '#2a1b1b';
  g.beginPath();
  g.moveTo(c - 12, 2);
  g.lineTo(c + 12, 2);
  g.lineTo(c, 30);
  g.closePath();
  g.fill();
}
function spinTo(canvas, options, index, done) {
  const n = options.length;
  // The pointer is at the top (-90deg); segment i's centre sits at (i+0.5)*2pi/n before rotation.
  const target = -Math.PI / 2 - ((index + 0.5) * 2 * Math.PI) / n;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const start = target - 2 * Math.PI * (reduce ? 0 : 6);
  const t0 = performance.now();
  const dur = reduce ? 1 : 4200;
  const frame = (now) => {
    const k = Math.min((now - t0) / dur, 1);
    const ease = 1 - (1 - k) ** 4;
    drawWheel(canvas, options, start + (target - start) * ease);
    if (k < 1) requestAnimationFrame(frame);
    else done();
  };
  requestAnimationFrame(frame);
}

async function bigScreen(winners, title) {
  const confetti = (await import('canvas-confetti')).default;
  const ov = document.createElement('div');
  ov.className = 'bigscreen';
  ov.innerHTML = '<button class="bs-close" aria-label="Close">&#10005;</button><h1 id="bs-title"></h1><div id="bs-main" class="bs-main"></div>';
  ov.querySelector('#bs-title').textContent = title || 'Lucky draw';
  document.body.append(ov);
  const main = ov.querySelector('#bs-main');
  let stop = false;
  const close = () => { stop = true; ov.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  ov.querySelector('.bs-close').addEventListener('click', close);
  ov.requestFullscreen?.().catch(() => {});
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  for (const s of ['3', '2', '1']) { if (stop) return; main.textContent = s; main.className = 'bs-main count'; await wait(900); }
  for (let i = 0; i < winners.length; i++) {
    if (stop) return;
    main.className = 'bs-main win';
    main.innerHTML = `<small>Winner ${i + 1}</small><div></div>`;
    main.lastChild.textContent = winners[i].name;
    confetti({ particleCount: 160, spread: 100, origin: { y: 0.65 } });
    await wait(2600);
  }
  if (!stop) main.innerHTML = '<small>Congratulations!</small>';
}

export function bindTools(ctx) {
  const { S, render, go, download } = ctx;
  const T = S.tool;
  setTimeout(() => { T.fresh = false; }, 0); // row animation plays once per run, not on every re-render
  document.getElementById('tool-pick').addEventListener('change', (e) => {
    if (!isHelper(T.id)) readOpts(ctx);
    S.tool = { id: e.target.value, opts: {}, title: T.title, scope: T.scope, skip: false, result: null, error: '' };
    render();
  });
  document.querySelectorAll('[data-wd]').forEach((c) => c.addEventListener('click', () => {
    readOpts(ctx);
    const set = new Set((T.opts.weekdays ?? '6,0').split(',').filter(Boolean));
    if (set.has(c.dataset.wd)) set.delete(c.dataset.wd); else set.add(c.dataset.wd);
    T.opts.weekdays = [...set].join(',');
    render();
  }));
  if (isHelper(T.id)) {
    document.getElementById('back').addEventListener('click', () => go(2));
    bindHelper({ ...ctx, TOOLS });
    return;
  }
  document.getElementById('t-run').addEventListener('click', () => run(ctx));
  document.getElementById('back').addEventListener('click', () => { readOpts(ctx); go(2); });
  document.getElementById('t-clearhist')?.addEventListener('click', () => {
    if (confirm('Forget everyone who already went for this title?')) { readOpts(ctx); clearHist(T.id, T.scope); render(); }
  });
  if (!T.result) return;

  if (T.id === 'wheel') {
    const canvas = document.getElementById('wheel');
    const out = document.getElementById('w-out');
    const o = T.result.options;
    if (T.animate) {
      T.animate = false;
      drawWheel(canvas, o, 0);
      spinTo(canvas, o, T.result.index, () => {
        out.style.visibility = 'visible';
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches) import('canvas-confetti').then((m) => m.default({ particleCount: 90, spread: 70, origin: { y: 0.6 } }));
      });
    } else {
      const n = o.length;
      drawWheel(canvas, o, -Math.PI / 2 - ((T.result.index + 0.5) * 2 * Math.PI) / n);
      out.style.visibility = 'visible';
    }
    document.getElementById('t-share')?.addEventListener('click', async () => {
      const text = `${T.title || 'Decision wheel'}: ${T.result.winner} \u{1F3A1} (picked fairly with SecretSantaFest)`;
      try { if (navigator.share) await navigator.share({ text }); else await navigator.clipboard.writeText(text); } catch { /* cancelled */ }
    });
  }
  if (T.id === 'captains' && T.draft) {
    document.querySelectorAll('[data-pick]').forEach((c) => c.addEventListener('click', () => {
      const d = T.draft;
      const [p] = d.pool.splice(+c.dataset.pick, 1);
      const ti = snakeTurn(d.captains.length, d.pick);
      d.teams[ti].push(p);
      d.log.push(ti);
      d.pick++;
      render();
    }));
    document.getElementById('t-undo')?.addEventListener('click', () => {
      const d = T.draft;
      const ti = d.log.pop();
      d.pool.push(d.teams[ti].pop());
      d.pick--;
      render();
    });
  }
  document.getElementById('t-ics')?.addEventListener('click', () => {
    const label = T.title || (T.id === 'duty' ? 'Duty' : 'Turn');
    const r = buildIcs(T.result.rows.filter((x) => x.date).map((x) => ({ title: `${label}: ${join(x.people)}`, date: x.date, remindDaysBefore: 1 })));
    if (r.ok) download(`${label.replace(/[^\w-]+/g, '-')}.ics`, r.text, 'text/calendar');
  });
  document.getElementById('t-big')?.addEventListener('click', () => bigScreen(T.result.winners, T.title));

  const table = toTable(T);
  document.getElementById('t-csv').addEventListener('click', () => {
    const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    download(`${(T.title || T.id).replace(/[^\w-]+/g, '-')}.csv`, [table.head, ...table.body].map((r) => r.map(q).join(',')).join('\n'), 'text/csv');
  });
  document.getElementById('t-print').addEventListener('click', () => {
    const t = toTable(T);
    const esc = ctx.esc;
    const toolName = TOOLS.find((x) => x.id === T.id).name;
    printReport({
      tool: toolName,
      title: T.title || toolName,
      subtitle: `${t.body.length} ${t.body.length === 1 ? 'row' : 'rows'}`,
      head: t.head,
      body: t.body,
      extraHtml: T.id === 'whiteelephant' ? `<h3>Rules</h3><ol>${T.result.rules.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>` : '',
      proof: T.proof.hash,
    });
  });
  document.getElementById('t-save')?.addEventListener('click', () => {
    const list = [...readHist(T.id, T.scope), ...resultPeople(T.id, T.result).map((p) => p.name)];
    T.notice = writeHist(T.id, T.scope, list) ? `Saved ${new Set(list).size} names in this browser only. Tick "Skip people who already went" next time.` : 'Could not save in this browser.';
    render();
  });
  document.getElementById('t-copyhash').addEventListener('click', () => navigator.clipboard?.writeText(T.proof.hash));
  document.getElementById('t-salt').addEventListener('click', () => { T.showSalt = !T.showSalt; render(); });
}
