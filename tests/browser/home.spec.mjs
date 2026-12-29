import { choose, effectsOn, expect, fitsTheScreen, openShell, run, test } from './site.mjs';

test('the boot screen greets a new visit and looks up the IP address only on request', async ({ page }) => {
  const lookups = [];
  page.on('request', request => { if (request.url().endsWith('/api/session')) lookups.push(request.url()); });
  await page.goto('/');
  await expect(page.locator('#boot')).toBeVisible();
  // The way on has the keyboard from the start, and gets it back when the address has been shown.
  await expect(page.locator('#boot-enter')).toBeFocused();
  await expect(page.locator('#boot-ip')).toHaveText('hidden');
  await expect(page.locator('#boot-system')).not.toHaveText('detecting');
  expect(lookups).toEqual([]);
  await page.getByRole('button', { name: 'Show my IP address' }).click();
  await expect(page.locator('#boot-ip')).toHaveText(/^[\da-f.:]+$/);
  expect(lookups).toHaveLength(1);
  await expect(page.locator('#boot-enter')).toBeFocused();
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

test('the space bar leaves the boot screen too, and the page is ready to use', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#boot-enter')).toBeFocused();
  await page.keyboard.press('Space');
  await expect(page.locator('#boot')).toBeHidden();
  await expect(page.locator('#app')).not.toHaveAttribute('inert');
  expect(await page.evaluate(() => document.activeElement?.id)).toMatch(/^(command|workspace)$/);
});

test('the pages open from the tabs, the keyboard, Back, and old addresses', async ({ page, returning }) => {
  await page.goto('/');
  for (const name of ['projects', 'about', 'home']) {
    await choose(page, name);
    await expect(page.locator(`#${name}`)).toBeVisible();
    await expect(page.locator('.view:visible')).toHaveCount(1);
    expect(await fitsTheScreen(page), `${name} is no wider than the screen`).toBe(true);
  }
  await page.goBack();
  await expect(page.locator('#about')).toBeVisible();
  if (await page.locator('#nav-toggle').isVisible()) await page.locator('#nav-toggle').click();
  await page.locator('#tab-about').press('ArrowLeft');
  await expect(page.locator('#projects')).toBeVisible();
  await expect(page.locator('#tab-projects')).toBeFocused();
  await page.locator('#tab-projects').press('ArrowDown');
  await expect(page.locator('#tab-about')).toBeFocused();
  await page.goto('/#skills');
  await expect(page.locator('#about')).toBeVisible();
});

test('the home page leads to the projects, The Challenges and the writeups', async ({ page, returning }) => {
  await page.goto('/');
  const hero = page.locator('#home .hero');
  await expect(hero.getByRole('link')).toHaveText(['View projects', 'Play The Challenges', 'Read the writeups']);
  for (const link of await hero.getByRole('link').all()) await expect(link).toBeVisible();
  await expect(page.locator('#home .picks a').filter({ hasText: 'This website' })).toHaveAttribute('href', '/projects/website/');
  expect(await fitsTheScreen(page)).toBe(true);
  await hero.getByRole('link', { name: 'View projects' }).click();
  await expect(page.locator('#projects')).toBeVisible();
  await expect(page.locator('#tab-projects')).toHaveAttribute('aria-selected', 'true');
  await page.goBack();
  await expect(page.locator('#home')).toBeVisible();
  await hero.getByRole('link', { name: 'Read the writeups' }).click();
  await expect(page.locator('h1')).toHaveText('Writeups');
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

test('the shell has no themes, and its effects command is remembered', async ({ page, returning }) => {
  await page.goto('/');
  await openShell(page);
  await expect(await run(page, 'theme ice')).toContainText('command not found');
  await expect(page.locator('html')).not.toHaveAttribute('data-theme');
  await expect(await run(page, 'neofetch')).not.toContainText('theme');
  await run(page, 'effects off');
  await expect(page.locator('html')).toHaveAttribute('data-motion', 'off');
  expect(await page.evaluate(() => localStorage.getItem('nodepec:effects'))).toBe('false');
  await page.goto('/challenges/');
  await expect(page.locator('html')).not.toHaveAttribute('data-theme');
  await expect(page.locator('#motion-toggle')).toHaveText('effects off');
});

test('beside the page, the shell can be put away and comes back as it was', async ({ page, returning }) => {
  await page.goto('/');
  test.skip(await page.locator('#shell-toggle').isEnabled(), 'on a small screen the shell is a sheet');
  const [shell, show, command, workspace] = ['#shell', '#shell-show', '#command', '#workspace'].map(id => page.locator(id));
  const width = () => workspace.evaluate(area => area.clientWidth);
  await run(page, 'cd projects');
  await run(page, 'echo kept');
  await command.fill('cat part');
  const [entries, beside] = [await page.locator('#shell-log .entry').count(), await width()];
  await expect(show).toBeHidden();

  await page.getByRole('button', { name: 'Close the shell' }).click();
  await expect(shell).toBeHidden();
  await expect(show).toBeVisible();
  await expect(show).toBeFocused();
  expect(await width()).toBeGreaterThan(beside + 200);
  expect(await fitsTheScreen(page)).toBe(true);
  expect(await page.evaluate(() => localStorage.getItem('nodepec:shell'))).toBe('away');
  await page.locator('#tab-about').click();
  await expect(page.locator('#about')).toBeVisible();

  // Its key brings it back, ready to type in, with nothing lost.
  await page.keyboard.press('/');
  await expect(shell).toBeVisible();
  await expect(show).toBeHidden();
  await expect(command).toBeFocused();
  await expect(command).toHaveValue('cat part');
  await expect(page.locator('#cwd')).toHaveText('~/projects');
  await expect(page.locator('#shell-log .entry')).toHaveCount(entries);
  await expect(page.locator('#shell-log')).toContainText('kept');
  expect(await width()).toBe(beside);
  await command.fill('');
  await command.press('ArrowUp');
  await expect(command).toHaveValue('echo kept');
  expect(await page.evaluate(() => localStorage.getItem('nodepec:shell'))).toBe('beside');

  // Put away, it stays away on the next visit, and a narrower window still gets the shell it always had.
  await page.getByRole('button', { name: 'Close the shell' }).click();
  await page.reload();
  await expect(shell).toBeHidden();
  await expect(show).toBeVisible();
  await expect(page.locator('#about')).toBeVisible();
  const size = page.viewportSize();
  await page.setViewportSize({ width: 700, height: size.height });
  await expect(shell).toBeVisible();
  await expect(show).toBeHidden();
  await expect(page.locator('#shell-toggle')).toBeEnabled();
  await page.setViewportSize(size);
  await expect(shell).toBeHidden();
  await show.click();
  await expect(shell).toBeVisible();
  await expect(command).toBeFocused();

  // The command palette does the same.
  await page.keyboard.press('Control+k');
  await page.locator('#palette-search').fill('hide the shell');
  await page.keyboard.press('Enter');
  await expect(shell).toBeHidden();
});

test('on a small screen the shell is a sheet, whatever was chosen on a wide one', async ({ page, returning }) => {
  await page.addInitScript(() => localStorage.setItem('nodepec:shell', 'away'));
  await page.goto('/');
  const toggle = page.locator('#shell-toggle');
  test.skip(!await toggle.isEnabled(), 'beside the page here');
  await expect(page.locator('#shell')).toBeVisible();
  await expect(page.locator('#shell-show')).toBeHidden();
  await expect(page.locator('#app')).not.toHaveClass(/focus/);
  await toggle.click();
  await expect(await run(page, 'echo sheet')).toContainText('sheet');
  await page.getByRole('button', { name: 'Close the shell' }).click();
  await expect(page.locator('#shell')).not.toHaveClass(/open/);
  await expect(toggle).toBeFocused();
  await toggle.click();
  await expect(page.locator('#shell-log')).toContainText('sheet');
  expect(await page.evaluate(() => localStorage.getItem('nodepec:shell')), 'the sheet leaves the wide-screen choice alone').toBe('away');
});

test('the command palette finds a page and opens it', async ({ page, returning }) => {
  await page.goto('/');
  await page.locator('#palette-open').click();
  await expect(page.locator('#palette')).toBeVisible();
  // The page comes first, before the pages about each project.
  await page.locator('#palette-search').fill('abo');
  await expect(page.locator('.palette-result:visible').first()).toContainText('About');
  await expect(page.locator('.palette-result:visible').nth(1)).toContainText(/about it/i);
  await page.keyboard.press('Enter');
  await expect(page.locator('#about')).toBeVisible();
  await expect(page.locator('#palette')).toBeHidden();
  await page.keyboard.press('Control+k');
  await expect(page.locator('#palette')).toBeVisible();
  await page.locator('#palette-search').fill('theme');
  await expect(page.locator('.palette-result:visible')).toHaveCount(0);
  await expect(page.locator('#palette-empty')).toBeVisible();
  await page.locator('#palette-search').fill('writeups');
  await expect(page.locator('.palette-result:visible').first()).toContainText('Writeups');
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
    await choose(page, 'projects');
    await expect(page.locator('#projects')).toBeVisible();
    await choose(page, 'about');
    await expect(page.locator('#about')).toBeVisible();
    await page.goto('/challenges/');
    await expect(page.locator('#cases .case').first()).toBeVisible();
  });

  test('the cat is drawn, or the ASCII cat stands in for it', async ({ page, returning }) => {
    await page.goto('/');
    await expect(async () => {
      const [live, fallback] = [await page.locator('#home .home').evaluate(stage => stage.classList.contains('live')), await page.locator('#home .cat-fallback').isVisible()];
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
