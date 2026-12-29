import { aboutPage, cat, featured, links, linksOf, picks, profile, projects, site, skills, type Project } from './content.ts';
import { anchor, escape } from './html.ts';
import { bar, homeBar } from './page.ts';
import { projectLink, projectPages } from './render-projects.ts';
import { writeupPages } from './render-writeups.ts';

/* Build-time HTML for the pages, so the site is complete without JavaScript. */

const home = () => `
  <div class="hero">
    <h1>${escape(site.title)}</h1>
    <p class="tagline">${escape(profile.tagline)}</p>
    <p class="lead">${escape(profile.intro)}</p>
    <div class="actions">
      <a class="button" href="#projects">View projects</a>
      ${anchor({ href: featured.open!.href, label: `Play ${featured.name}` }, 'button quiet')}
      <a class="text-link" href="/writeups/">Read the writeups</a>
    </div>
  </div>`;

/** A short way in to a few things, under the name. Each says what it is and no more: the projects page has the rest. */
const selected = () => `
  <section class="picks" aria-labelledby="picks-title">
    <div class="picks-head">
      <h2 id="picks-title">Selected work</h2>
      <p>${links.map(link => anchor(link, 'text-link out', 'opens in a new tab')).join('')}</p>
    </div>
    <ul>
      ${picks.map(({ label, project, href }) => `<li><a href="${href}"><span class="kind">${escape(label)}</span><strong>${escape(project.name)}</strong><span class="brief">${escape(project.brief)}</span></a></li>`).join('\n      ')}
    </ul>
  </section>`;

/** The project's name leads to the most there is to read about it. */
const titleOf = (item: Project) => {
  const href = item.about ? aboutPage(item) : item.open?.href;
  return href ? `<a href="${href}">${escape(item.name)}</a>` : escape(item.name);
};
const linkRow = (item: Project, first = 'text-link') => linksOf(item).map((link, index) => projectLink(link, item.name, index ? 'text-link' : first)).join('');

const work = () => `
  <h2 class="view-title">Stuff I’ve made</h2>
  <article class="feature">
    <div class="feature-copy">
      <h3>${escape(featured.name)}</h3>
      <p>${escape(featured.summary)}</p>
      <div class="actions">${linkRow(featured, 'button invert')}</div>
    </div>
    <dl class="cases">
      ${featured.cases.map(item => `<div>
        <dt>${escape(item.name)}${item.note ? ` <small>${escape(item.note)}</small>` : ''}</dt>
        <dd><span class="pips" aria-hidden="true">${'<i></i>'.repeat(item.records)}</span>${item.records} records</dd>
      </div>`).join('')}
    </dl>
  </article>
  <ul class="projects">
    ${projects.map(item => `<li>
      <h3>${titleOf(item)}</h3>
      <p>${escape(item.summary)}</p>
      <span class="made">${escape(item.made)}</span>
      <span class="project-links">${linkRow(item)}</span>
    </li>`).join('')}
  </ul>`;

const about = () => `
  <h2 class="statement">${escape(profile.statement)}</h2>
  <div class="about-grid">
    <div class="prose">
      ${profile.about.map(text => `<p>${escape(text)}</p>`).join('')}
      <ol class="method" aria-label="How I work">${profile.method.map(step => `<li>${escape(step)}</li>`).join('')}</ol>
    </div>
    <dl class="facts">
      <div><dt>Name</dt><dd><span class="redacted">redacted</span></dd></div>
      <div><dt>Handle</dt><dd>${escape(site.handle)} <button class="copy" id="copy-handle" type="button">copy</button></dd></div>
      <div><dt>Based in</dt><dd>Perth, Australia <span class="clock" id="perth-time"></span></dd></div>
      <div><dt>Status</dt><dd>learning + building</dd></div>
    </dl>
  </div>
  <section class="skills" aria-labelledby="skills-title">
    <h3 id="skills-title">What I use</h3>
    ${skills.map(({ group, items }) => `<div><h4>${escape(group)}</h4><ul>${items.map(item => `<li${item.learning ? ' class="learning"' : ''}>${escape(item.name)}${item.learning ? ' <small>learning</small>' : ''}</li>`).join('')}</ul></div>`).join('')}
  </section>
  <section class="elsewhere" aria-labelledby="elsewhere-title">
    <h3 id="elsewhere-title">Elsewhere</h3>
    ${links.map(link => `<a href="${escape(link.href)}" target="_blank" rel="noopener noreferrer"><strong>${escape(link.label)}</strong><span>${escape(link.detail)}<span class="sr-only">, opens in a new tab</span></span></a>`).join('')}
  </section>`;

const slots: Readonly<Record<string, () => string>> = {
  home, picks: selected, projects: work, about,
  'bar-home': homeBar,
  'bar-challenges': () => bar({ current: 'challenges', own: '#/' }),
  'bar-lost': () => bar({ here: 'not found' }),
  cat: () => escape(cat),
  'lost-cat': () => escape(cat.replace('welcome!', 'not here')),
  title: () => escape(site.title),
  description: () => escape(site.description),
  url: () => escape(site.url),
  ...writeupPages,
  ...projectPages,
};

/** Fill `<!--slot:name-->` and `%slot:name%` markers. An unknown name is a typo, so fail the build. */
export function renderPage(template: string): string {
  return template.replace(/<!--slot:([\w-]+)-->|%slot:(\w+)%/g, (_, comment?: string, attribute?: string) => {
    const name = comment ?? attribute ?? '';
    const slot = Object.hasOwn(slots, name) ? slots[name] : undefined;
    if (!slot) throw new Error(`Unknown template slot: ${name}`);
    return slot();
  });
}
