import { $, pageTransitions, preferences, setText, toast } from './dom.ts';
import { registerWorker } from './offline.ts';
import { isTheme } from './theme.ts';

/** The writeups are complete without this. It adds the visitor's settings, the copy buttons and "open every step". */
const root = document.documentElement;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const toggle = $('#motion-toggle');
let effects = true;

function setEffects(value: boolean) {
  effects = value;
  root.dataset.motion = value ? 'on' : 'off';
  setText($('span', toggle), value ? 'on' : 'off');
  toggle.setAttribute('aria-pressed', String(value));
}

function restoreSettings() {
  const theme = preferences.get('theme');
  root.dataset.theme = isTheme(theme) ? theme : 'blue';
  const saved = preferences.get('effects');
  setEffects(saved ? saved === 'true' : !reducedMotion.matches);
}

toggle.addEventListener('click', () => { setEffects(!effects); preferences.set('effects', String(effects)); });
reducedMotion.addEventListener('change', restoreSettings);
window.addEventListener('pageshow', event => { if (event.persisted) restoreSettings(); });
pageTransitions(() => effects);
restoreSettings();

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

if (import.meta.env.PROD && 'serviceWorker' in navigator) registerWorker().catch(() => {});
