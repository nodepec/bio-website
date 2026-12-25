import { cat, featured, links, profile, projects, site, skills, type Link } from './content.ts';

/** Build-time HTML for the pages, so the site is complete without JavaScript. */
export const escape = (value: string) => value.replace(/[&<>"']/g, char => `&#${char.charCodeAt(0)};`);

/** Pages of this site open in place, everything else in a new tab. */
const anchor = ({ label, href }: Link, className: string, context = '') =>
  `<a class="${className}" href="${escape(href)}"${href.startsWith('/') ? '' : ' target="_blank" rel="noopener noreferrer"'}>${escape(label)}${context ? `<span class="sr-only">: ${escape(context)}</span>` : ''}</a>`;

const home = () => `
  <div class="hero">
    <h1>${escape(site.title)}</h1>
    <p class="tagline">${escape(profile.tagline)}</p>
    <p class="lead">${escape(profile.intro)}</p>
    <div class="actions">
      ${anchor({ ...featured.links[0]!, label: `Play ${featured.name}` }, 'button')}
      ${links.map(link => anchor(link, 'text-link')).join('')}
    </div>
  </div>`;

const work = () => `
  <h2 class="view-title">Stuff I’ve made</h2>
  <article class="feature">
    <div class="feature-copy">
      <h3>${escape(featured.name)}</h3>
      <p>${escape(featured.summary)}</p>
      <div class="actions">${anchor(featured.links[0]!, 'button invert')}${anchor(featured.links[1]!, 'text-link', featured.name)}</div>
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
      <h3>${escape(item.name)}</h3>
      <p>${escape(item.summary)}</p>
      <span class="made">${escape(item.made)}</span>
      <span class="project-links">${item.links.map(link => anchor(link, 'text-link', item.name)).join('')}</span>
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
    ${links.map(link => `<a href="${escape(link.href)}" target="_blank" rel="noopener noreferrer"><strong>${escape(link.label)}</strong><span>${escape(link.detail)}</span></a>`).join('')}
  </section>`;

const slots: Readonly<Record<string, () => string>> = {
  home, projects: work, about,
  cat: () => escape(cat),
  title: () => escape(site.title),
  description: () => escape(site.description),
  url: () => escape(site.url),
};

/** Fill `<!--slot:name-->` and `%slot:name%` markers. An unknown name is a typo, so fail the build. */
export function renderPage(template: string): string {
  return template.replace(/<!--slot:(\w+)-->|%slot:(\w+)%/g, (_, comment?: string, attribute?: string) => {
    const name = comment ?? attribute ?? '';
    const slot = Object.hasOwn(slots, name) ? slots[name] : undefined;
    if (!slot) throw new Error(`Unknown template slot: ${name}`);
    return slot();
  });
}
