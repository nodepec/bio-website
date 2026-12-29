import { allProjects } from '../../src/content.ts';
import { writeups } from '../../src/writeups.ts';
import { expect, fitsTheScreen, test } from './site.mjs';

const pages = { '/': '#home', '/challenges/': '#cases .case', '/writeups/': '.coins a', '/writeups/pecan-coin-2022/': '.steps summary', '/projects/': '.projects li', '/projects/website/': '.case-study section h2' };
const started = async (page, path) => {
  await expect(page.locator('body')).not.toHaveClass(/starting/);
  await expect(page.locator(pages[path]).first()).toBeVisible();
  // Asked until it is so: while a page is on its way back, the one without styles is still on the screen.
  await expect(page.locator('html'), 'has its styles').toHaveCSS('background-color', 'rgb(4, 6, 11)');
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
    for (const path of ['/challenges/', '/writeups/', '/writeups/pecan-coin-2022/', '/projects/', '/projects/website/', '/']) {
      await page.goto(path);
      await started(page, path);
    }
    // The pictures are not saved, and a page must not reload itself over that.
    await page.waitForTimeout(500);
    expect(visits).toBe(6);
  });
});

test.describe('an address that leads nowhere', () => {
  test.use({ expected: [/404/] });
  for (const path of ['/nope', '/challenges/nope/', '/writeups/pecan-coin-1999/']) {
    test(`${path} gets the site’s own page, which leads back`, async ({ page, returning }) => {
      const answer = await page.goto(path);
      expect(answer.status()).toBe(404);
      await expect(page.locator('h1')).toHaveText('404');
      expect(await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor), 'has its styles').toBe('rgb(4, 6, 11)');
      await expect(page.locator('html')).toHaveAttribute('data-motion', 'off');
      expect(await fitsTheScreen(page)).toBe(true);
      // It has the bar of every other page, with no place marked, and the effects button.
      await expect(page.locator('#site-nav a.tab')).toHaveCount(5);
      await expect(page.locator('#site-nav [aria-current]')).toHaveCount(0);
      await expect(page.locator('#motion-toggle')).toBeVisible();
      await page.locator('#motion-toggle').click();
      await expect(page.locator('#motion-toggle')).toHaveText('effects on');
      await page.locator('#motion-toggle').click();
      await page.getByRole('link', { name: 'Go to the home page' }).click();
      await expect(page.locator('h1')).toHaveText('nodepec');
    });
  }
});

test('the sitemap names every page, by the address the page gives itself', async ({ request }) => {
  const sitemap = await (await request.get('/sitemap.xml')).text();
  const addresses = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1]);
  expect(addresses).toHaveLength(4 + writeups.length + allProjects.filter(item => item.about).length);
  for (const address of addresses) {
    const answer = await request.get(new URL(address).pathname);
    expect(answer.status(), address).toBe(200);
    expect(await answer.text()).toContain(`<link rel="canonical" href="${address}"`);
  }
  expect(await (await request.get('/robots.txt')).text()).toContain('Sitemap: https://www.l33t.ing/sitemap.xml');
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
  test('leaving a page that is still loading does not bring the visitor back', async ({ page, returning }) => {
    const asked = [];
    page.on('request', request => { if (request.isNavigationRequest()) asked.push(new URL(request.url()).pathname); });
    // The first page's files hang, and the next page takes a moment: the time in which a browser drops what it was loading.
    await page.route('**/assets/**', async route => { if (asked.length < 2) await new Promise(done => setTimeout(done, 3000)); await route.continue().catch(() => {}); });
    await page.route('**/writeups/', async route => { await new Promise(done => setTimeout(done, 600)); await route.continue().catch(() => {}); });
    await page.goto('/projects/website/', { waitUntil: 'commit' });
    await page.waitForTimeout(400);
    await page.evaluate(() => { location.href = '/writeups/'; });
    await page.waitForTimeout(2500);
    expect(asked).toEqual(['/projects/website/', '/writeups/']);
    await started(page, '/writeups/');
  });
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
