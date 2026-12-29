import type { Link } from './content.ts';

export const escape = (value: string) => value.replace(/[&<>"']/g, char => `&#${char.charCodeAt(0)};`);

/** Pages of this site open in place, everything else in a new tab. */
export const anchor = ({ label, href }: Link, className: string, context = '') =>
  `<a class="${className}" href="${escape(href)}"${/^[/#]/.test(href) ? '' : ' target="_blank" rel="noopener noreferrer"'}>${escape(label)}${context ? `<span class="sr-only">: ${escape(context)}</span>` : ''}</a>`;

const copy = (label: string) => `<button type="button" data-copy>copy<span class="sr-only"> ${escape(label)}</span></button>`;

/** Text to work from, exactly as it is, with a button that copies it. */
export const exhibit = ({ label, text }: { label: string; text: string }) =>
  `<figure class="exhibit"><pre tabindex="0">${escape(text)}</pre><figcaption><span>${escape(label)}</span>${copy(label)}</figcaption></figure>`;

/** The same for a short value in a list of them. */
export const inscription = ({ label, text }: { label: string; text: string }) =>
  `<div><dt>${escape(label)} ${copy(label)}</dt><dd><pre>${escape(text)}</pre></dd></div>`;
