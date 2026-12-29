import { anchor, escape, exhibit, inscription } from './html.ts';
import { crumbs, page, type Share } from './page.ts';
import { source, writeups, type Step, type Writeup } from './writeups.ts';

const HOME = '/writeups/';
const address = (item: Writeup) => `${HOME}${item.slug}/`;

const share: Share = { file: 'og-writeups.jpg', width: 1200, height: 630, alt: 'Writeups, over the backs of four Pecan+ challenge coins' };
const styles = ['reader', 'writeups'];

const picture = ({ year, picture: size, name }: Writeup, lazy = false) => size
  ? `<img class="coin coin-${year}" src="/src/coins/${year}.webp" width="${size}" height="${size}" alt="The back of the ${escape(name)}"${lazy ? ' loading="lazy"' : ''} />`
  : `<span class="coin blank"><strong>${year}</strong>no picture</span>`;

const inscriptions = (item: Writeup) => `
  <dl class="inscriptions">
    ${item.coin.map(inscription).join('')}
  </dl>`;

/** Every part of a writeup has an address. Following one goes to the part and leaves it closed. */
const step = ({ title, body }: Step, index: number) => `
  <li id="step-${index + 1}">
    <details>
      <summary><span class="number">${index + 1}</span><h3>${escape(title)}</h3></summary>
      <div class="story">${body.map(part => typeof part === 'string' ? `<p>${part}</p>` : exhibit(part)).join('')}</div>
    </details>
  </li>`;

const turn = (label: string, item: Writeup | undefined) =>
  `<a href="${item ? address(item) : HOME}"><span>${item ? label : 'Back to'}</span><strong>${item ? escape(item.name) : 'All writeups'}</strong></a>`;

/** From one coin straight to another, without going back to the list. */
const years = (current: Writeup) => `<nav class="years" aria-label="Coins by year"><ul>${
  writeups.map(item => `<li><a href="${address(item)}"${item === current ? ' aria-current="page"' : ''}><span class="sr-only">Pecan+ coin </span>${item.year}</a></li>`).join('')
}</ul></nav>`;

const parts = (item: Writeup) => `<nav class="on-page" aria-label="Parts of this writeup"><h2>On this page</h2><ol>${
  item.steps.map(({ title }, index) => `<li><a href="#step-${index + 1}">${escape(title)}</a></li>`).join('')
}</ol><ul><li><a href="#prize">The ${item.prize.kind}</a></li><li><a href="#python">All of it in Python</a></li></ul></nav>`;

const article = (item: Writeup, index: number) => page({
  title: item.name,
  description: `How I solved the ${item.name}. ${item.lead}`,
  path: address(item),
  share,
  frame: 'writeup',
  styles,
  bar: { current: 'writeups', top: false },
  body: `
    <main class="workspace" id="workspace" tabindex="-1">
      <article class="reader">
        <div class="reader-top">${crumbs([['writeups', HOME], [item.name]])}${years(item)}</div>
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
        <details class="prize" id="prize">
          <summary>The ${item.prize.kind}</summary>
          <div class="story">
            ${item.prize.from ? exhibit({ label: 'Decoded', text: item.prize.from }) : ''}
            ${exhibit({ label: item.prize.kind === 'flag' ? 'Flag' : 'Last address', text: item.prize.text })}
            ${item.prize.note ? `<p>${escape(item.prize.note)}</p>` : ''}
          </div>
        </details>
        <details class="python" id="python">
          <summary>All of it in Python</summary>
          <div class="story">${item.needs ? `<p>The AES part needs <code>${escape(item.needs)}</code> first.</p>` : ''}${exhibit({ label: 'Python', text: item.python })}</div>
        </details>
        <nav class="turn" aria-label="More writeups">${turn('Previous', writeups[index - 1])}${turn('Next', writeups[index + 1])}</nav>
        <p class="colophon">${anchor({ label: 'The same writeup on GitHub', href: `${source}/tree/main/${item.year}%20coin` }, 'text-link out', 'opens in a new tab')}</p>
      </article>
    </main>

    <aside class="shell side-panel coin-panel" aria-label="The coin">
      <div class="shell-bar"><span>the coin</span><span>${item.year}</span></div>
      <div class="panel-scroll">
        ${picture(item, true)}
        ${inscriptions(item)}
        ${parts(item)}
      </div>
    </aside>`,
});

const index = () => page({
  title: 'Writeups',
  description: 'How I solved the puzzles on the Pecan+ challenge coins, 2022 to 2026.',
  path: HOME,
  share,
  frame: 'full gallery',
  styles,
  bar: { current: 'writeups' },
  body: `
    <main class="workspace" id="workspace" tabindex="-1">
      <header class="gallery-head">
        <p class="tagline">pecan+ challenge coins</p>
        <h1>Writeups</h1>
        <p class="lead">Every Pecan+ coin has a puzzle on the back. This is how I solved them, 2022 to 2026. The steps stay closed until you open them, so try the coin yourself first.</p>
      </header>
      <ol class="coins">
        ${writeups.map(item => `<li><a href="${address(item)}">${picture(item)}<h2><span class="sr-only">Pecan+ coin </span>${item.year}</h2><p>${escape(item.lead)}</p></a></li>`).join('')}
      </ol>
      <p class="colophon">${anchor({ label: 'All of them on GitHub', href: source }, 'text-link out', 'opens in a new tab')}</p>
    </main>`,
});

export const writeupPages: Readonly<Record<string, () => string>> = {
  writeups: index,
  ...Object.fromEntries(writeups.map((item, position) => [item.slug, () => article(item, position)])),
};
