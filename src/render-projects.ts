import { caseStudies, type CaseStudy, type Part, type Section, type Shot } from './case-studies.ts';
import { aboutPage, allProjects, linksOf, type Project, type ProjectLink } from './content.ts';
import { anchor, escape, exhibit } from './html.ts';
import { catShare, crumbs, page } from './page.ts';

/** The projects with a page about them, in the order of the projects page. */
const told = allProjects.filter(item => item.about);

const picture = ({ file, width, height, alt, caption }: Shot, lazy = true) =>
  `<figure class="shot"><img src="/src/shots/${file}.webp" width="${width}" height="${height}" alt="${escape(alt)}"${lazy ? ' loading="lazy" decoding="async"' : ''} /><figcaption>${escape(caption)}</figcaption></figure>`;

const part = (item: Part): string => {
  if (typeof item === 'string') return `<p>${item}</p>`;
  if ('list' in item) return `<ul>${item.list.map(text => `<li>${text}</li>`).join('')}</ul>`;
  if ('rows' in item) return `<dl class="rows">${item.rows.map(([name, detail]) => `<div><dt>${escape(name)}</dt><dd>${detail}</dd></div>`).join('')}</dl>`;
  if ('code' in item) return exhibit({ label: item.label, text: item.code });
  if ('shot' in item) return picture(item.shot);
  return `<ul class="sources">${item.links.map(link => `<li>${anchor(link, 'text-link out', 'opens in a new tab')}<span>${escape(link.note)}</span></li>`).join('')}</ul>`;
};

/** A heading is a link to itself, so a section has an address that can be copied. */
const section = ({ id, title, body }: Section) => `
        <section id="${id}" aria-labelledby="${id}-title">
          <h2 id="${id}-title"><a href="#${id}">${escape(title)}</a></h2>
          <div class="story">${body.map(part).join('')}</div>
        </section>`;

/** What a link is for, in words: a button for the thing itself, then where its code is. */
export const projectLink = (link: ProjectLink, name: string, className = 'text-link') =>
  anchor(link, link.href.startsWith('/') ? className : `${className} out`, link.href.startsWith('/') ? name : `${name}, opens in a new tab`);

const facts = (study: CaseStudy) => `<dl class="facts">${study.facts.map(([name, value]) => `<div><dt>${escape(name)}</dt><dd>${escape(value)}</dd></div>`).join('')}</dl>`;

const contents = (study: CaseStudy, label: string) =>
  `<nav class="on-page" aria-label="${label}"><h2>On this page</h2><ol>${study.sections.map(({ id, title }) => `<li><a href="#${id}">${escape(title)}</a></li>`).join('')}</ol></nav>`;

const turn = (label: string, item: Project | undefined) =>
  `<a href="${item ? aboutPage(item) : '/#projects'}"><span>${item ? label : 'Back to'}</span><strong>${item ? escape(item.name) : 'All projects'}</strong></a>`;

function article(item: Project, study: CaseStudy, index: number) {
  // The thing itself first, as a button. A project with no page or demo of its own leads with its code.
  const [first, ...rest] = linksOf(item).filter(link => link.kind !== 'about');
  return page({
    // The Challenges has a page of that name already, so these say what they are.
    title: `${item.name} / projects`,
    description: study.lead,
    path: aboutPage(item),
    share: catShare,
    frame: 'project',
    styles: ['reader', 'projects'],
    bar: { current: 'projects', top: false },
    body: `
    <main class="workspace" id="workspace" tabindex="-1">
      <article class="reader case-study">
        ${crumbs([['projects', '/#projects'], [item.name]])}
        <h1>${escape(item.name)}</h1>
        <p class="lead">${escape(study.lead)}</p>
        <p class="actions">${projectLink(first!, item.name, 'button')}${rest.map(link => projectLink(link, item.name)).join('')}</p>
        <div class="facts-here">${facts(study)}${contents(study, 'On this page')}</div>
        ${study.shot ? picture(study.shot, false) : ''}${study.sections.map(section).join('')}
        <nav class="turn" aria-label="More projects">${turn('Previous', told[index - 1])}${turn('Next', told[index + 1])}</nav>
      </article>
    </main>

    <aside class="shell side-panel" aria-label="About this project">
      <div class="shell-bar"><span>the project</span><span>${escape(item.made)}</span></div>
      <div class="panel-scroll">
        ${facts(study)}
        ${contents(study, 'Sections of this page')}
      </div>
    </aside>`,
  });
}

/** One page for each project with something to say about it. A project marked `about` with no case study fails the build. */
export const projectPages: Readonly<Record<string, () => string>> = Object.fromEntries(told.map((item, index) => {
  const study = caseStudies[item.slug];
  if (!study) throw new Error(`No case study for ${item.slug}`);
  return [`project-${item.slug}`, () => article(item, study, index)];
}));
