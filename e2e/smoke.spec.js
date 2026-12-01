import { test, expect } from '@playwright/test';

const NAMES = ['Zorbalina Quimby', 'Asha Rao', 'Ravi Kumar', 'Meera Nair', 'Dev Patel'];

test.beforeEach(async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  // The tour offer is tested on its own; keep it from covering buttons elsewhere.
  await page.addInitScript(() => { try { if (!window.name.includes('keep-offer')) localStorage.setItem('ssf-guide', '1'); } catch { /* ignore */ } });
  await context.route('**/wa.me/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: 'ok' }));
  page.on('dialog', (d) => { if (d.type() === 'beforeunload') d.accept(); });
});

async function loadNames(page, names = NAMES) {
  await page.goto('/');
  await page.locator('#paste').fill(names.join('\n'));
  await page.locator('#paste-go').click();
  await expect(page.locator('.stepline')).toContainText('Step 2 of 4');
}

async function runSantaDraw(page, { date = '2026-12-25' } = {}) {
  await loadNames(page);
  await expect(page.locator('.stat b').first()).toHaveText(String(NAMES.length)); // counter finishes
  await page.locator('#next').click();
  await expect(page.locator('.stepline')).toContainText('Step 3 of 4');
  await page.locator('#ev-name').fill('Office Santa');
  if (date) await page.locator('#ev-date').fill(date);
  await page.locator('#draw').click();
  await expect(page.locator('.success strong')).toContainText(`Draw complete for ${NAMES.length} people`);
}

async function copyLink(page, i) {
  await page.locator(`[data-copy="${i}"]`).click();
  return page.evaluate(() => navigator.clipboard.readText());
}

test('home page loads cleanly with the main controls', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/');
  await expect(page.locator('h1')).toHaveText('Secret Santa for your team, in 60 seconds');
  await expect(page.locator('#drop')).toBeVisible();
  await expect(page.locator('#help-btn')).toBeVisible();
  await expect(page.locator('.modes .mode')).toHaveCount(2);
  expect(errors).toEqual([]);
});

test('full Secret Santa flow: every person gets exactly one giftee, never themselves', async ({ page, context }) => {
  await runSantaDraw(page);

  // delivery tracker: copying a link marks the person as sent
  await expect(page.locator('#sent-n')).toHaveText('0');
  const links = [];
  for (let i = 0; i < NAMES.length; i++) links.push(await copyLink(page, i));
  await expect(page.locator('#sent-n')).toHaveText(String(NAMES.length));
  await expect(page.locator('#sent-msg')).toHaveText('All links delivered.');

  const giftees = [];
  for (const link of links) {
    const r = await context.newPage();
    await r.goto(`/r${new URL(link).hash}`);
    await expect(r.locator('#gift')).toBeVisible();
    const greeting = await r.locator('.card > p.muted').first().innerText();
    const giver = NAMES.find((n) => greeting.includes(n));
    expect(giver, greeting).toBeTruthy();
    await r.locator('#gift').click();
    await expect(r.locator('#after')).toBeVisible();
    const giftee = (await r.locator('.giftee').innerText()).trim();
    expect(NAMES).toContain(giftee);
    expect(giftee).not.toBe(giver);
    await expect(r.locator('.kv')).toContainText('500'); // budget shows on the reveal page
    giftees.push(giftee);
    await r.close();
  }
  expect(new Set(giftees).size).toBe(NAMES.length); // a true permutation
});

test('privacy: no request ever carries names or reveal links', async ({ page, context }) => {
  const seen = [];
  page.on('request', (r) => seen.push(`${r.url()} ${r.postData() ?? ''}`));
  await runSantaDraw(page);
  const link = await copyLink(page, 0);
  const payload = new URL(link).hash.slice(1);
  const r = await context.newPage();
  r.on('request', (q) => seen.push(`${q.url()} ${q.postData() ?? ''}`));
  await r.goto(`/r#${payload}`);
  await r.locator('#gift').click();
  await r.close();
  const blob = decodeURIComponent(seen.join('\n'));
  for (const n of NAMES) {
    expect(blob).not.toContain(n);
    expect(blob).not.toContain(n.split(' ')[1]);
  }
  expect(blob).not.toContain(payload);
});

test('broken reveal link shows a friendly message', async ({ page }) => {
  await page.goto('/r#not-a-real-link');
  await expect(page.locator('h2')).toHaveText('This link looks broken');
});

test('readiness meter reacts as the event form is filled', async ({ page }) => {
  await loadNames(page);
  await page.locator('#next').click();
  await expect(page.locator('#ready-pct')).toHaveText('2/4'); // people + budget preset
  await page.locator('#ev-name').fill('Q4 party');
  await expect(page.locator('#ready-pct')).toHaveText('3/4');
  await page.locator('#ev-date').fill('2026-12-24');
  await expect(page.locator('#ready-pct')).toHaveText('4/4');
  await expect(page.locator('#draw')).toHaveClass(/pulse/);
});

test('an impossible rule set explains itself instead of failing silently', async ({ page }) => {
  await page.goto('/');
  await page.locator('#paste').fill('Name,Team\nA One,X\nB Two,X\nC Three,X\nD Four,X');
  await page.locator('#paste-go').click();
  await page.locator('#next').click();
  await page.locator('#r-team').check();
  await page.locator('#draw').click();
  await expect(page.locator('.notice.err')).toContainText('same team');
});

test('event tools: order, groups and the decision wheel', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-mode="tools"]').click();
  await page.locator('#paste').fill(NAMES.join('\n'));
  await page.locator('#paste-go').click();
  await expect(page.locator('.stepline')).toContainText('Step 2 of 3');
  await page.locator('#next').click();

  await page.locator('#tool-pick').selectOption('order');
  await page.locator('#t-run').click();
  await expect(page.locator('.tablewrap tbody tr')).toHaveCount(NAMES.length);
  await expect(page.locator('.hash')).toHaveText(/^[0-9a-f]{64}$/);

  await page.locator('#tool-pick').selectOption('groups');
  await page.locator('#t-run').click();
  await expect(page.locator('.tablewrap tbody tr')).toHaveCount(NAMES.length);

  await page.locator('#tool-pick').selectOption('wheel');
  await page.locator('[data-o="options"]').fill('Biryani\nPizza\nThali');
  await page.locator('#t-run').click();
  await expect(page.locator('#w-out')).toBeVisible({ timeout: 10_000 });
  expect(['Biryani', 'Pizza', 'Thali']).toContain((await page.locator('#w-out').innerText()).trim());
});

test('navigation guide opens, steps with the keyboard and closes', async ({ page }) => {
  await page.goto('/');
  await page.locator('#help-btn').click();
  const tip = page.locator('.guide-tip');
  await expect(tip).toBeVisible();
  await expect(tip).toContainText('1 of');
  await page.keyboard.press('ArrowRight');
  await expect(tip).toContainText('2 of');
  await page.keyboard.press('ArrowLeft');
  await expect(tip).toContainText('1 of');
  await page.keyboard.press('Escape');
  await expect(tip).toHaveCount(0);
});

test('first-visit tour offer appears once and can be dismissed for good', async ({ page }) => {
  await page.addInitScript(() => { if (window.name !== 'keep-offer') { window.name = 'keep-offer'; try { localStorage.removeItem('ssf-guide'); } catch { /* ignore */ } } });
  await page.goto('/');
  const offer = page.locator('.guide-offer');
  await expect(offer).toBeVisible({ timeout: 5000 });
  await offer.getByRole('button', { name: 'Not now' }).click();
  await expect(offer).toHaveCount(0);
  await page.reload();
  await page.waitForTimeout(1500);
  await expect(offer).toHaveCount(0);
});

test('the festival look follows the calendar and can be previewed', async ({ page }) => {
  await page.goto('/?season=holi');
  await expect(page.locator('html')).toHaveAttribute('data-season', 'holi');
  await expect(page.locator('.festive h2')).toHaveText('Happy Holi');
  await page.goto('/?season=corporate');
  await expect(page.locator('.festive')).toBeHidden();
});

test('saved groups: save, reuse, and expire automatically after the event date', async ({ page }) => {
  await loadNames(page);
  page.once('dialog', (d) => d.accept('Platform team'));
  await page.locator('#save-group').click();
  await expect(page.locator('.notice.ok')).toContainText('Saved "Platform team"');
  await page.goto('/');
  await expect(page.locator('text=Your saved groups')).toBeVisible();
  await page.getByRole('button', { name: 'Use', exact: true }).click();
  await expect(page.locator('.stat b').first()).toHaveText(String(NAMES.length));

  // a group saved for an event that has already passed is removed on the next visit
  await page.evaluate(() => {
    const g = JSON.parse(localStorage.getItem('ssf-groups'));
    g['Platform team'].clearAfter = '2020-01-01';
    localStorage.setItem('ssf-groups', JSON.stringify(g));
  });
  await page.goto('/');
  await expect(page.locator('text=Your saved groups')).toHaveCount(0);
});

test('"Clear saved data" deletes everything the app stored', async ({ page }) => {
  await loadNames(page);
  page.once('dialog', (d) => d.accept('Temp group'));
  await page.locator('#save-group').click();
  await page.goto('/');
  await expect(page.locator('text=Your saved groups')).toBeVisible();
  page.once('dialog', (d) => d.accept());
  await page.locator('#clear-data').click();
  await expect(page.locator('.notice.ok')).toContainText('Saved data deleted');
  await expect(page.locator('text=Your saved groups')).toHaveCount(0);
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('ssf-groups')))).toEqual([]);
});

test('feedback form sends a message and shows thanks, and shows a friendly error when sending fails', async ({ page }) => {
  await page.goto('/');
  let posted = null;
  await page.route('**/api/feedback', (r) => { posted = JSON.parse(r.request().postData()); r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }); });
  await page.locator('#feedback-link').click();
  await page.locator('.rate-b[data-r="4"]').click();
  await page.locator('#fb-msg').fill('Loved the reveal card');
  await page.locator('#fb-send').click();
  await expect(page.locator('.dlg')).toContainText('Thank you');
  expect(posted.rating).toBe(4);
  expect(posted.message).toBe('Loved the reveal card');
  await page.locator('[data-close2]').click();
  await page.unroute('**/api/feedback');
  await page.route('**/api/feedback', (r) => r.fulfill({ status: 502, contentType: 'application/json', body: '{"error":"We could not send that just now. Please try again later."}' }));
  await page.locator('#feedback-link').click();
  await page.locator('#fb-msg').fill('Another note');
  await page.locator('#fb-send').click();
  await expect(page.locator('#fb-out')).toContainText('could not send');
});

test('the coffee card is always there, opens a UPI code only when clicked, and stays after closing', async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem('ssf-guide', '1'); localStorage.removeItem('ssf-coffee-hidden2'); } catch { /* ignore */ } });
  await page.goto('/');
  await page.locator('#paste').fill('Asha\nRavi\nMeera\nDev');
  await page.locator('#paste-go').click();
  await page.locator('#next').click();
  await page.locator('#draw').click();
  await expect(page.locator('.coffee-pop')).toBeVisible({ timeout: 6000 });
  await expect(page.locator('#cf-qr')).toHaveCount(0); // nothing to pay with until the visitor clicks
  await page.locator('.coffee-main').click();
  await expect(page.locator('#cf-qr')).toBeVisible();
  await expect(page.locator('#cf-pay')).toHaveAttribute('href', /^upi:\/\/pay\?pa=test%40upi/);
  await page.locator('#cf-amt [data-a="100"]').click();
  await expect(page.locator('#cf-pay')).toHaveAttribute('href', /am=100/);
  await page.locator('.dlg [data-close]').first().click();
  await expect(page.locator('.coffee-pop')).toBeVisible(); // still there after closing the sheet
  await page.reload();
  await expect(page.locator('.coffee-pop')).toBeVisible();
});

test('phone layout (360px): nothing overflows sideways on any step', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  await page.goto('/');
  expect(await overflow()).toBeLessThanOrEqual(1);
  await page.locator('#paste').fill(NAMES.join('\n'));
  await page.locator('#paste-go').click();
  await expect(page.locator('.stepline')).toContainText('Step 2 of 4');
  expect(await overflow()).toBeLessThanOrEqual(1);
  await page.locator('#next').click();
  expect(await overflow()).toBeLessThanOrEqual(1);
  await page.locator('#ev-name').fill('Phone test');
  await page.locator('#draw').click();
  await expect(page.locator('.success')).toBeVisible();
  expect(await overflow()).toBeLessThanOrEqual(1);
  const r = await page.context().newPage();
  await r.setViewportSize({ width: 360, height: 740 });
  await page.locator('[data-copy="0"]').click();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  await r.goto(`/r${new URL(link).hash}`);
  await r.locator('#gift').click();
  await expect(r.locator('.giftee')).toBeVisible();
  expect(await r.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
});

test('static pages load: privacy, SEO pages, sitemap and robots', async ({ request }) => {
  for (const p of ['/privacy/', '/random-name-picker/', '/random-team-generator/', '/excel-secret-santa/', '/secret-santa-generator-india/']) {
    const res = await request.get(p);
    expect(res.status(), p).toBe(200);
    expect(await res.text()).toContain('<title>');
  }
  expect(await (await request.get('/sitemap.xml')).text()).toContain('/random-name-picker/');
  const robots = await (await request.get('/robots.txt')).text();
  expect(robots).toContain('Disallow: /r$');
});

test('Email button opens a ready message, marks the person sent, and the mail-merge file downloads', async ({ page }) => {
  await runSantaDraw(page);
  const href = await page.locator('[data-mail-send="0"]').getAttribute('href');
  expect(href.startsWith('mailto:')).toBe(true);
  const params = new URLSearchParams(href.split('?')[1]);
  expect(params.get('subject')).toContain('Office Santa');
  expect(params.get('body')).toContain('/r#');
  await page.locator('[data-mail-send="0"]').evaluate((a) => { a.removeAttribute('href'); }); // stop the browser leaving for a mail app
  await page.locator('[data-mail-send="0"]').click();
  await expect(page.locator('#sent-n')).toHaveText('1');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('#mailmerge').click()]);
  expect(dl.suggestedFilename()).toBe('secret-santa-mail-merge.csv');
  const text = await (await import('node:fs')).promises.readFile(await dl.path(), 'utf8');
  expect(text.charCodeAt(0)).toBe(0xfeff); // BOM so Excel reads Indian scripts
  expect(text.split('\r\n').filter(Boolean).length).toBe(NAMES.length + 1); // rows end in \r\n; the message cell has plain \n inside quotes
  expect(text).toContain('"Subject","Message","Link"');
});

test('reveal page and messages work in the new Indian languages', async ({ page, context }) => {
  await loadNames(page);
  await page.locator('#next').click();
  const options = await page.locator('#ev-lang option').allInnerTexts();
  for (const n of ['தமிழ்', 'ಕನ್ನಡ', 'मराठी', 'বাংলা', 'മലയാളം', 'ગુજરાતી']) expect(options).toContain(n);
  await page.locator('#ev-lang').selectOption('ta');
  await page.locator('#ev-name').fill('Pongal Party');
  await page.locator('#draw').click();
  await expect(page.locator('.success')).toBeVisible();
  const href = await page.locator('[data-mail-send="0"]').getAttribute('href');
  expect(decodeURIComponent(href)).toContain('உங்கள் சீக்ரெட் சாண்டா');
  const link = await copyLink(page, 0);
  const r = await context.newPage();
  await r.goto('/r' + new URL(link).hash);
  await expect(r.locator('html')).toHaveAttribute('lang', 'ta');
  await expect(r.locator('.card > p.muted').first()).toContainText('வணக்கம்');
  await r.locator('#gift').click();
  await expect(r.locator('.kv')).toContainText('பட்ஜெட்');
});

test('White elephant gives a turn order and its rules, and respects the options', async ({ page }) => {
  await page.goto('/');
  await page.locator('[data-mode="tools"]').click();
  await page.locator('#paste').fill(NAMES.join('\n'));
  await page.locator('#paste-go').click();
  await page.locator('#next').click();
  await page.locator('#tool-pick').selectOption('whiteelephant');
  await page.locator('[data-o="maxSteals"]').fill('2');
  await page.locator('[data-o="firstSwap"]').selectOption('no');
  await page.locator('#t-run').click();
  await expect(page.locator('.tablewrap tbody tr')).toHaveCount(NAMES.length);
  await expect(page.locator('.tablewrap tbody tr').first().locator('td').first()).toHaveText('1');
  const rules = page.locator('ol.rules li');
  await expect(rules).toHaveCount(4); // swap rule left out
  await expect(page.locator('ol.rules')).toContainText('at most 2 times');
  await expect(page.locator('ol.rules')).not.toContainText('final swap');
});

test('quick link opens the White elephant tool directly', async ({ page }) => {
  await page.goto('/#start=whiteelephant');
  await expect(page.locator('h1')).toContainText('Fair random picks');
  await page.locator('#paste').fill(NAMES.join('\n'));
  await page.locator('#paste-go').click();
  await page.locator('#next').click();
  await expect(page.locator('#tool-pick')).toHaveValue('whiteelephant');
});

test('every organizer helper and tool screen fits the page on desktop and on a phone', async ({ page }) => {
  const HELPERS = ['badges', 'certs', 'checkin', 'runshow', 'announce', 'recurring', 'embed', 'summary'];
  const TOOLS = ['order', 'numbers', 'groups', 'pairs', 'roles', 'raffle', 'rotation', 'whiteelephant', 'wheel', 'seating', 'duty', 'captains', 'slots', 'mock', 'tasks', 'icebreaker'];
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  const bad = [];
  for (const [w, h] of [[1280, 800], [360, 740]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/');
    await page.locator('[data-mode="tools"]').click();
    await page.locator('#paste').fill(NAMES.join('\n'));
    await page.locator('#paste-go').click();
    await page.locator('#next').click();
    for (const id of [...HELPERS, ...TOOLS]) {
      await page.locator('#tool-pick').selectOption(id);
      if (!HELPERS.includes(id)) await page.locator('#t-run').click().catch(() => {});
      await page.waitForTimeout(150);
      const o = await overflow();
      if (o > 1) bad.push(`${id} @${w}px overflows by ${o}px`);
    }
  }
  expect(bad).toEqual([]);
});

test('tent-card preview also fits, and the certificate preview shows the person', async ({ page }) => {
  for (const [w, h] of [[1280, 800], [360, 740]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/');
    await page.locator('[data-mode="tools"]').click();
    await page.locator('#paste').fill(NAMES.join('\n'));
    await page.locator('#paste-go').click();
    await page.locator('#next').click();
    await page.locator('#tool-pick').selectOption('badges');
    await page.locator('#b-type').selectOption('tent');
    await expect(page.locator('#b-prev .tent')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
    await page.locator('#tool-pick').selectOption('certs');
    await expect(page.locator('#c-prev .cert-name')).toHaveText(NAMES[0]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
  }
});

test('phone: share buttons are fully visible without side-scrolling, and the header stays on one line', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await runSantaDraw(page);
  for (const sel of ['[data-wa-send="0"]', '[data-mail-send="0"]', '[data-copy="0"]', '[data-qr="0"]', '[data-mark="0"]']) {
    const box = await page.locator(sel).boundingBox();
    expect(box, sel).not.toBeNull();
    expect(box.x, sel).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width, `${sel} right edge`).toBeLessThanOrEqual(360);
  }
  const tabs = await page.locator('.modes .mode').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
  expect(Math.max(...tabs)).toBeLessThan(44); // one line of text, not two
  const header = await page.locator('.top-in').boundingBox();
  expect(header.height).toBeLessThan(70);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
});

test('"Share a card" on the reveal page makes a picture without the giftee name', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.addInitScript(() => { try { localStorage.setItem('ssf-guide', '1'); } catch { /* ignore */ } });
  await page.goto('/');
  await page.locator('#paste').fill('Asha\nRavi\nMeera\nDev');
  await page.locator('#paste-go').click();
  await page.locator('#next').click();
  await page.locator('#draw').click();
  await page.locator('[data-copy="0"]').click();
  const link = await page.evaluate(() => navigator.clipboard.readText());
  const errors = [];
  const r = await context.newPage();
  r.on('pageerror', (e) => errors.push(e.message));
  await r.goto(`/r${new URL(link).hash}`);
  await r.locator('#gift').click();
  await expect(r.locator('#after')).toBeVisible();
  const dl = r.waitForEvent('download');
  await r.locator('#share').click();
  expect((await dl).suggestedFilename()).toBe('secret-santa.png');
  expect(errors).toEqual([]);
});

test('send emails one by one: each person in turn, Sent marks them and moves on', async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem('ssf-guide', '1'); } catch { /* ignore */ } });
  await page.goto('/');
  await page.locator('#paste').fill('Name,Email\nAsha,asha@x.com\nRavi,ravi@x.com\nMeera,meera@x.com');
  await page.locator('#paste-go').click();
  await page.locator('#next').click();
  await page.locator('#draw').click();
  await page.locator('#sendseq').click();
  await expect(page.locator('.sender')).toContainText('Email 1 of 3: Asha');
  await expect(page.locator('.sender')).toContainText('asha@x.com');
  await page.locator('#sq-sent').click();
  await expect(page.locator('.sender')).toContainText('Email 2 of 3: Ravi');
  await expect(page.locator('#sent-n')).toHaveText('1');
  await page.locator('#sq-skip').click();
  await expect(page.locator('.sender')).toContainText('Meera');
  await page.locator('#sq-sent').click();
  await expect(page.locator('#sent-n')).toHaveText('2');
});

test('the sender name signs the email in the one-by-one sender', async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem('ssf-guide', '1'); } catch { /* ignore */ } });
  await page.goto('/');
  await page.locator('#paste').fill('Name,Email\nAsha Rao,asha@x.com\nRavi,ravi@x.com\nMeera,meera@x.com');
  await page.locator('#paste-go').click();
  await page.locator('#next').click();
  await page.locator('#ev-sender').fill('Priya Menon');
  await page.locator('#ev-name').fill('Office Secret Santa 2026');
  await page.locator('#draw').click();
  await page.locator('#sendseq').click();
  const body = await page.locator('#sq-body').inputValue();
  expect(body).toContain('Hi Asha,');
  expect(body).toContain('Thanks,\nPriya Menon');
});

test('legal pages exist and are linked from the footer', async ({ page }) => {
  await page.goto('/');
  await page.locator('.foot a[href="/terms/"]').click();
  await expect(page.locator('h1')).toHaveText('Terms of use');
  await page.goto('/licenses/');
  await expect(page.locator('h1')).toHaveText('Open-source licenses');
  await page.goto('/privacy/');
  await expect(page.locator('main')).toContainText('Hosting and logs');
  await expect(page.locator('main')).not.toContainText('__CONTACT_LINE__');
});

test('320px phone: no sideways scrolling on the main pages and the whole draw flow', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.addInitScript(() => { try { localStorage.setItem('ssf-guide', '1'); } catch { /* ignore */ } });
  const over = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  for (const u of ['/', '/privacy/', '/terms/', '/licenses/', '/seasons/', '/?season=diwali']) { await page.goto(u); expect(await over(), u).toBeLessThanOrEqual(1); }
  await page.goto('/');
  await page.locator('#paste').fill('Name,Team,Email\nAsha Rao,Eng,a@x.com\nRavi Kumar,HR,b@x.com\nMeera Nair,Sales,c@x.com\nDev Patel,Eng,d@x.com');
  await page.locator('#paste-go').click();
  expect(await over(), 'people').toBeLessThanOrEqual(1);
  await page.locator('#next').click();
  expect(await over(), 'rules').toBeLessThanOrEqual(1);
  await page.locator('#draw').click();
  await expect(page.locator('.success')).toBeVisible();
  expect(await over(), 'share').toBeLessThanOrEqual(1);
  await page.locator('#sendseq').click();
  expect(await over(), 'sender').toBeLessThanOrEqual(1);
});

test('the footer credits the maker on the main and legal pages', async ({ page }) => {
  for (const u of ['/', '/privacy/', '/terms/', '/licenses/', '/random-name-picker/']) {
    await page.goto(u);
    await expect(page.locator('.foot .credit'), u).toHaveText('Made in India by Akash Bhalshankar');
  }
});

test('privacy and terms name the maker and give a working contact address', async ({ page }) => {
  for (const u of ['/privacy/', '/terms/']) {
    await page.goto(u);
    await expect(page.locator('main'), u).toContainText('Akash Bhalshankar');
    await expect(page.locator('main a[href="mailto:akashbhalshankar07@gmail.com"]').first(), u).toBeVisible();
  }
  await page.goto('/privacy/');
  await expect(page.locator('main')).toContainText('Grievance contact');
  await page.goto('/');
  await expect(page.locator('.site-foot a[href="mailto:akashbhalshankar07@gmail.com"]')).toBeVisible();
});


test('printing: badges fit one page, certificates give one page per person, chits list everyone', async ({ page, context }) => {
  await page.addInitScript(() => { try { localStorage.setItem('ssf-guide', '1'); } catch { /* ignore */ } window.__printHook = (w) => { window.__doc = w.document.documentElement.outerHTML; }; });
  await page.goto('/');
  // render what the print frame holds in a clean tab and count the printed pages
  const pagesOf = async () => {
    await page.waitForFunction(() => window.__doc);
    const html = await page.evaluate(() => { const h = window.__doc; window.__doc = null; return h; });
    const tab = await context.newPage();
    await tab.goto('/privacy/');
    await tab.evaluate((h) => { document.open(); document.write(h); document.close(); }, html);
    await tab.waitForTimeout(400);
    await tab.emulateMedia({ media: 'print' });
    const buf = await tab.pdf({ preferCSSPageSize: true });
    const text = await tab.evaluate(() => document.body.innerText);
    await tab.close();
    const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const doc = await pdfjs.getDocument({ data: new Uint8Array(buf), useSystemFonts: true }).promise;
    let pdfText = '';
    for (let i = 1; i <= doc.numPages; i++) pdfText += (await (await doc.getPage(i)).getTextContent()).items.map((x) => x.str).join(' ') + ' ';
    return { pages: doc.numPages, text, pdfText };
  };
  await page.locator('[data-mode="tools"]').click();
  await page.locator('#paste').fill('Name,Team\nAsha Rao,Eng\nRavi Kumar,HR\nMeera Nair,Sales\nDev Patel,Eng');
  await page.locator('#paste-go').click();
  await page.locator('#next').click();
  await page.locator('#tool-pick').selectOption('badges');
  await page.locator('button', { hasText: /Print|Save as PDF/ }).first().click();
  const badges = await pagesOf();
  expect(badges.pages).toBe(1);
  for (const n of ['SecretSantaFest', 'Name badges', 'Page 1 of 1', 'Made in India by Akash Bhalshankar']) expect(badges.pdfText).toContain(n); // running header and footer
  for (const n of ['Asha Rao', 'Ravi Kumar', 'Meera Nair', 'Dev Patel']) expect(badges.text).toContain(n);
  await page.locator('#tool-pick').selectOption('certs');
  await page.locator('button', { hasText: /Print|Save as PDF/ }).first().click();
  const certs = await pagesOf();
  expect(certs.pages).toBe(4);
  for (const n of ['Asha Rao', 'Ravi Kumar', 'Meera Nair', 'Dev Patel']) expect(certs.text).toContain(n);
});

test('printing: reveal chits hold every person', async ({ page, context }) => {
  await page.addInitScript(() => { try { localStorage.setItem('ssf-guide', '1'); } catch { /* ignore */ } window.__printHook = (w) => { window.__chits = w.document.querySelectorAll('.chit').length + '|' + w.document.body.textContent; }; });
  await page.goto('/');
  await page.locator('#paste').fill('Asha Rao\nRavi Kumar\nMeera Nair\nDev Patel');
  await page.locator('#paste-go').click();
  await page.locator('#next').click();
  await page.locator('#draw').click();
  await page.locator('#print').click();
  await page.waitForFunction(() => window.__chits);
  const [n, text] = (await page.evaluate(() => window.__chits)).split('|');
  expect(n).toBe('4');
  for (const name of ['Asha Rao', 'Ravi Kumar', 'Meera Nair', 'Dev Patel']) expect(text).toContain(name);
});

test('tool result prints as a branded report with header, footer and every row', async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem('ssf-guide', '1'); } catch { /* ignore */ } window.__printHook = (w) => { window.__printed = w.document.body.innerText; }; });
  await page.goto('/');
  await page.locator('[data-mode="tools"]').click();
  await page.locator('#paste').fill('Name,Team\nAsha Rao,Eng\nRavi Kumar,HR\nMeera Nair,Sales\nDev Patel,Eng');
  await page.locator('#paste-go').click();
  await page.locator('#next').click();
  await page.locator('#tool-pick').selectOption('numbers');
  await page.locator('#t-run').click();
  await page.locator('#t-print').click();
  await page.waitForFunction(() => window.__printed);
  const text = await page.evaluate(() => window.__printed);
  for (const n of ['SecretSantaFest', 'Random numbers', 'Random numbers', 'Asha Rao', 'Ravi Kumar', 'Meera Nair', 'Dev Patel', 'Fairness code:', 'Made in India by Akash Bhalshankar']) expect(text).toContain(n);
  await expect(page.locator('iframe')).toHaveCount(0);
});

test('links from the extension (#feedback and #coffee) open the feedback form and the coffee sheet', async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem('ssf-guide', '1'); } catch { /* ignore */ } });
  await page.goto('/#feedback');
  await expect(page.locator('.dlg')).toContainText('Tell us what you think');
  await page.goto('/privacy/');
  await page.goto('/#coffee');
  await expect(page.locator('#cf-qr')).toBeVisible();
});
