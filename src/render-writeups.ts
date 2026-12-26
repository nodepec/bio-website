import { site } from './content.ts';
import { anchor, escape } from './html.ts';
import { source, writeups, type Exhibit, type Step, type Writeup } from './writeups.ts';

const HOME = '/writeups/';
const address = (item: Writeup) => `${HOME}${item.slug}/`;

/** A whole page. The files in writeups/ only name the one they want. */
const page = ({ title, description, path, className, body }: { title: string; description: string; path: string; className: string; body: string }) => `<!doctype html>
<html lang="en" data-theme="blue">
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
  <meta property="og:image" content="${escape(site.url)}og-writeups.jpg" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="Writeups, over the backs of four Pecan+ challenge coins" />
  <meta name="twitter:card" content="summary_large_image" />
  <link rel="icon" type="image/svg+xml" href="/icon.svg" />
  <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
  <link rel="manifest" href="/manifest.webmanifest" />
  <link rel="preload" href="/src/fonts/martian-mono.woff2" as="font" type="font/woff2" crossorigin />
  <link rel="stylesheet" href="/src/style.css" />
  <link rel="stylesheet" href="/src/reader.css" />
  <link rel="stylesheet" href="/src/writeups.css" />
  <script type="module" src="/src/writeup-page.ts" blocking="render"></script>
</head>
<body>
  <a class="skip-link" href="#workspace">Skip to content</a>

  <div class="app ${className}">
    <header class="bar">
      <nav class="tabs" aria-label="Pages">
        <a class="tab" href="/#home">home</a>
        <a class="tab" href="/#projects" aria-current="true">projects</a>
        <a class="tab" href="/#about">about</a>
        <a class="tab" href="/challenges/">challenges</a>
      </nav>
      <div class="bar-tools">
        <button class="effects" id="motion-toggle" type="button" aria-pressed="true">effects <span>on</span></button>
      </div>
    </header>
${body}
  </div>

  <div class="toast" id="toast" role="status" hidden></div>
</body>
</html>`;

const copy = (label: string) => `<button type="button" data-copy>copy<span class="sr-only"> ${escape(label)}</span></button>`;

const exhibit = ({ label, text }: Exhibit) =>
  `<figure class="exhibit"><pre tabindex="0">${escape(text)}</pre><figcaption><span>${escape(label)}</span>${copy(label)}</figcaption></figure>`;

const picture = ({ year, picture: size, name }: Writeup, lazy = false) => size
  ? `<img class="coin coin-${year}" src="/src/coins/${year}.webp" width="${size}" height="${size}" alt="The back of the ${escape(name)}"${lazy ? ' loading="lazy"' : ''} />`
  : `<span class="coin blank"><strong>${year}</strong>no picture</span>`;

const inscriptions = (item: Writeup) => `
  <dl class="inscriptions">
    ${item.coin.map(({ label, text }) => `<div><dt>${escape(label)} ${copy(label)}</dt><dd><pre>${escape(text)}</pre></dd></div>`).join('')}
  </dl>`;

const step = ({ title, body }: Step, index: number) => `
  <li>
    <details>
      <summary><span class="number">${index + 1}</span><h3>${escape(title)}</h3></summary>
      <div class="story">${body.map(part => typeof part === 'string' ? `<p>${part}</p>` : exhibit(part)).join('')}</div>
    </details>
  </li>`;

const turn = (label: string, item: Writeup | undefined) =>
  `<a href="${item ? address(item) : HOME}"><span>${item ? label : 'Back to'}</span><strong>${item ? escape(item.name) : 'All writeups'}</strong></a>`;

const article = (item: Writeup, index: number) => page({
  title: item.name,
  description: `How I solved the ${item.name}. ${item.lead}`,
  path: address(item),
  className: 'writeup',
  body: `
    <main class="workspace" id="workspace" tabindex="-1">
      <article class="reader">
        <p class="tagline"><a href="/#projects">projects</a> / <a href="${HOME}">writeups</a></p>
        <h1>${escape(item.name)}</h1>
        <p class="lead">${escape(item.lead)}</p>
        <figure class="coin-here">
          ${picture(item, true)}
          <details><summary>The text on it</summary>${inscriptions(item)}</details>
        </figure>
        <div class="steps-head">
          <h2>How I solved it</h2>
          <button class="open-all" id="open-all" type="button" hidden>open every step</button>
        </div>
        <ol class="steps">${item.steps.map(step).join('')}</ol>
        <details class="prize">
          <summary>The ${item.prize.kind}</summary>
          <div class="story">
            ${item.prize.from ? exhibit({ label: 'Decoded', text: item.prize.from }) : ''}
            ${exhibit({ label: item.prize.kind === 'flag' ? 'Flag' : 'Last address', text: item.prize.text })}
            ${item.prize.note ? `<p>${escape(item.prize.note)}</p>` : ''}
          </div>
        </details>
        <details class="python">
          <summary>All of it in Python</summary>
          <div class="story">${item.needs ? `<p>The AES part needs <code>${escape(item.needs)}</code> first.</p>` : ''}${exhibit({ label: 'Python', text: item.python })}</div>
        </details>
        <nav class="turn" aria-label="More writeups">${turn('Previous', writeups[index - 1])}${turn('Next', writeups[index + 1])}</nav>
        <p class="colophon">${anchor({ label: 'The same writeup on GitHub', href: `${source}/tree/main/${item.year}%20coin` }, 'text-link')}</p>
      </article>
    </main>

    <aside class="shell coin-panel" aria-label="The coin">
      <div class="shell-bar"><span>the coin</span><span>${item.year}</span></div>
      <div class="coin-scroll">
        ${picture(item, true)}
        ${inscriptions(item)}
      </div>
    </aside>`,
});

const index = () => page({
  title: 'Writeups',
  description: 'How I solved the puzzles on the Pecan+ challenge coins, 2022 to 2026.',
  path: HOME,
  className: 'full gallery',
  body: `
    <main class="workspace" id="workspace" tabindex="-1">
      <header class="gallery-head">
        <p class="tagline"><a href="/#projects">projects</a> / writeups</p>
        <h1>Writeups</h1>
        <p class="lead">Every Pecan+ coin has a puzzle on the back. This is how I solved them, 2022 to 2026. The steps stay closed until you open them, so try the coin yourself first.</p>
      </header>
      <ol class="coins">
        ${writeups.map(item => `<li><a href="${address(item)}">${picture(item)}<h2><span class="sr-only">Pecan+ coin </span>${item.year}</h2><p>${escape(item.lead)}</p></a></li>`).join('')}
      </ol>
      <p class="colophon">${anchor({ label: 'All of them on GitHub', href: source }, 'text-link')}</p>
    </main>`,
});

export const writeupPages: Readonly<Record<string, () => string>> = {
  writeups: index,
  ...Object.fromEntries(writeups.map((item, position) => [item.slug, () => article(item, position)])),
};
