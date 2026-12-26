import { decode, encode, fromBase64, fromHex, fromHexDump, hexDump, rotate, sha256, toBase64, toHex, xor, type Bytes } from './bytes.ts';
import { cat as asciiCat, featured, links, profile, projects, site } from './content.ts';
import { displayPath, expand, HOME, lookup, pathMatches, resolvePath, type DirNode } from './files.ts';
import { check, puzzles } from './flags.ts';
import { isTheme } from './theme.ts';

export const routes = ['home', 'projects', 'about'] as const;
export type Route = typeof routes[number];
export const themes = ['blue', 'cobalt', 'ice'] as const;
export type Theme = typeof themes[number];

export const isRoute = (value: string): value is Route => (routes as readonly string[]).includes(value);

export type Action =
  | { type: 'navigate'; route: Route }
  | { type: 'cwd'; path: string }
  | { type: 'theme'; theme: Theme }
  | { type: 'effects'; enabled: boolean }
  | { type: 'visit'; href: string }
  | { type: 'solve'; index: number }
  | { type: 'clear' | 'matrix' | 'boot' | 'pet' };

/** A styled piece of output. `run` makes it clickable. */
export interface Span { text: string; tone?: 'dir' | 'dim' | 'accent'; run?: string }

export interface Result { bytes: Bytes; spans?: Span[]; error?: string; actions: Action[] }

export interface Context {
  cwd: string;
  theme: Theme;
  effects: boolean;
  startedAt: number;
  now: number;
  history: readonly string[];
  solved: ReadonlySet<number>;
  /** Same-origin GET, injected so this module stays free of browser APIs. */
  get: (path: string) => Promise<string>;
}

interface Output { text?: string; bytes?: Bytes; spans?: Span[]; actions?: Action[] }
interface Call { args: string[]; input: Bytes | undefined; context: Context }
const groups = ['files', 'decode', 'site', 'flags', 'shell'] as const;
interface Command { group: typeof groups[number]; usage: string; about: string; complete?: 'path' | readonly string[]; run: (call: Call) => Output | Promise<Output> }

const fail = (message: string): never => { throw new Error(message); };
const usage = (name: string): never => fail(`usage: ${commands.get(name)!.usage}`);
const trimEnd = (text: string) => text.replace(/\n$/, '');
const linesOf = (bytes: Bytes) => trimEnd(decode(bytes)).split('\n');

export function formatUptime(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  return `${hours ? `${hours}h ` : ''}${minutes}m ${seconds % 60}s`;
}

function readFile(path: string, cwd: string): Bytes {
  const node = lookup(path, cwd) ?? fail(`${path}: no such file or directory`);
  return node.kind === 'file' ? node.data : fail(`${path}: is a directory`);
}

function concat(parts: Bytes[]): Bytes {
  const joined = new Uint8Array(parts.reduce((total, part) => total + part.length, 0));
  let at = 0;
  for (const part of parts) { joined.set(part, at); at += part.length; }
  return joined;
}

/** Files named in the arguments, otherwise whatever was piped in. */
function source(name: string, paths: string[], { input, context }: Call): Bytes {
  if (!paths.length) return input ?? usage(name);
  return concat(paths.flatMap(path => expand(path, context.cwd)).map(path => readFile(path, context.cwd)));
}

/** Split leading single-letter flags from the rest: -la equals -l -a. */
function options(name: string, args: string[], allowed: string): { flags: Set<string>; rest: string[] } {
  const flags = new Set<string>();
  let at = 0;
  for (; at < args.length && /^-[a-z]+$/i.test(args[at]!); at++) {
    for (const letter of args[at]!.slice(1)) { if (allowed.includes(letter)) flags.add(letter); else fail(`unknown option -${letter}\nusage: ${commands.get(name)!.usage}`); }
  }
  return { flags, rest: args.slice(at) };
}

/** `-n 5` style count, for head and tail. */
function lineCount(name: string, args: string[]): { count: number; rest: string[] } {
  if (args[0] !== '-n') return { count: 10, rest: args };
  const count = Number(args[1]);
  return Number.isInteger(count) && count >= 0 ? { count, rest: args.slice(2) } : usage(name);
}

const entrySpan = (name: string, isDir: boolean, path: string): Span =>
  isDir ? { text: `${name}/`, tone: 'dir', run: `cd ${path}` } : { text: name, run: `cat ${path}` };

function listFolder(node: DirNode, folder: string, all: boolean, long: boolean): Output {
  const entries = [...node.entries].filter(([name]) => all || !name.startsWith('.'));
  const spans = entries.flatMap(([name, entry], index): Span[] => {
    const isDir = entry.kind === 'dir';
    const span = entrySpan(name, isDir, displayPath(`${folder}/${name}`));
    if (!long) return index ? [{ text: '  ' }, span] : [span];
    const size = isDir ? entry.entries.size : entry.data.length;
    return [{ text: `${index ? '\n' : ''}${isDir ? 'd' : '-'}r--r--r--  ${String(size).padStart(4)}  `, tone: 'dim' }, span];
  });
  const text = long ? spans.map(span => span.text).join('') : entries.map(([name, entry]) => entry.kind === 'dir' ? `${name}/` : name).join('\n');
  return { text, spans };
}

function tree(node: DirNode, folder: string, all: boolean, indent = ''): Span[] {
  const entries = [...node.entries].filter(([name]) => all || !name.startsWith('.'));
  return entries.flatMap(([name, entry], index): Span[] => {
    const last = index === entries.length - 1;
    const path = `${folder}/${name}`;
    return [
      { text: `\n${indent}${last ? '└─ ' : '├─ '}`, tone: 'dim' },
      entrySpan(name, entry.kind === 'dir', displayPath(path)),
      ...entry.kind === 'dir' ? tree(entry, path, all, `${indent}${last ? '   ' : '│  '}`) : [],
    ];
  });
}

const destinations: ReadonlyMap<string, string> = new Map([
  ...[featured, ...projects].map(item => [item.slug, item.links[0]!.href] as const),
  ...links.map(link => [link.label.toLowerCase(), link.href] as const),
]);

const pageOf = (path: string): Route | undefined => path === HOME ? 'home' : path === `${HOME}/projects` ? 'projects' : undefined;
const perthDate = new Intl.DateTimeFormat('en-AU', { timeZone: 'Australia/Perth', dateStyle: 'full', timeStyle: 'long' });

const commands: ReadonlyMap<string, Command> = new Map(Object.entries({
  ls: { group: 'files', usage: 'ls [-la] [folder]', about: 'list files, -a shows hidden ones', complete: 'path', run({ args, context }) {
    const { flags, rest } = options('ls', args, 'la');
    if (rest.length > 1) usage('ls');
    const path = rest[0] ?? '.';
    const node = lookup(path, context.cwd) ?? fail(`${path}: no such file or directory`);
    return node.kind === 'dir' ? listFolder(node, resolvePath(path, context.cwd), flags.has('a'), flags.has('l')) : { text: path };
  } },
  cd: { group: 'files', usage: 'cd [folder]', about: 'change folder', complete: 'path', run({ args, context }) {
    if (args.length > 1) usage('cd');
    const target = args[0] ?? '~';
    const node = lookup(target, context.cwd) ?? fail(`${target}: no such file or directory`);
    if (node.kind !== 'dir') fail(`${target}: not a directory`);
    const path = resolvePath(target, context.cwd);
    const route = pageOf(path);
    return { actions: [{ type: 'cwd', path }, ...route ? [{ type: 'navigate', route } as const] : []] };
  } },
  cat: { group: 'files', usage: 'cat <file>', about: 'print a file', complete: 'path', run: call => ({ bytes: source('cat', call.args, call) }) },
  tree: { group: 'files', usage: 'tree [-a] [folder]', about: 'show folders as a tree', complete: 'path', run({ args, context }) {
    const { flags, rest } = options('tree', args, 'a');
    const path = rest[0] ?? '.';
    const node = lookup(path, context.cwd) ?? fail(`${path}: no such file or directory`);
    if (node.kind !== 'dir') return fail(`${path}: not a directory`);
    const folder = resolvePath(path, context.cwd);
    const spans: Span[] = [{ text: displayPath(folder), tone: 'dir' }, ...tree(node, folder, flags.has('a'))];
    return { text: spans.map(span => span.text).join(''), spans };
  } },
  pwd: { group: 'files', usage: 'pwd', about: 'show the current folder', run: ({ context }) => ({ text: context.cwd }) },
  grep: { group: 'files', usage: 'grep [-i] <text> [file]', about: 'keep lines containing text', complete: 'path', run(call) {
    const { flags, rest } = options('grep', call.args, 'i');
    const [needle, ...paths] = rest;
    if (!needle) return usage('grep');
    const fold = (text: string) => flags.has('i') ? text.toLowerCase() : text;
    return { text: linesOf(source('grep', paths, call)).filter(line => fold(line).includes(fold(needle))).join('\n') };
  } },
  head: { group: 'files', usage: 'head [-n 10] [file]', about: 'first lines', complete: 'path', run(call) {
    const { count, rest } = lineCount('head', call.args);
    return { text: linesOf(source('head', rest, call)).slice(0, count).join('\n') };
  } },
  tail: { group: 'files', usage: 'tail [-n 10] [file]', about: 'last lines', complete: 'path', run(call) {
    const { count, rest } = lineCount('tail', call.args);
    return { text: count ? linesOf(source('tail', rest, call)).slice(-count).join('\n') : '' };
  } },
  wc: { group: 'files', usage: 'wc [file]', about: 'count lines, words and bytes', complete: 'path', run(call) {
    const bytes = source('wc', call.args, call);
    const text = decode(bytes);
    return { text: `${text.split('\n').length - 1} lines  ${text.split(/\s+/).filter(Boolean).length} words  ${bytes.length} bytes` };
  } },

  base64: { group: 'decode', usage: 'base64 [-d] [file]', about: 'encode, or decode with -d', complete: 'path', run(call) {
    const { flags, rest } = options('base64', call.args, 'd');
    const bytes = source('base64', rest, call);
    return flags.has('d') ? { bytes: fromBase64(decode(bytes)) } : { text: toBase64(bytes) };
  } },
  xxd: { group: 'decode', usage: 'xxd [-r] [-p] [file]', about: 'hex dump, -r reverses, -p is plain', complete: 'path', run(call) {
    const { flags, rest } = options('xxd', call.args, 'rp');
    const bytes = source('xxd', rest, call);
    if (flags.has('r')) return { bytes: (flags.has('p') ? fromHex : fromHexDump)(decode(bytes)) };
    return { text: flags.has('p') ? toHex(bytes) : hexDump(bytes) };
  } },
  rot13: { group: 'decode', usage: 'rot13 [-n shift] [file]', about: 'rotate letters, 13 by default', complete: 'path', run(call) {
    const custom = call.args[0] === '-n';
    const shift = custom ? Number(call.args[1]) : 13;
    if (!Number.isInteger(shift)) usage('rot13');
    return { text: rotate(decode(source('rot13', custom ? call.args.slice(2) : call.args, call)), shift) };
  } },
  xor: { group: 'decode', usage: 'xor <key> [file]', about: 'xor bytes with a repeating key', complete: 'path', run(call) {
    const [key, ...paths] = call.args;
    return key ? { bytes: xor(source('xor', paths, call), encode(key)) } : usage('xor');
  } },
  rev: { group: 'decode', usage: 'rev [file]', about: 'reverse each line', complete: 'path', run: call => ({ text: linesOf(source('rev', call.args, call)).map(line => [...line].reverse().join('')).join('\n') }) },
  sha256sum: { group: 'decode', usage: 'sha256sum [file]', about: 'SHA-256 digest', complete: 'path', run: async call => ({ text: await sha256(source('sha256sum', call.args, call)) }) },

  open: { group: 'site', usage: 'open <page | project | link>', about: 'open a page or a link', complete: [...routes, ...destinations.keys()], run({ args }) {
    const target = (args[0] ?? '').toLowerCase().replace(/^projects\/(?=.)/, '').replace(/\/$|\.(md|txt)$/, '');
    if (args.length !== 1) return usage('open');
    if (isRoute(target)) return { actions: [{ type: 'navigate', route: target }] };
    const href = destinations.get(target) ?? fail(`${args[0]}: nothing to open. Try: ${[...routes, ...destinations.keys()].join(', ')}`);
    return { text: href, actions: [{ type: 'visit', href }] };
  } },
  curl: { group: 'site', usage: 'curl </path>', about: 'fetch a file from this site', run: async ({ args, context }) => {
    const path = args[0] ?? '';
    if (args.length !== 1) return usage('curl');
    if (!onThisSite(path)) fail('only paths on this site work here, such as /robots.txt');
    return { text: await context.get(path) };
  } },
  whoami: { group: 'site', usage: 'whoami', about: 'who this is', run: () => ({ text: `${site.title}\n${profile.tagline}\nPerth, Australia. learning + building` }) },
  neofetch: { group: 'site', usage: 'neofetch', about: 'session overview', run({ context }) {
    const facts = ['nodepec@l33t.ing', '', `shell    browser, sandboxed`, `theme    ${context.theme}`, `uptime   ${formatUptime(context.now - context.startedAt)}`, `flags    ${context.solved.size}/${puzzles.length}`];
    return { text: [asciiCat, '', ...facts].join('\n') };
  } },
  date: { group: 'site', usage: 'date', about: 'the time in Perth', run: ({ context }) => ({ text: perthDate.format(context.now) }) },
  uptime: { group: 'site', usage: 'uptime', about: 'time since you arrived', run: ({ context }) => ({ text: formatUptime(context.now - context.startedAt) }) },
  theme: { group: 'site', usage: `theme <${themes.join(' | ')}>`, about: 'change the colours', complete: themes, run({ args: [name, ...extra], context }) {
    if (!name) return { text: `${context.theme}. Available: ${themes.join(', ')}` };
    return !extra.length && isTheme(name) ? { text: `theme set to ${name}`, actions: [{ type: 'theme', theme: name }] } : usage('theme');
  } },
  effects: { group: 'site', usage: 'effects <on | off>', about: 'turn motion on or off', complete: ['on', 'off'], run({ args: [state, ...extra], context }) {
    if (!state) return { text: `effects are ${context.effects ? 'on' : 'off'}` };
    if (extra.length || (state !== 'on' && state !== 'off')) return usage('effects');
    return { text: `effects ${state}`, actions: [{ type: 'effects', enabled: state === 'on' }] };
  } },
  matrix: { group: 'site', usage: 'matrix', about: 'follow the white rabbit', run: () => ({ text: 'press any key to come back', actions: [{ type: 'matrix' }] }) },
  pet: { group: 'site', usage: 'pet', about: 'pet the cat', run: () => ({ text: 'purrrr', actions: [{ type: 'navigate', route: 'home' }, { type: 'pet' }] }) },
  reboot: { group: 'site', usage: 'reboot', about: 'replay the boot screen', run: () => ({ actions: [{ type: 'boot' }] }) },

  submit: { group: 'flags', usage: 'submit flag{...}', about: 'check a flag', run: async ({ args, input, context }) => {
    const text = args.join(' ') || (input ? decode(input) : '');
    // Accept piped output that merely contains the flag.
    const flag = /flag\{[^}\s]*\}/.exec(text)?.[0] ?? usage('submit');
    const index = await check(flag);
    if (index < 0) return fail('not a flag. The cat is unimpressed.');
    if (context.solved.has(index)) return { text: `you already have flag ${index + 1}` };
    const total = context.solved.size + 1;
    return {
      text: total === puzzles.length ? `flag ${index + 1} accepted. That is all ${puzzles.length}. gg.` : `flag ${index + 1} accepted. ${total}/${puzzles.length} found.`,
      actions: [{ type: 'solve', index }, ...total === puzzles.length ? [{ type: 'matrix' } as const] : []],
    };
  } },
  hint: { group: 'flags', usage: `hint <1-${puzzles.length}>`, about: 'a nudge for one flag', complete: puzzles.map((_, index) => String(index + 1)), run: ({ args }) => ({ text: args.length === 1 ? puzzles[Number(args[0]) - 1]?.hint ?? usage('hint') : usage('hint') }) },
  flags: { group: 'flags', usage: 'flags', about: 'your progress', run: ({ context }) => ({ text: puzzles.map((puzzle, index) => `[${context.solved.has(index) ? 'x' : ' '}] ${puzzle.file}`).join('\n') }) },

  help: { group: 'shell', usage: 'help [command]', about: 'this list', run({ args: [name] }) {
    if (name) {
      const command = commands.get(name) ?? fail(`${name}: no such command`);
      return { text: `${command.about}\nusage: ${command.usage}` };
    }
    const spans = groups.flatMap((group, index): Span[] => [
      { text: `${index ? '\n\n' : ''}${group}`, tone: 'accent' },
      ...[...commands].filter(([, command]) => command.group === group).flatMap(([entry, command]): Span[] => [{ text: `\n  ${entry.padEnd(11)}` }, { text: command.about, tone: 'dim' }]),
    ]);
    spans.push({ text: '\n\nPipe commands with |. Tab completes. Nothing here runs on your device.', tone: 'dim' });
    return { text: spans.map(span => span.text).join(''), spans };
  } },
  echo: { group: 'shell', usage: 'echo <text>', about: 'print text', run: ({ args }) => ({ text: args.join(' ') }) },
  history: { group: 'shell', usage: 'history', about: 'what you typed', run: ({ context }) => ({ text: context.history.map((entry, index) => `${String(index + 1).padStart(3)}  ${entry}`).join('\n') }) },
  clear: { group: 'shell', usage: 'clear', about: 'clear the screen', run: () => ({ actions: [{ type: 'clear' }] }) },
} satisfies Record<string, Command>));

export const commandList: readonly { name: string; about: string }[] = [...commands].map(([name, { about }]) => ({ name, about }));

/** Split a line into piped stages of literal arguments. Nothing is ever evaluated as code. */
export function parse(raw: string): string[][] {
  const stages: string[][] = [[]];
  let token = '';
  let quote = '';
  let started = false;
  const flush = () => { if (started) stages.at(-1)!.push(token); token = ''; started = false; };
  for (let at = 0; at < raw.length; at++) {
    const char = raw[at]!;
    if (char === '\\' && quote !== "'" && at + 1 < raw.length) { token += raw[++at]!; started = true; }
    else if (quote) { if (char === quote) quote = ''; else token += char; }
    else if (char === '"' || char === "'") { quote = char; started = true; }
    else if (char === '|') { flush(); stages.push([]); }
    else if (/\s/.test(char)) flush();
    else { token += char; started = true; }
  }
  if (quote) throw new Error('unclosed quote');
  flush();
  if (stages.length > 1 && stages.some(stage => !stage.length)) throw new Error('nothing on one side of the pipe');
  return stages;
}

/** Compared once parsed, because "//host" leaves this site and so does a tab between the slashes. */
const onThisSite = (path: string) => path.startsWith('/') && URL.canParse(path, site.url) && new URL(path, site.url).origin === new URL(site.url).origin;

/** Most a command may pass on. Piping hex dumps into each other grows about fourfold every time. */
const maxOutput = 1_000_000;

export async function execute(raw: string, context: Context): Promise<Result> {
  const actions: Action[] = [];
  let input: Bytes | undefined;
  let spans: Span[] | undefined;
  let label = '';
  try {
    for (const [first = '', ...args] of parse(raw)) {
      const name = first.toLowerCase();
      if (!name) break;
      label = '';
      // A bare page name opens it.
      const page = isRoute(name) && !args.length;
      const command = commands.get(page ? 'open' : name) ?? fail(`${first}: command not found. Try help`);
      label = `${page ? 'open' : name}: `;
      const output = await command.run({ args: page ? [name] : args, input, context });
      input = output.bytes ?? encode(output.text ? `${trimEnd(output.text)}\n` : '');
      if (input.length > maxOutput) fail('that is more output than this shell keeps (1 MB)');
      spans = output.spans;
      if (output.actions) actions.push(...output.actions);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { bytes: new Uint8Array(), actions: [], error: message.startsWith('usage: ') ? message : label + message };
  }
  return { bytes: input ?? new Uint8Array(), actions, ...spans && { spans } };
}

/** Full-line replacements for the word being typed. */
export function complete(raw: string, cwd = HOME): string[] {
  const start = Math.max(raw.lastIndexOf(' '), raw.lastIndexOf('|')) + 1;
  const word = raw.slice(start);
  const stage = raw.slice(raw.lastIndexOf('|') + 1).trimStart();
  const [name = ''] = stage.split(' ');
  const options = !stage.includes(' ')
    ? [...commands.keys(), ...routes].filter(option => option.startsWith(word.toLowerCase()))
    : commands.get(name)?.complete === 'path' ? pathMatches(word, cwd)
    : (commands.get(name)?.complete as readonly string[] | undefined ?? []).filter(option => option.startsWith(word));
  return options.map(option => raw.slice(0, start) + option);
}
