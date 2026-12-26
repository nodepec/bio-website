import { test as base, expect } from '@playwright/test';

export { expect };

/** Remarks that some engines report as errors, about features they skip without harm. */
const remarks = [/interactive-widget/, /Skipped ViewTransition/];

/** Every test fails on an error in the page, even when what it looks at still works. */
export const test = base.extend({
  /** Error messages a test expects, because it causes them itself. */
  expected: [[], { option: true }],
  problems: [async ({ page, expected }, use) => {
    const problems = [];
    const add = text => { if (![...remarks, ...expected].some(pattern => pattern.test(text))) problems.push(text); };
    page.on('pageerror', error => add(`error: ${error.message}`));
    page.on('console', message => { if (message.type() === 'error') add(`console: ${message.text()}`); });
    await use(problems);
    expect(problems).toEqual([]);
  }, { auto: true }],
  /** Skips the boot screen, as from the second page of a visit onwards. */
  returning: async ({ page }, use) => {
    await page.addInitScript(() => sessionStorage.setItem('nodepec:visited', '1'));
    await use();
  },
});

/** For `test.use()`: the page as most visitors see it, with everything moving. */
export const effectsOn = { contextOptions: { reducedMotion: 'no-preference' } };

/** Type a command on the home page and wait for its answer. */
export async function run(page, command) {
  const entries = page.locator('#shell-log .entry');
  const before = await entries.count();
  await page.locator('#command').fill(command);
  await page.locator('#command').press('Enter');
  await expect(entries).toHaveCount(before + 1);
  return entries.last();
}

export const fitsTheScreen = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
