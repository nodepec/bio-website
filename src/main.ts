import { createBoot } from './boot.ts';
import { createCat } from './cat.ts';
import type { Action, Route } from './commands.ts';
import { allProjects, links, linksOf, site } from './content.ts';
import { $, preferences, setText, toast } from './dom.ts';
import { puzzles } from './flags.ts';
import { createDecoder } from './hero.ts';
import { createMatrix } from './matrix.ts';
import { createMotion } from './motion.ts';
import { createNav } from './nav.ts';
import { registerOffline } from './offline.ts';
import { createPalette, type PaletteItem } from './palette.ts';
import { createRouter, routeFromHash } from './router.ts';
import { createShell } from './shell.ts';

const startedAt = Date.now();
const keyboardFirst = matchMedia('(min-width: 900px) and (pointer: fine)');
const motion = createMotion();
const nav = createNav();
const animate = () => motion.on;

const solved = new Set((preferences.get('flags') ?? '').split(',').filter(Boolean).map(Number).filter(index => index in puzzles));
const showFlagCount = () => setText($('#flag-count'), `${solved.size}/${puzzles.length} flags`);

const cat = createCat($<HTMLCanvasElement>('#cat'), { animate });
const matrix = createMatrix($<HTMLCanvasElement>('#matrix-canvas'), () => cat.cover('matrix', false));
const title = createDecoder($('h1'), animate);
// Turned off, what is moving stops at once. Turned on, it starts again.
motion.onChange(() => cat.sync());

const router = createRouter(route => {
  document.title = route === 'home' ? site.title : `${route} / ${site.title}`;
  // What the bar shows in place of the page names where they are folded into the menu.
  setText($('#here'), route);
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
    case 'effects': motion.set(action.enabled); break;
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

const shell = createShell(() => ({ effects: motion.on, startedAt, solved, get }), handle, covers => {
  $('#workspace').inert = covers;
  cat.cover('shell', covers);
});
const visitPage = (route: Route) => { shell.close(); router.navigate(route); };

const boot = createBoot({
  animate,
  onOpen() { matrix.stop(); palette.close(); cat.sleep(); },
  // Straight to the prompt where there is a keyboard, unless the shell was put away. Then to the page.
  onClose() { cat.wake(); title.play(); if (keyboardFirst.matches && !shell.away) shell.focus(); else $('#workspace').focus({ preventScroll: true }); },
});

const needsArguments = new Set(['cd', 'cat', 'grep', 'head', 'tail', 'wc', 'base64', 'xxd', 'rot13', 'xor', 'rev', 'sha256sum', 'open', 'curl', 'submit', 'hint', 'echo', 'effects']);
const paletteItems: PaletteItem[] = [
  { title: 'Home', detail: 'page', select: () => visitPage('home') },
  { title: 'Projects', detail: 'page', keywords: 'work', select: () => visitPage('projects') },
  { title: 'About', detail: 'page', keywords: 'skills links contact', select: () => visitPage('about') },
  { title: 'The Challenges', detail: 'page', keywords: 'play ctf ciphers', select: () => visit('/challenges/') },
  { title: 'Writeups', detail: 'page', keywords: 'pecan coins solutions', select: () => visit('/writeups/') },
  // Each project by what there is to do with it: read about it, try it, read its code.
  ...allProjects.flatMap(item => linksOf(item).filter(link => link.kind !== 'open').map(link => ({ title: `${item.name}: ${link.label.toLowerCase()}`, detail: link.kind === 'about' ? 'page' : 'new tab', keywords: `project ${item.made}`, select: () => visit(link.href) }))),
  ...links.map(link => ({ title: link.label, detail: link.detail, keywords: 'link', select: () => visit(link.href) })),
  { title: 'Turn effects on or off', detail: 'animations', keywords: 'motion toggle accessibility', select: () => motion.set(!motion.on) },
  { title: 'Show or hide the shell', detail: 'layout', keywords: 'terminal focus wide close open', select: () => { if (shell.away) shell.focus(); else shell.setAway(true); } },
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
$('#palette-open').addEventListener('click', () => { nav.close(); palette.open(); });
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


// A light that follows the pointer over the feature card. CSS does the drawing from two custom properties.
const feature = document.querySelector<HTMLElement>('.feature');
feature?.addEventListener('pointermove', event => {
  if (!motion.on || event.pointerType !== 'mouse') return;
  const box = feature.getBoundingClientRect();
  feature.style.setProperty('--mx', `${event.clientX - box.left}px`);
  feature.style.setProperty('--my', `${event.clientY - box.top}px`);
}, { passive: true });

const clock = new Intl.DateTimeFormat('en-AU', { timeZone: 'Australia/Perth', hour: '2-digit', minute: '2-digit', hour12: false });
const tellTime = () => setText($('#perth-time'), clock.format());
tellTime();
setInterval(tellTime, 5000);

if (/Mac|iPhone|iPad/.test(navigator.userAgent)) $('#palette-open kbd').textContent = '⌘ k';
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
