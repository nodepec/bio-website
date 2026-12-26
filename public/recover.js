/*
 * While a new version is being published, a page can arrive just after its own files were replaced.
 * It would stay without styles or scripts, so ask for the page again: at once, then after a pause.
 */
(() => {
  const KEY = 'nodepec:retries';
  const pauses = [0, 1500, 4000];
  let failed = false;
  let tries;
  // Without storage there is no way to count, and a page must never reload forever.
  try { tries = Number(sessionStorage.getItem(KEY)); } catch { return; }
  addEventListener('error', ({ target }) => {
    if (failed || !(target.src ?? target.href)?.includes('/assets/')) return;
    failed = true;
    if (tries >= pauses.length) return;
    sessionStorage.setItem(KEY, tries + 1);
    setTimeout(() => location.reload(), pauses[tries]);
  }, true);
  addEventListener('load', () => { if (!failed) sessionStorage.removeItem(KEY); });
})();
