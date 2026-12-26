// SPDX-License-Identifier: MPL-2.0
/* eslint-disable no-control-regex -- Deliberate rejection of URL control characters. */
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { resolve, sep, extname } from 'node:path';
const root = resolve('.'),
  publicRoot = resolve('dist/site');
const mime = {
  '.txt': 'text/plain; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
};
async function serve(req, res) {
  try {
    const url = new URL(req.url, 'http://127.0.0.1');
    let path = decodeURIComponent(url.pathname);
    if (/[\\\u0000]/.test(path) || path.split('/').includes('..')) throw new Error('Invalid path');
    let base = publicRoot;
    if (path.startsWith('/independent/') && req.headers.host === '127.0.0.1:4174') {
      base = resolve('.cache/hosts');
      path = path.slice('/independent'.length);
    } else if (path.startsWith('/lab/')) {
      base = resolve('lab');
      path = path.slice(4);
    } else if (path === '/dist/loader.js') path = '/widget/loader.js';
    else if (path.startsWith('/dist/lab/')) {
      base = resolve('dist/lab');
      path = path.slice('/dist/lab'.length);
    }
    const file = resolve(base, '.' + path);
    if (!file.startsWith(base + sep) && file !== base) throw new Error('Invalid path');
    let target = file;
    if ((await stat(target)).isDirectory()) target = resolve(target, 'index.html');
    if (!target.startsWith(root + sep)) throw new Error('Invalid path');
    const data = await readFile(target);
    res.setHeader('Content-Type', mime[extname(target)] ?? 'application/octet-stream');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    res.setHeader(
      'Cache-Control',
      path.startsWith('/widget/v/') ? 'public, max-age=31536000, immutable' : 'no-cache',
    );
    if (
      !url.pathname.startsWith('/independent/') &&
      !url.pathname.startsWith('/lab/') &&
      !url.pathname.startsWith('/dist/')
    )
      res.setHeader(
        'Content-Security-Policy',
        `default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; frame-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors ${url.pathname.startsWith('/preview/') ? "'self'" : "'none'"}`,
      );
    res.end(data);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not found');
  }
}
for (const port of [4173, 4174])
  createServer(serve).listen(port, '127.0.0.1', () =>
    console.log('Static review: http://127.0.0.1:' + port),
  );
