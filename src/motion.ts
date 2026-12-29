import { $, pageTransitions, preferences, setText } from './dom.ts';

/**
 * Effects on or off: one setting for every page, changed with the button in the top bar.
 * The system's reduced-motion setting decides until the visitor does. After that their choice wins, and is remembered.
 */
export function createMotion() {
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const toggle = $('#motion-toggle');
  const listeners: (() => void)[] = [];
  let on = true;

  function apply(value: boolean) {
    on = value;
    root.dataset.motion = value ? 'on' : 'off';
    setText($('span', toggle), value ? 'on' : 'off');
    toggle.setAttribute('aria-pressed', String(value));
    for (const listener of listeners) listener();
  }

  /** What is saved, or failing that what the system asks for. */
  function restore() {
    const saved = preferences.get('effects');
    apply(saved ? saved === 'true' : !reduced.matches);
  }

  function set(value: boolean) {
    preferences.set('effects', String(value));
    apply(value);
  }

  toggle.addEventListener('click', () => set(!on));
  reduced.addEventListener('change', restore);
  // Coming Back to a page the browser kept, and a change made in another tab.
  window.addEventListener('pageshow', event => { if (event.persisted) restore(); });
  window.addEventListener('storage', event => { if (event.key === 'nodepec:effects') restore(); });
  pageTransitions(() => on);
  restore();

  return { get on() { return on; }, set, restore, onChange(listener: () => void) { listeners.push(listener); } };
}
