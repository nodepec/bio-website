/** How long a page may take to arrive before the saved copy is shown instead. */
const PATIENCE_MS = 1500;

/**
 * Generate a same-origin, versioned precache without a runtime dependency.
 * Pages come from the network first, so a visitor online always gets the version that is published.
 * They name their assets by content hash, so everything else can come from the cache.
 */
export function createServiceWorker(version, assets) {
  return `
const CACHE = ${JSON.stringify(`nodepec-shell-${version}`)};
const ASSETS = ${JSON.stringify(assets)};
const PATHS = new Set(ASSETS);
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(ASSETS);
    // Open pages have loaded all they need, so there is nothing to wait for.
    await self.skipWaiting();
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key !== CACHE && (key === 'bio-v1' || key.startsWith('nodepec-shell-'))).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
async function published(request) {
  let timer;
  const patience = new Promise(resolve => { timer = setTimeout(resolve, ${PATIENCE_MS}); });
  const response = await Promise.race([fetch(request).catch(() => {}), patience]);
  clearTimeout(timer);
  // The browser follows a redirect itself. Any error is worse than the saved copy.
  return response?.ok || response?.type === 'opaqueredirect' ? response : undefined;
}
self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  // "/", "/index.html", "/challenges" and "/challenges/" all name a page.
  const page = url.pathname.replace(/(\\/index\\.html|\\/)?$/, '/index.html');
  const visit = event.request.mode === 'navigate' && PATHS.has(page);
  const path = visit ? page : url.pathname;
  if (!PATHS.has(path)) return;
  event.respondWith((async () => {
    const latest = visit && await published(event.request);
    if (latest) return latest;
    const cache = await caches.open(CACHE);
    return (await cache.match(path)) || fetch(event.request);
  })());
});
`;
}
