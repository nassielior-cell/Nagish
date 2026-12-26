// SPDX-License-Identifier: MPL-2.0
import { readFile, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
export async function measure(enforce = false) {
  const version = JSON.parse(await readFile('package.json', 'utf8')).version;
  const names = [
    'widget/loader.js',
    `widget/v/${version}/widget.js`,
    `widget/v/${version}/ui.css`,
    `widget/v/${version}/adaptations.css`,
    `widget/v/${version}/cursor.svg`,
    'assets/site.js',
    'assets/site.css',
    'assets/preview.js',
    'assets/entry.js',
    `widget/v/${version}/cursor-black.svg`,
    'assets/statement.js',
    'assets/navigation.js',
    'assets/integration.js',
  ];
  const files = [];
  for (const name of names) {
    const data = await readFile('dist/site/' + name);
    files.push({
      name,
      bytes: data.length,
      gzip: gzipSync(data, { level: 9 }).length,
      integrity: 'sha384-' + createHash('sha384').update(data).digest('base64'),
    });
  }
  const result = {
    version,
    loaderGzipBytes: files[0].gzip,
    runtimeGzipBytes: files[1].gzip,
    runtimeAndStylesGzipBytes: files
      .slice(1, 5)
      .reduce((sum, file) => sum + file.gzip, files[9].gzip),
    fullVisitorGzipBytes: files.slice(0, 5).reduce((sum, file) => sum + file.gzip, files[9].gzip),
    websiteControllerJSGzipBytes: files[5].gzip,
    // The real parent loader and eager iframe share one cacheable immutable runtime URL.
    websiteInitialJSGzipBytes: files[5].gzip + files[7].gzip + files[1].gzip + files[0].gzip,
    websiteInitialJSWithoutCacheReuseGzipBytes:
      files[5].gzip + files[7].gzip + 2 * files[1].gzip + files[0].gzip,
    launcherRequests: 4,
    budgets: {
      loader: 4096,
      runtime: 12000,
      runtimeAndStyles: 15000,
      websiteController: 12000,
      websiteInitialJS: 20000,
    },
    files,
  };
  const meta = JSON.parse(await readFile('dist/metafile.json', 'utf8'));
  if (Object.keys(meta.inputs).some((input) => /node_modules|axe-core/.test(input)))
    throw new Error('Unexpected visitor dependency');
  if (
    enforce &&
    (result.loaderGzipBytes > 4096 ||
      result.runtimeGzipBytes > 12000 ||
      result.runtimeAndStylesGzipBytes > 15000 ||
      result.websiteControllerJSGzipBytes > 12000 ||
      result.websiteInitialJSGzipBytes > 20000)
  )
    throw new Error('Bundle budget exceeded.');
  await writeFile('dist/measurements.json', JSON.stringify(result, null, 2) + '\n');
  console.log(JSON.stringify(result, null, 2));
  return result;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await measure(true);
