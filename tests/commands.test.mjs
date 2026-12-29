import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decode } from '../src/bytes.ts';
import { commandList, complete, execute, formatUptime, parse } from '../src/commands.ts';
import { HOME, expand } from '../src/files.ts';
import { routeFromHash } from '../src/router.ts';

const context = (extra = {}) => ({ cwd: HOME, effects: true, startedAt: 0, now: 3_661_000, history: ['whoami', 'ls'], solved: new Set(), get: async path => `fetched ${path}`, ...extra });
const run = async (line, extra) => {
  const result = await execute(line, context(extra));
  return { ...result, text: decode(result.bytes).replace(/\n$/, '') };
};

test('quotes, escapes and pipes split into literal arguments', () => {
  assert.deepEqual(parse('echo "hello world" \'a b\' c\\ d ""'), [['echo', 'hello world', 'a b', 'c d', '']]);
  assert.deepEqual(parse('cat a|rev | wc'), [['cat', 'a'], ['rev'], ['wc']]);
  assert.deepEqual(parse('echo "a|b"'), [['echo', 'a|b']]);
  assert.throws(() => parse('echo "open'), /unclosed quote/);
  assert.throws(() => parse('ls | | wc'), /pipe/);
});

test('text that looks like code is only ever text', async () => {
  const payload = '<img src=x onerror=alert(1)>; $(whoami)';
  assert.equal((await run(`echo '${payload}'`)).text, payload);
  assert.match((await run('sudo rm -rf /')).error, /sudo: command not found/);
});

test('files list, read and pipe like a shell', async () => {
  assert.match((await run('ls')).text, /^about\.md\nlinks\.txt\nprojects\/\nskills\.json$/);
  assert.match((await run('ls -a')).text, /\.secrets\//);
  assert.match((await run('ls -la projects')).text, /-r--r--r--/);
  assert.equal((await run('cat links.txt | grep -i ctf | wc')).text.startsWith('1 lines'), true);
  assert.match((await run('cat projects/*.md | grep ParticleJS')).text, /# ParticleJS/);
  assert.match((await run('cat about.md', { cwd: `${HOME}/projects` })).error, /no such file/);
  assert.match((await run('cat ../about.md', { cwd: `${HOME}/projects` })).text, /# nodepec/);
  assert.match((await run('cat projects')).error, /is a directory/);
  assert.match((await run('cat')).error, /^usage: cat/);
});

test('paths cannot leave home or resolve through object prototypes', async () => {
  for (const path of ['__proto__', 'constructor', 'toString', '../../etc/passwd', '/etc/passwd', 'about.md/']) {
    assert.match((await run(`cat ${path}`)).error, /no such file/, path);
  }
  for (const command of ['__proto__', 'constructor', 'toString']) assert.match((await run(command)).error, /command not found/);
  assert.deepEqual((await run('cd ../../..')).actions[0], { type: 'cwd', path: HOME });
});

test('folders and page names move the page, and old links still resolve', async () => {
  assert.deepEqual((await run('cd projects')).actions, [{ type: 'cwd', path: `${HOME}/projects` }, { type: 'navigate', route: 'projects' }]);
  assert.deepEqual((await run('about')).actions, [{ type: 'navigate', route: 'about' }]);
  assert.deepEqual((await run('open projects')).actions, [{ type: 'navigate', route: 'projects' }]);
  // A project opens at the page about it, or at the thing itself when that is on this site.
  assert.deepEqual((await run('open particlejs')).actions, [{ type: 'visit', href: '/projects/particlejs/' }]);
  assert.deepEqual((await run('open website')).actions, [{ type: 'visit', href: '/projects/website/' }]);
  assert.deepEqual((await run('open pecan-solutions')).actions, [{ type: 'visit', href: '/writeups/' }]);
  for (const name of ['challenges', 'writeups']) assert.deepEqual((await run(`open ${name}`)).actions, [{ type: 'visit', href: `/${name}/` }]);
  assert.match((await run('cat projects/particlejs.md')).text, /About it: https:\/\/www\.l33t\.ing\/projects\/particlejs\/\nDemo: https:\/\/nodepec\.github\.io\/ParticleJS\/\nSource: /);
  assert.deepEqual((await run('open the-challenges')).actions, [{ type: 'visit', href: '/challenges/' }]);
  assert.match((await run('cat projects/the-challenges.md')).text, /https:\/\/www\.l33t\.ing\/challenges\//);
  assert.match((await run('open https://example.com')).error, /nothing to open/);
  assert.deepEqual(['#profile', '#skills', '#links', '#writeups', '#about', '#nope'].map(routeFromHash), ['home', 'about', 'about', 'projects', 'about', undefined]);
});

test('decoding tools round-trip through pipes', async () => {
  const message = 'Meow, 0x1F!';
  for (const chain of ['base64 | base64 -d', 'xxd | xxd -r', 'xxd -p | xxd -r -p', 'rot13 | rot13', 'rot13 -n 3 | rot13 -n -3', 'xor key | xor key']) {
    assert.equal((await run(`echo '${message}' | ${chain}`)).text, message, chain);
  }
  assert.equal((await run('echo abc | rev')).text, 'cba');
  assert.match((await run('echo hi | xxd')).text, /^00000000: 6869 0a\s+hi\.$/);
  assert.match((await run('echo "not base64!" | base64 -d')).error, /base64: invalid input/);
  assert.match((await run('echo xyz | xxd -r -p')).error, /invalid hex/);
});

test('curl only reaches this site', async () => {
  assert.equal((await run('curl /robots.txt')).text, 'fetched /robots.txt');
  for (const path of ['https://example.com', '//example.com', '/\\example.com', '/\t/example.com', '/\t\\example.com', '//', 'robots.txt']) assert.match((await run(`curl '${path}'`)).error, /only paths on this site/, path);
});

test('stars match like a shell, and a long pattern answers at once', async () => {
  const match = pattern => expand(`projects/${pattern}`).map(path => path.slice('projects/'.length));
  assert.deepEqual(match('p*.md').sort(), ['particlejs.md', 'pecan-solutions.md', 'python-tools.md']);
  assert.deepEqual(match('*-*o*.md').sort(), ['pecan-solutions.md', 'python-tools.md']);
  assert.deepEqual(match('particlejs.md*'), ['particlejs.md']);
  for (const none of ['particlejs.md*.md', '*jsx*', 'p.*js']) assert.deepEqual(match(none), [none], 'no match keeps the text');
  const started = performance.now();
  assert.match((await run(`cat projects/${'*'.repeat(400)}x`)).error, /no such file/);
  assert.match((await run(`cat projects/${'*a'.repeat(200)}x`)).error, /no such file/);
  assert.ok(performance.now() - started < 1000);
});

test('a pipeline that keeps growing is stopped', async () => {
  const result = await run(`cat .cat${' | xxd'.repeat(60)}`);
  assert.match(result.error, /^xxd: that is more output/);
  assert.equal(result.bytes.length, 0);
});

test('preferences only accept supported values', async () => {
  assert.deepEqual((await run('effects off')).actions, [{ type: 'effects', enabled: false }]);
  assert.deepEqual((await run('effects on')).actions, [{ type: 'effects', enabled: true }]);
  for (const line of ['effects maybe', 'effects off extra']) assert.match((await run(line)).error, /^usage: /, line);
});

test('the site has one look, and the shell does not offer another', async () => {
  assert.match((await run('theme ice')).error, /theme: command not found/);
  assert.deepEqual(complete('the'), []);
  assert.doesNotMatch((await run('help')).text, /theme|colou?r/i);
  const overview = (await run('neofetch', { effects: false })).text;
  assert.match(overview, /effects\s+off/);
  assert.doesNotMatch(overview, /theme/);
});

test('a failed stage stops the pipeline and its side effects', async () => {
  const result = await run('effects off | cat missing.txt');
  assert.match(result.error, /no such file/);
  assert.deepEqual(result.actions, []);
});

test('completion follows the command and the current folder', () => {
  assert.deepEqual(complete('who'), ['whoami']);
  assert.deepEqual(complete('effects o'), ['effects on', 'effects off']);
  assert.deepEqual(complete('open wr'), ['open writeups']);
  assert.deepEqual(complete('cat ab'), ['cat about.md']);
  assert.deepEqual(complete('cat .s'), ['cat .secrets/']);
  assert.deepEqual(complete('cat links.txt | he'), ['cat links.txt | head', 'cat links.txt | help']);
  assert.deepEqual(complete('cat part', `${HOME}/projects`), ['cat particlejs.md']);
  assert.deepEqual(complete('cat about.md/x'), []);
});

test('every command is documented and small outputs are defined', async () => {
  const help = (await run('help')).text;
  for (const { name } of commandList) assert.match(help, new RegExp(`\\b${name}\\b`));
  assert.equal(formatUptime(3_661_000), '1h 1m 1s');
  assert.equal(formatUptime(-1), '0m 0s');
  assert.equal((await run('pwd')).text, HOME);
  assert.match((await run('history')).text, /1 {2}whoami\n\s*2 {2}ls/);
  assert.deepEqual((await run('   ')).actions, []);
  assert.deepEqual((await run('clear')).actions, [{ type: 'clear' }]);
});
