/**
 * Takes the pictures on the project pages, from the site as it is built and from my two demo pages.
 *
 *   npm run build
 *   node scripts/shots.mjs            every picture
 *   node scripts/shots.mjs site       only the ones of this site, which need no connection
 *   node scripts/shots.mjs all l33t-ui just one, by name
 *
 * Each is saved as WebP, 1200 pixels wide, in src/shots/. Their sizes are also in src/case-studies.ts, and a test compares the two.
 */
import { writeFileSync } from 'node:fs';
import { chromium, devices } from '@playwright/test';
import { preview } from 'vite';

const WIDTH = 1200;
const QUALITY = .8;
const GROUND = '#04060b';
const desk = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 };
const phone = { ...devices['iPhone 15'], deviceScaleFactor: 2 };

const server = await preview({ preview: { port: 4190, strictPort: true, host: '127.0.0.1' }, logLevel: 'silent' });
const base = 'http://127.0.0.1:4190';
const browser = await chromium.launch();

/** A page of the site, past the boot screen, with effects on and time for the cat to be drawn. */
async function open(path, options, wait = 2500) {
  const context = await browser.newContext({ ...options, reducedMotion: 'no-preference', serviceWorkers: 'block' });
  const page = await context.newPage();
  await page.addInitScript(() => sessionStorage.setItem('nodepec:visited', '1'));
  await page.goto(base + path);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(wait);
  return page;
}

/** One WebP from one or more screenshots, side by side on the site's background, as tall as they come out. */
async function save(name, shots) {
  const page = await browser.newPage();
  const { data, height } = await page.evaluate(async ({ shots, width, quality, ground }) => {
    const images = await Promise.all(shots.map(async shot => createImageBitmap(await (await fetch(`data:image/png;base64,${shot}`)).blob())));
    const gap = images.length > 1 ? 36 : 0;
    const each = (width - gap * (images.length - 1)) / images.length;
    const height = Math.round(each * images[0].height / images[0].width);
    const canvas = Object.assign(document.createElement('canvas'), { width, height });
    const context = canvas.getContext('2d');
    context.fillStyle = ground;
    context.fillRect(0, 0, width, height);
    context.imageSmoothingQuality = 'high';
    images.forEach((image, index) => context.drawImage(image, index * (each + gap), 0, each, height));
    return { data: canvas.toDataURL('image/webp', quality).split(',')[1], height };
  }, { shots: shots.map(shot => shot.toString('base64')), width: WIDTH, quality: QUALITY, ground: GROUND });
  await page.close();
  const file = Buffer.from(data, 'base64');
  writeFileSync(new URL(`../src/shots/${name}.webp`, import.meta.url), file);
  console.log(`${name}.webp  ${WIDTH}x${height}  ${(file.length / 1000).toFixed(1)} kB`);
}

const own = {
  async 'site-home'() {
    // Longer, for the cat to open its eyes: a machine with no graphics card draws it slowly.
    const page = await open('/', desk, 7000);
    await save('site-home', [await page.screenshot()]);
  },
  async 'site-writeup'() {
    const page = await open('/writeups/pecan-coin-2023/', desk);
    await save('site-writeup', [await page.screenshot()]);
  },
  async challenges() {
    const page = await open('/challenges/#/case/mission-log/ping-from-the-field', desk);
    await save('challenges', [await page.screenshot()]);
  },
  async 'site-phone'() {
    const home = await open('/', phone);
    const first = await home.screenshot();
    await home.click('#nav-toggle');
    await home.waitForTimeout(400);
    const menu = await home.screenshot();
    await home.click('#nav-toggle');
    await home.fill('#command', 'help');
    await home.press('#command', 'Enter');
    await home.waitForTimeout(700);
    await save('site-phone', [first, menu, await home.screenshot()]);
  },
};
const demos = {
  async particlejs() {
    const page = await (await browser.newContext(desk)).newPage();
    await page.goto('https://nodepec.github.io/ParticleJS/', { waitUntil: 'networkidle' });
    await page.waitForTimeout(3500);
    await save('particlejs', [await page.screenshot()]);
  },
  async 'l33t-ui'() {
    const page = await (await browser.newContext(desk)).newPage();
    await page.goto('https://nodepec.github.io/l33t-ui/', { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);
    await save('l33t-ui', [await page.screenshot()]);
  },
};

try {
  const wanted = process.argv[2] === 'site' ? own : { ...own, ...demos };
  for (const [name, take] of Object.entries(wanted)) if (!process.argv[3] || process.argv[3] === name) await take();
} finally {
  await browser.close();
  await server.close();
}
