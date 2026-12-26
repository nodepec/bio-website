import { createBoot } from './boot.ts';
import { createCat } from './cat.ts';
import { isTheme, themes, type Action, type Route, type Theme } from './commands.ts';
import { featured, links, projects, site } from './content.ts';
import { $, pageTransitions, preferences, setText, toast, transition } from './dom.ts';
import { createMatrix } from './effects.ts';
import { puzzles } from './flags.ts';
import { createDecoder } from './hero.ts';
import { registerOffline } from './offline.ts';
import { createPalette, type PaletteItem } from './palette.ts';
import { createRouter, routeFromHash } from './router.ts';
import { createShell } from './shell.ts';
import { themeColors } from './theme.ts';

const root = document.documentElement;
const startedAt = Date.now();
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const keyboardFirst = matchMedia('(min-width: 900px) and (pointer: fine)');
const motionToggle = $('#motion-toggle');
let theme: Theme = 'blue';
// The system setting decides until the visitor does; an explicit choice wins either way.
let effects = !reducedMotion.matches;

const animate = () => effects;
// View transition types arrived with the object form of startViewTransition, so one check covers both.
const themeFade = typeof CSS !== 'undefined' && CSS.supports('selector(:active-view-transition-type(theme))');

const solved = new Set((preferences.get('flags') ?? '').split(',').filter(Boolean).map(Number).filter(index => index in puzzles));
const showFlagCount = () => setText($('#flag-count'), `${solved.size}/${puzzles.length} flags`);

const cat = createCat($<HTMLCanvasElement>('#cat'), { animate, colors: () => themeColors[theme] });
const matrix = createMatrix($<HTMLCanvasElement>('#matrix-canvas'), () => cat.cover('matrix', false), () => ({ trail: themeColors[theme].accent, head: '#ffffff' }));
const title = createDecoder($('h1'), animate);

function applyTheme(value: Theme) {
  theme = value;
  root.dataset.theme = value;
  cat.recolor();
}

function setTheme(value: Theme) {
  preferences.set('theme', value);
  // A change of colours crossfades instead of snapping.
  if (value !== theme && animate() && themeFade) transition(() => applyTheme(value), 'theme');
  else applyTheme(value);
}

function setEffects(value: boolean, persist = true) {
  effects = value;
  root.dataset.motion = value ? 'on' : 'off';
  setText($('#motion-label'), value ? 'on' : 'off');
  motionToggle.setAttribute('aria-pressed', String(value));
  if (persist) preferences.set('effects', String(value));
  cat.sync();
}

/** The visitor's saved choices, at once: on arrival, and on coming Back to a page that was kept while they changed. */
function restoreSettings() {
  const savedTheme = preferences.get('theme');
  if (savedTheme && isTheme(savedTheme)) applyTheme(savedTheme);
  const savedEffects = preferences.get('effects');
  setEffects(savedEffects ? savedEffects === 'true' : !reducedMotion.matches, false);
}

const router = createRouter(route => {
  document.title = route === 'home' ? site.title : `${route} / ${site.title}`;
  cat.show(route === 'home');
}, animate);

const visit = (href: string) => { if (href.startsWith('/')) location.assign(href); else window.open(href, '_blank', 'noopener,noreferrer'); };

/** The shell's curl: this site only, text only. */
async function get(path: string): Promise<string> {
  const response = await fetch(path, { credentials: 'omit', redirect: 'error' }).catch(() => { throw new Error('could not reach the server'); });
  if (!response.ok) throw new Error(`${response.status} ${path}`);
  return (await response.text()).slice(0, 20_000);
}

function handle(action: Action) {
  switch (action.type) {
    case 'navigate': router.navigate(action.route); break;
    case 'theme': setTheme(action.theme); break;
    case 'effects': setEffects(action.enabled); break;
    case 'visit': visit(action.href); break;
    case 'boot': boot.show(); break;
    case 'pet': cat.pet(); break;
    case 'matrix': if (matrix.start()) cat.cover('matrix', true); else toast('Canvas is not available in this browser.'); break;
    case 'solve':
      solved.add(action.index);
      preferences.set('flags', [...solved].join());
      showFlagCount();
      cat.celebrate();
      try { navigator.vibrate?.(16); } catch { /* Not every browser offers haptics. */ }
      break;
  }
}

const shell = createShell(() => ({ theme, effects, startedAt, solved, get }), handle, covers => {
  $('#workspace').inert = covers;
  cat.cover('shell', covers);
});
const visitPage = (route: Route) => { shell.close(); router.navigate(route); };

const boot = createBoot({
  animate,
  onOpen() { matrix.stop(); palette.close(); cat.sleep(); },
  onClose() { cat.wake(); title.play(); if (keyboardFirst.matches) shell.focus(); },
});

const needsArguments = new Set(['cd', 'cat', 'grep', 'head', 'tail', 'wc', 'base64', 'xxd', 'rot13', 'xor', 'rev', 'sha256sum', 'open', 'curl', 'submit', 'hint', 'echo', 'theme', 'effects']);
const paletteItems: PaletteItem[] = [
  { title: 'Home', detail: 'page', select: () => visitPage('home') },
  { title: 'Projects', detail: 'page', keywords: 'work writeups', select: () => visitPage('projects') },
  { title: 'About', detail: 'page', keywords: 'skills links contact', select: () => visitPage('about') },
  ...[featured, ...projects].map(item => ({ title: item.name, detail: item.links[0]!.label.toLowerCase(), keywords: 'project', select: () => visit(item.links[0]!.href) })),
  ...links.map(link => ({ title: link.label, detail: link.detail, keywords: 'link', select: () => visit(link.href) })),
  ...themes.map(name => ({ title: `Theme: ${name}`, detail: 'colours', keywords: 'color', select: () => setTheme(name) })),
  { title: 'Toggle effects', detail: 'motion', keywords: 'animation accessibility', select: () => setEffects(!effects) },
  ...shell.commands.filter(({ name }) => !needsArguments.has(name)).map(({ name, about }) => ({ title: name, detail: about, keywords: 'command', select: () => shell.run(name) })),
];
const palette = createPalette($<HTMLDialogElement>('#palette'), paletteItems, () => !boot.isOpen && !matrix.running);

// Anything carrying a command runs it: starters, folder listings, the flag counter.
document.addEventListener('click', event => {
  const command = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-command]')?.dataset.command : undefined;
  if (command) { shell.run(command); if (keyboardFirst.matches) shell.focus(); }
});
// The bar stays in reach above the phone's shell, so choosing a page there puts the shell away.
$('#tabs').addEventListener('click', () => shell.close());
$('#palette-open').addEventListener('click', () => palette.open());
motionToggle.addEventListener('click', () => setEffects(!effects));
reducedMotion.addEventListener('change', () => { if (!preferences.get('effects')) setEffects(!reducedMotion.matches, false); });
$('#copy-handle').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(site.handle); toast(`Copied ${site.handle}`); }
  catch { toast(`Copy this handle: ${site.handle}`); }
});

// Global keys: palette, "/" for the shell, and the original secret.
const konami = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
let konamiIndex = 0;
document.addEventListener('keydown', event => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); palette.toggle(); return; }
  if (palette.isOpen || boot.isOpen || event.target instanceof HTMLInputElement) return;
  if (event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey) { event.preventDefault(); shell.focus(); return; }
  konamiIndex = event.key === konami[konamiIndex] ? konamiIndex + 1 : event.key === konami[0] ? 1 : 0;
  if (konamiIndex === konami.length) { konamiIndex = 0; toast('ACCESS GRANTED. You found the easter egg. gg'); cat.celebrate(); }
});
window.addEventListener('offline', () => toast('You are offline. The site still works.'));

pageTransitions(animate);
window.addEventListener('pageshow', event => { if (event.persisted) restoreSettings(); });

// A light that follows the pointer over the feature card. CSS does the drawing from two custom properties.
const feature = document.querySelector<HTMLElement>('.feature');
feature?.addEventListener('pointermove', event => {
  if (!effects || event.pointerType !== 'mouse') return;
  const box = feature.getBoundingClientRect();
  feature.style.setProperty('--mx', `${event.clientX - box.left}px`);
  feature.style.setProperty('--my', `${event.clientY - box.top}px`);
}, { passive: true });

const clock = new Intl.DateTimeFormat('en-AU', { timeZone: 'Australia/Perth', hour: '2-digit', minute: '2-digit', hour12: false });
const tellTime = () => setText($('#perth-time'), clock.format());
tellTime();
setInterval(tellTime, 5000);

if (/Mac|iPhone|iPad/.test(navigator.userAgent)) $('#palette-open kbd').textContent = '⌘ k';
restoreSettings();
showFlagCount();
router.start();
// Something to look at in the shell before the first command.
shell.run('neofetch', { quiet: true });
document.body.classList.remove('starting');

// The boot screen greets each new visit. Links straight to a page skip it.
const deepLink = routeFromHash(location.hash);
if ((!deepLink || deepLink === 'home') && !preferences.visited()) boot.show();
else { cat.wake(); if (router.current === 'home') title.play(); }
registerOffline();
