/*
 * While a new version is being published, a page and its files can come from different versions.
 * It would stay without styles or scripts, so ask for the page again: at once, then after a pause.
 */
(() => {
  const KEY = 'nodepec:retries';
  const pauses = [0, 1500, 4000];
  const missing = new Set();
  let tries;
  // Without storage there is no way to count, and a page must never reload forever.
  try { tries = Number(sessionStorage.getItem(KEY)); } catch { return; }
  async function retry() {
    // The browser may have kept a "not found" answer, and would give it again. Replace it first.
    await Promise.allSettled([...missing].map(file => fetch(file, { cache: 'reload' })));
    location.reload();
  }
  addEventListener('error', ({ target }) => {
    const file = target.src ?? target.href;
    // A page can be used without a picture, and pictures are not saved for offline use.
    if (!file?.includes('/assets/') || target.tagName === 'IMG') return;
    missing.add(file);
    if (missing.size > 1) return;
    // After the last try, stop. The visitor's own reload starts again.
    if (tries >= pauses.length) { sessionStorage.removeItem(KEY); return; }
    sessionStorage.setItem(KEY, tries + 1);
    setTimeout(retry, pauses[tries]);
  }, true);
  addEventListener('load', () => { if (!missing.size) sessionStorage.removeItem(KEY); });
})();
