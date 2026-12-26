import type { Theme } from './commands.ts';
import { $, pageTransitions, preferences, setText } from './dom.ts';
import { isTheme } from './theme.ts';

/** The visitor's theme and effects, on a page with nothing but the button in its top bar to change them. */
export function pageSettings() {
  const root = document.documentElement;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const toggle = $('#motion-toggle');
  const settings = { theme: 'blue' as Theme, effects: true, changed() {} };

  function setEffects(value: boolean) {
    settings.effects = value;
    root.dataset.motion = value ? 'on' : 'off';
    setText($('span', toggle), value ? 'on' : 'off');
    toggle.setAttribute('aria-pressed', String(value));
    settings.changed();
  }

  function restore() {
    const theme = preferences.get('theme');
    settings.theme = isTheme(theme) ? theme : 'blue';
    root.dataset.theme = settings.theme;
    const saved = preferences.get('effects');
    setEffects(saved ? saved === 'true' : !reducedMotion.matches);
  }

  toggle.addEventListener('click', () => { setEffects(!settings.effects); preferences.set('effects', String(settings.effects)); });
  reducedMotion.addEventListener('change', restore);
  window.addEventListener('pageshow', event => { if (event.persisted) restore(); });
  pageTransitions(() => settings.effects);
  restore();
  return settings;
}
