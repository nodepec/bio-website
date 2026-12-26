/**
 * Everything the site says lives here. The build renders it into the HTML
 * pages, and the shell serves the same data as files, so edit it once.
 */
export interface Link { label: string; href: string }

export interface Project {
  slug: string;
  name: string;
  made: string;
  summary: string;
  links: Link[];
}

export const site = {
  handle: '@nodepec',
  url: 'https://www.l33t.ing/',
  title: 'nodepec',
  description: 'nodepec makes things for the web and plays CTFs. Web apps, cryptography and open source intelligence. Perth, Australia.',
};

export const profile = {
  tagline: 'web / ctf / cyber security',
  intro: 'I make things for the web and play CTFs every now and then. This is where I keep them.',
  statement: 'I like difficult challenges that make me think. I don’t like boring stuff.',
  about: [
    'I participate in CTF events every now and then. I keep solutions to the main challenges so I can come back to them later.',
    'I’m mostly interested in web apps, cryptography and open source intelligence.',
    'This site started as something to build for fun and learn from. Still is.',
  ],
  method: ['small hypotheses', 'quick tests', 'record', 'refine'],
};

/** The large feature on the projects page. It lives in /challenges, and a test keeps `cases` in step with it. */
export const featured = {
  slug: 'the-challenges',
  name: 'The Challenges',
  made: 'JavaScript',
  summary: 'My self-made CTF challenges. I use AI to adapt my encryption methods into an interactive story, so the puzzles feel like part of something.',
  cases: [
    { name: 'Mission Log', records: 8 },
    { name: 'The Accomplices', records: 16 },
    { name: 'The Handler', records: 3, note: 'preview' },
  ],
  links: [
    { label: 'Play the challenges', href: '/challenges/' },
    { label: 'Source', href: 'https://github.com/nodepec/bio-website/tree/main/challenges' },
  ],
};

export const projects: readonly Project[] = [
  {
    slug: 'python-tools',
    name: 'Python tools',
    made: 'Python',
    summary: 'Cryptool for encryption, hashing and keys. Netkit for encoding and network checks in the terminal. And a desktop RSA tool.',
    links: [{ label: 'Source', href: 'https://github.com/nodepec/python-tools' }],
  },
  {
    slug: 'particlejs',
    name: 'ParticleJS',
    made: 'JavaScript',
    summary: 'A canvas particle engine with eight presets, plus attract, repel and vortex modes to push them around.',
    links: [
      { label: 'Demo', href: 'https://nodepec.github.io/ParticleJS/' },
      { label: 'Source', href: 'https://github.com/nodepec/ParticleJS' },
    ],
  },
  {
    slug: 'l33t-ui',
    name: 'l33t-ui',
    made: 'CSS',
    summary: 'The look of this site as one stylesheet and one small script, so my other pages can share it.',
    links: [
      { label: 'Demo', href: 'https://nodepec.github.io/l33t-ui/' },
      { label: 'Source', href: 'https://github.com/nodepec/l33t-ui' },
    ],
  },
  {
    slug: 'pecan-solutions',
    name: 'Pecan+ solutions',
    made: 'Writeups',
    summary: 'How I solved the Pecan+ challenge coins, 2022 to 2026.',
    links: [
      { label: 'Read them', href: '/writeups/' },
      { label: 'Source', href: 'https://github.com/nodepec/pecan-pluh' },
    ],
  },
];

export const skills: readonly { group: string; items: readonly { name: string; learning?: boolean }[] }[] = [
  { group: 'Code', items: [{ name: 'JavaScript' }, { name: 'Python' }, { name: 'HTML' }, { name: 'CSS' }] },
  { group: 'Security', items: [{ name: 'Web fundamentals' }, { name: 'Auth flows' }, { name: 'Input handling' }, { name: 'Cryptography' }, { name: 'OSINT' }] },
  { group: 'Tools', items: [{ name: 'Ghidra' }, { name: 'Burp Suite', learning: true }, { name: 'Wireshark', learning: true }] },
];

export const links: readonly (Link & { detail: string })[] = [
  { label: 'GitHub', detail: 'github.com/nodepec', href: 'https://github.com/nodepec' },
  { label: 'CTFtime', detail: 'team 402033', href: 'https://ctftime.org/team/402033' },
];

export const cat = `     welcome!
    /\\_/\\           ___
   = o_o =_______    \\ \\
    __^      __(  \\.__) )
(@)<_____>__(_____)____/`;
