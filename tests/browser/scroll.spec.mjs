import { caseStudies } from '../../src/case-studies.ts';
import { profile } from '../../src/content.ts';
import { effectsOn, expect, test } from './site.mjs';

const steps = caseStudies.website.sections.flatMap(section => section.body).find(part => typeof part === 'object' && 'walk' in part).walk;

/** How each picture is masked: `covered`, `whole`, `none` where there is no mask at all, or somewhere in between. */
const masks = (page, selector) => page.locator(selector).evaluateAll(all => all.map(element => {
  const mask = getComputedStyle(element).clipPath;
  return mask === 'none' ? 'none' : /100%/.test(mask) ? 'covered' : /^inset\(0(px|%)?\)$/.test(mask) ? 'whole' : mask;
}));
const scrollTo = (page, top) => page.locator('#workspace').evaluate((area, to) => { area.scrollTop = to; }, top);

test.describe('with effects on', () => {
  test.use(effectsOn);

  test('beside the descriptions, the picture is that of the one being read, forwards and back', async ({ page }) => {
    await page.goto('/projects/website/');
    const pictures = page.locator('.walk .shot');
    await expect(pictures).toHaveCount(steps.length);
    test.skip(await pictures.first().evaluate(picture => getComputedStyle(picture).position) !== 'sticky', 'on a narrow screen each picture is under its description');

    const upTo = last => steps.map((_, index) => index <= last ? 'whole' : 'covered');
    // One at a time, several at once, and back again.
    for (const index of [0, 1, 4, 2, 0]) {
      await page.locator('.walk .step-text').nth(index).evaluate(text => {
        const area = document.querySelector('#workspace');
        area.scrollTop += text.getBoundingClientRect().top - area.getBoundingClientRect().top - area.clientHeight * .3;
      });
      await expect.poll(() => masks(page, '.walk .shot'), steps[index].name).toEqual(upTo(index));
      await expect(pictures.nth(index)).toBeInViewport({ ratio: .9 });
      await expect(page.locator('.step.current h3')).toHaveText(steps[index].name);
    }
    // A link past all of them, so that coming back from below starts with the last.
    await page.locator('.on-page a[href="#build"]').filter({ visible: true }).click();
    await expect.poll(() => masks(page, '.walk .shot')).toEqual(upTo(steps.length - 1));

    // The system asks for less motion while the page is open: every picture is there, each level with its description.
    const height = () => page.locator('#workspace').evaluate(area => area.scrollHeight);
    const before = await height();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect.poll(() => masks(page, '.walk .shot')).toEqual(steps.map(() => 'none'));
    expect(await page.locator('.walk .step').evaluateAll(all => all.every(step => {
      const [text, picture] = [...step.children].map(child => child.getBoundingClientRect().top);
      return Math.abs(text - picture) < 1;
    }))).toBe(true);
    expect(await height(), 'nothing moved').toBe(before);
  });

  test('a picture is uncovered once, when it comes into view', async ({ page }) => {
    await page.goto('/projects/website/');
    const picture = page.locator('.shot.reveal').last();
    const frames = '.shot.reveal .frame';
    expect((await masks(page, frames)).at(-1)).toBe('covered');
    await picture.evaluate(element => element.scrollIntoView({ block: 'center' }));
    await expect.poll(async () => (await masks(page, frames)).at(-1)).toBe('whole');
    expect(await picture.locator('img').evaluate(image => image.naturalWidth)).toBeGreaterThan(0);
    // Away and back again: it stays as it is.
    await scrollTo(page, 0);
    await page.waitForTimeout(200);
    expect((await masks(page, frames)).at(-1)).toBe('whole');
  });

  test('the effects button shows every picture at once, also those further down', async ({ page }) => {
    await page.goto('/projects/website/');
    expect(await masks(page, '.shot.reveal .frame')).toContain('covered');
    await page.locator('#motion-toggle').press('Enter');
    expect(new Set(await masks(page, '.shot, .shot .frame'))).toEqual(new Set(['none']));
  });

  test('the statement lights up word by word with the scroll, and dims again on the way back', async ({ page, returning }) => {
    await page.goto('/#about');
    const statement = page.getByRole('heading', { name: profile.statement, exact: true });
    await expect(statement).toHaveText(profile.statement);
    const words = async () => (await statement.locator('span').evaluateAll(all => all.map(word => getComputedStyle(word).color)))
      .map(color => ({ 'rgb(232, 239, 251)': 'lit', 'rgb(147, 163, 189)': 'muted' })[color] ?? 'between');
    const count = profile.statement.split(' ').length;
    await expect.poll(words).toEqual(Array(count).fill('muted'));
    // It is done sooner on a phone, where the lines are smaller and leave sooner.
    const all = await page.evaluate(() => document.querySelector('#workspace').clientWidth > 640) ? 178 : 114;
    await scrollTo(page, 60);
    await expect.poll(async () => [(await words())[0], (await words()).at(-1)]).toEqual(['lit', 'muted']);
    await scrollTo(page, all);
    await expect.poll(words).toEqual(Array(count).fill('lit'));
    // Lit before it is gone.
    await expect(statement.locator('span').last()).toBeInViewport();
    await scrollTo(page, 0);
    await expect.poll(words).toEqual(Array(count).fill('muted'));
    await page.locator('#motion-toggle').click();
    await expect.poll(words).toEqual(Array(count).fill('lit'));
  });
});

test.describe('without JavaScript', () => {
  test.use({ ...effectsOn, javaScriptEnabled: false });
  test('every picture is there from the start', async ({ page }) => {
    await page.goto('/projects/website/');
    expect(new Set(await masks(page, '.shot, .shot .frame'))).toEqual(new Set(['none']));
    await expect(page.locator('.walk h3')).toHaveText(steps.map(step => step.name));
  });
});
