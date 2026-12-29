import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { renderPage } from '../../src/render.ts';

const root = new URL('../../', import.meta.url);
const folders = name => readdirSync(new URL(`${name}/`, root), { withFileTypes: true }).filter(entry => entry.isDirectory()).map(entry => `${name}/${entry.name}/index.html`);

/** Every page of the site, by its file, as the build writes it. */
export const files = ['index.html', '404.html', 'challenges/index.html', 'writeups/index.html', 'projects/index.html', ...folders('writeups'), ...folders('projects')];
export const render = file => renderPage(readFileSync(new URL(file, root), 'utf8'));

/** The names in a page's top bar, and the one it marks as the place the visitor is. */
export function barOf(html) {
  const bar = html.slice(html.indexOf('<header class="bar">'), html.indexOf('</header>'));
  const links = [...bar.matchAll(/<a class="tab"([^>]*)>(\w+)<\/a>/g)].map(([, attributes, name]) => ({ name, attributes }));
  const marked = links.filter(({ attributes }) => /aria-current|aria-selected="true"/.test(attributes));
  return { bar, names: links.map(({ name }) => name), links, marked: marked.map(({ name, attributes }) => [name, /aria-current="(\w+)"/.exec(attributes)?.[1] ?? 'tab']) };
}

/** True when an address that starts at the top of the site leads to a page or a file that exists. */
export function exists(href) {
  const { pathname } = new URL(href, 'https://www.l33t.ing');
  if (pathname.endsWith('/')) return files.includes(`${pathname.slice(1)}index.html`);
  return existsSync(new URL(`public${pathname}`, root)) || existsSync(new URL(pathname.slice(1), root));
}

export const idsOf = html => [...html.matchAll(/\sid="([^"]+)"/g)].map(match => match[1]);
