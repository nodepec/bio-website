import { toast } from './dom.ts';

declare global {
  // Not in TypeScript's own DOM types yet, and missing in older browsers.
  interface Window { trustedTypes?: { createPolicy(name: string, rules: { createScriptURL(): string }): { createScriptURL(input: string): string } } }
}

/** Save the built files for offline use. The policy in vercel.json accepts this one script address and no other. */
export function registerWorker() {
  const policy = window.trustedTypes?.createPolicy('service-worker', { createScriptURL: () => '/sw.js' });
  return navigator.serviceWorker.register(policy?.createScriptURL('') ?? '/sw.js', { updateViaCache: 'none' });
}

/** Production only. New versions need no action: a page opened online is always the published one. */
export function registerOffline() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  const firstVisit = !navigator.serviceWorker.controller;
  registerWorker().then(registration => {
    const { installing } = registration;
    if (!firstVisit || !installing) return;
    installing.addEventListener('statechange', () => { if (installing.state === 'installed') toast('Saved for offline use.'); });
  }).catch((error: unknown) => { console.warn('Offline mode could not be registered.', error); });
}
