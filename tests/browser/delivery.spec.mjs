import { expect, test } from './site.mjs';

const pages = { '/': '#home', '/challenges/': '#cases .case', '/writeups/': '.coins a', '/writeups/pecan-coin-2022/': '.steps summary' };
const started = async (page, path) => {
  await expect(page.locator('body')).not.toHaveClass(/starting/);
  await expect(page.locator(pages[path]).first()).toBeVisible();
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor), 'has its styles').toBe('rgb(4, 6, 11)');
};

test.describe('without a network', () => {
  test.use({ expected: [/./] }); // Every engine words its own network errors.
  test('every page opens from the saved copy', async ({ page, context, returning }) => {
    await page.goto('/');
    await page.evaluate(async () => {
      const { active } = await navigator.serviceWorker.ready;
      if (active.state !== 'activated') await new Promise(done => active.addEventListener('statechange', done, { once: true }));
    });
    await context.setOffline(true);
    let visits = 0;
    page.on('request', request => { if (request.isNavigationRequest()) visits++; });
    for (const path of ['/challenges/', '/writeups/', '/writeups/pecan-coin-2022/', '/']) {
      await page.goto(path);
      await started(page, path);
    }
    // The pictures of the coins are not saved, and a page must not reload itself over that.
    await page.waitForTimeout(500);
    expect(visits).toBe(4);
  });
});

test.describe('while a new version is being published', () => {
  test.use({ serviceWorkers: 'block', expected: [/./] });
  for (const path of Object.keys(pages)) {
    test(`${path} comes back when its files were missing at first`, async ({ page, returning }) => {
      let visits = 0;
      page.on('request', request => { if (request.isNavigationRequest()) visits++; });
      // As from the version before this rule was dropped: not found, and kept for a year.
      await page.route('**/assets/**', async route => {
        if (visits > 2) await route.continue();
        else await route.fulfill({ status: 404, contentType: 'text/plain', headers: { 'Cache-Control': 'public, max-age=31536000, immutable' }, body: 'NOT_FOUND' });
      });
      await page.goto(path);
      await expect.poll(() => visits, { timeout: 10_000 }).toBe(3);
      await started(page, path);
    });
  }
  test('a page whose files never come stops asking', async ({ page }) => {
    let visits = 0;
    page.on('request', request => { if (request.isNavigationRequest()) visits++; });
    await page.route('**/assets/**', route => route.fulfill({ status: 404, contentType: 'text/plain', body: 'NOT_FOUND' }));
    await page.goto('/');
    await expect.poll(() => visits, { timeout: 15_000 }).toBe(4);
    await page.waitForTimeout(1500);
    expect(visits).toBe(4);
  });
});
