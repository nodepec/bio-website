import { createCat } from '../src/cat.ts';
import { $, pageTransitions, preferences, setText, toast } from '../src/dom.ts';
import { registerWorker } from '../src/offline.ts';
import { isTheme, themeColors } from '../src/theme.ts';
import { cases } from './data.js';
import { decode, methods } from './lib/ciphers.js';
import { STORAGE_KEY, emptyState, normaliseState, parseRoute, keyFor, notebookMarkdown, recordInfo, navigationTitle } from './lib/workspace.js';

const root = document.documentElement;
const workspace = $('#workspace');
const workbench = $('#workbench');
const notebook = $('#notebook');
const compact = matchMedia('(max-width: 899px)');

/** Build an element. Strings go in as text, so nothing here is ever read as HTML. */
function build(tag, attributes, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) if (value) node.setAttribute(name, value);
  node.append(...children.flat().filter(Boolean));
  return node;
}
// The stories are written in HTML. These exact texts are the only ones the page will read as HTML.
const stories = new Set(cases.flatMap(file => file.chapters.flatMap(record => [record.body, ...record.hints])));
const rules = { createHTML(html) { if (!stories.has(html)) throw new TypeError('Only the case files are read as HTML.'); return html; } };
const caseFiles = window.trustedTypes?.createPolicy('case-files', rules) ?? rules;

const linkTo = (file, record) => `#/case/${file.id}/${record.id}`;
const isReviewed = (file, record) => state.reviewed.includes(keyFor(file.id, record.id));
const countReviewed = file => file.chapters.filter(record => isReviewed(file, record)).length;

let state = emptyState();
let canSave = true;
let active = null;
let saveTimer;
let dirty = false; // Typed, not saved yet.
function load() {
  try { state = normaliseState(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')); } catch { canSave = false; }
}
load();
const activeKey = () => active && keyFor(active.file.id, active.chapter.id);

function save() {
  clearTimeout(saveTimer);
  dirty = false;
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); canSave = true; } catch { canSave = false; }
  showSaved();
}
function showSaved() { setText($('#note-status'), canSave ? 'saved in this browser' : 'can’t save here, export to keep'); }

/* Colours and motion are the site's own settings, shared with the home page. */
let theme = 'blue';
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let effects = !reducedMotion.matches;
// One in the top bar, and one at the foot of the case list for phones, where the bar has no room.
const effectsButtons = document.querySelectorAll('.effects');
const cat = createCat($('#cat'), {
  animate: () => effects,
  colors: () => themeColors[theme],
  message: `${cases.map(file => `${file.title}. ${file.subtitle}`).join('  //  ').toLowerCase()}  //  `,
});

function setEffects(value) {
  effects = value;
  root.dataset.motion = value ? 'on' : 'off';
  for (const button of effectsButtons) {
    setText(button.querySelector('span'), value ? 'on' : 'off');
    button.setAttribute('aria-pressed', String(value));
  }
  cat.sync();
}
function restoreSettings() {
  const saved = preferences.get('theme');
  theme = isTheme(saved) ? saved : 'blue';
  root.dataset.theme = theme;
  cat.recolor();
  const savedEffects = preferences.get('effects');
  setEffects(savedEffects ? savedEffects === 'true' : !reducedMotion.matches);
}
for (const button of effectsButtons) button.addEventListener('click', () => { setEffects(!effects); preferences.set('effects', String(effects)); });
reducedMotion.addEventListener('change', () => { if (!preferences.get('effects')) setEffects(!reducedMotion.matches); });
pageTransitions(() => effects);

async function copy(text, message) {
  try { await navigator.clipboard.writeText(text); toast(message); }
  catch { toast('The clipboard is blocked. Select the text and copy it.'); }
}

/* Case list */
function renderOverview() {
  const last = state.last && parseRoute(`#/case/${state.last}`);
  const lead = last ? last.file : cases[0];
  $('#start').href = last ? linkTo(last.file, last.chapter) : linkTo(cases[0], cases[0].chapters[0]);
  $('#start').textContent = last ? `Continue: ${last.chapter.title}` : 'Open the first case';
  $('#cases').replaceChildren(...cases.map(file => build('section', { class: file === lead ? 'case lead-case' : 'case' },
    build('div', {},
      build('h2', {}, build('a', { href: linkTo(file, file.chapters[0]) }, file.title), file.status === 'preview' && [' ', build('small', {}, 'preview')]),
      build('p', {}, file.subtitle)),
    build('div', { class: 'progress' },
      build('div', { class: 'bars', 'aria-hidden': 'true' }, file.chapters.map(record => build('a', {
        tabindex: '-1', href: linkTo(file, record), title: navigationTitle(record), class: isReviewed(file, record) && 'done',
      }))),
      build('p', {}, `${countReviewed(file)} of ${file.chapters.length} reviewed`)))));
}

/* Record reader */
const contents = $('#contents');
let closeContents = () => contents.hidePopover(); // Does nothing when it is not open.
// Popovers came with Safari 17. Without them the list would always be open on a phone, so there it opens in a dialog.
if (!('popover' in HTMLElement.prototype)) {
  const dialog = build('dialog', { class: 'contents-dialog', 'aria-label': 'Records in this case' });
  contents.removeAttribute('popover');
  document.body.append(dialog);
  $('.contents-open').addEventListener('click', () => { dialog.append(contents); dialog.showModal(); });
  // The list fills the dialog, so a click on the dialog itself is a click beside the list.
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => $('#record').prepend(contents));
  closeContents = () => dialog.close();
}
function renderContents() {
  const { file, chapter } = active;
  contents.replaceChildren(build('h2', {}, file.title), build('ol', {}, file.chapters.map(record => {
    const { number, label } = recordInfo(record);
    return build('li', {}, build('a', { href: linkTo(file, record), 'aria-current': record === chapter && 'page' },
      build('span', { class: 'marker', 'aria-hidden': 'true' }, String(number ?? '·')),
      build('span', {},
        number && build('span', { class: 'sr-only' }, `${label}: `),
        record.title,
        !number && [' ', build('small', {}, label.toLowerCase())]),
      isReviewed(file, record) && build('span', { class: 'tick' }, '✓', build('span', { class: 'sr-only' }, ' reviewed'))));
  })));
}

/** Turn each quoted cipher into an exhibit that can be copied or sent to the tools. */
function presentExhibits(story) {
  story.querySelectorAll('pre, blockquote').forEach((element, index, all) => {
    const lines = [...element.querySelectorAll('.line')].map(line => line.textContent.trim());
    const text = lines.length ? lines.join('\n')
      : element.tagName === 'PRE' ? element.textContent.split('\n').map(line => line.trim()).join('\n').trim()
      : element.textContent.replace(/\s+/g, ' ').trim();
    const name = all.length > 1 ? `Exhibit ${index + 1}` : 'Exhibit';
    const button = (label, action) => {
      const node = document.createElement('button');
      node.type = 'button';
      node.textContent = label;
      node.setAttribute('aria-label', `${label}: ${name.toLowerCase()}`);
      node.addEventListener('click', action);
      return node;
    };
    const figure = document.createElement('figure');
    const caption = document.createElement('figcaption');
    const title = document.createElement('span');
    title.textContent = name;
    figure.className = 'exhibit';
    caption.append(title, button('copy', () => { void copy(text, `${name} copied.`); }), button('open in tools', () => {
      $('#tool-input').value = text;
      runTool();
      openWorkbench('tools');
    }));
    element.textContent = text;
    element.replaceWith(figure);
    figure.append(element, caption);
  });
  for (const paragraph of story.querySelectorAll('p')) {
    if (paragraph.textContent.trim() !== 'https://github.com/nodepec') continue;
    const link = document.createElement('a');
    Object.assign(link, { href: 'https://github.com/nodepec', target: '_blank', rel: 'noopener noreferrer', textContent: 'github.com/nodepec' });
    paragraph.replaceChildren(link);
  }
}

function renderHints() {
  const { hints } = active.chapter;
  const shown = state.hints[activeKey()] ?? 0;
  $('#hints').hidden = !hints.length;
  $('#hint-list').replaceChildren(...hints.slice(0, shown).map(hint => {
    const item = build('li', {});
    item.innerHTML = caseFiles.createHTML(hint);
    return item;
  }));
  $('#reveal-hint').hidden = shown >= hints.length;
  $('#reveal-hint').textContent = `Reveal hint ${shown + 1} of ${hints.length}`;
}

function renderReview() {
  const reviewed = state.reviewed.includes(activeKey());
  $('#review-toggle').setAttribute('aria-pressed', String(reviewed));
  $('#review-toggle').textContent = reviewed ? 'Reviewed' : 'Mark as reviewed';
}

function renderRecord() {
  const { file, chapter } = active;
  const info = recordInfo(chapter);
  const position = file.chapters.indexOf(chapter);
  $('#record-trail').textContent = [...new Set([file.title, info.label, info.category])].filter(part => part !== 'Case chapter').join(' / ').toLowerCase();
  $('#record-position').textContent = `${position + 1} of ${file.chapters.length}`;
  $('#record-title').textContent = chapter.title;
  $('#story').innerHTML = caseFiles.createHTML(chapter.body);
  presentExhibits($('#story'));
  renderContents();
  renderHints();
  renderReview();
  for (const [id, record] of [['previous', file.chapters[position - 1]], ['next', file.chapters[position + 1]]]) {
    $(`#${id}`).href = record ? linkTo(file, record) : '#/';
    $(`#${id}-title`).textContent = record ? record.title : 'All cases';
  }
}

$('#reveal-hint').addEventListener('click', () => {
  state.hints[activeKey()] = Math.min(active.chapter.hints.length, (state.hints[activeKey()] ?? 0) + 1);
  renderHints();
  save();
});
$('#review-toggle').addEventListener('click', () => {
  const key = activeKey();
  state.reviewed = state.reviewed.includes(key) ? state.reviewed.filter(item => item !== key) : [...state.reviewed, key];
  renderReview();
  renderContents();
  save();
});

/* Workbench: the blue panel beside the page, or a sheet below it on small screens. */
function selectPanel(name) {
  for (const id of ['notes', 'tools']) {
    $(`#${id}-tab`).setAttribute('aria-selected', String(id === name));
    $(`#${id}-tab`).tabIndex = id === name ? 0 : -1;
    $(`#${id}-panel`).hidden = id !== name;
  }
}
function setOpen(open) {
  workbench.classList.toggle('open', open);
  // As a sheet it covers the page, which then is out of reach and needs no drawing.
  const covers = open && compact.matches;
  workspace.inert = covers;
  cat.cover('workbench', covers);
}
/** Put the sheet away and leave focus on the tab that opens it again. */
function closeSheet() {
  setOpen(false);
  $('.bench-tabs [aria-selected="true"]').focus();
}
function openWorkbench(name) {
  selectPanel(name);
  setOpen(true);
  if (name === 'tools') $('#methods input:checked').focus({ preventScroll: true });
  else if (active) notebook.focus({ preventScroll: true });
}
for (const id of ['notes', 'tools']) $(`#${id}-tab`).addEventListener('click', () => { selectPanel(id); setOpen(true); });
$('.bench-tabs').addEventListener('keydown', event => {
  const target = { ArrowLeft: 'notes', Home: 'notes', ArrowRight: 'tools', End: 'tools' }[event.key];
  if (!target) return;
  event.preventDefault();
  selectPanel(target);
  $(`#${target}-tab`).focus();
});
$('#workbench-close').addEventListener('click', closeSheet);
compact.addEventListener('change', () => setOpen(false));
// The bar stays in reach above the sheet, and this page's own tab may lead to where the page already is.
$('.tab[aria-current]').addEventListener('click', () => setOpen(false));
document.addEventListener('keydown', event => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'j') { event.preventDefault(); openWorkbench('notes'); }
  if (event.key === 'Escape' && compact.matches && workbench.classList.contains('open')) closeSheet();
});

function renderNotebook() {
  $('#note-page').hidden = !active;
  $('#note-index').hidden = Boolean(active);
  if (active) {
    $('#note-title').textContent = active.chapter.title;
    notebook.value = state.notes[activeKey()] ?? '';
    return;
  }
  const written = cases.flatMap(file => file.chapters.filter(record => state.notes[keyFor(file.id, record.id)]?.trim()).map(record => ({ file, record })));
  $('#note-intro').textContent = written.length ? 'Your notes so far.' : 'Every record has its own page here. Open one and start writing. Nothing you write leaves this browser.';
  $('#note-list').replaceChildren(...written.map(({ file, record }) => build('li', {},
    build('a', { href: linkTo(file, record) }, record.title),
    build('p', {}, state.notes[keyFor(file.id, record.id)].trim().slice(0, 140)))));
}
notebook.addEventListener('input', () => {
  state.notes[activeKey()] = notebook.value.slice(0, 12000);
  dirty = true;
  setText($('#note-status'), 'saving');
  clearTimeout(saveTimer);
  saveTimer = setTimeout(save, 300);
});
window.addEventListener('pagehide', () => { if (dirty) save(); });

$('#export-notes').addEventListener('click', () => {
  save();
  const url = URL.createObjectURL(new Blob([notebookMarkdown(state)], { type: 'text/markdown;charset=utf-8' }));
  const link = Object.assign(document.createElement('a'), { href: url, download: 'the-challenges-notebook.md' });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  toast('Notebook exported.');
});

/* Cipher tools */
const parameters = {
  caesar: { label: 'Shift', value: '13', mode: 'numeric' },
  vigenere: { label: 'Key', value: '', mode: 'text' },
  railfence: { label: 'Rails, 2 to 12', value: '3', mode: 'numeric' },
};
$('#methods').append(...Object.entries(methods).map(([id, { label }], index) => build('label', {},
  build('input', { type: 'radio', name: 'method', value: id, checked: !index && 'checked' }),
  build('span', {}, label.replace(' decrypt', '').replace(' → text', '')))));
const method = () => $('#methods input:checked').value;

function runTool() {
  const text = $('#tool-input').value;
  const needsKey = method() === 'vigenere' && !$('#parameter').value.trim();
  let output = '';
  let problem = '';
  if (text.trim() && !needsKey) try { output = decode(method(), text, $('#parameter').value); } catch (error) { problem = error.message; }
  $('#tool-output').value = output;
  $('#tool-output').placeholder = needsKey ? 'Enter a key to see the result.' : '';
  setText($('#tool-error'), problem);
}
function chooseMethod() {
  const parameter = parameters[method()];
  $('#method-about').textContent = methods[method()].detail;
  $('#parameter-field').hidden = !parameter;
  if (parameter) {
    $('#parameter-label').textContent = parameter.label;
    $('#parameter').value = parameter.value;
    $('#parameter').inputMode = parameter.mode;
  }
  runTool();
}
$('#methods').addEventListener('change', chooseMethod);
$('#parameter').addEventListener('input', runTool);
$('#tool-input').addEventListener('input', runTool);
$('#copy-output').addEventListener('click', () => {
  const text = $('#tool-output').value;
  if (text) void copy(text, 'Result copied.'); else toast('There is no result to copy yet.');
});

/* Pages */
function render() {
  if (dirty) save();
  active = parseRoute(location.hash);
  $('#overview').hidden = Boolean(active);
  $('#record').hidden = !active;
  document.title = active ? `${recordInfo(active.chapter).title} / The Challenges` : 'The Challenges / nodepec';
  if (active) renderRecord(); else renderOverview();
  renderNotebook();
  // Only a record opened is worth remembering. Merely loading the page writes nothing.
  if (active && state.last !== activeKey()) { state.last = activeKey(); save(); } else showSaved();
  cat.show(!active);
  closeContents();
  workspace.scrollTop = 0;
}
/** Pick up what another tab saved, so that this one never writes older notes over it. */
function refresh() {
  const draft = dirty && active ? notebook.value : undefined;
  load();
  // What is being typed here is newer than anything saved elsewhere.
  if (draft !== undefined) state.notes[activeKey()] = draft;
  if (active) { renderContents(); renderHints(); renderReview(); } else renderOverview();
  renderNotebook();
}
window.addEventListener('storage', event => { if (event.key === STORAGE_KEY) refresh(); });
// Coming Back to this page, or arriving on one the browser prepared early: catch up with what changed since.
function catchUp() { restoreSettings(); refresh(); }
window.addEventListener('pageshow', event => { if (event.persisted) catchUp(); });
if (document.prerendering) document.addEventListener('prerenderingchange', catchUp, { once: true });
window.addEventListener('hashchange', () => { setOpen(false); render(); (active ? $('#reader') : workspace).focus({ preventScroll: true }); });
// The skip link must not count as a page.
$('.skip-link').addEventListener('click', event => { event.preventDefault(); workspace.focus({ preventScroll: true }); });

restoreSettings();
chooseMethod();
render();
// Nothing to write about yet on the case list, so start with the tools.
selectPanel(active ? 'notes' : 'tools');
document.body.classList.remove('starting');

// Saves the site for offline use. A page already open is never reloaded for a new version, so notes are safe.
if (import.meta.env.PROD && 'serviceWorker' in navigator) registerWorker().catch(() => {});
