import { draw } from '../core/draw.js';
import { encodeLink } from '../core/link.js';
import { encodeList } from '../core/handoff.js';
import { parseNames, mergeNames } from './lib.js';
import { WEB_URL } from './config.js';
import { TOOL_LINKS } from './tools-list.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const EVENT_FIELDS = { name: 'ev-name', budget: 'ev-budget', date: 'ev-date', giftBy: 'ev-giftby' };
let pairsState = null; // { pairs, links }

function say(text, kind = '') {
  const m = $('msg');
  m.textContent = text;
  m.className = `msg ${kind}`;
}

function currentNames() { return parseNames($('names').value); }
function paintCount() {
  const n = currentNames().length;
  $('count').textContent = n ? `(${n})` : '';
}

async function saveNames() {
  await chrome.storage.local.set({ names: currentNames() });
  paintCount();
}
async function saveEvent() {
  const event = {
    name: $('ev-name').value.trim(),
    budget: $('ev-budget').value.trim(),
    date: $('ev-date').value,
    giftBy: $('ev-giftby').value,
    remind: $('ev-remind').checked,
  };
  await chrome.storage.local.set({ event });
}

function wireFooter() {
  document.querySelectorAll('[data-go]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); chrome.tabs.create({ url: WEB_URL + a.dataset.go }); }));
}

async function init() {
  wireFooter();
  $('tools').innerHTML = TOOL_LINKS.map(([id, icon, name]) => `<button type="button" class="tool" data-tool="${id}"><span aria-hidden="true">${icon}</span>${name}</button>`).join('');
  $('tools').addEventListener('click', (e) => { const b = e.target.closest('[data-tool]'); if (b) chrome.tabs.create({ url: `${WEB_URL}/#start=${b.dataset.tool}` }); });
  $('go-santa').addEventListener('click', () => chrome.tabs.create({ url: `${WEB_URL}/#start=santa` }));
  const { names, event } = await chrome.storage.local.get({ names: [], event: {} });
  $('names').value = names.join('\n');
  for (const [k, id] of Object.entries(EVENT_FIELDS)) if (event[k] !== undefined && event[k] !== '') $(id).value = event[k];
  $('ev-remind').checked = !!event.remind;
  paintCount();

  let t;
  $('names').addEventListener('input', () => { clearTimeout(t); t = setTimeout(saveNames, 300); paintCount(); });
  Object.values(EVENT_FIELDS).concat('ev-remind').forEach((id) => $(id).addEventListener('change', saveEvent));
  $('clear').addEventListener('click', async () => { $('names').value = ''; $('result').innerHTML = ''; say(''); await saveNames(); });

  $('read-sel').addEventListener('click', async () => {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      const [res] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: () => String(window.getSelection()) });
      const found = parseNames(res?.result || '');
      if (!found.length) return say('Select some names on the page first, then press this button.', 'err');
      $('names').value = mergeNames(currentNames(), found).join('\n');
      await saveNames();
      say(`Added ${found.length} name${found.length > 1 ? 's' : ''} from the page.`, 'ok');
    } catch {
      say('Could not read this page (browser pages are blocked). Copy and paste instead.', 'err');
    }
  });

  $('open-app').addEventListener('click', (e) => {
    e.preventDefault();
    const n = currentNames();
    chrome.tabs.create({ url: n.length ? `${WEB_URL}/#list=${encodeList(n)}` : WEB_URL });
  });

  $('draw').addEventListener('click', quickDraw);
  $('hide').addEventListener('change', () => pairsState && paintResult());

  // Refresh if the right-click menu added names while the popup is open.
  chrome.storage.onChanged.addListener((c) => {
    if (c.names && document.activeElement !== $('names')) { $('names').value = c.names.newValue.join('\n'); paintCount(); }
  });
}

async function quickDraw() {
  $('result').innerHTML = '';
  pairsState = null;
  await saveNames();
  await saveEvent();
  const people = currentNames().map((name, i) => ({ id: String(i + 1), name }));
  const r = draw(people);
  if (!r.ok) return say(r.error, 'err');
  const ev = { theme: 'christmas', event: $('ev-name').value.trim(), budget: $('ev-budget').value.trim(), date: $('ev-date').value, notes: '' };
  const links = await Promise.all(r.pairs.map((p) => encodeLink({ giver: p.giver.name, giftee: p.giftee.name, ...ev }, WEB_URL)));
  pairsState = { pairs: r.pairs, links };
  say(`Done for ${people.length} people. Send each person their own link.`, 'ok');
  paintResult();
}

function paintResult() {
  const { pairs, links } = pairsState;
  const hide = $('hide').checked;
  $('result').innerHTML = `<ul class="res">${pairs.map((p, i) => `<li><span>${esc(p.giver.name)}${hide ? '' : ` <span class="to">&rarr; ${esc(p.giftee.name)}</span>`}</span><span><button class="small" data-copy="${i}">Copy link</button> <button class="small" data-wa="${i}">WhatsApp</button></span></li>`).join('')}</ul>
    <div class="row"><button id="copy-all">Copy all links</button></div>`;
  $('result').querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', async () => {
    await navigator.clipboard.writeText(links[+b.dataset.copy]);
    b.textContent = 'Copied';
    setTimeout(() => { b.textContent = 'Copy link'; }, 1200);
  }));
  $('result').querySelectorAll('[data-wa]').forEach((b) => b.addEventListener('click', () => {
    const i = +b.dataset.wa;
    const text = `Hi ${pairs[i].giver.name}! \u{1F385} Your Secret Santa is ready. Open your private link (don't share it): ${links[i]}`;
    chrome.tabs.create({ url: `https://wa.me/?text=${encodeURIComponent(text)}` });
  }));
  $('copy-all').addEventListener('click', async () => {
    await navigator.clipboard.writeText(pairs.map((p, i) => `${p.giver.name}: ${links[i]}`).join('\n'));
    say('All links copied. Treat them like secrets.', 'ok');
  });
}

init();
