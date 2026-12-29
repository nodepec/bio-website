import { writeups } from '../../src/writeups.ts';
import { effectsOn, expect, fitsTheScreen, test } from './site.mjs';

const first = '/writeups/pecan-coin-2022/';
/** The coin is beside the steps on a wide screen and above them on a phone. Only one of the two is shown. */
const coin = page => page.locator('.coin-panel .coin, .coin-here .coin').filter({ visible: true });

test('the projects lead to the writeups, and the list to every coin', async ({ page, returning }) => {
  await page.goto('/#projects');
  await page.locator('#projects').getByRole('link', { name: 'Read the writeups' }).click();
  await expect(page.locator('h1')).toHaveText('Writeups');
  await expect(page.locator('.coins li')).toHaveCount(writeups.length);
  for (const picture of await page.locator('img.coin').all()) await expect.poll(() => picture.evaluate(image => image.naturalWidth)).toBeGreaterThan(200);
  expect(await fitsTheScreen(page)).toBe(true);
  await page.getByRole('link', { name: 'Pecan+ coin 2023' }).click();
  await expect(page.locator('h1')).toHaveText('Pecan+ coin 2023');
  await expect(coin(page)).toHaveCount(1);
  await expect.poll(() => coin(page).evaluate(image => image.naturalWidth)).toBeGreaterThan(200);
});

test('the pages follow each other and fit the screen, with everything open', async ({ page }) => {
  await page.goto(first);
  for (const { name, year } of writeups) {
    await expect(page.locator('h1')).toHaveText(name);
    await expect(coin(page)).toHaveCount(1);
    for (const summary of await page.locator('summary').filter({ visible: true }).all()) await summary.click();
    expect(await fitsTheScreen(page), name).toBe(true);
    expect(await page.locator('#workspace').evaluate(area => area.scrollWidth <= area.clientWidth), `${name} does not scroll sideways`).toBe(true);
    await page.locator('.turn a').last().click();
    if (year === 2026) await expect(page.locator('h1')).toHaveText('Writeups');
  }
});

for (const [setting, use] of [['off', {}], ['on', effectsOn]]) {
  test.describe(`with effects ${setting}`, () => {
    test.use(use);
    test('steps open one by one or together, and the flag only by itself', async ({ page }) => {
      await page.goto(first);
      await expect(page.locator('html')).toHaveAttribute('data-motion', setting);
      const answer = page.getByText('TRY EVERY OTHER');
      const flag = page.getByText('PECAN4WASGR8', { exact: true });
      await expect(answer).toBeHidden();
      await page.locator('.steps summary').first().click();
      await expect(answer).toBeVisible();
      await expect(page.locator('.steps details[open]')).toHaveCount(1);
      await page.getByRole('button', { name: 'open every step' }).click();
      await expect(page.locator('.steps details[open]')).toHaveCount(4);
      await expect(flag).toBeHidden();
      await page.getByRole('button', { name: 'close every step' }).click();
      await expect(page.locator('.steps details[open]')).toHaveCount(0);
      await expect(answer).toBeHidden();
      await page.locator('.prize summary').press('Enter');
      await expect(flag).toBeVisible();
    });
  });
}

test('copy takes the text exactly, with what cannot be seen', async ({ page }) => {
  await page.addInitScript(() => {
    window.copied = [];
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async text => { window.copied.push(text); } } });
  });
  await page.goto('/writeups/pecan-coin-2024/');
  await page.locator('.prize summary').click();
  await page.getByRole('button', { name: 'copy Flag' }).click();
  await expect(page.locator('#toast')).toHaveText('Copied');
  if (await page.locator('.coin-here summary').isVisible()) await page.locator('.coin-here summary').click();
  await page.getByRole('button', { name: 'copy Ring' }).filter({ visible: true }).click();
  expect(await page.evaluate(() => window.copied)).toEqual(['Potter could not pronounce Myszkowski Transposition \u200B', '059035342x iv 13 6']);
});

test('the visitor’s effects setting applies here too, and an old theme does not', async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem('nodepec:theme', 'ice'); localStorage.setItem('nodepec:effects', 'true'); });
  await page.goto(first);
  await expect(page.locator('html')).not.toHaveAttribute('data-theme');
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'on');
  await expect(page.locator('#motion-toggle')).toHaveText('effects on');
});

test('a writeup leads to the list, to the other years and to each of its parts, which stay closed', async ({ page }) => {
  await page.goto('/writeups/pecan-coin-2024/');
  await expect(page.getByRole('navigation', { name: 'Coins by year' }).locator('[aria-current="page"]')).toHaveText(/2024$/);
  if (await page.locator('.coin-here summary').isVisible()) await page.locator('.coin-here summary').click();
  const part = page.getByRole('navigation', { name: 'Parts of this writeup' }).filter({ visible: true });
  if (await part.count()) {
    await part.getByRole('link').nth(1).click();
    await expect(page).toHaveURL(/#step-2$/);
    await expect(page.locator('#step-2 summary')).toBeInViewport();
    await expect(page.locator('.steps details[open]')).toHaveCount(0);
  }
  await page.getByRole('navigation', { name: 'Coins by year' }).getByRole('link', { name: '2022' }).click();
  await expect(page.locator('h1')).toHaveText('Pecan+ coin 2022');
  await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'writeups' }).click();
  await expect(page.locator('h1')).toHaveText('Writeups');
});

test('printing opens every step, and closes them again afterwards', async ({ page }) => {
  await page.goto(first);
  await page.locator('.steps summary').first().click();
  await page.emulateMedia({ media: 'print' });
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
  await expect(page.locator('details:not([open])')).toHaveCount(0);
  await expect(page.locator('.bar')).toBeHidden();
  await expect(page.getByText('PECAN4WASGR8', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toMatch(/rgba?\(255, 255, 255|rgba\(0, 0, 0, 0\)/);
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await page.emulateMedia({ media: 'screen' });
  await expect(page.locator('.steps details[open]')).toHaveCount(1);
  await expect(page.getByText('PECAN4WASGR8', { exact: true })).toBeHidden();
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('the writeups are complete', async ({ page }) => {
    await page.goto(first);
    await expect(coin(page)).toHaveCount(1);
    await page.locator('.steps summary').first().click();
    await expect(page.getByText('TRY EVERY OTHER')).toBeVisible();
    await expect(page.locator('#open-all')).toBeHidden();
    await expect(page.locator('[data-copy]').filter({ visible: true })).toHaveCount(0);
  });
});
