import { test, expect } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';

// Captures every screen of the app into screens/ and builds screens/index.html to browse them.
// Run: SHOTS=1 npx playwright test screens   (skipped otherwise)
const DIR = process.env.SHOTS_DIR || 'screens';
const CSV = ['Name,Team,Location,Email,WhatsApp no.',
  'Asha Rao,Engineering,Pune,asha@company.com,9800000001',
  'Ravi Kumar,HR,Delhi,ravi@company.com,9800000002',
  'Meera Nair,Sales,Pune,meera@company.com,9800000003',
  'Dev Patel,Engineering,Mumbai,dev@company.com,9800000004',
  'Sana Khan,Finance,Delhi,sana@company.com,9800000005',
  'Karthik Iyer,Sales,Chennai,karthik@company.com,9800000006',
  'Priya Menon,HR,Kochi,priya@company.com,9800000007',
  'Vikram Singh,Engineering,Pune,vikram@company.com,9800000008',
  'Anita Das,Finance,Kolkata,anita@company.com,9800000009',
  'Rohan Shah,Sales,Mumbai,rohan@company.com,9800000010'].join('\n');

test('capture every screen', async ({ browser }) => {
  test.skip(!process.env.SHOTS, 'set SHOTS=1 to capture');
  test.setTimeout(240_000);
  mkdirSync(DIR, { recursive: true });
  const shots = []; // { group, file, caption }
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
  await ctx.addInitScript(() => { try { localStorage.setItem('ssf-guide', '1'); } catch { /* ignore */ } });
  await ctx.route('**/wa.me/**', (r) => r.fulfill({ status: 200, body: 'ok' }));
  const page = await ctx.newPage();
  page.on('dialog', (d) => d.accept());

  const shot = async (p, group, name, caption, full = false) => {
    await p.waitForTimeout(700);
    await p.screenshot({ path: `${DIR}/${name}.png`, fullPage: full });
    shots.push({ group, file: `${name}.png`, caption });
  };
  const toPeople = async (p = page, mode = 'santa') => {
    await p.goto('/');
    if (mode === 'tools') await p.locator('[data-mode="tools"]').click();
    await p.locator('#paste').fill(CSV);
    await p.locator('#paste-go').click();
    await expect(p.locator('.stepline')).toContainText('Step 2');
  };

  // ---------- Secret Santa flow ----------
  await page.goto('/');
  await shot(page, '1. Secret Santa flow', '01-home', 'Home: festive banner, upload or paste your list', true);
  await toPeople();
  await shot(page, '1. Secret Santa flow', '02-people', 'Step 2: check and edit the people (counters, editable table)', true);
  await page.locator('#next').click();
  await page.locator('#ev-name').fill('Office Secret Santa 2026');
  await page.locator('#ev-date').fill('2026-12-24');
  await page.locator('#ev-giftby').fill('2026-12-22');
  await shot(page, '1. Secret Santa flow', '03-rules', 'Step 3: rules and event details with the "ready to draw" meter', true);
  await page.locator('#draw').click();
  await expect(page.locator('.success')).toBeVisible();
  await shot(page, '1. Secret Santa flow', '04-share', 'Step 4: draw complete, delivery tracker, WhatsApp / Email / copy / QR per person', true);
  await page.locator('[data-copy="0"]').click();
  const link = await page.evaluate(() => navigator.clipboard.readText());

  // ---------- Reveal page ----------
  const r = await ctx.newPage();
  await r.goto(`/r${new URL(link).hash}`);
  await shot(r, '2. Reveal page (what each person sees)', '05-reveal-closed', 'Reveal page before opening the gift', true);
  await r.locator('#gift').click();
  await r.locator('#after').waitFor();
  await r.waitForTimeout(1200);
  await shot(r, '2. Reveal page (what each person sees)', '06-reveal-open', 'Reveal page after opening: giftee, budget, notes, AI gift ideas', true);
  await r.goto('/r#broken');
  await shot(r, '2. Reveal page (what each person sees)', '07-reveal-broken', 'Friendly message for a broken link', false);

  // ---------- Event tools ----------
  const t = await ctx.newPage();
  await toPeople(t, 'tools');
  await shot(t, '3. Event tools', '08-tools-people', 'Event tools mode starts with the same import and people steps', false);
  await t.locator('#next').click();
  const tool = async (id, name, caption, prep) => {
    await t.locator('#tool-pick').selectOption(id);
    if (prep) await prep();
    await t.locator('#t-run').click();
    await t.waitForTimeout(id === 'wheel' ? 6000 : 900);
    await shot(t, '3. Event tools', name, caption, true);
  };
  await tool('order', '09-tool-order', 'Random order');
  await tool('groups', '10-tool-groups', 'Group splitter (mixing teams)', async () => { await t.locator('[data-o="balanceBy"]').selectOption('team'); });
  await tool('pairs', '11-tool-pairs', 'Pairing');
  await tool('raffle', '12-tool-raffle', 'Raffle with big-screen mode');
  await tool('wheel', '13-tool-wheel', 'Decision wheel', async () => { await t.locator('[data-o="options"]').fill('Biryani\nPizza\nSouth Indian thali\nSushi'); });
  await tool('seating', '14-tool-seating', 'Seating planner', async () => { await t.locator('[data-o="tables"]').fill('3'); });
  await tool('captains', '15-tool-captains', 'Captain picker with snake draft');
  await tool('whiteelephant', '16-tool-whiteelephant', 'White elephant: turn order and rules');
  await tool('slots', '17-tool-slots', 'Interview / exam slots');
  await tool('tasks', '18-tool-tasks', 'Volunteer tasks');
  await tool('icebreaker', '19-tool-icebreaker', 'Icebreaker questions');

  // ---------- Organizer helpers ----------
  const helper = async (id, name, caption, prep) => {
    await t.locator('#tool-pick').selectOption(id);
    await t.waitForTimeout(300);
    if (prep) await prep();
    await shot(t, '4. Event organizer helpers', name, caption, true);
  };
  await helper('badges', '20-helper-badges', 'Badges and tent cards (print or save as PDF)');
  await helper('certs', '21-helper-certificates', 'Certificates', async () => { await t.locator('#c-event').fill('Annual Day 2026'); await t.locator('#c-sign').fill('Priya Menon, HR Head'); });
  await helper('checkin', '22-helper-checkin', 'Check-in and headcount (search, tick, scan QR)', async () => { for (const i of [0, 1, 2, 3]) await t.locator('[data-ci]').nth(i).check(); });
  await helper('runshow', '23-helper-runofshow', 'Run-of-show timer (agenda)');
  await helper('announce', '24-helper-announce', 'Announcement templates', async () => { await t.locator('#n-event').fill('Diwali Mela'); await t.locator('#n-date').fill('5 Nov'); await t.locator('#n-time').fill('4 PM'); await t.locator('#n-venue').fill('Cafeteria'); await t.locator('#n-event').dispatchEvent('change'); });
  await helper('recurring', '25-helper-recurring', 'Recurring events (calendar file)', async () => { await t.locator('#rc-start').fill('2026-12-07'); await t.locator('#rc-start').dispatchEvent('change'); });
  await helper('embed', '26-helper-embed', 'Embed and quick links');
  await helper('summary', '27-helper-summary', 'Post-event summary');

  // ---------- Guide ----------
  const g = await ctx.newPage();
  await g.goto('/');
  await g.locator('#help-btn').click();
  await shot(g, '5. Navigation guide', '28-guide-home', 'Guide tour on the home screen', false);
  await g.keyboard.press('Escape');

  // ---------- Other pages ----------
  const o = await ctx.newPage();
  await o.goto('/privacy/');
  await shot(o, '6. Other pages', '29-privacy', 'Privacy page', true);
  await o.goto('/random-name-picker/');
  await shot(o, '6. Other pages', '30-seo-page', 'Search page example (random name picker)', true);
  await o.goto('/seasons/');
  await shot(o, '6. Other pages', '31-festive-calendar', 'Festive calendar: every look of the year', true);

  // ---------- Phone (360px) ----------
  const m = await browser.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 2, serviceWorkers: 'block' });
  await m.grantPermissions(['clipboard-read', 'clipboard-write']);
  await m.addInitScript(() => { try { localStorage.setItem('ssf-guide', '1'); } catch { /* ignore */ } });
  const p = await m.newPage();
  p.on('dialog', (d) => d.accept());
  await p.goto('/');
  await shot(p, '7. On a phone (360px wide)', '32-phone-home', 'Home', true);
  await p.locator('#paste').fill(CSV);
  await p.locator('#paste-go').click();
  await shot(p, '7. On a phone (360px wide)', '33-phone-people', 'People', true);
  await p.locator('#next').click();
  await p.locator('#ev-name').fill('Office Secret Santa');
  await shot(p, '7. On a phone (360px wide)', '34-phone-rules', 'Rules and event', true);
  await p.locator('#draw').click();
  await expect(p.locator('.success')).toBeVisible();
  await shot(p, '7. On a phone (360px wide)', '35-phone-share', 'Share', true);
  await p.locator('[data-copy="0"]').click();
  const pl = await p.evaluate(() => navigator.clipboard.readText());
  await p.goto(`/r${new URL(pl).hash}`);
  await p.locator('#gift').click();
  await shot(p, '7. On a phone (360px wide)', '36-phone-reveal', 'Reveal page', true);

  // ---------- index ----------
  const groups = [...new Set(shots.map((s) => s.group))];
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SecretSantaFest: all screens</title>
<style>body{font:16px/1.5 system-ui,sans-serif;margin:0;background:#f6f8fb;color:#172033}header{background:#fff;border-bottom:1px solid #dde3ee;padding:16px 24px;position:sticky;top:0}main{max-width:1200px;margin:0 auto;padding:24px}h1{margin:0;font-size:1.3rem}h2{margin:36px 0 12px}nav a{margin-right:14px;color:#1f4fd8;text-decoration:none;font-size:.9rem}.grid{display:grid;gap:20px;grid-template-columns:repeat(auto-fill,minmax(min(100%,520px),1fr))}figure{margin:0;background:#fff;border:1px solid #dde3ee;border-radius:8px;overflow:hidden}figure img{width:100%;display:block;border-bottom:1px solid #dde3ee}figcaption{padding:10px 14px;font-size:.92rem}figcaption b{display:block}.phone .grid{grid-template-columns:repeat(auto-fill,minmax(200px,1fr))}</style></head><body>
<header><h1>SecretSantaFest: all screens</h1><nav>${groups.map((g, i) => `<a href="#g${i}">${g}</a>`).join('')}</nav></header><main>
${groups.map((g, i) => `<section id="g${i}" class="${g.includes('phone') ? 'phone' : ''}"><h2>${g}</h2><div class="grid">${shots.filter((s) => s.group === g).map((s) => `<figure><a href="${s.file}"><img src="${s.file}" alt="${s.caption}" loading="lazy"></a><figcaption><b>${s.caption}</b>${s.file}</figcaption></figure>`).join('')}</div></section>`).join('')}
<p style="margin-top:36px;color:#5d6b82">Not shown: the browser extension popup (it only works inside Chrome as an extension), file pickers, and the print/PDF dialogs.</p></main></body></html>`;
  writeFileSync(`${DIR}/index.html`, html);
  console.log(`captured ${shots.length} screens`);
  await ctx.close();
  await m.close();
});
