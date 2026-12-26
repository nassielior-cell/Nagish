// SPDX-License-Identifier: MPL-2.0
import { build } from 'esbuild';
import { mkdir, rm, copyFile, writeFile, readFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { renderPage, pages, selfWidget, helpBlock } from '../site/render.ts';
import { SOURCE } from '../site/model.ts';
import { measure } from './measure.mjs';
import { publicSettings } from '../site/settings.ts';
import {
  publicationSettings,
  publicationMetadata,
  publicationHeaders,
} from '../site/publication.ts';
import { integrationFixtures } from './integration-fixtures.mjs';
const settings = publicSettings(JSON.parse(await readFile('site/settings.json', 'utf8')));
const publication = publicationSettings(
  JSON.parse(await readFile('deploy/publication.json', 'utf8')),
);
const root = resolve('.'),
  dist = resolve('dist');
if (
  !dist.startsWith(root + sep) ||
  root !== resolve(fileURLToPath(new URL('../', import.meta.url)))
)
  throw new Error('Unsafe build directory.');
await rm(dist, { recursive: true, force: true });
const version = JSON.parse(await readFile('package.json', 'utf8')).version,
  assets = `dist/site/widget/v/${version}`;
await mkdir(assets, { recursive: true });
await mkdir('dist/site/assets', { recursive: true });
await mkdir('dist/site/preview', { recursive: true });
const common = {
  bundle: true,
  minify: true,
  target: ['chrome120', 'firefox125', 'safari17'],
  legalComments: 'none',
};
await build({
  ...common,
  entryPoints: ['src/widget.ts'],
  outfile: assets + '/widget.js',
  format: 'iife',
  metafile: true,
}).then((result) => writeFile('dist/metafile.json', JSON.stringify(result.metafile)));
await build({
  ...common,
  entryPoints: ['src/ui.css', 'src/adaptations.css'],
  outdir: assets,
  external: ['./cursor.svg', './cursor-black.svg'],
});
await copyFile('src/cursor.svg', assets + '/cursor.svg');
await copyFile('src/cursor-black.svg', assets + '/cursor-black.svg');
const integrity =
  'sha384-' +
  createHash('sha384')
    .update(await readFile(assets + '/widget.js'))
    .digest('base64');
const release = { contract: 'static-v1', version, base: `./v/${version}/`, integrity };
await writeFile(assets + '/manifest.json', JSON.stringify(release, null, 2) + '\n');
const selected = release;
await build({
  ...common,
  entryPoints: ['src/loader.ts'],
  outfile: assets + '/loader.js',
  format: 'iife',
  define: { __AW_RELEASE__: JSON.stringify({ ...release, base: './' }) },
  banner: { js: `/*! Nagish MPL-2.0 | Source: ${SOURCE} */` },
});
await copyFile('LICENSE', 'dist/site/widget/LICENSE.txt');
await writeFile(
  'dist/site/widget/SOURCE.txt',
  `Nagish · MPL-2.0\nSource: ${SOURCE}\nLicense: LICENSE.txt\n`,
);
await build({
  ...common,
  entryPoints: ['src/loader.ts'],
  outfile: 'dist/site/widget/loader.js',
  format: 'iife',
  define: { __AW_RELEASE__: JSON.stringify(selected) },
});
await writeFile('dist/site/widget/release.json', JSON.stringify(selected, null, 2) + '\n');
// Fail if a rebuild changes an existing version URL or its stable loader.
if (version === '0.5.9') {
  const frozen = JSON.parse(await readFile('deploy/0.5.9.json', 'utf8'));
  for (const [file, expected] of Object.entries(frozen)) {
    const digest = createHash('sha256')
      .update(await readFile('dist/site/' + file))
      .digest('hex');
    if (digest !== expected)
      throw new Error('Frozen asset changed. Bump the release version: ' + file);
  }
}
// Parent and iframe use the same immutable runtime URL, allowing cache reuse.
// Each page receives only its own controller, keeping the eager homepage below 20 kB gzip.
for (const [name, generator, statement] of [
  ['site', true, false],
  ['statement', false, true],
  ['navigation', false, false],
])
  await build({
    ...common,
    entryPoints: ['site/main.ts'],
    charset: 'utf8',
    outfile: `dist/site/assets/${name}.js`,
    format: 'iife',
    define: {
      __AW_GENERATOR__: String(generator),
      __AW_STATEMENT__: String(statement),
      __AW_PUBLIC_ORIGIN__: JSON.stringify(publication.origin),
    },
  });
await build({
  ...common,
  entryPoints: ['site/entry.ts'],
  outfile: 'dist/site/assets/entry.js',
  format: 'iife',
});
await build({
  ...common,
  entryPoints: ['site/integration.ts'],
  outfile: 'dist/site/assets/integration.js',
  format: 'esm',
});
await build({
  ...common,
  entryPoints: ['site/preview.ts'],
  charset: 'utf8',
  outfile: 'dist/site/assets/preview.js',
  format: 'iife',
  define: { __AW_ASSETS__: JSON.stringify(`/widget/v/${version}/`) },
});
await build({ ...common, entryPoints: ['site/style.css'], outfile: 'dist/site/assets/site.css' });
await build({
  ...common,
  entryPoints: ['site/preview.css'],
  outfile: 'dist/site/assets/preview.css',
});
await copyFile('site/statement.css', 'dist/site/assets/statement.css');
await writeFile(
  'dist/site/preview/index.html',
  (await readFile('site/preview.html', 'utf8'))
    .replace('/assets/preview-runtime.js', `/widget/v/${version}/widget.js`)
    .replace(
      'src="/widget/v/' + version + '/widget.js"',
      `src="/widget/v/${version}/widget.js" integrity="${integrity}" crossorigin="anonymous"`,
    ),
);
for (const lang of ['he', 'en'])
  for (const page of pages) {
    const directory = `dist/site/${lang}/${page}`;
    await mkdir(directory, { recursive: true });
    await writeFile(
      directory + '/index.html',
      renderPage(lang, page, settings.accessibilityContactEmail, publication),
    );
  }
await writeFile(
  'dist/site/index.html',
  '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Nagish · נגיש</title><script defer src="/assets/entry.js"></script><link rel="stylesheet" href="/assets/site.css">' +
    selfWidget('en') +
    publicationMetadata('en', '', publication).replace(
      /<link rel="canonical"[^>]*>/,
      '<link rel="canonical" href="' + publication.origin + '/">',
    ) +
    '</head><body><main class="page-intro"><h1>Nagish · <span lang="he" dir="rtl">נגיש</span></h1><p><a class="primary" href="/he/" lang="he" dir="rtl">עברית</a> · <a class="primary" href="/en/">English</a></p></main><footer class="site-footer">' +
    helpBlock('en', settings.accessibilityContactEmail) +
    '</footer></body></html>',
);
await writeFile(
  'dist/site/404.html',
  '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Page not found</title><link rel="stylesheet" href="/assets/site.css">' +
    selfWidget('en') +
    '<meta name="robots" content="noindex, nofollow">' +
    '</head><body><main class="page-intro"><h1>Page not found<br><span lang="he" dir="rtl">העמוד לא נמצא</span></h1><a class="primary" href="/">Home · <span lang="he" dir="rtl">דף הבית</span></a></main><footer class="site-footer">' +
    helpBlock('en', settings.accessibilityContactEmail) +
    '</footer></body></html>',
);
await copyFile('site/reading.svg', 'dist/site/assets/reading.svg');
await writeFile(
  'dist/site/_headers',
  publicationHeaders(await readFile('deploy/_headers', 'utf8'), publication.status),
);
await writeFile(
  'dist/site/robots.txt',
  publication.status === 'prepared'
    ? 'User-agent: *\nDisallow: /\n'
    : 'User-agent: *\nDisallow: /preview/\nSitemap: ' + publication.origin + '/sitemap.xml\n',
);
await writeFile(
  'dist/site/sitemap.xml',
  '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    ['he', 'en']
      .flatMap((lang) =>
        pages.map(
          (page) =>
            '<url><loc>' +
            publication.origin +
            '/' +
            lang +
            '/' +
            (page ? page + '/' : '') +
            '</loc></url>',
        ),
      )
      .join('') +
    '</urlset>',
);
await copyFile('THIRD_PARTY_NOTICES.md', 'dist/site/THIRD_PARTY_NOTICES.md');
await mkdir('dist/lab', { recursive: true });
await build({
  ...common,
  entryPoints: ['lab/spa.tsx'],
  outfile: 'dist/lab/spa.js',
  jsx: 'automatic',
});
await integrationFixtures();
await measure(true);
