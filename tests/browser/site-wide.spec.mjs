import { expect, fitsTheScreen, test } from './site.mjs';

const names = ['home', 'projects', 'about', 'challenges', 'writeups'];
const places = [['/', 'home'], ['/#projects', 'projects'], ['/#about', 'about'], ['/challenges/', 'challenges'], ['/writeups/', 'writeups'], ['/writeups/pecan-coin-2024/', 'writeups'], ['/projects/', 'projects'], ['/projects/website/', 'projects']];

test('every page offers the same five places, and marks the one it is in', async ({ page, returning }) => {
  for (const [path, here] of places) {
    await page.goto(path);
    const menu = page.locator('#nav-toggle');
    const links = page.locator('#site-nav a.tab');
    if (await menu.isVisible()) {
      // Folded: the bar says where the visitor is, and the names are one press away.
      await expect(links.first()).toBeHidden();
      await expect(page.locator('.bar .here')).toHaveText(here);
      await menu.click();
    }
    await expect(links).toHaveText(names);
    for (const link of await links.all()) await expect(link).toBeVisible();
    await expect(page.locator('#site-nav a.tab:is([aria-current], [aria-selected="true"])'), path).toHaveText([here]);
    expect(await fitsTheScreen(page), path).toBe(true);
    // An open list stays open while its page changes view, so it is put away before the next address.
    await page.keyboard.press('Escape');
  }
});

test('where the names fold into a menu, it opens and closes by key, by choosing and by a press elsewhere', async ({ page, returning }) => {
  await page.goto('/');
  const menu = page.locator('#nav-toggle');
  test.skip(!await menu.isVisible(), 'this screen has room for every name');
  const about = page.locator('#tab-about');
  await expect(menu).toHaveAttribute('aria-expanded', 'false');
  await menu.focus();
  await page.keyboard.press('Enter');
  await expect(menu).toHaveAttribute('aria-expanded', 'true');
  await expect(about).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(menu).toHaveAttribute('aria-expanded', 'false');
  await expect(about).toBeHidden();
  await expect(menu).toBeFocused();

  // A view of this page: the list goes away, and the keyboard carries on from the button beside the new name.
  await menu.click();
  await about.click();
  await expect(page.locator('#about')).toBeVisible();
  await expect(menu).toHaveAttribute('aria-expanded', 'false');
  await expect(menu).toBeFocused();
  await expect(page.locator('#here')).toHaveText('about');

  await menu.click();
  await page.mouse.click(200, 520);
  await expect(menu).toHaveAttribute('aria-expanded', 'false');

  // Another page, and back to where this one was.
  await menu.click();
  await page.locator('#site-nav').getByRole('link', { name: 'writeups' }).click();
  await expect(page.locator('h1')).toHaveText('Writeups');
  await page.goBack();
  await expect(page.locator('#about')).toBeVisible();
  await expect(page.locator('#nav-toggle')).toHaveAttribute('aria-expanded', 'false');
});

test('the effects button is on every page, says what is set, and one setting holds everywhere', async ({ page, returning }) => {
  const button = page.locator('#motion-toggle');
  const shows = async on => {
    await expect(button).toBeVisible();
    await expect(button).toHaveText(`effects ${on ? 'on' : 'off'}`);
    await expect(button).toHaveAttribute('aria-pressed', String(on));
    await expect(page.locator('html')).toHaveAttribute('data-motion', on ? 'on' : 'off');
  };
  // The system asks for less motion, so everything starts still, and nothing is saved until the visitor chooses.
  await page.goto('/writeups/');
  await shows(false);
  expect(await page.evaluate(() => localStorage.getItem('nodepec:effects'))).toBe(null);
  await button.click();
  await shows(true);
  expect(await page.evaluate(() => localStorage.getItem('nodepec:effects'))).toBe('true');
  for (const path of ['/writeups/pecan-coin-2025/', '/projects/particlejs/']) {
    await page.goto(path);
    await shows(true);
  }
  await button.click();
  await shows(false);
  // The pages with the cat: there, and telling the same.
  for (const path of ['/', '/challenges/']) {
    await page.goto(path);
    await shows(false);
  }
});

test('a theme saved by an older version changes nothing, and everything else that was saved stays', async ({ page, returning }) => {
  const notebook = JSON.stringify({ notes: { 'mission-log/1': 'kept' }, reviewed: ['mission-log/1'] });
  await page.addInitScript(([key, value]) => {
    if (sessionStorage.getItem('test:seeded')) return;
    sessionStorage.setItem('test:seeded', '1');
    localStorage.setItem('nodepec:theme', 'ice');
    localStorage.setItem('nodepec:effects', 'false');
    localStorage.setItem('nodepec:flags', '0,2');
    localStorage.setItem(key, value);
  }, ['nodepec:challenges:v2', notebook]);
  const look = () => page.evaluate(() => {
    const style = getComputedStyle(document.documentElement);
    return { theme: document.documentElement.dataset.theme, accent: style.getPropertyValue('--accent').trim(), ground: style.backgroundColor, link: getComputedStyle(document.querySelector('.effects span')).color };
  });
  const usual = { theme: undefined, accent: '#4c9bff', ground: 'rgb(4, 6, 11)', link: 'rgb(76, 155, 255)' };
  for (const path of ['/', '/challenges/', '/writeups/', '/writeups/pecan-coin-2022/', '/projects/website/']) {
    await page.goto(path);
    expect(await look(), path).toEqual(usual);
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'off');
  }
  await page.goto('/');
  await expect(page.locator('#flag-count')).toHaveText('2/4 flags');
  const kept = await page.evaluate(() => Object.fromEntries(['nodepec:effects', 'nodepec:flags', 'nodepec:challenges:v2'].map(key => [key, localStorage.getItem(key)])));
  expect(kept['nodepec:effects']).toBe('false');
  expect(kept['nodepec:flags']).toBe('0,2');
  expect(JSON.parse(kept['nodepec:challenges:v2']).notes).toEqual({ 'mission-log/1': 'kept' });
});

test('text set twice as large still fits the screen', async ({ page, returning }) => {
  for (const path of ['/', '/#projects', '/#about', '/challenges/', '/writeups/', '/writeups/pecan-coin-2023/', '/projects/', '/projects/website/', '/projects/python-tools/']) {
    await page.goto(path);
    // What a browser's own text size does: every size on the page is measured from this one.
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    const past = await page.evaluate(() => {
      const area = document.querySelector('#workspace');
      const edge = area.getBoundingClientRect().right + 1;
      const words = document.createTreeWalker(area, NodeFilter.SHOW_TEXT);
      const found = [];
      while (words.nextNode()) {
        const { data, parentElement } = words.currentNode;
        if (!data.trim() || parentElement.closest('pre, .sr-only, .cat-fallback')) continue;
        const range = document.createRange();
        range.selectNodeContents(words.currentNode);
        if ([...range.getClientRects()].some(box => box.width > 1 && box.right > edge)) found.push(data.trim());
      }
      return { found, sideways: area.scrollWidth - area.clientWidth };
    });
    expect(past, path).toEqual({ found: [], sideways: 0 });
  }
});

test.describe('with storage blocked', () => {
  test('every page still opens, and the settings work for the visit', async ({ page }) => {
    await page.addInitScript(() => {
      const refuse = () => { throw new DOMException('blocked', 'SecurityError'); };
      for (const name of ['getItem', 'setItem', 'removeItem']) Storage.prototype[name] = refuse;
    });
    for (const path of ['/', '/challenges/', '/writeups/pecan-coin-2022/', '/projects/website/']) {
      await page.goto(path);
      await expect(page.locator('body')).not.toHaveClass(/starting/);
      await expect(page.locator('h1').filter({ visible: true })).toHaveCount(1);
      await expect(page.locator('#motion-toggle')).toHaveText('effects off');
    }
    await page.locator('#motion-toggle').click();
    await expect(page.locator('#motion-toggle')).toHaveText('effects on');
    await page.locator('#motion-toggle').click();
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'off');
  });
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('every name in the bar is in reach, with no menu to open', async ({ page }) => {
    for (const path of ['/', '/writeups/', '/projects/website/']) {
      await page.goto(path);
      await expect(page.locator('#nav-toggle')).toBeHidden();
      for (const link of await page.locator('#site-nav a.tab').all()) await expect(link).toBeVisible();
      await expect(page.locator('#site-nav a.tab')).toHaveText(names);
      expect(await fitsTheScreen(page), path).toBe(true);
    }
  });
});
