import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { createServiceWorker } from '../scripts/service-worker.mjs';

/** `network` answers fetches. Offline unless a test says otherwise. */
function worker(existing = [], network = () => { throw new Error('Network is offline'); }) {
  const listeners = new Map();
  const stores = new Map(existing.map(key => [key, new Map()]));
  let skips = 0;
  let claims = 0;
  const caches = {
    async open(name) {
      if (!stores.has(name)) stores.set(name, new Map());
      const store = stores.get(name);
      return {
        async addAll(paths) { for (const path of paths) store.set(path, `cached:${path}`); },
        async match(path) { return store.get(path); },
      };
    },
    async has(name) { return stores.has(name); },
    async keys() { return [...stores.keys()]; },
    async delete(name) { return stores.delete(name); },
  };
  vm.runInNewContext(createServiceWorker('test', ['/index.html', '/challenges/index.html', '/assets/main.js']), {
    URL, Set, caches,
    async fetch(request) { return network(request); },
    // The wait for a slow network is over at once.
    setTimeout(done) { return setImmediate(done); }, clearTimeout: clearImmediate,
    self: { location: { origin: 'https://bio.test' }, addEventListener(name, handler) { listeners.set(name, handler); }, async skipWaiting() { skips++; }, clients: { async claim() { claims++; } } },
  });
  return {
    stores,
    get skips() { return skips; },
    get claims() { return claims; },
    async dispatch(name, options = {}) {
      let pending;
      listeners.get(name)({ ...options, waitUntil(promise) { pending = promise; }, respondWith(promise) { pending = promise; } });
      return await pending;
    },
  };
}

test('the shell and built assets work without a network after installation', async () => {
  const service = worker();
  await service.dispatch('install');
  assert.equal(await service.dispatch('fetch', { request: { method: 'GET', mode: 'navigate', url: 'https://bio.test/?visit=2' } }), 'cached:/index.html');
  assert.equal(await service.dispatch('fetch', { request: { method: 'GET', mode: 'cors', url: 'https://bio.test/assets/main.js' } }), 'cached:/assets/main.js');
});

test('each page opens offline from every form of its address', async () => {
  const service = worker();
  await service.dispatch('install');
  const open = path => service.dispatch('fetch', { request: { method: 'GET', mode: 'navigate', url: `https://bio.test${path}` } });
  for (const path of ['/', '/index.html', '/?a=1']) assert.equal(await open(path), 'cached:/index.html', path);
  for (const path of ['/challenges', '/challenges/', '/challenges/index.html']) assert.equal(await open(path), 'cached:/challenges/index.html', path);
  for (const path of ['/challenges/missing', '/challengesindex.html', '/challenges.html']) assert.equal(await open(path), undefined, path);
});

test('unrelated requests and other applications are not captured or deleted', async () => {
  const service = worker(['other-app', 'bio-v1', 'nodepec-shell-old']);
  await service.dispatch('install');
  assert.equal(service.skips, 1, 'a new version takes over by itself');
  await service.dispatch('activate');
  assert.deepEqual([...service.stores.keys()].sort(), ['nodepec-shell-test', 'other-app']);
  assert.equal(service.claims, 1);
  for (const request of [
    { method: 'POST', mode: 'cors', url: 'https://bio.test/' },
    { method: 'GET', mode: 'cors', url: 'https://other.test/assets/main.js' },
    { method: 'GET', mode: 'navigate', url: 'https://bio.test/missing' },
    { method: 'GET', mode: 'cors', url: 'https://bio.test/api/data' },
  ]) assert.equal(await service.dispatch('fetch', { request }), undefined);
});

test('a visitor online always opens the published version', async () => {
  const published = { ok: true, version: 'new' };
  const service = worker([], () => published);
  await service.dispatch('install');
  for (const path of ['/', '/challenges/', '/challenges']) {
    assert.equal(await service.dispatch('fetch', { request: { method: 'GET', mode: 'navigate', url: `https://bio.test${path}` } }), published, path);
  }
  assert.equal(await service.dispatch('fetch', { request: { method: 'GET', mode: 'cors', url: 'https://bio.test/assets/main.js' } }), 'cached:/assets/main.js', 'hashed files never go stale');
});

test('a slow or failing network falls back to the saved page, and a redirect is followed', async () => {
  const visit = async network => {
    const service = worker([], network);
    await service.dispatch('install');
    return service.dispatch('fetch', { request: { method: 'GET', mode: 'navigate', url: 'https://bio.test/' } });
  };
  assert.equal(await visit(() => new Promise(() => {})), 'cached:/index.html', 'no answer in time');
  assert.equal(await visit(() => ({ ok: false, status: 500 })), 'cached:/index.html', 'server error');
  const redirect = { ok: false, type: 'opaqueredirect' };
  assert.equal(await visit(() => redirect), redirect);
});
