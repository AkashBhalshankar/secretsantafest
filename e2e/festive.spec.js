import { test, expect } from '@playwright/test';

const SEASONS = {
  newyear: 'fireworks', harvest: 'kites', republic: 'tricolor', valentine: 'hearts', holi: 'powder', ugadi: 'garland',
  summer: 'sun', monsoon: 'rain', independence: 'tricolor', ganesh: 'garland', navratri: 'garland', diwali: 'lights',
  yearend: 'snow', christmas: 'snow',
};

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => { try { localStorage.setItem('ssf-guide', '1'); } catch { /* ignore */ } });
});

for (const [key, decor] of Object.entries(SEASONS)) {
  test(`festive banner: ${key} shows ${decor} art, a greeting and a working template button`, async ({ page }) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(`/?season=${key}`);
    const banner = page.locator('.festive');
    await expect(banner).toBeVisible();
    await expect(banner).toHaveAttribute('data-decor', decor);
    await expect(banner.locator('h2')).not.toHaveText('');
    expect(await banner.locator('.festive-art').evaluate((el) => el.children.length)).toBeGreaterThan(0);
    await banner.locator('.festive-cta').click();
    await expect(page.locator('.stepline, .notice.ok').first()).toBeVisible(); // template applied
    expect(errors).toEqual([]);
  });
}

test('plain look has no banner, and the footer switch turns the festive look off and on', async ({ page }) => {
  await page.goto('/?season=corporate');
  await expect(page.locator('.festive')).toBeHidden();
  await page.goto('/'); // today's real date
  const toggle = page.locator('#season-toggle');
  await expect(toggle).toBeChecked();
  await toggle.uncheck();
  await expect(page.locator('.festive')).toBeHidden();
  await expect(page.locator('html')).toHaveAttribute('data-season', 'corporate');
  await toggle.check();
  await expect(page.locator('html')).not.toHaveAttribute('data-season', 'corporate');
});

test('banner text stays readable and the art is switched off for "reduce motion"', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/?season=christmas');
  const h2 = page.locator('.festive h2');
  await expect(h2).toBeVisible();
  const color = await h2.evaluate((el) => getComputedStyle(el).color);
  expect(color).toBe('rgb(255, 255, 255)');
  const dur = await page.locator('.flake').first().evaluate((el) => parseFloat(getComputedStyle(el).animationDuration));
  expect(dur).toBeLessThan(0.01); // effectively no animation
});

test('banner fits a 360px phone without sideways scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  for (const k of ['christmas', 'diwali', 'republic', 'holi']) {
    await page.goto(`/?season=${k}`);
    await expect(page.locator('.festive')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);
  }
});

// Visual check helper: SHOTS=1 SHOTS_DIR=<folder> npx playwright test festive
test('screenshots of each banner (manual review only)', async ({ page }) => {
  test.skip(!process.env.SHOTS, 'set SHOTS=1 to capture');
  await page.setViewportSize({ width: 1100, height: 700 });
  for (const key of Object.keys(SEASONS)) {
    await page.goto(`/?season=${key}`);
    await page.waitForTimeout(1600);
    await page.locator('.festive').screenshot({ path: `${process.env.SHOTS_DIR || 'test-results'}/festive-${key}.png` });
  }
});

test('screenshots of the whole gallery and the home page in each look (manual review only)', async ({ page }) => {
  test.skip(!process.env.SHOTS, 'set SHOTS=1 to capture');
  const dir = process.env.SHOTS_DIR || 'test-results';
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/seasons/');
  await expect(page.locator('.tile')).toHaveCount(14);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${dir}/all-festive-looks.png`, fullPage: true });
  for (const key of Object.keys(SEASONS)) {
    await page.goto(`/?season=${key}`);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${dir}/home-${key}.png` });
  }
});

test('the preview gallery lists all 14 festivals and marks the default look', async ({ page }) => {
  await page.goto('/seasons/');
  await expect(page.locator('.tile')).toHaveCount(14);
  await expect(page.locator('.tile .now')).toHaveCount(1);
  await expect(page.locator('.tile .festive')).toHaveCount(14);
  const t = await page.locator('.tile').nth(11).locator('h3').innerText();
  expect(t).toBe('Diwali');
});

test('the preview gallery has an approve checkbox per look with a running count', async ({ page }) => {
  await page.goto('/seasons/');
  await expect(page.locator('[data-ok]')).toHaveCount(14);
  await page.locator('[data-ok]').first().check();
  await expect(page.locator('#rv-count')).toHaveText('1 of 14 looks approved');
  await page.reload();
  await expect(page.locator('[data-ok]').first()).toBeChecked();
});

test('the Santa cap shows on the brand name in the Christmas look only', async ({ page }) => {
  await page.goto('/?season=christmas');
  const hat = () => page.locator('.brand').first().evaluate((el) => getComputedStyle(el, '::before').content);
  expect(await hat()).not.toBe('none');
  await page.goto('/?season=holi');
  expect(await hat()).toBe('none');
});

test('the plain look (festive switch off) keeps the red colours and the cap but shows no greeting, and a festival look shows its greeting', async ({ page }) => {
  const hat = () => page.locator('.brand').first().evaluate((el) => getComputedStyle(el, '::before').content);
  await page.goto('/?season=corporate');
  await expect(page.locator('.festive')).toHaveCount(0);
  expect(await hat()).not.toBe('none');
  await expect(page.locator('body')).not.toContainText('Merry Christmas');
  await page.goto('/?season=christmas');
  await expect(page.locator('.festive h2')).toHaveText('Merry Christmas');
  expect(await hat()).not.toBe('none');
  await page.goto('/?season=holi');
  await expect(page.locator('.festive h2')).toHaveText('Happy Holi');
  expect(await hat()).toBe('none');
});
