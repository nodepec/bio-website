import { test as base, expect } from '@playwright/test';

export { expect };

/**
 * Remarks that some engines report as errors, about features they skip without harm. The last is Firefox, which asks for
 * the icon again after each page and reports the request as failed when the page is left before it is answered.
 */
const remarks = [/interactive-widget/, /Skipped ViewTransition/, /Failed to load .*\/icon\.svg.*A ServiceWorker intercepted the request/];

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

/** Choose a name in the top bar, through the menu where the bar is too narrow to show the names. */
export async function choose(page, name) {
  const menu = page.locator('#nav-toggle');
  if (await menu.isVisible() && await menu.getAttribute('aria-expanded') === 'false') await menu.click();
  await page.locator('#site-nav a.tab', { hasText: new RegExp(`^${name}$`) }).click();
}

/** On a small screen the shell is a sheet that has to be opened first. Beside the page it is already there. */
export async function openShell(page) {
  if (await page.locator('#shell-toggle').isEnabled() && !await page.locator('#shell').evaluate(shell => shell.classList.contains('open'))) await page.locator('#shell-toggle').click();
}
