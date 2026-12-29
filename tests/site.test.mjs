import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { check, puzzles } from '../src/flags.ts';
import { cases } from '../challenges/data.js';
import { caseStudies } from '../src/case-studies.ts';
import { allProjects, featured, linksOf, picks } from '../src/content.ts';
import { renderPage } from '../src/render.ts';
import { barOf, exists, files, idsOf, render } from './fixtures/pages.mjs';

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
  assert.deepEqual(barOf(home).names, barOf(page).names, 'both pages share one top bar');
  const ids = [...page.matchAll(/\sid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(new Set(ids).size, ids.length, 'ids are unique');
});

test('the page for a wrong address is complete, shares the top bar and stays out of search results', () => {
  const html = renderPage(read('404.html'));
  assert.doesNotMatch(html, /slot:|undefined|canonical|welcome/);
  assert.match(html, /<meta name="robots" content="noindex" \/>/);
  assert.match(html, /not here/);
  assert.deepEqual(barOf(html).marked, [], 'it belongs to no section');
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
  for (const page of ['index.html', 'challenges/index.html', 'writeups/index.html', 'writeups/pecan-coin-2022/index.html', 'projects/website/index.html']) {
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

const sections = ['home', 'projects', 'about', 'challenges', 'writeups'];
const placeOf = file => file === '404.html' ? [] : file === 'index.html' ? [['home', 'tab']]
  : [[file.split('/')[0], file.split('/').length === 2 ? 'page' : 'true']];

test('every page has the same five names in its top bar, and marks where it is', () => {
  for (const file of files) {
    const { bar, names, links, marked } = barOf(render(file));
    assert.deepEqual(names, sections, file);
    // The section's own front page is "this page". A page inside a section marks the section it is in.
    assert.deepEqual(marked, placeOf(file), file);
    for (const id of ['nav-toggle', 'site-nav', 'motion-toggle']) assert.equal(bar.split(`id="${id}"`).length, 2, `${file} has one #${id}`);
    assert.match(bar, /<button class="menu" id="nav-toggle" type="button" aria-expanded="false" aria-controls="site-nav">/, file);
    assert.match(bar, /<button class="effects" id="motion-toggle" type="button" aria-pressed="true"/, file);
    for (const { name, attributes } of links) {
      // Only the home page changes in place, and only for its own three views. Everything else is an ordinary link.
      const tab = file === 'index.html' && sections.indexOf(name) < 3;
      assert.equal(/role="tab"/.test(attributes), tab, `${file}: ${name}`);
      const [, href] = /href="([^"]+)"/.exec(attributes);
      assert.equal(href, tab ? `#${name}` : file === 'challenges/index.html' && name === 'challenges' ? '#/' : { home: '/#home', projects: '/projects/', about: '/#about', challenges: '/challenges/', writeups: '/writeups/' }[name], `${file}: ${name}`);
    }
    assert.equal(/role="tablist"/.test(bar), file === 'index.html', file);
  }
});

test('nothing on any page leads nowhere', () => {
  for (const file of files) {
    const html = render(file);
    const ids = new Set(idsOf(html));
    assert.equal(ids.size, idsOf(html).length, `${file}: ids are unique`);
    for (const [, href] of html.matchAll(/<a [^>]*href="([^"]+)"/g)) {
      if (/^https:\/\//.test(href)) continue;
      // The Challenges keeps its place after "#/", and the home page takes the names of its views.
      if (href.startsWith('#')) assert.ok(href.startsWith('#/') || ids.has(href.slice(1)), `${file}: ${href}`);
      else assert.ok(href.startsWith('/') && exists(href), `${file}: ${href}`);
      const [, fragment] = href.split('#');
      if (href.startsWith('/#')) assert.ok(new Set(idsOf(render('index.html'))).has(fragment), `${file}: ${href}`);
    }
    for (const [tag] of html.matchAll(/<a [^>]*href="https:[^>]*>/g)) assert.match(tag, /target="_blank" rel="noopener noreferrer"/, `${file}: ${tag}`);
    for (const [tag] of html.matchAll(/<img [^>]*>/g)) assert.match(tag, /(?=.*\swidth="\d+")(?=.*\sheight="\d+")(?=.*\salt="[^"]*")/, `${file}: a picture keeps its place while it loads`);
  }
});

test('every page says what it is, once, under its own address', () => {
  const seen = { title: new Map(), description: new Map(), canonical: new Map() };
  for (const file of files.filter(name => name !== '404.html')) {
    const html = render(file);
    const found = { title: /<title>([^<]+)<\/title>/.exec(html)?.[1], description: /<meta name="description" content="([^"]+)"/.exec(html)?.[1], canonical: /<link rel="canonical" href="([^"]+)"/.exec(html)?.[1] };
    for (const [name, value] of Object.entries(found)) {
      assert.ok(value, `${file} has a ${name}`);
      assert.equal(seen[name].get(value), undefined, `${file} shares its ${name} with ${seen[name].get(value)}`);
      seen[name].set(value, file);
    }
    assert.equal(found.canonical, `https://www.l33t.ing/${file.replace(/index\.html$/, '')}`, file);
    assert.ok(found.description.length <= 200, `${file}: the description fits a search result`);
    // The Challenges has two views, each with its heading, and shows one of them at a time.
    assert.equal(html.split('<h1').length - 1, file === 'challenges/index.html' ? 2 : 1, `${file} has one main heading`);
  }
});

test('the home page leads to the projects, The Challenges and the writeups', () => {
  const home = render('index.html');
  const hero = home.slice(home.indexOf('class="hero'), home.indexOf('class="picks'));
  assert.deepEqual([...hero.matchAll(/<a class="(?:button[^"]*|text-link)" href="([^"]+)"[^>]*>([^<]+)</g)].map(([, href, label]) => [label, href]),
    [['View projects', '#projects'], ['Play The Challenges', '/challenges/'], ['Read the writeups', '/writeups/']]);
  const cards = home.slice(home.indexOf('class="picks'), home.indexOf('id="projects"'));
  for (const { project, href } of picks) {
    assert.ok(cards.includes(`href="${href}"`) && cards.includes(project.name), project.slug);
    assert.ok(exists(href), href);
    assert.ok(!cards.includes(project.summary), `${project.slug}: the long text stays on the projects page`);
  }
});

test('each project says what its links are for, and the ones with more to say have a page', () => {
  const list = render('index.html');
  for (const item of allProjects) {
    const links = linksOf(item);
    assert.equal(links.at(-1).kind, 'source', item.slug);
    assert.equal(new Set(links.map(link => link.label)).size, links.length, `${item.slug}: no two links read the same`);
    for (const { href } of links) assert.ok(list.includes(`href="${href}"`), `${item.slug}: ${href}`);
    assert.equal(files.includes(`projects/${item.slug}/index.html`), Boolean(item.about), item.slug);
    assert.equal(item.slug in caseStudies, Boolean(item.about), item.slug);
  }
  assert.throws(() => renderPage('<!--slot:project-pecan-solutions-->'), /Unknown template slot/);
});

test('the projects have an address of their own, with the list the home page shows', () => {
  const [home, page] = [render('index.html'), render('projects/index.html')];
  const list = html => { const start = html.indexOf('<article class="feature">'); return html.slice(start, html.indexOf('</ul>', html.indexOf('<ul class="projects">', start))); };
  assert.ok(list(page).length > 1000);
  // The same words and links. Only the headings differ: one level up where there is no page around the list.
  assert.equal(list(page).replace(/<(\/?)h2>/g, '<$1h3>'), list(home));
  assert.match(page, /<h1 class="view-title">/);
  assert.doesNotMatch(page, /<h3/, 'no heading level is skipped');
  assert.match(home, /<h2 class="view-title">/);
});

test('a project page is whole: where it is, what it links to, and sections with addresses', () => {
  for (const item of allProjects.filter(project => project.about)) {
    const html = render(`projects/${item.slug}/index.html`);
    const study = caseStudies[item.slug];
    // The page about this site names a marker in its text, so only a real one counts.
    assert.doesNotMatch(html, /<!--slot:|%slot:|undefined|\[object/, item.slug);
    // In a tag, that is. One page shows a line of HTML as text.
    for (const [tag] of html.matchAll(/<[a-z][^>]*>/g)) assert.doesNotMatch(tag, /\sstyle=|\son\w+=/, 'the content policy refuses these');
    assert.ok(html.includes(`<title>${item.name} / projects / nodepec</title>`), item.slug);
    assert.match(html, /<nav class="crumbs" aria-label="Breadcrumb"><ol><li><a href="\/projects\/">projects<\/a><\/li><li><span aria-current="page">[^<]+<\/span><\/li><\/ol><\/nav>/, item.slug);
    // The thing itself is the button. The page never links to itself as "about it".
    const actions = /<p class="actions">(.*?)<\/p>/s.exec(html)[1];
    const expected = linksOf(item).filter(link => link.kind !== 'about');
    assert.deepEqual([...actions.matchAll(/href="([^"]+)"/g)].map(match => match[1]), expected.map(link => link.href), item.slug);
    assert.match(actions, /^<a class="button/, item.slug);
    assert.ok(study.sections.length >= 2, item.slug);
    for (const { id, title } of study.sections) {
      assert.ok(html.includes(`<section id="${id}" aria-labelledby="${id}-title">`), `${item.slug}: ${id}`);
      assert.ok(html.includes(`<h2 id="${id}-title"><a href="#${id}">`), `${item.slug}: ${title} links to itself`);
      assert.equal(html.split(`<a href="#${id}">`).length, 4, `${item.slug}: ${id} is in the heading and both lists of the page`);
    }
  }
});

test('the case study of this site covers what it set out to, with links into the repository', () => {
  const { sections } = caseStudies.website;
  assert.deepEqual(sections.map(section => section.id), ['purpose', 'pieces', 'decisions', 'fallbacks', 'build', 'source']);
  const sources = sections.flatMap(section => section.body).filter(part => typeof part === 'object' && 'links' in part).flatMap(part => part.links);
  assert.ok(sources.length >= 5);
  for (const { href } of sources) {
    // A link into this repository names a file that is here.
    const [, path] = /^https:\/\/github\.com\/nodepec\/bio-website\/(?:blob|tree)\/main\/(.+)$/.exec(href) ?? [];
    if (path) assert.ok(existsSync(new URL(path, root)), href);
  }
});

test('the pictures of the projects exist, in the size their pages say, and none is left over', () => {
  const parts = study => study.sections.flatMap(section => section.body).filter(part => typeof part === 'object');
  const shots = Object.values(caseStudies).flatMap(study => [study.shot, ...parts(study).flatMap(part => 'shot' in part ? [part.shot] : 'walk' in part ? part.walk.map(step => step.shot) : [])]).filter(Boolean);
  const css = read('src/projects.css');
  for (const { file: name, width, height, alt, caption, part } of shots) {
    const file = readFileSync(new URL(`src/shots/${name}.webp`, root));
    assert.equal(file.toString('latin1', 8, 16), 'WEBPVP8X', name);
    assert.deepEqual([file.readUIntLE(24, 3) + 1, file.readUIntLE(27, 3) + 1], [width, height], name);
    assert.ok(file.length < 120_000, `${name} is ${file.length} bytes`);
    assert.ok(alt.length > 20 && caption, name);
    if (part) assert.ok(css.includes(`.part-${part} img {`), `where "${part}" is in ${name}`);
  }
  assert.deepEqual(readdirSync(new URL('src/shots/', root)).sort(), [...new Set(shots.map(shot => `${shot.file}.webp`))].sort());
});
