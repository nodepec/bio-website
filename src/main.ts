import { commandDescriptions, isTheme, routes, themes, type Action, type Theme } from './commands.ts';
import { $, preferences, toast } from './dom.ts';
import { createBoot } from './boot.ts';
import { createMatrix } from './effects.ts';
import { registerOffline } from './offline.ts';
import { createPalette, type PaletteItem } from './palette.ts';
import { createRouter } from './router.ts';
import { createShell } from './shell.ts';
import { startStatus } from './status.ts';

const root = document.documentElement;
const startedAt = Date.now();
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const themeLabel = $('#theme-label');
const motionLabel = $('#motion-label');
const motionTrigger = $('#motion-trigger');
let theme: Theme = 'blue';
let effects = true;

function setTheme(value: Theme, persist = true) {
  theme = value;
  root.dataset.theme = value;
  themeLabel.textContent = value;
  if (persist) preferences.set('theme', value);
}

function setEffects(value: boolean, persist = true) {
  effects = value;
  root.dataset.motion = value ? 'on' : 'off';
  motionLabel.textContent = value ? 'on' : 'off';
  motionTrigger.setAttribute('aria-pressed', String(value));
  if (persist) preferences.set('effects', String(value));
}

// The rain follows the current theme's accent.
const matrix = createMatrix($<HTMLCanvasElement>('#matrix-canvas'), undefined, () => ({
  trail: getComputedStyle(root).getPropertyValue('--accent').trim() || '#378dff',
  head: '#dcecff',
}));

const router = createRouter(route => {
  shell.setRoute(route);
  document.title = `nodepec — ${route} / session://bio`;
});

const shell = createShell(() => ({ route: router.current, theme, effects, startedAt }), handleAction);

function handleAction(action: Action) {
  switch (action.type) {
    case 'navigate': router.navigate(action.route); break;
    case 'theme': setTheme(action.theme); break;
    case 'effects': setEffects(action.enabled); break;
    case 'boot': boot.open(); break;
    case 'clear': shell.clear(); break;
    case 'matrix': if (!matrix.start()) toast('Canvas is unavailable in this browser.'); break;
  }
}

const boot = createBoot({
  instant: () => !effects || reducedMotion.matches,
  onOpen() { matrix.stop(); palette.close(); },
  onClose() { shell.focus(); },
});

const overlaysClosed = () => !boot.isOpen && !matrix.running;
const paletteHidden = new Set(['cd', 'cat', 'open', 'echo']);
const paletteItems: PaletteItem[] = [
  ...routes.map(name => ({ title: `Open ${name}`, detail: 'page', select: () => router.navigate(name, { focus: 'page' }) })),
  ...Object.entries(commandDescriptions)
    .filter(([name]) => !paletteHidden.has(name))
    .map(([name, detail]) => ({ title: name, detail, select: () => { shell.run(name); if (overlaysClosed()) shell.focus(); } })),
  ...themes.map(value => ({ title: `Theme: ${value}`, detail: 'appearance', keywords: 'colour color', select: () => setTheme(value) })),
  { title: 'Toggle effects', detail: 'accessibility', keywords: 'motion animation', select: () => setEffects(!effects) },
];
const palette = createPalette($<HTMLDialogElement>('#palette'), paletteItems, overlaysClosed);

// Buttons that run a shell command, e.g. "help".
document.addEventListener('click', event => {
  const command = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-command]')?.dataset.command : undefined;
  if (command) { shell.run(command); shell.focus(); }
});

$('#palette-trigger').addEventListener('click', () => palette.open());
$('#clear-console').addEventListener('click', () => { shell.clear(); shell.focus(); });
$('#boot-trigger').addEventListener('click', () => boot.open());
$('#theme-trigger').addEventListener('click', () => {
  setTheme(themes[(themes.indexOf(theme) + 1) % themes.length]!);
  toast(`Theme: ${theme}`);
});
motionTrigger.addEventListener('click', () => {
  setEffects(!effects);
  toast(`Effects ${effects ? 'on' : 'off'}`);
});
$('#copy-handle').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText('@nodepec'); toast('Copied @nodepec'); }
  catch { toast('Copy this handle: @nodepec'); }
});

// Global keys: palette toggle, "/" to focus the shell, and the original secret.
// The key that opens the secret never closes it.
const konami = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
let konamiIndex = 0;
document.addEventListener('keydown', event => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    palette.toggle();
    return;
  }
  if (palette.isOpen || boot.isOpen || event.target instanceof HTMLInputElement) return;
  if (event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey) {
    event.preventDefault();
    shell.focus();
    return;
  }
  konamiIndex = event.key === konami[konamiIndex] ? konamiIndex + 1 : event.key === konami[0] ? 1 : 0;
  if (konamiIndex === konami.length) {
    konamiIndex = 0;
    toast('ACCESS GRANTED · you found the easter egg. gg');
  }
});

if (/Mac|iPhone|iPad/.test(navigator.userAgent)) $('#palette-trigger kbd').textContent = '⌘ K';

const savedTheme = preferences.get('theme');
setTheme(savedTheme && isTheme(savedTheme) ? savedTheme : 'blue', false);
setEffects(preferences.get('effects') !== 'false', false);
root.classList.add('js');
router.start();
startStatus(startedAt, boot.tick);
boot.open();
registerOffline();
