import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { defineConfig, type Connect } from 'vite';
import session from './api/session.js';
import { createServiceWorker } from './scripts/service-worker.mjs';
import { renderPage } from './src/render.ts';

// Production headers live in vercel.json. Preview sends the same ones, so a policy mistake shows up locally.
const { headers } = JSON.parse(readFileSync(new URL('vercel.json', import.meta.url), 'utf8')) as { headers: { source: string; headers: { key: string; value: string }[] }[] };
const siteHeaders = Object.fromEntries(headers.find(rule => rule.source === '/(.*)')!.headers.map(({ key, value }) => [key, value]));
const pages = ['index.html', 'challenges/index.html'];
const precached = ['icon.svg', 'manifest.webmanifest'];

export default defineConfig({
  // Unknown addresses are a 404, as they are on Vercel.
  appType: 'mpa',
  input: { home: pages[0]!, challenges: pages[1]! },
  plugins: [{
    name: 'nodepec-content',
    transformIndexHtml: { order: 'pre', handler: html => renderPage(html) },
  }, {
    name: 'nodepec-session',
    configureServer(server) { server.middlewares.use('/api/session', session as Connect.SimpleHandleFunction); },
    configurePreviewServer(server) { server.middlewares.use('/api/session', session as Connect.SimpleHandleFunction); },
  }, {
    name: 'nodepec-offline-shell',
    enforce: 'post',
    generateBundle(_, bundle) {
      // Any change to what is cached must produce a new cache version.
      const hash = createHash('sha256');
      for (const page of pages) hash.update(renderPage(readFileSync(new URL(page, import.meta.url), 'utf8')));
      for (const file of precached) hash.update(readFileSync(new URL(`public/${file}`, import.meta.url)));
      for (const [name, item] of Object.entries(bundle).sort()) hash.update(name).update(item.type === 'chunk' ? item.code : item.source);
      const assets = [...new Set([...pages, ...precached, ...Object.keys(bundle)])].map(name => `/${name}`);
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: createServiceWorker(hash.digest('hex').slice(0, 16), assets) });
    },
  }],
  build: { target: 'es2022' },
  preview: { headers: siteHeaders },
});
