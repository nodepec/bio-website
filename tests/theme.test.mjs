import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { themes } from '../src/commands.ts';
import { renderPage } from '../src/render.ts';
import { isTheme, rgb, themeColors } from '../src/theme.ts';

const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const css = read('src/style.css');
const property = (block, name) => new RegExp(`${name}: (#[\\da-f]{6})`).exec(block)?.[1];

test('the shader paints with the same colours as the stylesheet', () => {
  const base = css.slice(css.indexOf(':root {'));
  for (const name of themes) {
    const block = name === 'blue' ? base : css.slice(css.indexOf(`:root[data-theme='${name}']`));
    assert.equal(themeColors[name].accent, property(block, '--accent'), name);
    assert.equal(themeColors[name].ground, property(base, '--ground'), name);
  }
});

test('only the site’s own theme names are accepted from storage', () => {
  for (const name of themes) assert.equal(isTheme(name), true, name);
  for (const bad of [null, '', 'neon', 'Blue', 'constructor', '__proto__', 'toString']) assert.equal(isTheme(bad), false, String(bad));
});

test('colours parse as hex, and nothing else is trusted', () => {
  assert.deepEqual(rgb('#fff'), [1, 1, 1]);
  assert.deepEqual(rgb(' #04060b '), [4 / 255, 6 / 255, 11 / 255]);
  for (const bad of ['', 'rgb(1, 2, 3)', '#12345', 'blue']) assert.equal(rgb(bad), undefined, bad);
});

test('the browser is asked to prerender The Challenges and the writeups, from a rules file served as such', () => {
  const rules = JSON.parse(read('public/speculation.json'));
  assert.deepEqual(rules.prerender.map(rule => rule.where.selector_matches), ["a[href='/challenges/'], a[href^='/writeups/']"], 'links to the page itself, not to its records');
  const { headers } = JSON.parse(read('vercel.json'));
  const site = headers.find(rule => rule.source === '/(.*)').headers.find(({ key }) => key === 'Speculation-Rules');
  assert.equal(site.value, '"/speculation.json"');
  assert.equal(headers.find(rule => rule.source === '/speculation.json').headers[0].value, 'application/speculationrules+json');
});

test('every page finishes its script before the first frame, so a view transition never shows an empty page', () => {
  for (const page of ['index.html', '404.html', 'challenges/index.html', 'writeups/index.html', 'writeups/pecan-coin-2022/index.html']) assert.match(renderPage(read(page)), /<script type="module" src="[^"]+" blocking="render"><\/script>/, page);
});
