import { setText, toast } from './dom.ts';
import { createMotion } from './motion.ts';
import { createNav } from './nav.ts';
import { registerWorker } from './offline.ts';
import { createScrollEffects } from './scroll.ts';

/**
 * For the pages that are read: the writeups and the project pages. They are complete without this.
 * It adds the effects setting, the menu, what pictures do as the page scrolls, the copy buttons, "open every step", and paper that shows what is folded away.
 */
createMotion();
createNav();
createScrollEffects();

document.addEventListener('click', async event => {
  const button = event.target instanceof Element ? event.target.closest('[data-copy]') : null;
  const text = button?.closest('figure.exhibit, .inscriptions > div')?.querySelector('pre')?.textContent;
  if (!text) return;
  try { await navigator.clipboard.writeText(text); toast('Copied'); }
  catch { toast('The clipboard is blocked. Select the text and copy it.'); }
});

// Only the steps. The flag stays closed until it is asked for by itself.
const openAll = document.querySelector<HTMLButtonElement>('#open-all');
if (openAll) {
  const steps = [...document.querySelectorAll<HTMLDetailsElement>('.steps details')];
  const allOpen = () => steps.every(step => step.open);
  const label = () => { setText(openAll, allOpen() ? 'close every step' : 'open every step'); };
  openAll.hidden = false;
  openAll.addEventListener('click', () => { const open = !allOpen(); for (const step of steps) step.open = open; });
  for (const step of steps) step.addEventListener('toggle', label);
}

// Back and Forward between the parts of a page. The page scrolls inside its frame, and not every browser puts that
// back where it was. So when the part the address names is out of sight, it is brought into view.
window.addEventListener('hashchange', () => requestAnimationFrame(() => {
  const part = document.getElementById(decodeURIComponent(location.hash.slice(1)));
  const frame = document.querySelector('#workspace')?.getBoundingClientRect();
  if (!part || !frame) return;
  const { top, bottom } = part.getBoundingClientRect();
  if (bottom <= frame.top || top >= frame.bottom) part.scrollIntoView();
}));

// Paper can not be clicked, so everything is opened for it and put back as it was afterwards.
let closed: HTMLDetailsElement[] = [];
window.addEventListener('beforeprint', () => {
  closed = [...document.querySelectorAll<HTMLDetailsElement>('details:not([open])')];
  for (const item of closed) item.open = true;
});
window.addEventListener('afterprint', () => { for (const item of closed) item.open = false; closed = []; });

if (import.meta.env.PROD && 'serviceWorker' in navigator) registerWorker().catch(() => {});
