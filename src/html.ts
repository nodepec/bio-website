import type { Link } from './content.ts';

export const escape = (value: string) => value.replace(/[&<>"']/g, char => `&#${char.charCodeAt(0)};`);

/** Pages of this site open in place, everything else in a new tab. */
export const anchor = ({ label, href }: Link, className: string, context = '') =>
  `<a class="${className}" href="${escape(href)}"${href.startsWith('/') ? '' : ' target="_blank" rel="noopener noreferrer"'}>${escape(label)}${context ? `<span class="sr-only">: ${escape(context)}</span>` : ''}</a>`;
