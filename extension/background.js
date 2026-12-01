import { mergeNames, parseNames, daysLeft, badgeText, reminderFor } from './lib.js';

const MENU_ID = 'add-to-santa';
const ALARM = 'ssf-daily';

async function load() {
  const d = await chrome.storage.local.get({ names: [], event: {}, notified: [] });
  return d;
}

async function refreshBadge() {
  const { names, event } = await load();
  const days = daysLeft(event.date);
  await chrome.action.setBadgeText({ text: badgeText(days, names.length) });
  await chrome.action.setBadgeBackgroundColor({ color: '#b3261e' });
  await chrome.action.setTitle({
    title: days !== null && days >= 0
      ? `${event.name || 'Secret Santa'}: ${days === 0 ? 'today' : `${days} day${days > 1 ? 's' : ''} to go`}`
      : `SecretSantaFest${names.length ? ` (${names.length} people)` : ''}`,
  });
}

async function checkReminder() {
  const { event, notified } = await load();
  const r = reminderFor(event);
  if (!r || notified.includes(r.id)) return;
  await chrome.notifications.create(r.id, {
    type: 'basic',
    iconUrl: 'icons/icon128.png',
    title: r.title,
    message: r.message,
  });
  await chrome.storage.local.set({ notified: [...notified, r.id].slice(-50) });
}

function setup() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: MENU_ID, title: 'Add to Santa draw', contexts: ['selection'] });
  });
  chrome.alarms.create(ALARM, { periodInMinutes: 60, delayInMinutes: 1 });
  refreshBadge();
}

chrome.runtime.onInstalled.addListener(setup);
chrome.runtime.onStartup.addListener(() => { refreshBadge(); checkReminder(); });

chrome.contextMenus.onClicked.addListener(async (info) => {
  if (info.menuItemId !== MENU_ID || !info.selectionText) return;
  const incoming = parseNames(info.selectionText);
  if (!incoming.length) return;
  const { names } = await load();
  const merged = mergeNames(names, incoming);
  await chrome.storage.local.set({ names: merged });
  const added = merged.length - names.length;
  await chrome.action.setBadgeText({ text: `+${Math.min(added, 99)}` });
  setTimeout(refreshBadge, 2500);
});

chrome.alarms.onAlarm.addListener((a) => {
  if (a.name === ALARM) { refreshBadge(); checkReminder(); }
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && (changes.names || changes.event)) { refreshBadge(); checkReminder(); }
});
