/**
 * What there is to say about each project. The build turns each entry into a page at /projects/<slug>/,
 * for every project in src/content.ts marked `about`. Paragraphs, list items and the right side of a row are HTML.
 * Everything else is plain text. This file is only read by the build, so none of it reaches the visitor as script.
 *
 * Only what the project's own source or notes say goes in here. No numbers that were not measured.
 */
import { featured } from './content.ts';

export interface Shot {
  /** A picture in src/shots/. */
  file: string;
  width: number;
  height: number;
  alt: string;
  caption: string;
  /** Show one part of the picture, closer up. Each is a place in the picture of the home page, set in projects.css. */
  part?: 'words' | 'cat' | 'shell';
}
/** One of several things in a row, each with a picture beside it. */
export interface Step { name: string; detail: string; shot: Shot }
export interface SourceLink { label: string; href: string; note: string }
export type Part =
  | string
  | { list: readonly string[] }
  | { rows: readonly (readonly [name: string, detail: string])[] }
  | { code: string; label: string }
  | { shot: Shot }
  | { walk: readonly Step[] }
  | { links: readonly SourceLink[] };
export interface Section { id: string; title: string; body: readonly Part[] }
export interface CaseStudy {
  lead: string;
  /** Short facts for the panel beside the page. */
  facts: readonly (readonly [name: string, value: string])[];
  shot?: Shot;
  sections: readonly Section[];
}

const repo = 'https://github.com/nodepec/bio-website';
const file = (path: string, note: string): SourceLink => ({ label: path, href: `${repo}/blob/main/${path}`, note });

const homeShot: Shot = { file: 'site-home', width: 1200, height: 750, alt: 'The home page: the cat drawn in ciphertext, the name, and the shell in a blue panel on the right', caption: 'The home page, with the shell beside it.' };
const recordShot: Shot = { file: 'challenges', width: 1200, height: 750, alt: 'A record in The Challenges: the story with a block of ciphertext, the list of records on the left, and the notebook in a blue panel on the right', caption: 'A record, with the notebook beside it.' };

const website: CaseStudy = {
  lead: 'My personal site. A cat drawn by one shader, a shell that runs in the browser, and pages that are whole before any script loads.',
  facts: [
    ['Made with', 'TypeScript, Vite, plain CSS'],
    ['Libraries in the page', 'none'],
    ['Pages', 'built as HTML ahead of time'],
    ['Tests', 'Node’s test runner, Playwright'],
    ['Hosting', 'Vercel'],
    ['Typeface', 'Martian Mono'],
  ],
  shot: homeShot,
  sections: [
    { id: 'purpose', title: 'What it is for', body: [
      'It is where I keep what I make: the projects, <a href="/challenges/">The Challenges</a>, and the <a href="/writeups/">writeups</a> I keep from CTFs so I can come back to them.',
      'It is also where I try things. It started as something to build for fun and learn from, and it still is. So it has a few parts a personal site does not need, like a shell with four flags hidden behind it.',
    ] },
    { id: 'pieces', title: 'How the pieces fit together', body: [
      { walk: [
        { name: 'The words', detail: 'Everything the site says is in <code>src/content.ts</code>. The build renders it into the pages, and the shell serves the same data as files. So <code>cat about.md</code> and the About page can not disagree.', shot: { ...homeShot, part: 'words', alt: 'The lower part of the home page: the name, what the site is, and three cards of selected work', caption: 'The words of the home page.' } },
        { name: 'The pages', detail: 'Home, projects and about are three tabs of one page. The Challenges, the writeups and these project pages are pages of their own. All of them get their top bar from one function.', shot: { file: 'site-writeup', width: 1200, height: 750, alt: 'A writeup page: numbered steps that are closed, and the coin with its text in a blue panel on the right', caption: 'A writeup. The steps stay closed until they are opened.' } },
        { name: 'The cat', detail: 'One WebGL 2 fragment shader, no libraries. It watches the pointer and blinks, and the cursor decrypts the text it passes over.', shot: { ...homeShot, part: 'cat', alt: 'The cat, drawn in ciphertext, with bright eyes above the name', caption: 'The cat, behind the name.' } },
        { name: 'The shell', detail: 'Two halves. The engine (commands, a read-only filesystem, byte tools) has no DOM in it, so plain Node can test it. The other half is the prompt on the page: history, Tab completion and suggestions.', shot: { ...homeShot, part: 'shell', alt: 'The shell in its blue panel, after the neofetch command', caption: 'The shell, beside the page.' } },
        { name: 'The Challenges', detail: 'Its own page, with case files, a notebook and cipher tools. It uses the same stylesheet and the same top bar.', shot: recordShot },
      ] },
    ] },
    { id: 'decisions', title: 'A few decisions', body: [
      { rows: [
        ['Nothing to install at runtime', 'The page loads no library. <code>package.json</code> lists three packages, all for building and testing: Vite, TypeScript and Playwright.'],
        ['HTML first', 'Templates have markers like <code>&lt;!--slot:home--&gt;</code>, and the build fills them in. A marker with no content behind it fails the build, so a typo can not publish an empty page.'],
        ['The cat’s colours are in code', 'The shader used to read its two colours back from the stylesheet through a canvas. Browsers that resist fingerprinting answer that with zeros, which gave a black cat on a black wall. Now the two colours are written down once for the shader, and a test checks they match the stylesheet.'],
        ['Flags are stored as digests', 'Only the SHA-256 digest of each flag is in the repository. Reading the source does not give them away. You still have to solve them.'],
        ['The shell never evaluates anything', 'A line is split into literal arguments and piped stages. Output goes on the page as text, never as HTML.'],
        ['No long caching on purpose', 'The host would send a long cache header with a “not found” answer too, and a browser asking for a file in the middle of a publish would remember that. So files are not cached for long. A service worker makes repeat visits fast instead, and a small script reloads a page whose files have just been replaced.'],
        ['The cat rests when nobody is looking', 'It draws only while it is on screen and the tab is visible, on a schedule of one frame every 16 ms, so a fast screen does not make it work harder.'],
      ] },
    ] },
    { id: 'fallbacks', title: 'Accessibility and fallbacks', body: [
      'The fancy parts are extras. Each one has something plainer underneath.',
      { rows: [
        ['No JavaScript', 'Home, projects and about show as one long page. The writeups and these pages are plain HTML. The Challenges does need scripts, and says so.'],
        ['No WebGL 2', 'An ASCII cat takes the shader’s place.'],
        ['Reduced motion', 'Effects start off when the system asks for less motion. The effects button is on every page, overrides that, and is remembered.'],
        ['Storage blocked', 'Settings last for the visit only, and the notebook in The Challenges says it can not save and offers an export.'],
        ['Keyboard', 'A skip link, arrow keys between the tabs, <code>/</code> for the shell and <code>Ctrl K</code> for the command palette.'],
        ['Small screens', 'The page names fold into a menu, and the shell opens as a full-height sheet, so the on-screen keyboard shrinks the sheet and nothing else.'],
        ['Offline', 'A service worker saves the built files. Pages come from the network first, and from the saved copy when the network is down or takes longer than a second and a half.'],
        ['Older browsers', 'Where there are no popovers, the record list in The Challenges opens in a dialog.'],
      ] },
      { shot: { file: 'site-phone', width: 1200, height: 630, alt: 'Three phone screens: the home page, the page menu open, and the shell open as a sheet', caption: 'On a phone: the home page, the menu, and the shell as a sheet.' } },
    ] },
    { id: 'build', title: 'How it is built and tested', body: [
      { list: [
        'Node 24, Vite 8 and TypeScript 7. <code>npm run build</code> type-checks first, then bundles.',
        'The build also writes the service worker and <code>sitemap.xml</code> from the same list of pages, so a new page is in all three or in none.',
        'Unit tests run with Node’s own test runner. They cover the shell’s commands, the cipher tools, the service worker and the recovery script. One test works every writeup’s answer out again from what is on the coin.',
        'Browser tests run with Playwright against the built site and its real headers, in the engines of Chrome, Firefox and Safari, and at the size of an Android phone and an iPhone.',
        'Both kinds run on every pull request. <code>main</code> only takes what passes.',
        'The security headers are in <code>vercel.json</code>. The content security policy allows this site’s own files only, with no inline scripts or styles, and Trusted Types with two named policies.',
      ] },
    ] },
    { id: 'source', title: 'Where to look in the source', body: [
      { links: [
        file('src/content.ts', 'what the site says'),
        file('src/case-studies.ts', 'this page'),
        file('src/page.ts', 'the top bar and the frame of a page'),
        file('src/render.ts', 'the HTML built from the content'),
        file('src/cat.frag', 'the cat'),
        file('src/commands.ts', 'the shell’s commands'),
        file('src/flags.ts', 'the flag hunt, as digests'),
        file('scripts/service-worker.mjs', 'offline support'),
        file('vercel.json', 'the security headers'),
        { label: 'tests/', href: `${repo}/tree/main/tests`, note: 'unit and browser tests' },
      ] },
    ] },
  ],
};

const open = featured.cases.filter(item => !item.note);
const challenges: CaseStudy = {
  lead: 'My self-made CTF challenges, told as case files. Follow the evidence and work out what fits.',
  facts: [
    ['Made with', 'JavaScript, no libraries'],
    ...featured.cases.map(item => [item.name, `${item.records} records${item.note ? `, ${item.note}` : ''}`] as const),
    ['Your notes', 'stay in your browser'],
  ],
  shot: recordShot,
  sections: [
    { id: 'purpose', title: 'What it is', body: [
      'I write my own encryption puzzles. I use AI to adapt them into an interactive story, so the puzzles feel like part of something and not a list of ciphertexts.',
      `There are ${open.length} open cases, ${open.map(item => `${item.name} with ${item.records} records`).join(' and ')}. ${featured.cases.filter(item => item.note).map(item => `${item.name} is a ${item.note} with ${item.records}`).join('. ')}.`,
    ] },
    { id: 'pieces', title: 'How it works', body: [
      { rows: [
        ['Records', 'Each record is a piece of the story with its evidence. Every exhibit can be copied, or sent straight to the cipher tools.'],
        ['Hints', 'They are revealed one at a time, and only when asked for.'],
        ['Notebook', 'One page of notes per record, saved as you type. All of it can be exported as a Markdown file.'],
        ['Cipher tools', 'ROT13, ROT47, hex, Base64, Caesar, Vigenère, rail fence and first letters. They are for decoding. They do not solve anything for you.'],
        ['Progress', 'You mark a record as reviewed yourself. It is for your own tracking and does not check an answer.'],
      ] },
    ] },
    { id: 'decisions', title: 'A few decisions', body: [
      { list: [
        'Notes and progress are saved in your browser and are never sent anywhere. If the browser will not save, the notebook says so and offers the export.',
        'The stories are data in one file. A test compares every clue, ciphertext and hint with the originals, so an edit to the page can not quietly break a puzzle.',
        'It shares the site’s stylesheet, top bar and cat, so it reads as part of the same place.',
        'On a phone the notebook and the tools open as a sheet. Where a browser has no popovers, the list of records opens in a dialog.',
      ] },
    ] },
    { id: 'source', title: 'Where to look in the source', body: [
      { links: [
        file('challenges/data.js', 'the stories'),
        file('challenges/lib/ciphers.js', 'the cipher tools'),
        file('challenges/lib/workspace.js', 'notes and progress'),
        file('challenges/app.js', 'the page'),
      ] },
    ] },
  ],
};

const particlejs: CaseStudy = {
  lead: 'A canvas particle engine with eight presets, plus attract, repel and vortex modes to push them around. One file, no dependencies, no build step.',
  facts: [
    ['Made with', 'JavaScript, canvas'],
    ['Size', 'one file'],
    ['Dependencies', 'none'],
    ['Build step', 'none'],
    ['Tests', 'node --test'],
  ],
  shot: { file: 'particlejs', width: 1200, height: 750, alt: 'The ParticleJS demo page: the fire preset burning on a dark canvas, with the controls in a blue panel on the right', caption: 'The demo page.' },
  sections: [
    { id: 'purpose', title: 'What it does', body: [
      'It draws particles on a canvas: things like fire, snow and confetti. You pick a preset, give it a place, and it runs.',
      { rows: [
        ['Presets', '<code>fire</code>, <code>sparkle</code>, <code>smoke</code>, <code>snow</code>, <code>galaxy</code>, <code>confetti</code>, <code>explosion</code> and <code>bubbles</code>.'],
        ['Forces', 'Gravity, wind, buoyancy, an attractor, a repeller and a vortex. A force added to the system acts on every particle until it is removed. You can write your own.'],
        ['Emitters', 'A point, a line, a rectangle or a circle.'],
        ['Shapes', 'Circle, ring, square, triangle, star, spark and soft. Or an image, or your own drawing function.'],
      ] },
    ] },
    { id: 'use', title: 'Using it', body: [
      'Copy <code>particle.js</code> into a project. There is nothing to install.',
      { label: 'HTML', code: `<div style="height: 400px"><canvas id="stage"></canvas></div>
<script src="particle.js"></script>
<script>
  const system = new ParticleJS.ParticleSystem('#stage', {
    autoResize: true,        // fill the parent element, and stay sharp on high-density screens
    background: '#04060b',
    backgroundAlpha: 0.18,   // below 1, moving particles leave a streak
  });
  system.usePreset('fire', 200, 300);
  system.start();
</script>` },
      'Each preset takes options such as rate, life, size, gravity, wind, turbulence and glow.',
    ] },
    { id: 'decisions', title: 'A few decisions', body: [
      { list: [
        'Speeds are in pixels per frame at 60 frames a second, and stay the same on faster and slower screens.',
        'The engine works without a connection. Only the demo page needs one, because it gets its styles and font from l33t-ui.',
        'The tests run with Node’s own test runner, Node 20 or later.',
      ] },
    ] },
  ],
};

const l33tUi: CaseStudy = {
  lead: 'The look of this site as one stylesheet and one small script, so each of my other pages only writes what is its own.',
  facts: [
    ['Made with', 'CSS, a little JavaScript'],
    ['Size', 'one stylesheet, one script'],
    ['Install', 'nothing to install or build'],
    ['Tests', 'npm test'],
    ['Typeface', 'Martian Mono'],
  ],
  shot: { file: 'l33t-ui', width: 1200, height: 750, alt: 'The l33t-ui demo page: its name in large type, and the code to start with in a blue panel on the right', caption: 'The demo page, with every part and the code to copy.' },
  sections: [
    { id: 'purpose', title: 'What it is', body: [
      'It is the frame, the blue panel, the buttons and the type of this site, taken out on their own. Another page links to it and starts from there.',
      'A plain page links to the stylesheet and the script. A project with a build step, or with a security policy that only allows its own files like this site, copies the files in.',
    ] },
    { id: 'pieces', title: 'What is in it', body: [
      { rows: [
        ['The page frame', '<code>app</code>, <code>bar</code>, <code>tabs</code>, <code>tab</code>, <code>bar-tools</code>, <code>workspace</code>'],
        ['The blue panel', '<code>panel</code>, <code>panel-bar</code>, <code>panel-body</code>, <code>panel-foot</code>. Add <code>sheet</code> to fold it on small screens.'],
        ['Text', '<code>display</code>, <code>title</code>, <code>subtitle</code>, <code>tagline</code>, <code>lead</code>, <code>prose</code>, <code>code</code> and a few more'],
        ['Buttons and links', '<code>button</code>, <code>outline</code>, <code>text-link</code>, <code>actions</code>'],
        ['Sections and lists', '<code>band</code>, <code>split</code>, <code>rows</code>, <code>facts</code>'],
        ['Form controls', '<code>choices</code>, <code>slider</code>, <code>check</code>, <code>text-field</code>'],
        ['The script', 'A Ctrl K menu, short messages, copying to the clipboard, and arrow keys for tabs.'],
      ] },
    ] },
    { id: 'decisions', title: 'A few decisions', body: [
      { list: [
        'Everything is in a cascade layer called <code>l33t</code>, so any rule a page writes wins without <code>!important</code>.',
        'Colours and sizes are variables, listed at the top of the stylesheet.',
        'The tests check contrast, among other things. They need Node 22 or newer.',
      ] },
    ] },
  ],
};

const pythonTools: CaseStudy = {
  lead: 'Three tools I wrote in Python: Cryptool for encryption, hashing and keys, Netkit for encoding and network checks in the terminal, and a desktop RSA tool.',
  facts: [
    ['Made with', 'Python'],
    ['Cryptool', 'desktop, one file'],
    ['Netkit', 'terminal'],
    ['RSA tool', 'desktop'],
  ],
  sections: [
    { id: 'cryptool', title: 'Cryptool', body: [
      'A desktop app in a single Python file, with five tabs: cipher, hash, keys, password and analyzer. The window is <code>tkinter</code>, and the cryptography comes from the <code>cryptography</code> package.',
      { rows: [
        ['Cipher', 'AES-256-GCM, ChaCha20-Poly1305, Fernet, AES in CBC and CTR mode, Blowfish, 3DES and RSA-OAEP, plus XOR, Caesar and Vigenère for learning. Keys for the symmetric ones are derived from a password with PBKDF2 and a fresh random salt.'],
        ['Hash', 'Text and files, with MD5, the SHA-1, SHA-2 and SHA-3 families and BLAKE2. Also HMAC.'],
        ['Keys', 'RSA, elliptic curve and Ed25519 key pairs, and signing and verifying with RSA.'],
        ['Password', 'A generator, a strength checker and key derivation with PBKDF2 or Scrypt.'],
        ['Analyzer', 'Paste something and it reports its entropy and guesses its format: Base64, hex, a hash by its length, or a PEM key.'],
      ] },
      'XOR, Caesar and Vigenère are not secure, and Blowfish and 3DES are legacy. Its notes say so. They are there to learn from.',
    ] },
    { id: 'netkit', title: 'Netkit', body: [
      'A menu in the terminal. It runs on Windows, macOS and Linux. With <code>rich</code> installed it has colours and tables, and without it plain text.',
      { rows: [
        ['Encoding and decoding', 'Base64, URL, hex, binary and HTML entities, and MD5 and SHA digests.'],
        ['Network', 'Ping, a TCP port scanner, DNS and reverse DNS lookups, and local and public IP.'],
        ['Conversions', 'Number bases, an IP address as an integer, a CIDR block as a range, byte counts and Unix timestamps.'],
        ['System', 'Hostname, operating system, architecture and Python version.'],
      ] },
    ] },
    { id: 'rsa', title: 'RSA tool', body: [
      'A desktop app for RSA only, with five tabs: generate a key pair, encrypt, decrypt, sign and verify.',
      { list: [
        'Keys are 1024, 2048 or 4096 bits and are generated on your own machine.',
        'Encryption uses OAEP padding with SHA-256. Signatures use PSS with SHA-256.',
        'A key generated in one tab can be used in the others without pasting it.',
      ] },
    ] },
    { id: 'source', title: 'Where to look in the source', body: [
      { links: ['cryptool', 'netkit', 'rsa'].flatMap(name => [
        { label: `${name}.py`, href: `https://github.com/nodepec/python-tools/blob/main/${name}.py`, note: 'the tool' },
        { label: `${name}.md`, href: `https://github.com/nodepec/python-tools/blob/main/${name}.md`, note: 'everything it does' },
      ]) },
    ] },
  ],
};

export const caseStudies: Readonly<Record<string, CaseStudy>> = {
  'the-challenges': challenges,
  website,
  'python-tools': pythonTools,
  particlejs,
  'l33t-ui': l33tUi,
};
