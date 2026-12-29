import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { defineConfig, type Connect } from 'vite';
import session from './api/session.js';
import { createServiceWorker } from './scripts/service-worker.mjs';
import { site } from './src/content.ts';
import { renderPage } from './src/render.ts';
import { projectPages } from './src/render-projects.ts';
import { writeupPages } from './src/render-writeups.ts';

// Production headers live in vercel.json. Preview sends the same ones, so a policy mistake shows up locally.
const { headers } = JSON.parse(readFileSync(new URL('vercel.json', import.meta.url), 'utf8')) as { headers: { source: string; headers: { key: string; value: string }[] }[] };
const siteHeaders = Object.fromEntries(headers.find(rule => rule.source === '/(.*)')!.headers.map(({ key, value }) => [key, value]));
// Every page there is. The build's entry points, the offline copy and the sitemap all come from this one list.
const pages = [
  'index.html',
  'challenges/index.html',
  ...Object.keys(projectPages).map(name => `${name === 'project-list' ? 'projects' : `projects/${name.replace(/^project-/, '')}`}/index.html`),
  ...Object.keys(writeupPages).map(name => `${name === 'writeups' ? name : `writeups/${name}`}/index.html`),
];
// The browser only reads speculation rules served as their own type, which static hosting on Vercel sets from vercel.json.
const speculation: Connect.NextHandleFunction = (req, res, next) => {
  if (req.url?.split('?')[0] !== '/speculation.json') { next(); return; }
  res.setHeader('Content-Type', 'application/speculationrules+json');
  res.end(readFileSync(new URL('public/speculation.json', import.meta.url)));
};
// Vercel answers an address that leads nowhere with 404.html. So does preview.
const notFound: Connect.NextHandleFunction = (req, res, next) => {
  const file = (path: string) => new URL(`dist/${path}`, import.meta.url);
  if (existsSync(file(`.${req.url?.split('?')[0]}`))) { next(); return; }
  res.writeHead(404, { ...siteHeaders, 'Content-Type': 'text/html; charset=utf-8' });
  res.end(readFileSync(file('404.html')));
};
const precached = ['icon.svg', 'manifest.webmanifest', 'recover.js'];

export default defineConfig({
  // Unknown addresses are a 404, as they are on Vercel.
  appType: 'mpa',
  input: { ...Object.fromEntries(pages.map(path => [path === 'index.html' ? 'home' : path.split('/').at(-2)!, path])), 'not-found': '404.html' },
  plugins: [{
    name: 'nodepec-content',
    transformIndexHtml: { order: 'pre', handler: html => renderPage(html) },
  }, {
    // The build rewrites the script tag and loses `blocking`, which keeps a cross-document view transition from showing an empty page.
    name: 'nodepec-render-blocking',
    transformIndexHtml: { order: 'post', handler: html => html.replace(/<script type="module" crossorigin src=/g, '<script type="module" crossorigin blocking="render" src=') },
  }, {
    name: 'nodepec-session',
    configureServer(server) { server.middlewares.use(speculation); server.middlewares.use('/api/session', session as Connect.SimpleHandleFunction); },
    configurePreviewServer(server) {
      server.middlewares.use(speculation);
      server.middlewares.use('/api/session', session as Connect.SimpleHandleFunction);
      return () => { server.middlewares.use(notFound); };
    },
  }, {
    name: 'nodepec-offline-shell',
    enforce: 'post',
    generateBundle(_, bundle) {
      // Any change to what is cached must produce a new cache version.
      const hash = createHash('sha256');
      for (const page of pages) hash.update(renderPage(readFileSync(new URL(page, import.meta.url), 'utf8')));
      for (const file of precached) hash.update(readFileSync(new URL(`public/${file}`, import.meta.url)));
      for (const [name, item] of Object.entries(bundle).sort()) hash.update(name).update(item.type === 'chunk' ? item.code : item.source);
      // Not the pictures: the coins and the screenshots. What they show is on their pages as text too, and most visitors never open those.
      const files = Object.keys(bundle).filter(name => name.startsWith('assets/') && !name.endsWith('.webp'));
      const assets = [...new Set([...pages, ...precached, ...files])].map(name => `/${name}`);
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: createServiceWorker(hash.digest('hex').slice(0, 16), assets) });
    },
  }, {
    name: 'nodepec-sitemap',
    generateBundle() {
      const addresses = pages.map(page => new URL(page.replace(/index\.html$/, ''), site.url).href);
      const source = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${addresses.map(address => `  <url><loc>${address}</loc></url>\n`).join('')}</urlset>\n`;
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source });
    },
  }],
  build: { target: 'es2022' },
  preview: { headers: siteHeaders },
});
