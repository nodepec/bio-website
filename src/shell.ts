import { complete, execute, type Action, type CommandContext, type Route } from './commands.ts';
import { $, setText } from './dom.ts';

const MAX_ENTRIES = 60;
const MAX_HISTORY = 100;

export type ShellContext = Omit<CommandContext, 'now' | 'history'>;

/** The interactive prompt: history, completion, and literal (never HTML) output. */
export function createShell(context: () => ShellContext, onAction: (action: Action) => void) {
  const form = $<HTMLFormElement>('#command-form');
  const input = $<HTMLInputElement>('#command-input');
  const log = $('#console-log');
  const path = $('#command-path');
  const history: string[] = [];
  let cursor = 0;
  let draft = '';

  function print(command: string, text: string, error = false) {
    const entry = document.createElement('div');
    entry.className = 'command-entry';
    const echo = entry.appendChild(document.createElement('div'));
    echo.className = 'command-echo';
    echo.textContent = `guest:${path.textContent}$ ${command}`;
    if (text) {
      const output = entry.appendChild(document.createElement('pre'));
      output.className = error ? 'command-result error' : 'command-result';
      output.textContent = text;
    }
    log.append(entry);
    // Bound the DOM as well as command history during long sessions.
    while (log.childElementCount > MAX_ENTRIES) log.firstElementChild!.remove();
    log.scrollTop = log.scrollHeight;
  }

  function clear() { log.replaceChildren(); }

  function run(raw: string) {
    const command = raw.trim().slice(0, 500);
    if (!command) return;
    if (history.at(-1) !== command) history.push(command);
    if (history.length > MAX_HISTORY) history.shift();
    cursor = history.length;
    draft = '';
    const result = execute(command, { ...context(), now: Date.now(), history });
    if (result.action?.type === 'clear') { clear(); return; }
    print(command, result.text, result.error);
    if (result.action) onAction(result.action);
  }

  function recall(step: number) {
    if (cursor === history.length) draft = input.value;
    cursor = Math.max(0, Math.min(history.length, cursor + step));
    input.value = cursor === history.length ? draft : history[cursor] ?? '';
    input.setSelectionRange(input.value.length, input.value.length);
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    const raw = input.value;
    input.value = '';
    run(raw);
  });

  input.addEventListener('keydown', event => {
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      recall(event.key === 'ArrowUp' ? -1 : 1);
    } else if (event.key === 'Tab' && !event.shiftKey && input.value.trim()) {
      const matches = complete(input.value);
      if (!matches.length) return;
      event.preventDefault();
      if (matches.length === 1) input.value = `${matches[0]} `;
      else print(input.value, matches.join('  '));
    } else if (event.key === 'Escape') {
      input.value = '';
      input.blur();
    } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'l') {
      event.preventDefault();
      clear();
    }
  });

  return {
    run,
    clear,
    focus() { input.focus({ preventScroll: true }); },
    setRoute(route: Route) { setText(path, route === 'profile' ? '~' : `~/${route}`); },
  };
}
