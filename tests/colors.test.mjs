import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { colors, rgb } from '../src/colors.ts';
import { commandList } from '../src/commands.ts';
import { renderPage } from '../src/render.ts';

const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const css = read('src/style.css');

test('the shader paints with the same colours as the stylesheet', () => {
  const base = css.slice(css.indexOf(':root {'), css.indexOf('}', css.indexOf(':root {')));
  for (const name of ['ground', 'accent']) assert.equal(colors[name], new RegExp(`--${name}: (#[\\da-f]{6})`).exec(base)?.[1], name);
  // On screen each is set once. Only paper changes them, to dark ink on white.
  const screen = css.slice(0, css.indexOf('@media print'));
  for (const name of ['ground', 'accent']) assert.equal(screen.split(`--${name}:`).length, 2, `--${name} is set in one place`);
});

test('there is one colour scheme, and nothing left that chooses another', () => {
  const sources = ['index.html', '404.html', 'challenges/index.html', 'challenges/app.js', 'challenges/style.css', 'README.md',
    ...readdirSync(new URL('src/', root)).filter(name => /\.(ts|css)$/.test(name)).map(name => `src/${name}`)];
  for (const path of sources) assert.doesNotMatch(read(path), /data-theme|cobalt|nodepec:theme|theme (blue|ice)|\bisTheme\b/i, path);
  assert.equal(commandList.some(({ name }) => name === 'theme'), false);
  for (const page of ['index.html', '404.html', 'challenges/index.html', 'writeups/index.html', 'projects/website/index.html']) assert.doesNotMatch(renderPage(read(page)), /data-theme/, page);
});

test('colours parse as hex, and nothing else is trusted', () => {
  assert.deepEqual(rgb('#fff'), [1, 1, 1]);
  assert.deepEqual(rgb(' #04060b '), [4 / 255, 6 / 255, 11 / 255]);
  for (const bad of ['', 'rgb(1, 2, 3)', '#12345', 'blue']) assert.equal(rgb(bad), undefined, bad);
});

test('the browser is asked to prerender the other pages, from a rules file served as such', () => {
  const rules = JSON.parse(read('public/speculation.json'));
  assert.deepEqual(rules.prerender.map(rule => rule.where.selector_matches), ["a[href='/challenges/'], a[href^='/writeups/'], a[href^='/projects/']"], 'links to the page itself, not to its records');
  const { headers } = JSON.parse(read('vercel.json'));
  const site = headers.find(rule => rule.source === '/(.*)').headers.find(({ key }) => key === 'Speculation-Rules');
  assert.equal(site.value, '"/speculation.json"');
  assert.equal(headers.find(rule => rule.source === '/speculation.json').headers[0].value, 'application/speculationrules+json');
});

test('every page finishes its script before the first frame, so a view transition never shows an empty page', () => {
  for (const page of ['index.html', '404.html', 'challenges/index.html', 'writeups/index.html', 'writeups/pecan-coin-2022/index.html', 'projects/website/index.html']) assert.match(renderPage(read(page)), /<script type="module" src="[^"]+" blocking="render"><\/script>/, page);
});
