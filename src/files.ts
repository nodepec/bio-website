import { encode, type Bytes } from './bytes.ts';
import { cat, featured, links, profile, projects, site, skills } from './content.ts';
import { puzzles } from './flags.ts';

/** A small read-only filesystem built from the site's content. */
export interface FileNode { kind: 'file'; data: Bytes }
export interface DirNode { kind: 'dir'; entries: ReadonlyMap<string, FileNode | DirNode> }
export type Node = FileNode | DirNode;

export const HOME = '/home/nodepec';

const file = (text: string): FileNode => ({ kind: 'file', data: encode(text.endsWith('\n') ? text : `${text}\n`) });
// Maps, so untrusted names like "__proto__" can never resolve through a prototype.
const dir = (entries: Record<string, Node>): DirNode => ({ kind: 'dir', entries: new Map(Object.entries(entries)) });

const projectFile = (item: { name: string; summary: string; links: readonly { label: string; href: string }[] }) =>
  file(`# ${item.name}\n\n${item.summary}\n\n${item.links.map(link => `${link.label}: ${new URL(link.href, site.url).href}`).join('\n')}`);

const root = dir({
  '.cat': file(cat),
  '.secrets': dir({
    'README.txt': file(`Four flags are hidden on this site. They look like flag{like_this}.

Found one?    submit flag{like_this}
Stuck?        hint 1
Tools         base64  xxd  rot13  xor  rev  curl
Chain them    cat file | base64 -d`),
    ...Object.fromEntries(puzzles.map(puzzle => [puzzle.file, { kind: 'file', data: puzzle.data } as const])),
  }),
  'about.md': file(`# ${site.title}\n${profile.tagline}\n\n${profile.about.join('\n\n')}\n\n${profile.method.join(' > ')}`),
  'links.txt': file(links.map(link => `${link.label.padEnd(9)}${link.href}`).join('\n')),
  'projects': dir(Object.fromEntries([featured, ...projects].map(item => [`${item.slug}.md`, projectFile(item)]))),
  'skills.json': file(JSON.stringify(Object.fromEntries(skills.map(({ group, items }) =>
    [group.toLowerCase(), items.map(item => item.learning ? `${item.name} (learning)` : item.name)])), null, 2)),
});

/** Absolute form of a typed path. `..` stops at home, which is as far up as this machine goes. */
export function resolvePath(path: string, cwd = HOME): string {
  const start = path === '~' || path.startsWith('~/') ? HOME + path.slice(1) : path.startsWith('/') ? path : `${cwd}/${path}`;
  const parts: string[] = [];
  for (const part of start.split('/')) {
    if (part === '..') { if (`/${parts.join('/')}` !== HOME) parts.pop(); }
    else if (part && part !== '.') parts.push(part);
  }
  return `/${parts.join('/')}`;
}

export function lookup(path: string, cwd = HOME): Node | undefined {
  const absolute = resolvePath(path, cwd);
  if (absolute !== HOME && !absolute.startsWith(`${HOME}/`)) return undefined;
  let node: Node | undefined = root;
  for (const part of absolute.slice(HOME.length).split('/').filter(Boolean)) {
    node = node?.kind === 'dir' ? node.entries.get(part) : undefined;
  }
  // "about.md/" is not a file.
  return node?.kind === 'file' && path.endsWith('/') ? undefined : node;
}

export const displayPath = (path: string) => path === HOME ? '~' : path.startsWith(`${HOME}/`) ? `~${path.slice(HOME.length)}` : path;

/** Entry names in the folder a partly typed path points into, as full replacements for that path. */
export function pathMatches(partial: string, cwd = HOME): string[] {
  const slash = partial.lastIndexOf('/') + 1;
  const folder = partial.slice(0, slash);
  const prefix = partial.slice(slash);
  const node = lookup(folder || '.', cwd);
  if (node?.kind !== 'dir') return [];
  return [...node.entries]
    .filter(([name]) => name.startsWith(prefix) && (prefix.startsWith('.') || !name.startsWith('.')))
    .map(([name, entry]) => `${folder}${name}${entry.kind === 'dir' ? '/' : ''}`);
}

/** Expand `*` in the last part of a path. No match keeps the text, as a shell would. */
export function expand(pattern: string, cwd = HOME): string[] {
  if (!pattern.includes('*')) return [pattern];
  const slash = pattern.lastIndexOf('/') + 1;
  // Each piece between stars takes its first match. A regular expression retries every split, which can take minutes.
  const [head = '', ...middle] = pattern.slice(slash).split('*');
  const tail = middle.pop() ?? '';
  const matches = (name: string) => {
    if (name.length < head.length + tail.length || !name.startsWith(head) || !name.endsWith(tail)) return false;
    let at = head.length;
    return middle.every(part => {
      const found = name.indexOf(part, at);
      at = found + part.length;
      return found >= 0 && at <= name.length - tail.length;
    });
  };
  const hidden = pattern.startsWith('.', slash) ? '.' : '';
  const found = pathMatches(pattern.slice(0, slash) + hidden, cwd)
    .map(name => name.replace(/\/$/, ''))
    .filter(name => matches(name.slice(slash)));
  return found.length ? found : [pattern];
}
