import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { check, puzzles } from '../src/flags.ts';
import { cases } from '../challenges/data.js';
import { featured } from '../src/content.ts';
import { renderPage } from '../src/render.ts';

const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');

test('the page renders complete, with no template markers left', () => {
  const html = renderPage(read('index.html'));
  assert.doesNotMatch(html, /slot:|undefined|\[object/);
  for (const text of ['Stuff I’ve made', 'ParticleJS', 'Burp Suite', 'ctftime.org/team/402033']) assert.ok(html.includes(text), text);
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(new Set(ids).size, ids.length, 'ids are unique');
  assert.throws(() => renderPage('<!--slot:constructor-->'), /Unknown template slot/);
});

test('new-tab links are isolated from this page', () => {
  for (const [tag] of renderPage(read('index.html')).matchAll(/<a [^>]*target="_blank"[^>]*>/g)) assert.match(tag, /rel="noopener noreferrer"/);
});

test('The Challenges is part of this site, and its summary matches the real cases', () => {
  assert.deepEqual(featured.cases.map(({ name, records }) => [name, records]), cases.map(file => [file.title, file.chapters.length]));
  const home = renderPage(read('index.html'));
  const [link] = home.match(/<a [^>]*href="\/challenges\/"[^>]*>/);
  assert.doesNotMatch(link, /_blank/, 'opens in place');
  assert.doesNotMatch(home, /nodepec\.github\.io\/The-Challenges/);
  const page = renderPage(read('challenges/index.html'));
  assert.doesNotMatch(page, /slot:/);
  assert.match(page, /rel="canonical" href="https:\/\/www\.l33t\.ing\/challenges\/"/);
  const bar = html => [...html.matchAll(/<a class="tab"[^>]*>(\w+)<\/a>/g)].map(match => match[1]);
  assert.deepEqual(bar(page), ['home', 'projects', 'about', 'challenges']);
  assert.deepEqual(bar(home), bar(page), 'both pages share one top bar');
  const ids = [...page.matchAll(/\sid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(new Set(ids).size, ids.length, 'ids are unique');
});

test('the page for a wrong address is complete, shares the top bar and stays out of search results', () => {
  const html = renderPage(read('404.html'));
  assert.doesNotMatch(html, /slot:|undefined|canonical|welcome/);
  assert.match(html, /<meta name="robots" content="noindex" \/>/);
  assert.match(html, /not here/);
  assert.deepEqual([...html.matchAll(/<a class="tab"[^>]*>(\w+)<\/a>/g)].map(match => match[1]), ['home', 'projects', 'about', 'challenges']);
  // It is shown at any address, so everything it points to starts from the top of the site.
  for (const [, target] of html.matchAll(/\s(?:href|src)="([^"]*)"/g)) assert.match(target, /^[/#]/);
});

test('the share images and the phone icon exist, in the size their pages say', () => {
  const jpegSize = file => {
    // Walk the segments to the one that starts the frame.
    let at = 2;
    while (file[at + 1] < 0xc0 || file[at + 1] > 0xc2) at += 2 + file.readUInt16BE(at + 2);
    return [file.readUInt16BE(at + 7), file.readUInt16BE(at + 5)];
  };
  const seen = new Set();
  for (const page of ['index.html', 'challenges/index.html', 'writeups/index.html', 'writeups/pecan-coin-2022/index.html']) {
    const html = renderPage(read(page));
    const meta = name => html.match(new RegExp(`property="og:image${name}" content="([^"]+)"`))[1];
    const image = new URL(meta(''));
    assert.equal(image.origin, 'https://www.l33t.ing', page);
    assert.deepEqual(jpegSize(readFileSync(new URL(`public${image.pathname}`, root))), [Number(meta(':width')), Number(meta(':height'))], page);
    seen.add(image.pathname);
    assert.match(html, /<link rel="apple-touch-icon" href="\/apple-touch-icon\.png" \/>/, page);
  }
  assert.equal(seen.size, 3, 'the home page, The Challenges and the writeups each have their own');
  const icon = readFileSync(new URL('public/apple-touch-icon.png', root));
  assert.deepEqual([icon.readUInt32BE(16), icon.readUInt32BE(20)], [180, 180]);
});

test('flags are checked by digest and never shipped as text', async () => {
  for (const { digest, hint } of puzzles) { assert.match(digest, /^[\da-f]{64}$/); assert.ok(hint); }
  assert.equal(await check('flag{like_this}'), -1);
  const sources = [...readdirSync(new URL('src/', root)).filter(name => /\.(ts|frag|css)$/.test(name)).map(name => `src/${name}`), 'public/robots.txt', 'public/litter-box.txt', 'README.md', 'index.html'];
  for (const path of sources) {
    for (const [flag] of read(path).matchAll(/flag\{\w+\}/g)) assert.equal(await check(flag), -1, `${path} gives away a flag`);
  }
});

test('the content policy allows this site only', () => {
  const [{ headers }] = JSON.parse(read('vercel.json')).headers;
  const policy = headers.find(({ key }) => key === 'Content-Security-Policy').value;
  assert.match(policy, /default-src 'self'/);
  assert.doesNotMatch(policy, /unsafe|https?:|data:|\*/);
  // Text can become HTML or a script address only through a policy that is named here and exists in the code.
  assert.match(policy, /require-trusted-types-for 'script'/);
  const allowed = policy.match(/trusted-types ([^;]+)/)[1].split(' ').sort();
  const created = ['src/offline.ts', 'challenges/app.js'].flatMap(path => [...read(path).matchAll(/createPolicy\('([\w-]+)'/g)].map(match => match[1])).sort();
  assert.deepEqual(created, allowed);
});

test('no answer is kept for long, because a missing file would be too', () => {
  for (const { headers } of JSON.parse(read('vercel.json')).headers) assert.ok(headers.every(({ key }) => key.toLowerCase() !== 'cache-control'));
});
