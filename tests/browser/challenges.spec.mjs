import { readFile } from 'node:fs/promises';
import { cases } from '../../challenges/data.js';
import { expect, fitsTheScreen, test } from './site.mjs';

const [first] = cases;
const record = '/challenges/#/case/mission-log/ping-from-the-field';
/** The workbench is beside the page on a wide screen, and a sheet that opens from its tabs on a phone. */
const open = (page, name) => page.getByRole('tab', { name }).click();

test('the home page leads to the cases, and a case to its records', async ({ page, returning }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Play The Challenges', exact: true }).click();
  await expect(page.locator('#cases .case')).toHaveCount(cases.length);
  expect(await fitsTheScreen(page)).toBe(true);
  await page.getByRole('link', { name: first.title, exact: true }).click();
  await expect(page.locator('#record-title')).toHaveText(first.chapters[0].title);
  await page.locator('#next').click();
  await expect(page.locator('#record-title')).toHaveText(first.chapters[1].title);
  expect(await fitsTheScreen(page)).toBe(true);
  await page.goBack();
  await expect(page.locator('#record-title')).toHaveText(first.chapters[0].title);
});

test('every record opens with its whole story', async ({ page }) => {
  await page.goto('/challenges/');
  for (const { id, chapters } of cases) {
    for (const chapter of chapters) {
      await page.evaluate(hash => { location.hash = hash; }, `#/case/${id}/${chapter.id}`);
      await expect(page.locator('#record-title')).toHaveText(chapter.title);
      expect(await page.locator('#story').evaluate(story => story.childElementCount), chapter.title).toBeGreaterThan(0);
    }
  }
});

test('the list of records opens and leads to another one', async ({ page }) => {
  await page.goto(record);
  const button = page.locator('.contents-open');
  if (await button.isVisible()) await button.click();
  await page.locator('#contents').getByRole('link', { name: 'The Final Dump' }).click();
  await expect(page.locator('#record-title')).toHaveText('The Final Dump');
  if (await button.isVisible()) await expect(page.locator('#contents')).toBeHidden();
});

test('hints, reviews and notes are still there after a reload', async ({ page }) => {
  await page.goto(record);
  await page.locator('#reveal-hint').click();
  await page.locator('#reveal-hint').click();
  await page.locator('#review-toggle').click();
  await open(page, 'notebook');
  await page.locator('#notebook').fill('<img src=x onerror=alert(1)> maybe ROT13');
  await expect(page.locator('#note-status')).toHaveText('saved in this browser');
  await page.reload();
  await expect(page.locator('#hint-list li')).toHaveCount(2);
  await expect(page.locator('#review-toggle')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#notebook')).toHaveValue('<img src=x onerror=alert(1)> maybe ROT13');
  // On the list of notes, what was typed is text.
  await page.goto('/challenges/#/');
  await expect(page.locator('#note-list p')).toHaveText('<img src=x onerror=alert(1)> maybe ROT13');
  await expect(page.locator('#note-list img')).toHaveCount(0);
});

test('an exhibit goes to the cipher tools and is decoded', async ({ page }) => {
  await page.goto('/challenges/#/case/mission-log/whispers-on-the-wire');
  await page.getByRole('button', { name: 'open in tools: exhibit' }).first().click();
  await expect(page.locator('#tool-input')).toHaveValue(/cynpr/);
  await expect(page.locator('#tool-output')).toHaveValue(/place/);
  await page.locator('#tool-input').fill('Khoor');
  await page.getByRole('radio', { name: 'Caesar' }).check();
  await page.locator('#parameter').fill('3');
  await expect(page.locator('#tool-output')).toHaveValue('Hello');
});

test('the notebook can be saved as a file', async ({ page }) => {
  await page.goto(record);
  await open(page, 'notebook');
  await page.locator('#notebook').fill('A building name.');
  const download = page.waitForEvent('download');
  await page.locator('#export-notes').click();
  const file = await download;
  expect(file.suggestedFilename()).toBe('the-challenges-notebook.md');
  expect(await readFile(await file.path(), 'utf8')).toContain('A building name.');
});

test('an older browser, without OffscreenCanvas and popovers, gets the whole page and the list of records', async ({ page }) => {
  await page.addInitScript(() => {
    delete window.OffscreenCanvas;
    for (const name of ['popover', 'showPopover', 'hidePopover', 'togglePopover']) delete HTMLElement.prototype[name];
    const { matches } = Element.prototype;
    Element.prototype.matches = function (selector) { if (selector.includes(':popover-open')) throw new SyntaxError(selector); return matches.call(this, selector); };
  });
  await page.goto('/challenges/');
  await expect(page.locator('#cases .case').first()).toBeVisible();
  await page.goto(record);
  await expect(page.locator('#story')).not.toBeEmpty();
  await expect(page.locator('body')).not.toHaveClass(/starting/);
  const button = page.locator('.contents-open');
  const list = page.locator('#contents');
  const narrow = await button.isVisible();
  if (narrow) {
    await expect(list, 'closed until it is asked for').toBeHidden();
    await button.click();
    await expect(list).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(list).toBeHidden();
    await button.click();
    await page.mouse.click(4, 4);
    await expect(list, 'closed by a click beside it').toBeHidden();
    await button.click();
  }
  await list.getByRole('link', { name: 'The Final Dump' }).click();
  await expect(page.locator('#record-title')).toHaveText('The Final Dump');
  await expect(list).toBeVisible({ visible: !narrow });
  await expect(page.locator('.record > #contents'), 'back in its place').toHaveCount(1);
  expect(await fitsTheScreen(page)).toBe(true);
});

test.describe('a browser that knows Trusted Types', () => {
  test.use({ expected: [/TrustedHTML|Trusted Types|require-trusted-types-for/i] });
  test('refuses text as HTML', async ({ page }) => {
    await page.goto('/challenges/');
    const result = await page.evaluate(() => {
      if (!window.trustedTypes) return 'unknown';
      try { document.createElement('div').innerHTML = '<b>x</b>'; return 'allowed'; } catch { return 'refused'; }
    });
    expect(['refused', 'unknown']).toContain(result);
  });
});
