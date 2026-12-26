import { toast } from './dom.ts';

/** Production saves the built files for offline use. New versions need no action: a page opened online is always the published one. */
export function registerOffline() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const firstVisit = !navigator.serviceWorker.controller;
  navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).then(registration => {
    const { installing } = registration;
    if (!firstVisit || !installing) return;
    installing.addEventListener('statechange', () => { if (installing.state === 'installed') toast('Saved for offline use.'); });
  }).catch((error: unknown) => { console.warn('Offline mode could not be registered.', error); });
}
