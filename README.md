# nodepec

My personal site: [l33t.ing](https://www.l33t.ing/). A black cat drawn in ciphertext, a few projects, and a small shell that actually works. [The Challenges](https://www.l33t.ing/challenges/), my cipher stories, live here too.

## Run it

Node.js 24.

```sh
npm ci
npm run dev      # local server with live reload
npm test
npm run build    # type-check, then bundle into dist/
npm start        # serve dist/ on port 3000 with the production headers
```

`npm run test:browsers` opens the built site in the engines of Chrome, Firefox and Safari, on desktop and phone sizes. It needs `npx playwright install` once. Both kinds of test run on every pull request, and `main` only takes what passes.

## Change the content

Everything the site says is in [`src/content.ts`](src/content.ts): the intro, projects, skills and links. The build renders it into the HTML, and the shell serves the same data as files, so one edit updates both.

## What is in it

- **Three pages:** home, projects, about. They work without JavaScript, and links to the older pages (`#skills`, `#links` and so on) still land in the right place.
- **[The Challenges](challenges/):** a second page at `/challenges/`, with its own case files, notebook and cipher tools. Notes and progress save in the visitor's browser and are never sent anywhere. The stories are in [`challenges/data.js`](challenges/data.js); a test compares every clue, ciphertext and hint with the originals.
- **[Writeups](src/writeups.ts):** how the puzzles on the Pecan+ coins were solved, at `/writeups/` and a page for each coin. They are plain HTML that works without JavaScript. Every step stays closed until it is opened. A test works each answer out again from what is on the coin.
- **Lost visitors:** an address that leads nowhere gets [`404.html`](404.html), with the cat and the way back. The build lists every real page in `sitemap.xml`.
- **The cat:** one WebGL 2 shader, no libraries. It watches the pointer, blinks, and the cursor decrypts the text it passes over. It draws only while visible. Without WebGL 2 the ASCII cat takes over.
- **The shell:** a read-only filesystem, pipes, `*` patterns, Tab completion, inline suggestions and history. `help` lists everything. Decoding tools include `base64`, `xxd`, `rot13`, `xor`, `rev` and `sha256sum`. Input is parsed as text and never evaluated.
- **Four flags** hidden around the site. Start with `ls -a`. Only SHA-256 digests are in this repository, in [`src/flags.ts`](src/flags.ts).
- **Keys:** `/` focuses the shell, `Ctrl K` opens the command palette, arrow keys move between tabs.
- **Motion:** starts from the visitor's reduced-motion setting. The effects button overrides it and is remembered. With effects on, the name decodes out of hex on arrival, moving between the home page and The Challenges is a cross-document view transition, a theme change crossfades, lists rise into place as they scroll (scroll-driven animations), and a light follows the pointer over the feature card. All of it is CSS, apart from the decode.
- **Phones:** the shell and the workbench open as a full-height sheet, so the on-screen keyboard shrinks the sheet and nothing else.
- **Speed:** on browsers that support speculation rules, `/challenges/` and the writeups prerender while a link to them is hovered, so they open at once. The rules are in [`public/speculation.json`](public/speculation.json), named by a header in `vercel.json`.
- **Offline:** a small service worker saves the built files. Pages come from the network first, so visitors always open the published version, and from the saved copy when the network is down or slow.

## Hosting

Vercel, using the Vite preset. [`vercel.json`](vercel.json) sets the Content Security Policy and the other security headers. Assets have no long-lived caching on purpose: Vercel would send that header with a "not found" answer too, and a browser that asks for a file while a new version is being published would remember the answer for as long. The service worker makes repeat visits fast instead, and [`public/recover.js`](public/recover.js) reloads a page whose files have just been replaced. `api/session.js` returns the visitor's own IP address. The boot screen asks for it only when the visitor chooses to see it, and the site does not store it or send it anywhere else.

On a plain static host everything else still works and the boot screen shows the IP as unavailable.

## Layout

| Path | Purpose |
|---|---|
| `src/content.ts`, `src/render.ts` | the words, and the HTML built from them |
| `src/commands.ts`, `src/files.ts`, `src/bytes.ts`, `src/flags.ts` | shell engine, no DOM |
| `challenges/` | The Challenges: page, styles, stories and cipher tools |
| `src/writeups.ts`, `src/render-writeups.ts`, `src/writeups.css` | the writeups, and the pages built from them. A file in `writeups/` only names its page |
| `404.html`, `src/not-found.ts` | the page for a wrong address |
| `src/settings.ts` | the visitor's theme and effects, on the writeups and the 404 page |
| `src/reader.css` | reading styles, shared by The Challenges and the writeups |
| `src/shell.ts`, `src/palette.ts`, `src/router.ts`, `src/boot.ts` | interface |
| `src/cat.ts`, `src/cat.frag`, `src/effects.ts` | the cat, and the Matrix rain |
| `src/offline.ts`, `scripts/service-worker.mjs` | offline support |
| `public/recover.js` | reloads a page that lost its files to a new version |

Typeface: [Martian Mono](https://github.com/evilmartians/mono), SIL Open Font License, self-hosted.
