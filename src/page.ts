import { site } from './content.ts';
import { escape } from './html.ts';

/** Where the top bar of every page leads. On the home page the first three are tabs. */
export const sections = ['home', 'projects', 'about', 'challenges', 'writeups'] as const;
export type Section = typeof sections[number];
const address: Readonly<Record<Section, string>> = { home: '/#home', projects: '/projects/', about: '/#about', challenges: '/challenges/', writeups: '/writeups/' };

interface BarOptions {
  /** The section this page belongs to, if it has one. */
  current?: Section;
  /** False on a page inside the section, such as one writeup. */
  top?: boolean;
  /** Where the current section's own name leads, when not to its usual address. */
  own?: string;
  /** What a folded bar shows in place of the names. */
  here?: string;
}

/** What stands in for the page names where the bar is too narrow for them: a button that lists them, and where the visitor is. */
const folded = (here: string, id = '') => `
      <button class="menu" id="nav-toggle" type="button" aria-expanded="false" aria-controls="site-nav">menu</button>
      <span class="here"${id ? ` id="${id}"` : ''}>${escape(here)}</span>`;

const tools = (extra = '') => `
      <div class="bar-tools">
        <button class="effects" id="motion-toggle" type="button" aria-pressed="true" title="Animations and moving effects">effects <span>on</span></button>${extra}
      </div>`;

/** The top bar of every page but the home page: five links. */
export const bar = ({ current, top = true, own, here = current ?? '' }: BarOptions = {}) => `<header class="bar">${folded(here)}
      <nav class="tabs" id="site-nav" aria-label="Site">
        ${sections.map(name => `<a class="tab" href="${name === current && own ? own : address[name]}"${name === current ? ` aria-current="${top ? 'page' : 'true'}"` : ''}>${name}</a>`).join('\n        ')}
      </nav>${tools()}
    </header>`;

/** The home page's bar. Its first three names are tabs that change the page in place, and the other two are links. */
export const homeBar = () => `<header class="bar">${folded('home', 'here')}
      <nav class="tabs" id="site-nav" aria-label="Site">
        <div class="tabs" id="tabs" role="tablist" aria-label="Pages">
          ${sections.slice(0, 3).map((name, index) => `<a class="tab" id="tab-${name}" href="#${name}" role="tab" aria-controls="${name}" aria-selected="${!index}"${index ? ' tabindex="-1"' : ''}>${name}</a>`).join('\n          ')}
        </div>
        ${sections.slice(3).map(name => `<a class="tab" href="${address[name]}">${name}</a>`).join('\n        ')}
      </nav>${tools(`
        <button id="shell-show" type="button" aria-keyshortcuts="/" hidden>open shell <kbd>/</kbd></button>
        <button id="palette-open" type="button" aria-label="Open command palette" aria-keyshortcuts="Control+K Meta+K"><kbd>ctrl k</kbd><span class="touch-label">search</span></button>`)}
    </header>`;

/** Where a page is, as links back up. The last entry is the page itself. */
export const crumbs = (trail: readonly (readonly [label: string, href?: string])[]) => `<nav class="crumbs" aria-label="Breadcrumb"><ol>${
  trail.map(([label, href]) => `<li>${href ? `<a href="${href}">${escape(label)}</a>` : `<span aria-current="page">${escape(label)}</span>`}</li>`).join('')
}</ol></nav>`;

export interface Share { file: string; width: number; height: number; alt: string }
export const catShare: Share = { file: 'og.jpg', width: 1142, height: 599, alt: 'A black cat with glowing blue eyes, drawn in ciphertext' };

interface PageOptions {
  title: string;
  description: string;
  path: string;
  share: Share;
  /** Classes for the frame: `full` for a page with no panel beside it. */
  frame: string;
  /** Stylesheets in src/, after the site's own. */
  styles: readonly string[];
  bar: BarOptions;
  body: string;
}

/** A whole page of plain HTML: the writeups and the project pages. A file in their folders only names the one it wants. */
export const page = ({ title, description, path, share, frame, styles, bar: place, body }: PageOptions) => `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <script src="/recover.js"></script>
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <title>${escape(title)} / ${escape(site.title)}</title>
  <meta name="description" content="${escape(description)}" />
  <meta name="theme-color" content="#04060b" />
  <link rel="canonical" href="${new URL(path, site.url).href}" />
  <meta property="og:type" content="article" />
  <meta property="og:title" content="${escape(title)} / ${escape(site.title)}" />
  <meta property="og:description" content="${escape(description)}" />
  <meta property="og:url" content="${new URL(path, site.url).href}" />
  <meta property="og:image" content="${escape(site.url)}${share.file}" />
  <meta property="og:image:width" content="${share.width}" />
  <meta property="og:image:height" content="${share.height}" />
  <meta property="og:image:alt" content="${escape(share.alt)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <link rel="icon" type="image/svg+xml" href="/icon.svg" />
  <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
  <link rel="manifest" href="/manifest.webmanifest" />
  <link rel="preload" href="/src/fonts/martian-mono.woff2" as="font" type="font/woff2" crossorigin />
  <link rel="stylesheet" href="/src/style.css" />
  ${styles.map(name => `<link rel="stylesheet" href="/src/${name}.css" />`).join('\n  ')}
  <script type="module" src="/src/reading-page.ts" blocking="render"></script>
</head>
<body>
  <a class="skip-link" href="#workspace">Skip to content</a>

  <div class="app ${frame}">
    ${bar(place)}
${body}
  </div>

  <div class="toast" id="toast" role="status" hidden></div>
</body>
</html>`;
