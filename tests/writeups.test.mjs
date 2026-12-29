import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDecipheriv, createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { linksOf, projects } from '../src/content.ts';
import { renderPage } from '../src/render.ts';
import { writeups } from '../src/writeups.ts';
import { barOf, idsOf } from './fixtures/pages.mjs';

const root = new URL('../', import.meta.url);
const pageOf = slug => renderPage(readFileSync(new URL(`writeups/${slug ? `${slug}/` : ''}index.html`, root), 'utf8'));
const text = html => html.replace(/<[^>]+>/g, '').replace(/&#(\d+);/g, (_, code) => String.fromCharCode(code));

test('every writeup has a page, and the list and the projects lead to it', () => {
  const folders = readdirSync(new URL('writeups/', root), { withFileTypes: true }).filter(entry => entry.isDirectory()).map(entry => entry.name);
  assert.deepEqual(folders.sort(), writeups.map(item => item.slug).sort());
  const list = pageOf('');
  for (const { slug } of writeups) assert.ok(list.includes(`href="/writeups/${slug}/"`), slug);
  assert.deepEqual(linksOf(projects.find(item => item.slug === 'pecan-solutions')).map(link => link.kind), ['open', 'source']);
  assert.equal(linksOf(projects.find(item => item.slug === 'pecan-solutions'))[0].href, '/writeups/');
});

test('the pages are complete, share the top bar and isolate new tabs', () => {
  for (const slug of ['', ...writeups.map(item => item.slug)]) {
    const html = pageOf(slug);
    assert.doesNotMatch(html, /slot:|undefined|\[object/, slug);
    assert.ok(html.includes(`<link rel="canonical" href="https://www.l33t.ing/writeups/${slug ? `${slug}/` : ''}" />`), slug);
    assert.deepEqual(barOf(html).marked, [['writeups', slug ? 'true' : 'page']], slug);
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(match => match[1]);
    assert.equal(new Set(ids).size, ids.length, `${slug}: ids are unique`);
    for (const [tag] of html.matchAll(/<a [^>]*target="_blank"[^>]*>/g)) assert.match(tag, /rel="noopener noreferrer"/);
    assert.doesNotMatch(html, /\sstyle=|\son\w+=/, 'the content policy refuses these');
  }
});

test('nothing is given away before it is opened', () => {
  const list = text(pageOf(''));
  for (const item of writeups) {
    const html = pageOf(item.slug);
    assert.doesNotMatch(html, /<details[^>]*\sopen/);
    // What is left without the closed parts, and what a search engine or a shared link shows.
    const open = text(html.replace(/<div class="story">[\s\S]*?<\/details>/g, '')) + [...html.matchAll(/content="([^"]*)"/g)].map(match => match[1]).join(' ');
    const answers = [item.prize.text, ...item.steps.flatMap(step => step.body).filter(part => typeof part === 'object').map(part => part.text)];
    for (const answer of answers) for (const place of [open, list]) assert.ok(!place.includes(answer.trim()), `${item.slug}: ${answer}`);
  }
});

test('the pictures have the size their pages say', () => {
  for (const { year, picture } of writeups) {
    if (!picture) continue;
    const file = readFileSync(new URL(`src/coins/${year}.webp`, root));
    assert.equal(file.toString('latin1', 8, 12), 'WEBP');
    // With transparency the size is in the extended header, less one.
    assert.equal(file.toString('latin1', 12, 16), 'VP8X');
    assert.deepEqual([file.readUIntLE(24, 3) + 1, file.readUIntLE(27, 3) + 1], [picture, picture]);
  }
});

/* Every answer again, from nothing but the text on the coin. */
const md5 = value => createHash('md5').update(value).digest();
const base64 = value => Buffer.from(value, 'base64');
const coin = year => { const item = writeups.find(entry => entry.year === year); return { item, on: label => item.coin.find(part => part.label === label).text, found: label => item.steps.flatMap(step => step.body).find(part => part.label === label).text }; };

test('2022: every other character, MD5 and XOR', () => {
  const { item, on, found } = coin(2022);
  const every = start => [...on('Ring')].filter((_, index) => index % 2 === start).join('');
  assert.equal(found('First time around'), every(0));
  assert.equal(found('Second time around'), every(1));
  const key = md5(every(0));
  assert.equal(found('MD5 of WH3R3ISTH3T0UC4N'), key.toString('hex').toUpperCase());
  const solve = hex => Buffer.from(hex.replace(/\n/g, ''), 'hex').map((byte, index) => byte ^ key[index % 16]).toString('latin1');
  const hex = `${on('Above the triangles')}${on('Below the triangles')}`;
  assert.equal(solve(hex), item.prize.from);
  assert.ok(item.prize.from.endsWith(item.prize.text));
  assert.match(solve(hex.replace('0166C2', '01BBC2').replace('017DF4', '017DFA')), /PEC[^ -~]N4WASGR6$/, 'the mistake described in the last step');
});

test('2023: rail fence, a division and Vigenère', () => {
  const { item, on, found } = coin(2023);
  const letters = { '-': 'T', '....': 'H', '.-.': 'R', '.': 'E' };
  assert.equal(on('Morse').split(' ').map(sign => letters[sign]).join(''), found('Decoded'));
  const scrambled = on('Text').replaceAll('\n', ' ');
  const rails = [[], [], []];
  for (let index = 0; index < scrambled.length; index++) rails[[0, 1, 2, 1][index % 4]].push(index);
  const plain = [];
  rails.flat().forEach((place, index) => { plain[place] = scrambled[index]; });
  const decoded = item.steps.flatMap(step => step.body).filter(part => part.label === 'Decoded').map(part => part.text);
  assert.equal(plain.join(''), decoded[1]);
  const [north, west] = on('Numbers').split(' ').map(number => number / 20_000);
  assert.equal(`${north} N, ${west} W`, item.steps[2].body[1].text);
  let at = 0;
  const ring = on('Ring').replace(/[A-Z]/g, letter => String.fromCharCode((letter.charCodeAt(0) - 'GCHQ'.charCodeAt(at++ % 4) + 26) % 26 + 65));
  assert.equal(ring, decoded[2]);
  assert.equal(item.prize.text.replace(/[./]/g, ' ').toUpperCase(), ring);
});

test('2024: a columnar transposition, then Base64', () => {
  const { item, on, found } = coin(2024);
  assert.equal([...on('Ring').slice(0, 10)].reduce((sum, digit, index) => sum + (10 - index) * (digit === 'x' ? 10 : Number(digit)), 0) % 11, 0, 'a valid ISBN');
  const scrambled = on('Text').replace(/\s/g, '');
  assert.equal(scrambled.length, 76);
  const key = found('Key');
  assert.equal(key.length, 11);
  const order = [...key].map((letter, index) => ({ letter, index })).sort((a, b) => a.letter.localeCompare(b.letter) || a.index - b.index).map(({ index }) => index);
  const plain = [];
  let at = 0;
  for (const column of order) for (let place = column; place < scrambled.length; place += key.length) plain[place] = scrambled[at++];
  assert.equal(plain.join(''), found('In the right order'));
  assert.equal(base64(plain.join('')).toString(), item.prize.text);
  assert.ok(item.prize.text.endsWith(' \u200B'), 'the invisible end is kept');
});

test('2025: hex, Base64 and RC4', () => {
  const { item, on, found } = coin(2025);
  const key = Buffer.from(on('Ring'), 'hex');
  assert.equal(key.toString(), item.steps[0].body[1].text);
  assert.equal(base64(on('Text')).toString(), item.steps[1].body[0].text);
  const state = Array.from({ length: 256 }, (_, index) => index);
  const swap = (a, b) => { [state[a], state[b]] = [state[b], state[a]]; };
  let j = 0;
  for (let i = 0; i < 256; i++) { j = (j + state[i] + key[i % key.length]) % 256; swap(i, j); }
  let i = j = 0;
  const plain = base64(found('Record')).map(byte => { i = (i + 1) % 256; j = (j + state[i]) % 256; swap(i, j); return byte ^ state[(state[i] + state[j]) % 256]; });
  assert.equal(plain.toString(), item.prize.from);
  assert.ok(item.prize.from.endsWith(item.prize.text));
});

test('2026: AES, then a trail of hashes', () => {
  const { item, on, found } = coin(2026);
  const [key, vector] = [found('Key'), found('Vector')];
  const ring = on('Ring').toUpperCase().replaceAll(' ', '');
  assert.ok(ring.includes(key) && ring.includes(vector));
  assert.equal(String.fromCharCode(...[192, 196, 210].map(code => code - 127)), item.steps[1].body[1].text);
  assert.equal(new TextDecoder('windows-1250').decode(new Uint8Array([192, 196, 210])), on('Bottom heading').replaceAll(' ', ''));
  const cipher = createDecipheriv('aes-128-cbc', key, vector);
  const plain = cipher.update(on('Text'), 'hex', 'utf8') + cipher.final('utf8');
  assert.equal(plain, found('Decrypted'));
  assert.equal(base64(plain.split(' ').at(-1)).toString(), md5('DNS').toString('hex'));
  const [, inner] = item.steps[3].body[1].text.match(/Of\((\w+)\)/);
  assert.equal(base64(inner).toString(), '20th July Final');
  assert.ok(found('Address').endsWith(`=${md5('20th July Final').toString('hex')}`));
  const last = `${Buffer.from(key).toString('hex')}${Buffer.from(vector).toString('hex')}20/07/2026`;
  assert.equal(found('Key, vector and date'), last);
  assert.ok(item.prize.text.endsWith(`=${md5(last).toString('hex')}`));
});

test('a writeup says where it is, leads to the others, and gives each part an address', () => {
  for (const item of writeups) {
    const html = pageOf(item.slug);
    assert.ok(html.includes(`<nav class="crumbs" aria-label="Breadcrumb"><ol><li><a href="/writeups/">writeups</a></li><li><span aria-current="page">${item.name}</span></li></ol></nav>`), item.slug);
    const [years] = /<nav class="years"[^>]*>.*?<\/nav>/s.exec(html);
    assert.deepEqual([...years.matchAll(/href="([^"]+)"( aria-current="page")?/g)].map(([, href, here]) => [href, Boolean(here)]), writeups.map(other => [`/writeups/${other.slug}/`, other === item]), item.slug);
    const ids = idsOf(html);
    assert.deepEqual(ids.filter(id => id.startsWith('step-')), item.steps.map((_, index) => `step-${index + 1}`), item.slug);
    const [list] = /<nav class="on-page"[^>]*>.*?<\/nav>/s.exec(html);
    const targets = [...list.matchAll(/href="#([^"]+)"/g)].map(match => match[1]);
    assert.deepEqual(targets, [...item.steps.map((_, index) => `step-${index + 1}`), 'prize', ...(ids.includes('python') ? ['python'] : [])], item.slug);
    for (const id of targets) assert.ok(ids.includes(id), `${item.slug}: #${id}`);
    // The list names the parts, as the closed steps do, and nothing that is inside them.
    assert.deepEqual([...list.matchAll(/<a [^>]*>([^<]+)<\/a>/g)].map(match => text(match[1])).slice(0, item.steps.length), item.steps.map(step => step.title), item.slug);
  }
});
