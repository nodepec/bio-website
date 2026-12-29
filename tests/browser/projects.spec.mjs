import { caseStudies } from '../../src/case-studies.ts';
import { allProjects } from '../../src/content.ts';
import { expect, fitsTheScreen, test } from './site.mjs';

const told = allProjects.filter(item => item.about);

test('the projects lead to a page about each one, and the page leads back', async ({ page, returning }) => {
  await page.goto('/#projects');
  // Three kinds of link, each saying what it is.
  const row = page.locator('#projects .projects li', { hasText: 'ParticleJS' });
  await expect(row.locator('.project-links a')).toHaveText([/^About it/, /^Demo/, /^Source/]);
  await expect(row.getByRole('link', { name: 'Demo' })).toHaveAttribute('target', '_blank');
  await row.getByRole('link', { name: 'About it' }).click();
  await expect(page.locator('h1')).toHaveText('ParticleJS');
  await expect(page).toHaveTitle(/^ParticleJS \/ projects/);
  await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'projects' }).click();
  await expect(page).toHaveURL(/\/projects\/$/);
  await expect(page.locator('h1')).toHaveText('Stuff I’ve made');
  await expect(page.locator('.projects li')).toHaveCount(allProjects.length - 1);
  await page.goBack();
  await expect(page.locator('h1')).toHaveText('ParticleJS');
});

test('every project page shows its pictures, fits the screen and turns to the next', async ({ page }) => {
  await page.goto(`/projects/${told[0].slug}/`);
  for (const item of told) {
    await expect(page.locator('h1')).toHaveText(item.name);
    for (const picture of await page.locator('.shot img').all()) {
      await picture.scrollIntoViewIfNeeded();
      const declared = Number(await picture.getAttribute('width'));
      await expect.poll(() => picture.evaluate(image => image.naturalWidth), item.slug).toBe(declared);
    }
    if (caseStudies[item.slug].shot) await expect(page.locator('.shot img').first()).toBeVisible();
    expect(await fitsTheScreen(page), item.name).toBe(true);
    expect(await page.locator('#workspace').evaluate(area => area.scrollWidth <= area.clientWidth), `${item.name} does not scroll sideways`).toBe(true);
    await page.locator('.turn a').last().click();
  }
  // After the last one comes the list, which leads to the first again.
  await expect(page).toHaveURL(/\/projects\/$/);
  expect(await fitsTheScreen(page)).toBe(true);
  await page.locator('.feature').getByRole('link', { name: 'About it' }).click();
  await expect(page.locator('h1')).toHaveText(told[0].name);
});

test('a section has an address: a link straight to it, the list on the page, and its own heading', async ({ page }) => {
  await page.goto('/projects/website/#fallbacks');
  await expect(page.locator('#fallbacks-title')).toBeInViewport();
  // From the list of the page: beside it on a wide screen, under the facts on a narrow one.
  await page.locator('.on-page a[href="#build"]').filter({ visible: true }).click();
  await expect(page).toHaveURL(/#build$/);
  await expect(page.locator('#build-title')).toBeInViewport();
  await page.locator('#decisions-title a').press('Enter');
  await expect(page).toHaveURL(/#decisions$/);
  await page.goBack();
  await expect(page).toHaveURL(/#build$/);
  await expect(page.locator('#build-title')).toBeInViewport();
});

test('code on a project page can be copied', async ({ page }) => {
  await page.addInitScript(() => {
    window.copied = [];
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async text => { window.copied.push(text); } } });
  });
  await page.goto('/projects/particlejs/');
  await page.getByRole('button', { name: 'copy HTML' }).click();
  await expect(page.locator('#toast')).toHaveText('Copied');
  expect((await page.evaluate(() => window.copied))[0]).toContain("system.usePreset('fire', 200, 300);");
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('a project page is complete', async ({ page }) => {
    await page.goto('/projects/website/');
    await expect(page.locator('h1')).toHaveText('This website');
    await expect(page.locator('.case-study section')).toHaveCount(caseStudies.website.sections.length);
    await expect.poll(() => page.locator('.shot img').first().evaluate(image => image.naturalWidth)).toBe(1200);
    await expect(page.locator('[data-copy]').filter({ visible: true })).toHaveCount(0);
    expect(await fitsTheScreen(page)).toBe(true);
  });
});
