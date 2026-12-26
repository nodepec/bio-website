import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

/** Load a page in one tab. `missing` are the elements that fail. Returns the pause before each reload asked for. */
function visit(storage, missing = []) {
  const listeners = {};
  const reloads = [];
  vm.runInNewContext(read('public/recover.js'), {
    sessionStorage: storage,
    addEventListener(name, handler) { listeners[name] = handler; },
    location: { reload() {} },
    setTimeout(_, pause) { reloads.push(pause); },
  });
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
  assert.deepEqual(visit(storage), [], 'a complete page never reloads');
  assert.deepEqual(visit(storage, [style]), [0], 'and starts the count again');
});

test('other errors never reload the page', () => {
  assert.deepEqual(visit(tab(), [{}, { href: 'https://bio.test/icon.svg' }]), []);
  const blocked = { getItem() { throw new Error('Storage is blocked'); } };
  assert.deepEqual(visit(blocked, [style]), [], 'without storage it cannot count, so it does nothing');
});

test('both pages listen before they ask for any other file', () => {
  for (const page of ['index.html', 'challenges/index.html']) assert.match(read(page), /<head>\s*<meta charset="UTF-8" \/>\s*<script src="\/recover\.js"><\/script>/, page);
});
