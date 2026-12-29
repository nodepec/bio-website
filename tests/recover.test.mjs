import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { renderPage } from '../src/render.ts';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

/** Load a page in one tab. `missing` are the elements that fail. Returns the pause before each reload asked for. */
function visit(storage, missing = [], { fetch, timers = [], reload = () => {}, leaves, listeners = {} } = {}) {
  const reloads = [];
  vm.runInNewContext(read('public/recover.js'), {
    sessionStorage: storage,
    addEventListener(name, handler) { listeners[name] = handler; },
    removeEventListener(name, handler) { if (listeners[name] === handler) delete listeners[name]; },
    navigation: { addEventListener(name, handler) { listeners[name] = handler; } },
    location: { reload }, fetch,
    setTimeout(retry, pause) { reloads.push(pause); timers.push(retry); },
  });
  leaves?.(listeners);
  if (listeners.error) for (const target of missing) listeners.error({ target });
  listeners.load?.();
  return reloads;
}
function tab() {
  const values = new Map();
  return { getItem: key => values.get(key) ?? null, setItem(key, value) { values.set(key, String(value)); }, removeItem(key) { values.delete(key); } };
}
const style = { href: 'https://bio.test/assets/cat-old.css' };
const script = { src: 'https://bio.test/assets/home-old.js' };

test('a page that lost its files is asked for again, a few times at most', () => {
  const storage = tab();
  assert.deepEqual(visit(storage, [style, script]), [0], 'one reload, however many files are missing');
  assert.deepEqual(visit(storage, [script]), [1500]);
  assert.deepEqual(visit(storage, [style]), [4000]);
  assert.deepEqual(visit(storage, [style]), [], 'then it gives up');
  assert.deepEqual(visit(storage, [style]), [0], 'until the visitor asks for the page again');
  assert.deepEqual(visit(storage), [], 'a complete page never reloads');
  assert.deepEqual(visit(storage, [style]), [0], 'and starts the count again');
});

test('every missing file is fetched past the browser cache before the page is asked for again', async () => {
  const steps = [];
  const timers = [];
  const fetch = async (file, { cache }) => { steps.push(`${cache} ${file}`); if (file === style.href) throw new Error('Offline'); };
  visit(tab(), [style, script, style], { fetch, timers, reload: () => steps.push('page') });
  assert.deepEqual(steps, [], 'not before the pause is over, because the files may still be on their way');
  await timers[0]();
  assert.deepEqual(steps, [`reload ${style.href}`, `reload ${script.src}`, 'page']);
});

test('files dropped because the visitor is leaving do not take them back', async () => {
  const storage = tab();
  assert.deepEqual(visit(storage, [style, script], { leaves: on => on.beforeunload() }), []);
  assert.deepEqual(visit(storage, [style], { leaves: on => on.navigate({ destination: { sameDocument: false } }) }), []);
  assert.deepEqual(visit(storage, [style], { leaves: on => on.navigate({ destination: { sameDocument: true } }) }), [0], 'a link within the page is not leaving, and nothing was counted before');
  // Leaving during the pause before a reload.
  const [timers, listeners, steps] = [[], {}, []];
  visit(tab(), [style], { fetch: async () => {}, timers, listeners, reload: () => steps.push('page') });
  listeners.beforeunload();
  await timers[0]();
  assert.deepEqual(steps, []);
});

test('a complete page stops listening for the visitor leaving', () => {
  const listeners = {};
  visit(tab(), [], { listeners });
  assert.equal(listeners.beforeunload, undefined);
});

test('other errors never reload the page', () => {
  assert.deepEqual(visit(tab(), [{}, { href: 'https://bio.test/icon.svg' }]), []);
  assert.deepEqual(visit(tab(), [{ tagName: 'IMG', src: 'https://bio.test/assets/2022-old.webp' }]), [], 'a picture is not worth it, and is always missing offline');
  const blocked = { getItem() { throw new Error('Storage is blocked'); } };
  assert.deepEqual(visit(blocked, [style]), [], 'without storage it cannot count, so it does nothing');
});

test('every page listens before they ask for any other file', () => {
  for (const page of ['index.html', 'challenges/index.html', 'writeups/index.html', 'writeups/pecan-coin-2022/index.html']) assert.match(renderPage(read(page)), /<head>\s*<meta charset="UTF-8" \/>\s*<script src="\/recover\.js"><\/script>/, page);
});
