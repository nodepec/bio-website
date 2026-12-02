import { $, toast } from './dom.ts';

/** Production precaches the built, hashed assets. Updates wait for the visitor. */
export function registerOffline() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const notice = $('#update-notice');
  let registration: ServiceWorkerRegistration | undefined;
  let refreshRequested = false;

  navigator.serviceWorker.addEventListener('controllerchange', () => { if (refreshRequested) location.reload(); });
  navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).then(value => {
    registration = value;
    if (value.waiting) notice.hidden = false;
    value.addEventListener('updatefound', () => {
      const installing = value.installing;
      installing?.addEventListener('statechange', () => {
        if (installing.state !== 'installed') return;
        if (navigator.serviceWorker.controller) notice.hidden = false;
        else toast('cached for offline use.');
      });
    });
  }).catch((error: unknown) => { console.warn('Offline mode could not be registered.', error); });

  $('#update-apply').addEventListener('click', () => {
    if (!registration?.waiting) { location.reload(); return; }
    refreshRequested = true;
    registration.waiting.postMessage({ type: 'SKIP_WAITING' });
  });
  $('#update-dismiss').addEventListener('click', () => { notice.hidden = true; });
}
