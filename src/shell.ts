import { decode } from './bytes.ts';
import { commandList, complete, execute, type Action, type Context, type Span } from './commands.ts';
import { $, preferences, setText } from './dom.ts';
import { displayPath, HOME } from './files.ts';

const MAX_ENTRIES = 60;
const MAX_HISTORY = 100;

type ShellState = Omit<Context, 'cwd' | 'now' | 'history'>;

/**
 * The prompt: history, completion, inline suggestions, and output built as text nodes (never HTML).
 * `onCover` hears when the shell starts or stops covering the page, which it does as a sheet on phones.
 *
 * Beside the page, on wide screens, the shell can be put away so the page has the whole window. That is only
 * hidden, never emptied, so what was typed and printed is there when it comes back. The choice is remembered,
 * and it is a wide-screen choice: the sheet on phones opens and closes as it always did.
 */
export function createShell(state: () => ShellState, onAction: (action: Action) => void, onCover: (covers: boolean) => void) {
  const app = $('#app');
  const shell = $('#shell');
  const reopen = $<HTMLButtonElement>('#shell-show');
  const input = $<HTMLInputElement>('#command');
  const ghost = $('#ghost');
  const log = $('#shell-log');
  const prompt = $('#cwd');
  const toggle = $<HTMLButtonElement>('#shell-toggle');
  // On phones the open shell is a sheet over the page, so it also closes.
  const compact = matchMedia('(max-width: 899px)');
  const history: string[] = [];
  let cwd = HOME;
  let cursor = 0;
  let draft = '';
  let suggestion = '';
  let queue = Promise.resolve();
  let away = preferences.get('shell') === 'away';

  function setOpen(open: boolean) {
    shell.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
    onCover(open && compact.matches);
    if (open) log.scrollTop = log.scrollHeight;
  }

  /** Put the sheet away to show the page behind it. Beside the page, on wide screens, the shell stays as it is. */
  function close() {
    if (!compact.matches || !shell.classList.contains('open')) return;
    if (document.activeElement instanceof HTMLElement && shell.contains(document.activeElement)) document.activeElement.blur();
    setOpen(false);
  }

  /** On wide screens the shell is open unless it was put away, and its title is only a title. */
  function fit() {
    const beside = !compact.matches;
    toggle.disabled = beside;
    app.classList.toggle('focus', beside && away);
    reopen.hidden = !(beside && away);
    setOpen(beside && !away);
  }

  /** Put the shell away, or bring it back, on wide screens. */
  function setAway(value: boolean) {
    if (compact.matches || value === away) return;
    away = value;
    preferences.set('shell', value ? 'away' : 'beside');
    fit();
  }

  /** The prompt, ready to type in. Brings the shell back first if it was put away. */
  function focus() {
    setAway(false);
    input.focus({ preventScroll: true });
  }

  /** Plain text, with web addresses as links. */
  function appendText(parent: HTMLElement, text: string) {
    for (const part of text.split(/(https:\/\/[^\s"'<>]+)/)) {
      if (!part.startsWith('https://')) { parent.append(part); continue; }
      const link = document.createElement('a');
      link.href = link.textContent = part;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      parent.append(link);
    }
  }

  function appendSpan(parent: HTMLElement, { text, tone, run: command }: Span) {
    const node = document.createElement(command ? 'button' : 'span');
    if (command) { (node as HTMLButtonElement).type = 'button'; node.dataset.command = command; }
    if (tone) node.className = tone;
    node.textContent = text;
    parent.append(node);
  }

  function print(command: string, body?: (output: HTMLElement) => void, error = false) {
    const entry = document.createElement('div');
    entry.className = 'entry';
    const typed = entry.appendChild(document.createElement('div'));
    typed.className = 'typed';
    typed.append(`${displayPath(cwd)} $ `);
    typed.appendChild(document.createElement('b')).textContent = command;
    if (body) {
      const output = entry.appendChild(document.createElement('pre'));
      if (error) output.className = 'error';
      body(output);
    }
    log.append(entry);
    // Bound the page during long sessions.
    while (log.childElementCount > MAX_ENTRIES) log.firstElementChild!.remove();
    log.scrollTop = log.scrollHeight;
  }

  function clear() { log.replaceChildren(); }

  async function perform(command: string) {
    const { bytes, spans, error, actions } = await execute(command, { ...state(), cwd, now: Date.now(), history });
    const text = decode(bytes).replace(/\n$/, '');
    if (!actions.some(action => action.type === 'clear')) {
      print(command, error ? output => output.append(error)
        : spans ? output => spans.forEach(span => appendSpan(output, span))
        : text ? output => appendText(output, text) : undefined, !!error);
    }
    // Asked to open a page: show it. Changing folder also turns the page behind, but the visitor is still typing.
    if (actions.some(action => action.type === 'navigate') && !actions.some(action => action.type === 'cwd')) close();
    for (const action of actions) {
      if (action.type === 'cwd') { cwd = action.path; setText(prompt, displayPath(cwd)); }
      else if (action.type === 'clear') clear();
      else onAction(action);
    }
  }

  function run(raw: string, { quiet = false } = {}) {
    const command = raw.trim().slice(0, 500);
    if (!command) return;
    if (!quiet) {
      if (history.at(-1) !== command) history.push(command);
      if (history.length > MAX_HISTORY) history.shift();
      cursor = history.length;
      draft = '';
      // Output nobody can see is no use, so a command brings the shell back.
      setAway(false);
      setOpen(true);
    }
    // Commands may be asynchronous, so they take turns.
    queue = queue.then(() => perform(command)).catch((error: unknown) => { console.error(error); });
  }

  function setInput(value: string) {
    input.value = value;
    input.setSelectionRange(value.length, value.length);
    suggest();
  }

  /** The most recent matching command, else the only possible completion, shown dimmed after the caret. */
  function suggest() {
    const value = input.value;
    const matches = value.trim() ? complete(value, cwd) : [];
    suggestion = !value.trim() ? '' : history.findLast(entry => entry.startsWith(value) && entry !== value) ?? (matches.length === 1 && matches[0] !== value ? matches[0]! : '');
    const typed = document.createElement('i');
    typed.textContent = value;
    ghost.replaceChildren(typed, suggestion.slice(value.length));
  }

  function recall(step: number) {
    if (cursor === history.length) draft = input.value;
    cursor = Math.max(0, Math.min(history.length, cursor + step));
    setInput(cursor === history.length ? draft : history[cursor] ?? '');
  }

  function completeWord() {
    const matches = complete(input.value, cwd);
    if (!matches.length) return;
    // Fill in as much as the options share, then list them.
    let shared = matches[0]!;
    for (const match of matches) while (!match.startsWith(shared)) shared = shared.slice(0, -1);
    if (matches.length === 1) setInput(shared.endsWith('/') ? shared : `${shared} `);
    else if (shared.length > input.value.length) setInput(shared);
    else print(input.value, output => output.append(matches.map(match => match.slice(match.lastIndexOf(' ') + 1)).join('  ')));
  }

  $('#prompt').addEventListener('submit', event => {
    event.preventDefault();
    const raw = input.value;
    setInput('');
    run(raw);
  });
  input.addEventListener('input', suggest);
  input.addEventListener('focus', () => setOpen(true));
  input.addEventListener('keydown', event => {
    const control = event.ctrlKey || event.metaKey;
    const atEnd = input.selectionStart === input.value.length;
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') { event.preventDefault(); recall(event.key === 'ArrowUp' ? -1 : 1); }
    else if (event.key === 'ArrowRight' && suggestion && atEnd) { event.preventDefault(); setInput(suggestion); }
    else if (event.key === 'Tab' && !event.shiftKey && input.value.trim()) { event.preventDefault(); completeWord(); }
    else if (event.key === 'Escape') { setInput(''); input.blur(); close(); }
    else if (control && event.key.toLowerCase() === 'l') { event.preventDefault(); clear(); }
    else if (event.ctrlKey && event.key.toLowerCase() === 'c' && input.selectionStart === input.selectionEnd) { print(`${input.value}^C`); setInput(''); }
  });
  toggle.addEventListener('click', () => setOpen(!shell.classList.contains('open')));
  // One button for both: it closes the sheet on a phone, and puts the shell away beside the page.
  $('#shell-close').addEventListener('click', () => {
    if (compact.matches) { close(); toggle.focus(); }
    else { setAway(true); reopen.focus(); }
  });
  reopen.addEventListener('click', focus);
  compact.addEventListener('change', fit);
  fit();

  return { run, close, focus, setAway, get away() { return away && !compact.matches; }, commands: commandList };
}
