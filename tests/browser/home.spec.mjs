import { effectsOn, expect, fitsTheScreen, run, test } from './site.mjs';

test('the boot screen greets a new visit and looks up the IP address only on request', async ({ page }) => {
  const lookups = [];
  page.on('request', request => { if (request.url().endsWith('/api/session')) lookups.push(request.url()); });
  await page.goto('/');
  await expect(page.locator('#boot')).toBeVisible();
  await expect(page.locator('#boot-ip')).toHaveText('hidden');
  await expect(page.locator('#boot-system')).not.toHaveText('detecting');
  expect(lookups).toEqual([]);
  await page.getByRole('button', { name: 'Show my IP address' }).click();
  await expect(page.locator('#boot-ip')).toHaveText(/^[\da-f.:]+$/);
  expect(lookups).toHaveLength(1);
  await page.keyboard.press('Enter');
  await expect(page.locator('#boot')).toBeHidden();
  await page.reload();
  await expect(page.locator('body')).not.toHaveClass(/starting/);
  await expect(page.locator('#boot')).toBeHidden();
});

test('a tap or click also leaves the boot screen', async ({ page }) => {
  await page.goto('/');
  await page.locator('#boot-enter').click();
  await expect(page.locator('#boot')).toBeHidden();
});

test('the pages open from the tabs, the keyboard, Back, and old addresses', async ({ page, returning }) => {
  await page.goto('/');
  for (const name of ['projects', 'about', 'home']) {
    await page.locator(`#tab-${name}`).click();
    await expect(page.locator(`#${name}`)).toBeVisible();
    await expect(page.locator('.view:visible')).toHaveCount(1);
    expect(await fitsTheScreen(page), `${name} is no wider than the screen`).toBe(true);
  }
  await page.goBack();
  await expect(page.locator('#about')).toBeVisible();
  await page.locator('#tab-about').press('ArrowLeft');
  await expect(page.locator('#projects')).toBeVisible();
  await expect(page.locator('#tab-projects')).toBeFocused();
  await page.goto('/#skills');
  await expect(page.locator('#about')).toBeVisible();
});

test('the shell answers, and shows what is typed as text', async ({ page, returning }) => {
  await page.goto('/');
  if (await page.locator('#shell-toggle').isEnabled()) await page.locator('#shell-toggle').click();
  await expect(await run(page, 'echo hello | base64')).toContainText('aGVsbG8');
  await expect(await run(page, 'echo "<img src=x onerror=alert(1)>"')).toContainText('<img src=x onerror=alert(1)>');
  await expect(page.locator('#shell-log img')).toHaveCount(0);
  await expect(await run(page, 'echo hello | sha256sum')).toContainText(/[\da-f]{64}/);
  await expect(await run(page, 'curl /robots.txt')).toContainText('User-agent');
  await expect(await run(page, 'nonsense')).toContainText('nonsense');
  await page.locator('#command').press('ArrowUp');
  await expect(page.locator('#command')).toHaveValue('nonsense');
  await page.locator('#command').fill('neof');
  await page.locator('#command').press('Tab');
  await expect(page.locator('#command')).toHaveValue('neofetch ');
});

test('a theme and the effects setting are remembered', async ({ page, returning }) => {
  await page.goto('/');
  if (await page.locator('#shell-toggle').isEnabled()) await page.locator('#shell-toggle').click();
  await run(page, 'theme ice');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'ice');
  await run(page, 'effects off');
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'off');
  await page.goto('/challenges/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'ice');
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'off');
});

test('the command palette finds a page and opens it', async ({ page, returning }) => {
  await page.goto('/');
  await page.locator('#palette-open').click();
  await expect(page.locator('#palette')).toBeVisible();
  await page.locator('#palette-search').fill('abo');
  await expect(page.locator('.palette-result:visible')).toHaveCount(1);
  await page.keyboard.press('Enter');
  await expect(page.locator('#about')).toBeVisible();
  await expect(page.locator('#palette')).toBeHidden();
  await page.keyboard.press('Control+k');
  await expect(page.locator('#palette')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#palette')).toBeHidden();
});

test('reduced motion keeps the page still', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'off');
  await expect(page.locator('h1')).toHaveText('nodepec');
});

test.describe('with effects on', () => {
  test.use(effectsOn);
  // One at a time: several browsers drawing the cat without a graphics card hold each other up.
  test.describe.configure({ mode: 'default', timeout: 60_000 });

  test('the name decodes, and the pages change with a transition', async ({ page, returning }) => {
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'on');
    await expect(page.locator('h1')).toHaveText('nodepec');
    await page.locator('#tab-projects').click();
    await expect(page.locator('#projects')).toBeVisible();
    await page.locator('#tab-about').click();
    await expect(page.locator('#about')).toBeVisible();
    await page.goto('/challenges/');
    await expect(page.locator('#cases .case').first()).toBeVisible();
  });

  test('the cat is drawn, or the ASCII cat stands in for it', async ({ page, returning }) => {
    await page.goto('/');
    await expect(async () => {
      const [live, fallback] = [await page.locator('#home').evaluate(home => home.classList.contains('live')), await page.locator('#home .cat-fallback').isVisible()];
      expect(live).not.toBe(fallback);
    }).toPass();
  });

  test('the Matrix rain covers the page and goes away again', async ({ page, returning }) => {
    await page.goto('/');
    if (await page.locator('#shell-toggle').isEnabled()) await page.locator('#shell-toggle').click();
    await page.locator('#command').fill('matrix');
    await page.locator('#command').press('Enter');
    await expect(page.locator('#matrix')).toBeVisible();
    await page.locator('#matrix-stop').click();
    await expect(page.locator('#matrix')).toBeHidden();
  });
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('every page can still be read', async ({ page }) => {
    await page.goto('/');
    for (const text of ['Stuff I’ve made', 'I like difficult challenges']) await expect(page.getByText(text)).toBeVisible();
    await page.goto('/challenges/');
    await expect(page.locator('.needs-script')).toBeVisible();
  });
});
